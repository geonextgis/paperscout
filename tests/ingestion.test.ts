import { describe, expect, it, vi } from 'vitest';
import { consolidate, collect, runWorker, windowStart } from '../scripts/ingest';
import { normalizeCrossrefWork } from '../src/services/sources/crossref';
import { enrichOpenAccess, extraSources, normalizeOpenAlex, normalizeEuropePmc, normalizeDataCite, parsePublisherFeed } from '../src/services/sources/additional';
import { normalizeArxivEntry } from '../src/services/sources/arxiv';
import { normalizeS2Paper } from '../src/services/sources/semanticScholar';
import { deduplicate } from '../src/utils/deduplicate';
import preview from '../public/data/preview.json';

// Synthetic metadata below exercises each provider response contract.
const doi = '10.1234/fixture';
const crossref = normalizeCrossrefWork({
  DOI: doi, title:['Synthetic test article'], reference:[{DOI:'10.1234/Y'}],
  created:{'date-time':'2025-01-01'}, published:{'date-parts':[[2026]]}
})!;
describe('metadata records',()=>{
  it('preserves partial dates, reference DOIs and missing metadata',()=>{
    expect(crossref).toMatchObject({doi,publicationDate:'2026',references:['10.1234/y']});
    expect(crossref.abstract).toBeUndefined();
    expect(normalizeCrossrefWork({DOI:doi,title:['Synthetic'],created:{'date-time':'2025-01-01'}})?.publicationDate).toBeUndefined();
  });
  it('reconstructs OpenAlex abstract positions and attributes identifiers',()=>{
    const result=normalizeOpenAlex({title:'Synthetic',doi,authorships:[{author:{display_name:'Test',orcid:'https://orcid.org/test'},institutions:[{display_name:'University'}]}],abstract_inverted_index:{'sentence.':[5],This:[0],is:[1],a:[2],synthetic:[3],verification:[4]},referenced_works:['W1'],is_retracted:true});
    expect(result).toMatchObject({references:['W1'],isRetracted:true,authors:[{name:'Test',affiliation:'University',orcid:'test'}],abstract:'This is a synthetic verification sentence.'});
  });
  it('recognizes PubMed records from Europe PMC and DataCite datasets',()=>{
    const result=normalizeEuropePmc({title:'Synthetic',doi,source:'MED',id:'1',isOpenAccess:'N',pubTypeList:{pubType:['Retracted Publication']}});
    expect(result).toMatchObject({sources:['europepmc','pubmed'],openAccess:false,isRetracted:true,identifiers:{pmid:'1'}});
    expect(normalizeDataCite({attributes:{doi,titles:[{title:'Synthetic'}],types:{resourceTypeGeneral:'Dataset'},relatedIdentifiers:[{relationType:'Cites',relatedIdentifier:'10.1234/y'}]}}))
      .toMatchObject({documentType:'dataset',references:['10.1234/y']});
  });
  it('parses publisher RSS entries without external article requests',()=>{
    const [item]=parsePublisherFeed('<rss><channel><item><title>Synthetic</title><link>https://doi.org/10.1234/fixture</link><pubDate>Sat, 10 Oct 2026 12:00:00 GMT</pubDate></item></channel></rss>');
    expect(item).toMatchObject({doi,sources:['rss'],publicationDate:'2026-10-10'});
  });
  it('merges source identifiers across the preprint and journal edition',()=>{
    const arxiv=normalizeArxivEntry({id:'https://arxiv.org/abs/2510.12345v1',title:'Synthetic test article','arxiv:doi':doi})!;
    const graph=normalizeS2Paper({paperId:'s2-fixture',title:'Synthetic test article',externalIds:{DOI:doi}})!;
    const merged=deduplicate([arxiv,crossref,graph]);
    expect(merged).toHaveLength(1);
    expect(merged[0].sources.sort()).toEqual(['arxiv','crossref','semanticscholar']);
    expect(merged[0].semanticScholarId).toBe('s2-fixture');
  });
  it('exposes a bounded preview with provenance and unique identifiers',()=>{
    expect(preview).toHaveLength(120);
    expect(new Set(preview.map(p=>p.id)).size).toBe(preview.length);
    expect(preview.every(p=>p.sources.length && p.title && p.id)).toBe(true);
  });
  it('uses the Unpaywall legal full-text location when available',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({is_oa:true,best_oa_location:{url_for_pdf:'https://example.org/open.pdf'}})));
    try {
      expect(await enrichOpenAccess(crossref,'test@example.org')).toMatchObject({pdfUrl:'https://example.org/open.pdf',openAccess:true,sources:['crossref','unpaywall']});
    } finally {vi.unstubAllGlobals();}
  });
  it('advances provider cursors and respects the per-query bound',async()=>{
    const fetch=vi.fn().mockResolvedValueOnce(Response.json({results:[{title:'Synthetic one',doi}],meta:{next_cursor:'page2'}}))
      .mockResolvedValueOnce(Response.json({results:[{title:'Synthetic two',doi:'10.1234/other'}],meta:{next_cursor:'page3'}}));
    vi.stubGlobal('fetch',fetch);
    try {
      const result=await extraSources()[0].fetchRecent({topics:['terms'],journals:[],maxPerQuery:2,fromDate:'2026-01-01'},console);
      expect(result.papers).toHaveLength(2);
      expect(result.requests).toBe(2);
      expect(String(fetch.mock.calls[1][0])).toContain('cursor=page2');
    } finally {vi.unstubAllGlobals();}
  });
});
describe('worker',()=>{
  it('authenticates database reads and RPCs with a secret apikey and no bearer token',async()=>{
    const fetch=vi.fn().mockImplementation(async()=>Response.json([]));
    vi.stubGlobal('fetch',fetch);
    try {
      await runWorker({SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_synthetic_fixture',SYNC_SOURCES:'crossref'});
      expect(fetch.mock.calls.map(c=>c[0])).toEqual([
        'https://synthetic.supabase.co/rest/v1/refresh_requests?select=id&processed_at=is.null&limit=1',
        'https://synthetic.supabase.co/rest/v1/rpc/discovery_queries?order=kind,query,issn&limit=200&offset=0',
        'https://synthetic.supabase.co/rest/v1/rpc/generate_notifications'
      ]);
      for(const [,options] of fetch.mock.calls) {
        const headers=new Headers(options.headers);
        expect(headers.get('apikey')).toBe('sb_secret_synthetic_fixture');
        expect(headers.has('authorization')).toBe(false);
        expect(headers.get('content-type')).toBe('application/json');
      }
      expect(fetch.mock.calls[0][1]).toMatchObject({method:'GET',body:undefined});
      expect(fetch.mock.calls[1][1]).toMatchObject({method:'POST',body:'{}'});
    } finally {vi.unstubAllGlobals();}
  });
  it('rejects missing secrets and obsolete or public credentials before sending requests',async()=>{
    const fetch=vi.fn();
    vi.stubGlobal('fetch',fetch);
    try {
      await expect(runWorker({SUPABASE_SECRET_KEY:'sb_secret_synthetic_fixture'})).rejects.toThrow('Set SUPABASE_URL and SUPABASE_SECRET_KEY');
      await expect(runWorker({SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'synthetic-legacy-key'})).rejects.toThrow('Set SUPABASE_URL and SUPABASE_SECRET_KEY');
      for(const key of ['','sb_publishable_synthetic_fixture','synthetic-legacy-key']) {
        await expect(runWorker({SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_SECRET_KEY:key})).rejects.toThrow(/SUPABASE_SECRET_KEY/);
      }
      expect(fetch).not.toHaveBeenCalled();
    } finally {vi.unstubAllGlobals();}
  });
  it('consolidates equivalent preferences and overlaps successful windows',()=>{
    expect(consolidate([{kind:'topic',query:'Crop  modelling '},{kind:'topic',query:'crop modelling'}])).toHaveLength(1);
    expect(windowStart(new Date('2026-12-01Z'),'2026-11-25T02:00:00Z',14)).toBe('2026-11-24');
    expect(windowStart(new Date('2026-12-01Z'),null,14)).toBe('2026-11-17');
  });
  it('checkpoints only after canonical rows have been committed',async()=>{
    const api=vi.fn().mockResolvedValueOnce([{run_id:'job',last_success:null}]).mockResolvedValue(null);
    const status=await collect(api,'crossref','private term',2,14,async()=>({papers:[crossref,crossref],requests:1,warnings:[]}));
    expect(status).toBe('ok');
    expect(api.mock.calls.map(c=>c[0])).toEqual(['rpc/claim_ingestion','rpc/ingest_papers','rpc/finish_ingestion']);
    expect(api.mock.calls[0][2].p_query_hash).toHaveLength(64);
    expect(api.mock.calls[2][2]).toMatchObject({p_status:'ok',p_records:1});
  });
  it('isolates provider failure and keeps the failed query eligible for retry',async()=>{
    const api=vi.fn().mockResolvedValueOnce([{run_id:'job',last_success:null}]).mockResolvedValue(null);
    expect(await collect(api,'crossref','term',2,14,async()=>{throw new Error('contains sensitive query');})).toBe('failed');
    expect(api.mock.calls[1][2]).toMatchObject({p_error:'Provider or database operation failed',p_status:'failed'});
    const busy=vi.fn().mockResolvedValue([]);
    const task=vi.fn();
    expect(await collect(busy,'crossref','term',2,14,task)).toBe('skipped');
    expect(task).not.toHaveBeenCalled();
  });
});
