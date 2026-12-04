import type { Author, Paper } from './types/paper';
import { uniquePapers } from './export/bibtex';
import { downloadText, exportPapers, EXPORT_FORMATS, type ExportFormat } from './export';

const types: Record<string,string> = {article:'article-journal',review:'article-journal',conference:'paper-conference',book:'book','book-chapter':'chapter',dataset:'dataset',preprint:'manuscript',editorial:'article-journal'};
export function csl(p:Paper) {
  const date = p.publicationDate || p.year?.toString();
  return {id:p.id,type:types[p.documentType||'article']||'document',title:p.title,
    author:p.authors.map(a=>a.family?{family:a.family,given:a.given}:{literal:a.name}),
    issued:date?{'date-parts':[date.split('-').map(Number)]}:undefined,
    'container-title':p.journal,volume:p.volume,issue:p.issue,page:p.pages,DOI:p.doi,URL:p.url,
    publisher:p.publisher,ISSN:p.issn,abstract:p.abstract,keyword:p.keywords?.join(', ')};
}
function initials(a:Author,dotted:boolean) {
  return a.given?.split(/[\s-]+/).filter(Boolean).map(s=>s[0]+(dotted?'.':'')).join(dotted?' ':'') || '';
}
function list(values:string[],and:string) {
  return values.length>1 ? values.slice(0,-1).join(', ')+(values.length>2?', ':' ')+and+' '+values.at(-1) : values[0]||'';
}
const join = (...parts:(string|undefined)[]) => parts.filter(Boolean).join(' ').replace(/\.\./g,'.').trim();
export function citation(p:Paper,style='apa',index=1):string {
  const y=p.year?.toString()||p.publicationDate?.slice(0,4)||'n.d.';
  const location=[p.volume && p.volume+(p.issue?'('+p.issue+')':''),p.pages].filter(Boolean).join(', ');
  const doi=p.doi?'https://doi.org/'+p.doi:p.url;
  const by=p.authors.map(a=>a.family?join(a.family+(a.given?',':''),initials(a,true)):a.name);
  const title=p.title.replace(/\.$/,'');
  switch(style.toLowerCase()){
    case 'vancouver': {
      const authors=p.authors.slice(0,6).map(a=>a.family?join(a.family,initials(a,false)):a.name).join(', ')+(p.authors.length>6?', et al':'');
      return join(authors&&authors+'.',title+'.',p.journal&&p.journal+'.',y+(p.volume?';'+p.volume:'')+(p.issue?'('+p.issue+')':'')+(p.pages?':'+p.pages:'')+'.',p.doi&&'doi: '+p.doi+'.');
    }
    case 'ieee': return join('['+index+']', list(p.authors.map(a=>a.family?join(initials(a,true),a.family):a.name),'and'), '“'+title+',”', [p.journal,p.volume&&'vol. '+p.volume,p.issue&&'no. '+p.issue,p.pages&&'pp. '+p.pages,y].filter(Boolean).join(', ')+'.',p.doi&&'doi: '+p.doi+'.');
    case 'chicago': return join(list(p.authors.map((a,i)=>i===0&&a.family?[a.family,a.given].filter(Boolean).join(', '):a.name),'and'),y+'.','“'+title+'.”',p.journal,location&&location+'.',doi);
    case 'harvard': return join(list(by,'and'),'('+y+')','‘'+title+'’,', [p.journal,location].filter(Boolean).join(', ')+'.',doi);
    default: return join(list(by.length>20?[...by.slice(0,19),'…',by[by.length-1]]:by,'&'),'('+y+').',title+'.',[p.journal,location].filter(Boolean).join(', ')+'.',doi);
  }
}
function endnote(p:Paper) {
  const fields: [string,unknown][]=[['0',p.documentType==='book'?'Book':p.documentType==='conference'?'Conference Paper':'Journal Article'],...p.authors.map(a=>['A',a.name] as [string,string]),['T',p.title],['J',p.journal],['D',p.year],['V',p.volume],['N',p.issue],['P',p.pages],['R',p.doi],['U',p.url],['X',p.abstract]];
  return fields.filter(([,v])=>v!==undefined&&v!=='').map(([key,v])=>'%'+key+' '+String(v).replace(/\s+/g,' ')).join('\n');
}
export function serializePapers(input:Paper[],format:string) {
  const papers=uniquePapers(input), kind=format.toLowerCase();
  if(Object.hasOwn(EXPORT_FORMATS,kind)){
    const f=kind as ExportFormat;
    return {...EXPORT_FORMATS[f],content:exportPapers(papers,f)};
  }
  if(['csl','csl-json','json'].includes(kind))return {extension:'json',mime:'application/json',content:JSON.stringify(papers.map(csl),null,2)};
  if(kind==='endnote')return {extension:'enw',mime:'text/plain',content:papers.map(endnote).join('\n\n')};
  if(!['apa','harvard','vancouver','chicago','ieee'].includes(kind))throw Error('Unknown citation format');
  return {extension:'txt',mime:'text/plain',content:papers.map((p,i)=>citation(p,kind,i+1)).join('\n\n')};
}
export function downloadPapers(papers:Paper[],format:string) {
  const {content,mime,extension}=serializePapers(papers,format);
  downloadText(content,'paperscout.'+extension,mime);
}

