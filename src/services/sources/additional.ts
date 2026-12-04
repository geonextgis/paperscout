import { XMLParser } from 'fast-xml-parser';
import type { Paper, SourceId } from '../../types/paper';
import { cleanAbstract, cleanDoi, cleanText, makePaperId, parseAuthorName } from '../../utils/normalize';
import { getJson, getText, RateLimiter } from '../http';
import type { FetchRequest, FetchResult, Logger, PaperSource } from './types';

type Raw = Record<string, unknown>;
const record = (value: unknown): Raw => value && typeof value === 'object' && !Array.isArray(value) ? value as Raw : {};
const rows = (value: unknown): Raw[] => Array.isArray(value) ? value.map(record) : [];
const text = (value: unknown): string | undefined => typeof value === 'string' ? cleanText(value) || undefined : undefined;
const names = (value: unknown, key: string): string[] => rows(value).flatMap(row => text(row[key]) ?? []);
const list = (value: unknown): string[] => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
const number = (value: unknown): number | undefined => value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : undefined;
function link(value: unknown): string | undefined {
  return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : undefined;
}
function paper(source: SourceId, rawTitle: unknown, rawDoi: unknown, date: unknown, fields: Partial<Paper>): Paper | undefined {
  const title = text(rawTitle);
  const publicationDate = text(date);
  if (!title) return;
  const doi = cleanDoi(text(rawDoi));
  const result: Paper = {id: '', title, doi, authors: [], publicationDate,
    year: publicationDate ? number(publicationDate.slice(0, 4)) : undefined,
    sources: [source], ...fields};
  result.id = makePaperId(result);
  return result;
}

export function normalizeOpenAlex(row: Raw) {
  const location = record(row.primary_location);
  const journal = record(location.source);
  const wordPositions: [number, string][] = [];
  for (const [word, positions] of Object.entries(record(row.abstract_inverted_index))) {
    if (Array.isArray(positions)) for (const index of positions) if (Number.isSafeInteger(index)) wordPositions.push([index, word]);
  }
  return paper('openalex', row.title, row.doi, row.publication_date, {
    authors: rows(row.authorships).flatMap(a => {
      const author = record(a.author);
      const name = text(author.display_name);
      return name ? [{name, orcid: text(author.orcid)?.replace('https://orcid.org/', ''), affiliation: names(a.institutions, 'display_name').join(', ') || undefined}] : [];
    }),
    journal: text(journal.display_name), issn: list(journal.issn),
    abstract: wordPositions.length ? cleanAbstract(wordPositions.sort((a,b) => a[0]-b[0]).map(x => x[1]).join(' ')) : undefined,
    openAccess: typeof record(row.open_access).is_oa === 'boolean' ? record(row.open_access).is_oa as boolean : undefined,
    pdfUrl: link(record(row.best_oa_location).pdf_url), url: link(location.landing_page_url) ?? link(row.doi) ?? link(row.id),
    references: list(row.referenced_works), citationCount: number(row.cited_by_count),
    fieldsOfStudy: names(row.topics, 'display_name'), keywords: names(row.keywords, 'display_name'),
    documentType: row.type === 'article' || row.type === 'preprint' || row.type === 'review' || row.type === 'dataset' ? row.type : 'other',
    isRetracted: typeof row.is_retracted === 'boolean' ? row.is_retracted : undefined,
    identifiers: typeof row.id === 'string' ? {openalex: row.id} : undefined
  });
}

