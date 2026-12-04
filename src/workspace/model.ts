import type { Paper } from '../types/paper';

export interface Preferences {
  topics?: string[]; keywords?: string[]; disciplines?: string[]; journals?: string[];
  authors?: string[]; examples?: string[]; excluded?: string[]; types?: string[];
  groups?: string[]; weights?: Record<string, number>; frequency?: string;
  threshold?: number; categories?: string[];
}
export interface Profile { id: string; name: string; preferences: Preferences }
export interface Group {
  id: string; name: string; color?: string; icon?: string; parent_id?: string | null;
  position?: number; archived?: boolean;
}
export interface Entry { notes: string; status: string; favorite: boolean; priority: number; tags: string[]; collections: string[] }
export const blankEntry = (): Entry => ({notes:'',status:'to-read',favorite:false,priority:0,tags:[],collections:[]});
export interface Article extends Paper { score?: number; reasons?: (string | {text:string})[]; saved?: boolean; status?: string }
export interface Filters { journal?: string; author?:string; openAccess?: boolean; type?: string; from?: string; to?: string; minCitations?: number; minRelevance?: number; discipline?: string; saved?: boolean; collection?:string; tags?:string[]; status?:string }
export type Search = {id:string;name:string;query:string;filters:Filters;notify:boolean};
export const views = {
  overview:['Overview','A snapshot of your research workspace.'],
  'for-you':['For you','Papers selected for your research profile.'],
  explore:['Explore','Search the catalogue across sources, fields and journals.'],
  latest:['Latest research','Publications ordered by their reported publication date.'],
  following:['Following','Research from the authors and journals you follow.'],
  'highly-relevant':['Highly relevant','The closest matches to your research interests.'],
  trending:['Trending research','Recent publications ordered by available citation counts.'],
  related:['Related to your library','Discover publications connected to your saved research.'],
  reading:['Continue reading','Pick up the papers you are currently reading.'],
  digest:['Research digest','A reading selection for your current research profile.'],
  library:['My library','Your saved research, notes and reading progress.'],
  collections:['Collections','Organize your research into collections and subcollections.'],
  tags:['Tags','Group papers with your own research vocabulary.'],
  journals:['Journals','Browse publication venues and follow their research.'],
  authors:['Authors','Find researchers and follow their publications.'],
  notifications:['Notifications','Updates for your research profiles.'],
  settings:['Settings','Manage your research interests and account.'],
  admin:['Administration','Review application health and ingestion activity.'],
} as const;
export type View = keyof typeof views;
export const statuses = {'to-read':'To read',reading:'Reading',completed:'Completed',archived:'Archived'};
export const formats = ['BibTeX','RIS','CSV','CSL-JSON','EndNote','APA','Harvard','Vancouver','Chicago','IEEE'];
export function safeLink(raw?:string) {
  try { const url=new URL(raw || ''); return ['http:','https:'].includes(url.protocol) ? url.href : undefined; }
  catch {return undefined;}
}
export function dateLabel(raw?:string) {
  if (!raw || raw.length < 10) return raw ?? '';
  const time=Date.parse(raw.slice(0,10)+'T12:00:00Z');
  return Number.isNaN(time) ? raw : new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(time);
}
export function previewFeed(papers:Paper[],profile:Profile,view:View,query:string,filters:Filters,library:Record<string,Entry>,dismissed:string[]) {
  const prefs=profile.preferences;
  const terms=[...(prefs.topics||[]), ...(prefs.keywords||[]), ...(prefs.disciplines||[])];
  const savedWords=new Set(papers.filter(p=>library[p.id]||prefs.examples?.includes(p.id)||prefs.examples?.includes(p.doi||'')).flatMap(p=>p.title.toLowerCase().match(/[a-z]{5,}/g)||[]));
  const results:Article[]=[];
  for(const paper of papers) {
    const e=library[paper.id];
    const by=paper.authors.map(a=>a.name);
    const text=[paper.title,paper.abstract,paper.journal,paper.doi,...by,...paper.authors.map(a=>a.affiliation),...(paper.keywords||[]),...(paper.fieldsOfStudy||[])].join(' ').toLowerCase();
    const has=(term:string)=>text.includes(term.trim().toLowerCase());
    const contains=(s:string|undefined,v:string)=>Boolean(s?.toLowerCase().includes(v.toLowerCase()));
    if(!['library','reading'].includes(view)&&(dismissed.includes(paper.id)||prefs.excluded?.some(has)))continue;
    if(query && !query.split(/\s+OR\s+/i).some(clause=>(clause.match(/-?"[^"]+"|\S+/g)||[]).filter(t=>t.toUpperCase()!=='AND').every(t=>t.startsWith('-')?!has(t.slice(1).replaceAll('"','')):has(t.replaceAll('"','')))))continue;
    if(view==='library'&&!e || view==='reading'&&e?.status!=='reading')continue;
    if(filters.journal&&!contains(paper.journal,filters.journal)||filters.author&&!by.some(a=>contains(a,filters.author!))||filters.discipline&&!paper.fieldsOfStudy?.some(d=>contains(d,filters.discipline!)))continue;
    if(filters.type&&filters.type!==paper.documentType||filters.openAccess&&!paper.openAccess||filters.saved&&!e||filters.status&&filters.status!==e?.status)continue;
    if(filters.from&&(!paper.publicationDate||paper.publicationDate<filters.from)||filters.to&&(!paper.publicationDate||paper.publicationDate>filters.to)||(filters.minCitations||0)>(paper.citationCount??0))continue;
    if(filters.collection&&!e?.collections.includes(filters.collection)||filters.tags?.some(t=>!e?.tags.includes(t)))continue;
    const matches=terms.filter(has);
    const journal=prefs.journals?.some(j=>j===paper.journal||paper.issn?.includes(j));
    const author=prefs.authors?.some(a=>by.includes(a)||paper.authors.some(b=>b.orcid===a));
    const related=(paper.title.toLowerCase().match(/[a-z]{5,}/g)||[]).some(w=>savedWords.has(w))&&!e;
    if(view==='following'&&!journal&&!author || view==='related'&&!related || view==='trending'&&!paper.citationCount)continue;
    const reasons=[...matches.map(t=>'Matches '+t),...(journal?['From a followed journal']:[]),...(author?['By a followed author']:[]),...(related?['Shares title terms with your library or examples']:[])];
    const score=Math.min(100,matches.length*(prefs.weights?.topics??25)+(journal?(prefs.weights?.journal??25):0)+(author?(prefs.weights?.authors??25):0)+(related?(prefs.weights?.examples??15):0));
    if((view==='highly-relevant'&&score<70)||score<(filters.minRelevance||0))continue;
    results.push({...paper,score,reasons,saved:!!e,status:e?.status});
  }
  return results.sort((a,b)=>(view==='trending'?(b.citationCount??0)-(a.citationCount??0):['for-you','highly-relevant','related','digest'].includes(view)?(b.score??0)-(a.score??0):0)||(b.publicationDate??'').localeCompare(a.publicationDate??'')||a.id.localeCompare(b.id));
}
