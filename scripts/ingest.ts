import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { CrossrefSource } from '../src/services/sources/crossref';
import { ArxivSource } from '../src/services/sources/arxiv';
import { SemanticScholarSource } from '../src/services/sources/semanticScholar';
import { extraSources,enrichOpenAccess,readPublisherFeed } from '../src/services/sources/additional';
import { HttpError } from '../src/services/http';
import type { Paper } from '../src/types/paper';
import type { Logger, FetchResult } from '../src/services/sources/types';
import { deduplicate } from '../src/utils/deduplicate';

interface Interest {kind:string; query:string; issn?:string|null}
type Api = <T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Discovery = ()=>Promise<FetchResult>;
export function consolidate(rows:Interest[]):Interest[] {
  const unique=new Map<string,Interest>();
  for (const row of rows) {
    if(typeof row.query!=='string') continue;
    const query=row.query.trim().replace(/\s+/g,' ');
    if(!query || !['topic','author','journal'].includes(row.kind)) continue;
    const issn=row.issn?.match(/^\d{4}-?\d{3}[\dX]$/i)?.[0].toUpperCase();
    const key=row.kind+':'+(issn ?? query.toLowerCase());
    unique.set(key,{kind:row.kind,query,issn});
  }
  return [...unique.values()];
}
function rest(base:string,key:string):Api {
  const url = new URL(base);
  if (url.protocol!=='https:' && !['localhost','127.0.0.1','[::1]'].includes(url.hostname)) throw new Error('Remote Supabase connections require HTTPS');
  return async <T>(path:string,method='GET',body?:unknown)=>{
    const response=await fetch(url.origin+'/rest/v1/'+path,{method,signal:AbortSignal.timeout(60000),
      // Secret API keys are opaque, not JWT bearer tokens.
      headers:{apikey:key,'Content-Type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body)});
    if(!response.ok) throw new Error('Database request failed ('+response.status+') for '+path.split('?')[0]);
    const data=await response.text();
    return data ? JSON.parse(data) as T : undefined as T;
  };
}
const quiet:Logger={info(){},warn(){},error(){}};
function positiveInt(value:string|undefined,fallback:number,min:number,max:number) {
  const n=Number(value??fallback);
  if (!Number.isInteger(n) || n<min || n>max) throw new Error('Invalid numeric worker configuration');
  return n;
}
export function windowStart(now:Date,lastSuccess:string|null,initialDays:number):string {
  // Overlap rescans yesterday to handle provider indexing lag and partial dates.
  const baseline=lastSuccess?Date.parse(lastSuccess)-86400000:now.getTime()-initialDays*86400000;
  return new Date(baseline).toISOString().slice(0,10);
}
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
async function collectProfileQueries(api:Api) {
  const all:Interest[]=[];
  for(let offset=0;;) {
    const page=await api<Interest[]>('rpc/discovery_queries?order=kind,query,issn&limit=200&offset='+offset,'POST',{});
    all.push(...page);
    if(page.length<200) return consolidate(all);
    offset+=page.length;
  }
}
interface Lease {run_id:string; last_success:string|null}
export async function collect(api:Api, source:string, query:string, interval:number, initialDays:number,
  discover:(from:string)=>ReturnType<Discovery>, enrich?:(item:Paper)=>Promise<Paper>) {
  const leases=await api<Lease[]>('rpc/claim_ingestion','POST',{p_source:source,p_query_hash:hash(query),p_interval_hours:interval});
  const lease=leases[0];
  if(!lease) return 'skipped';
  let status='ok',records=0,requests=0,detail:string|null=null;
  try {
    const result=await discover(windowStart(new Date(),lease.last_success,initialDays));
    requests=result.requests;
    const papers=deduplicate(result.papers);
    if(result.warnings.length) {
      status=papers.length?'partial':'failed';
      detail='Provider reported '+result.warnings.length+' query failure(s)';
    }
    let missingOA=0;
    for(let i=0;i<papers.length;i+=40) {
      const batch=papers.slice(i,i+40);
      if(enrich) for(let j=0;j<batch.length;j++) {
        const item=batch[j];
        if(!item.doi || item.pdfUrl) continue;
        try {batch[j]=await enrich(item);} catch {missingOA++;}
      }
      await api('rpc/ingest_papers','POST',{p_records:batch});
      records+=batch.length;
    }
    if(missingOA) detail=(detail?detail+'. ':'')+'Open-access lookup unavailable for '+missingOA+' records';
  } catch(error) {
    status='failed';
    detail=error instanceof HttpError ? 'Provider HTTP '+error.status : 'Provider or database operation failed';
  }
  await api('rpc/finish_ingestion','POST',{p_run:lease.run_id,p_status:status,p_requests:requests,p_records:records,p_error:detail});
  console.info(source+': '+status+' ('+records+' records)');
  return status;
}
export async function runWorker(env:NodeJS.ProcessEnv=process.env) {
  if(!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY');
  if(!env.SUPABASE_SECRET_KEY.startsWith('sb_secret_')) throw new Error('SUPABASE_SECRET_KEY must be a Supabase secret API key (sb_secret_...)');
  const api=rest(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY);
  const started=new Date().toISOString();
  const refresh=await api<{id:string}[]>('refresh_requests?select=id&processed_at=is.null&limit=1');
  const frequency=refresh.length || process.argv.includes('--refresh') ? 0 : positiveInt(env.SYNC_INTERVAL_HOURS,24,1,720);
  const days=positiveInt(env.SYNC_LOOKBACK_DAYS,14,1,365);
  const limit=positiveInt(env.SYNC_QUERY_LIMIT,40,1,500);
  const budgets={unpaywall:positiveInt(env.UNPAYWALL_LIMIT,20,0,500)};
  const email=env.CROSSREF_MAILTO;
  const sources=[new CrossrefSource({mailto:email}),new SemanticScholarSource({apiKey:env.SEMANTIC_SCHOLAR_API_KEY}),
    new ArxivSource(),...extraSources(email,env.OPENALEX_API_KEY)];
  const enabled=env.SYNC_SOURCES?.split(',').map(s=>s.trim()).filter(Boolean);
  if(enabled?.some(s=>s!=='rss' && !sources.some(p=>p.id===s))) throw new Error('Unknown SYNC_SOURCES entry');
  const queries=await collectProfileQueries(api);
  let failed=0,succeeded=0,skipped=0;
  const count=(status:string)=>{if(status==='ok') succeeded++; else if(status==='skipped') skipped++; else failed++;};
  for(const source of sources) {
    if(enabled && !enabled.includes(source.id)) continue;
    // With free-text providers, the same search term only needs one query even when
    // it occurs as a topic and a following preference in different profiles.
    const scheduled=new Set<string>();
    for(const q of queries) {
      const isIssn=source.id==='crossref' && q.kind==='journal' && !!q.issn;
      const key=isIssn?'issn:'+q.issn:'text:'+q.query.toLowerCase();
      if(scheduled.has(key)) continue;
      scheduled.add(key);
      const status=await collect(api,source.id,key,frequency,days,fromDate=>source.fetchRecent({
        fromDate,maxPerQuery:limit,topics:isIssn?[]:[q.query],journals:isIssn?[{name:q.query,issn:[q.issn!]}]:[]},quiet),
        env.UNPAYWALL_EMAIL ? async item=>{
          if(budgets.unpaywall<=0) return item;
          budgets.unpaywall--;return enrichOpenAccess(item,env.UNPAYWALL_EMAIL!);
        }:undefined);
      count(status);
    }
  }
  if(!enabled || enabled.includes('rss')) for(const feed of new Set(env.PUBLISHER_RSS_URLS?.split(',').map(s=>s.trim()).filter(Boolean))) {
    count(await collect(api,'rss',feed,frequency,days,async since=>{
      const papers=(await readPublisherFeed(feed)).filter(p=>!p.publicationDate || p.publicationDate>=since).slice(0,limit);
      return {papers,requests:1,warnings:[]};
    }));
  }
  await api('rpc/generate_notifications','POST',{});
  if(refresh.length && !failed && (!skipped || succeeded)) await api('refresh_requests?processed_at=is.null&created_at=lte.'+encodeURIComponent(started),'PATCH',{processed_at:new Date().toISOString()});
  if(failed) throw new Error(failed+' source queries incomplete; checkpoints retained for retry');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  runWorker().catch(error=>{console.error(error.message);process.exitCode=1;});