export function normalizeDataCite(row: Raw) {
  const a = record(row.attributes);
  const type = text(record(a.types).resourceTypeGeneral);
  return paper('datacite', names(a.titles, 'title')[0], a.doi, text(a.published) ?? (a.publicationYear ? String(a.publicationYear) : undefined), {
    authors: rows(a.creators).flatMap(c => {
      const name = text(c.name);
      const orcid = rows(c.nameIdentifiers).find(x => x.nameIdentifierScheme === 'ORCID');
      return name ? [{ ...parseAuthorName(name), affiliation: names(c.affiliation,'name').join(', ') || undefined, orcid:text(orcid?.nameIdentifier)?.replace('https://orcid.org/','') }] : [];
    }),
    publisher: text(a.publisher) ?? text(record(a.publisher).name), url: link(a.url),
    keywords: names(a.subjects,'subject'), abstract: cleanAbstract(text(rows(a.descriptions).find(d => d.descriptionType === 'Abstract')?.description)),
    documentType: type === 'Dataset' ? 'dataset' : type === 'JournalArticle' ? 'article' : type === 'Preprint' ? 'preprint' : 'other',
    references: rows(a.relatedIdentifiers).filter(r => ['References','Cites'].includes(String(r.relationType))).flatMap(r => text(r.relatedIdentifier) ?? [])
  });
}

export function normalizeEuropePmc(row: Raw) {
  const journalInfo = record(row.journalInfo);
  const journal = record(journalInfo.journal);
  const pubmedId = text(row.pmid) ?? (row.source === 'MED' ? text(row.id) : undefined);
  const pmcId = text(row.pmcid);
  const paperUrl = row.source && row.id ? 'https://europepmc.org/article/' + encodeURIComponent(String(row.source)) + '/' + encodeURIComponent(String(row.id)) : undefined;
  const type = list(record(row.pubTypeList).pubType).map(x => x.toLowerCase());
  return paper('europepmc', row.title, row.doi, row.firstPublicationDate ?? row.pubYear, {
    authors: rows(record(row.authorList).author).flatMap(a => {
      const name = text(a.fullName) ?? text(a.collectiveName);
      const aff = names(record(a.authorAffiliationDetailsList).authorAffiliation, 'affiliation').join(', ');
      return name ? [{name, given:text(a.firstName),family:text(a.lastName),affiliation:aff || undefined,orcid:text(record(a.authorId).value)}] : [];
    }),
    journal: text(journal.title) ?? text(row.journalTitle), issn: [text(journal.issn),text(journal.essn)].filter((v):v is string=>!!v),
    abstract: cleanAbstract(text(row.abstractText)), citationCount: number(row.citedByCount),
    keywords: list(record(row.keywordList).keyword), identifiers:{...(pubmedId && {pmid:pubmedId}),...(pmcId && {pmcid:pmcId})},
    sources: pubmedId ? ['europepmc','pubmed'] : ['europepmc'],
    documentType:type.includes('review')?'review':type.includes('journal article')?'article':'other',
    isRetracted: type.includes('retracted publication') || undefined,
    url: paperUrl, openAccess:row.isOpenAccess === 'Y' ? true : row.isOpenAccess === 'N' ? false : undefined,
    pdfUrl:link(rows(record(row.fullTextUrlList).fullTextUrl).find(x => x.documentStyle==='pdf' && x.availabilityCode==='OA')?.url)
  });
}

interface Page { records: Raw[]; next?: string; }
type FetchPage = (term:string, since:string, cursor:string, size:number) => Promise<Page>;
class PagedSource implements PaperSource {
  constructor(readonly id: SourceId, private fetchPage:FetchPage, private normalize:(raw:Raw)=>Paper|undefined) {}
  isConfigured() {return true;}
  async fetchRecent(req:FetchRequest, _log:Logger):Promise<FetchResult> {
    const papers:Paper[]=[];
    const warnings:string[]=[];
    let requests=0;
    for (const term of req.topics) {
      let cursor='*';
      const seen = new Set<string>();
      let fetched=0;
      try {
        while (cursor && !seen.has(cursor) && fetched < req.maxPerQuery) {
          seen.add(cursor); requests++;
          const page = await this.fetchPage(term,req.fromDate,cursor,Math.min(50,req.maxPerQuery-fetched));
          for (const row of page.records) {
            const item=this.normalize(row);
            if (item && (!item.publicationDate || item.publicationDate >= req.fromDate)) papers.push(item);
          }
          fetched+=page.records.length;
          cursor=page.records.length ? page.next ?? '' : '';
        }
      } catch {warnings.push(this.id+' request failed');}
    }
    return { papers, requests, warnings };
  }
}
export function extraSources(email?:string, key?:string): PaperSource[] {
  const openAlex=new RateLimiter(500), dataCite=new RateLimiter(500), pmc=new RateLimiter(500);
  const headers={'User-Agent':'PaperScout/2.0'+(email ? ' (mailto:'+email+')' : '')};
  return [
    new PagedSource('openalex', async (term,since,cursor,size) => {
      const qs=new URLSearchParams({search:term, filter:'from_publication_date:'+since, cursor, per_page:String(size), sort:'publication_date:desc'});
      if(key) qs.set('api_key',key);
      const page=await getJson<Raw>('https://api.openalex.org/works?'+qs,{limiter:openAlex,headers});
      return {records:rows(page.results),next:text(record(page.meta).next_cursor)};
    },normalizeOpenAlex),
    new PagedSource('datacite', async (term,since,cursor,size) => {
      const query=JSON.stringify(term)+' AND published:['+since+' TO *]';
      const qs=new URLSearchParams({query, 'page[number]':cursor==='*'?'1':cursor,'page[size]':String(size),sort:'-published'});
      const page=await getJson<Raw>('https://api.datacite.org/dois?'+qs,{limiter:dataCite,headers});
      return {records:rows(page.data),next:record(page.links).next ? String(Number(qs.get('page[number]'))+1) : undefined};
    },normalizeDataCite),
    new PagedSource('europepmc', async (term,since,cursor,size) => {
      const qs=new URLSearchParams({query:JSON.stringify(term)+' AND FIRST_PDATE:['+since+' TO 3000-01-01]', format:'json',resultType:'core',cursorMark:cursor,pageSize:String(size)});
      const page=await getJson<Raw>('https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+qs,{limiter:pmc,headers});
      return {records:rows(record(page.resultList).result),next:text(page.nextCursorMark)};
    },normalizeEuropePmc)
  ];
}

const unpaywallLimiter = new RateLimiter(200);
export async function enrichOpenAccess(item:Paper,email:string): Promise<Paper> {
  if(!item.doi || item.pdfUrl) return item;
  const raw=await getJson<Raw>('https://api.unpaywall.org/v2/'+encodeURIComponent(item.doi)+'?'+new URLSearchParams({email}),{limiter:unpaywallLimiter});
  const oa=record(raw.best_oa_location);
  return {...item, sources:[...new Set<SourceId>([...item.sources,'unpaywall'])],
    openAccess:item.openAccess === true || raw.is_oa === true ? true : raw.is_oa === false ? false : item.openAccess,
    pdfUrl:link(oa.url_for_pdf) ?? item.pdfUrl};
}

const rssParser = new XMLParser({ignoreAttributes:false,parseTagValue:false,isArray:name=>name==='item'||name==='entry',processEntities:false});
export function parsePublisherFeed(xml:string):Paper[] {
  const root=rssParser.parse(xml);
  const items=rows(root.rss?.channel?.item ?? root.feed?.entry ?? root['rdf:RDF']?.item);
  return items.flatMap(item=>{
    const url=link(item.link) ?? link(record(item.link)['@_href']) ?? link(rows(item.link).find(x => x['@_rel']==='alternate')?.['@_href']);
    const doi=text(item['prism:doi']) ?? url?.match(/10\.\d{4,9}\/[^?#]+/i)?.[0];
    const dt=text(item['dc:date'] ?? item.pubDate ?? item.published);
    const date=dt && Number.isFinite(Date.parse(dt)) ? new Date(dt).toISOString().slice(0,10) : undefined;
    const author=text(item['dc:creator']) ?? text(record(item.author).name);
    const result=paper('rss',item.title,doi,date,{url,authors:author?[{name:author}]:[],journal:text(item['prism:publicationName'])});
    return result ? [result] : [];
  });
}
export async function readPublisherFeed(url:string) {
  if(new URL(url).protocol!=='https:') throw new Error('Publisher feed must use HTTPS');
  return parsePublisherFeed(await getText(url,{timeoutMs:15000}));
}
