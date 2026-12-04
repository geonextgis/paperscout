import {useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react';
import {Icon} from './Icon';
import {formats,statuses,type Filters,type Group,type Profile,type Preferences,type Article,type Entry} from './model';
export function Modal({title,children,onClose,wide=false}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current!;dialog.showModal();return ()=>dialog.close();},[]);
 return <dialog className={'ws-dialog'+(wide?' wide':'')} ref={ref} onCancel={onClose} onClick={e=>{if(e.target===ref.current)onClose();}} aria-label={title}><div className="ws-dialog-inner"><header><h2>{title}</h2><button className="ws-icon" aria-label="Close dialog" onClick={onClose}><Icon name="x"/></button></header>{children}</div></dialog>;
}
export function ProfileForm({profile,onSave}:{profile?:Profile;onSave:(name:string,p:Preferences)=>Promise<void>}) {
 const [busy,setBusy]=useState(false);
 const [err,setErr]=useState('');
 const p=profile?.preferences||{};
 const lists=[['topics','Research topics'],['disciplines','Disciplines'],['keywords','Keywords'],['journals','Followed journals or ISSNs'],['authors','Followed authors or ORCIDs'],['groups','Research groups'],['examples','Example paper IDs or DOIs'],['excluded','Excluded keywords'],['types','Preferred publication types']] as const;
 async function submit(e:FormEvent<HTMLFormElement>) {
   e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setErr('');
   const next={...p};
   for(const [key] of lists)next[key]=String(f.get(key)||'').split(',').map(s=>s.trim()).filter(Boolean);
   next.frequency=String(f.get('frequency'));next.threshold=Number(f.get('threshold'));next.categories=f.getAll('category').map(String);
   next.weights=Object.fromEntries(['topics','journal','authors','examples','recency','citations'].map(key=>[key,Number(f.get('weight-'+key))]));
   try {await onSave(String(f.get('name')).trim(),next);}catch(error){setErr(String(error));}finally{setBusy(false);}
 }
 return <form className="ws-form" onSubmit={submit}><label>Profile name<input name="name" required maxLength={100} defaultValue={profile?.name} placeholder="e.g. Landscape ecology"/></label><p className="ws-help">Separate multiple interests with commas. You can edit these at any time.</p>{lists.map(([k,label])=><label key={k}>{label}<input name={k} defaultValue={(p[k]||[]).join(', ')} maxLength={3000}/></label>)}<details><summary>Recommendation weights</summary><div className="ws-form-grid">{Object.entries({topics:40,examples:25,journal:12,authors:8,recency:10,citations:5}).map(([k,v])=><label key={k}>{k}<input name={'weight-'+k} type="number" min="0" max="100" defaultValue={p.weights?.[k]??v}/></label>)}</div></details><div className="ws-form-grid"><label>Digest frequency<select name="frequency" defaultValue={p.frequency||'weekly'}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="off">Off</option></select></label><label>Minimum relevance<input type="number" name="threshold" defaultValue={p.threshold??65} min="0" max="100"/></label></div><fieldset><legend>Notification categories</legend>{['topic','journal','author','highly-relevant'].map(k=><label className="ws-inline" key={k}><input type="checkbox" name="category" value={k} defaultChecked={(p.categories||['topic','journal','author','highly-relevant']).includes(k)}/>{k}</label>)}</fieldset>{err&&<p role="alert">{err}</p>}<button className="ws-primary" disabled={busy}>Save profile</button></form>
}
export function FiltersForm({filters,onSave,tags}:{filters:Filters;onSave:(f:Filters)=>void;tags:Group[]}) {
 function submit(e:FormEvent<HTMLFormElement>) {
   e.preventDefault();const data=new FormData(e.currentTarget);const f:Filters={};
   for(const k of ['journal','author','from','to','discipline','type','status'] as const)if(data.get(k))f[k]=String(data.get(k)).trim();
   for(const k of ['minCitations','minRelevance'] as const)if(Number(data.get(k)))f[k]=Number(data.get(k));
   if(data.has('openAccess'))f.openAccess=true;if(data.has('saved'))f.saved=true;
   if(data.getAll('tags').length)f.tags=data.getAll('tags').map(String);
   if(filters.collection)f.collection=filters.collection;
   onSave(f);
 }
 return <form className="ws-form" onSubmit={submit}><div className="ws-form-grid">{(['from','to'] as const).map(k=><label key={k}>Published {k}<input type="date" name={k} defaultValue={filters[k]}/></label>)}</div>{(['journal','author','discipline'] as const).map(k=><label key={k}>{k}<input name={k} defaultValue={filters[k]}/></label>)}<div className="ws-form-grid"><label>Publication type<select name="type" defaultValue={filters.type}><option value="">All types</option>{['article','review','preprint','conference','book-chapter','dataset','editorial','book','other'].map(s=><option key={s}>{s}</option>)}</select></label><label>Reading status<select name="status" defaultValue={filters.status}><option value="">Any status</option>{Object.entries(statuses).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></label></div><div className="ws-form-grid"><label>Minimum citations<input type="number" min="0" name="minCitations" defaultValue={filters.minCitations}/></label><label>Minimum relevance<input type="number" min="0" max="100" name="minRelevance" defaultValue={filters.minRelevance}/></label></div><label className="ws-inline"><input type="checkbox" name="openAccess" defaultChecked={filters.openAccess}/>Open access only</label><label className="ws-inline"><input type="checkbox" name="saved" defaultChecked={filters.saved}/>Saved papers only</label>{tags.length>0&&<fieldset><legend>Match all tags</legend>{tags.map(t=><label key={t.id} className="ws-inline"><input type="checkbox" name="tags" value={t.id} defaultChecked={filters.tags?.includes(t.id)}/>{t.name}</label>)}</fieldset>}<div className="ws-actions"><button type="button" onClick={()=>onSave({})}>Clear filters</button><button className="ws-primary">Apply filters</button></div></form>
}
export function GroupForm({kind,item,groups,onSave,onDelete}:{kind:'collections'|'tags';item?:Group;groups:Group[];onSave:(r:Partial<Group>)=>Promise<void>;onDelete?:()=>Promise<void>}) {
 const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);
 const result:Partial<Group>={name:String(f.get('name')||'').trim(),color:String(f.get('color'))};
 if(kind==='collections'){result.parent_id=String(f.get('parent_id')||'')||null;result.position=Number(f.get('position'));result.archived=f.has('archived');result.icon=String(f.get('icon'));}
 setBusy(true);try{await onSave(result);}catch(e){setError(String(e));}finally{setBusy(false);}}
 return <form className="ws-form" onSubmit={submit}><label>Name<input name="name" defaultValue={item?.name} required maxLength={120}/></label><label>Colour<input name="color" type="color" defaultValue={item?.color||'#38654d'}/></label>{kind==='collections'&&<><label>Parent collection<select name="parent_id" defaultValue={item?.parent_id||''}><option value="">Top level</option>{groups.filter(g=>g.id!==item?.id).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label><div className="ws-form-grid"><label>Icon<select name="icon" defaultValue={item?.icon||'folder'}>{['folder','book','bookmark','tag'].map(k=><option key={k}>{k}</option>)}</select></label><label>Display order<input name="position" type="number" min="0" defaultValue={item?.position??0}/></label></div><label className="ws-inline"><input name="archived" type="checkbox" defaultChecked={item?.archived}/>Archive collection</label></>}{error&&<p role="alert">{error}</p>}<div className="ws-actions">{onDelete&&<button type="button" disabled={busy} onClick={async()=>{if(confirm('Delete this '+(kind==='tags'?'tag':'collection')+'? Saved papers stay in your library.')){setBusy(true);try{await onDelete();}catch(e){setError(String(e));}finally{setBusy(false);}}}}>Delete</button>}<button className="ws-primary" disabled={busy}>Save {kind==='tags'?'tag':'collection'}</button></div></form>
}
export function LibraryEditor({entry,groups,tags,onSave}:{entry:Entry;groups:Group[];tags:Group[];onSave:(e:Entry)=>Promise<void>}) {
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);const f=new FormData(e.currentTarget);try{await onSave({notes:String(f.get('notes')),priority:Number(f.get('priority')),favorite:f.has('favorite'),status:String(f.get('status')),tags:f.getAll('tags').map(String),collections:f.getAll('collections').map(String)});}catch(e){setError(String(e));}finally{setBusy(false);}}
 return <form className="ws-form" onSubmit={submit}><div className="ws-form-grid"><label>Reading status<select name="status" defaultValue={entry.status}>{Object.entries(statuses).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></label><label>Priority<select name="priority" defaultValue={entry.priority}>{['None','Low','Medium','High'].map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label></div><label className="ws-inline"><input type="checkbox" name="favorite" defaultChecked={entry.favorite}/>Favourite paper</label>{([['collections',groups],['tags',tags]] as const).map(([k,all])=>all.length>0&&<fieldset key={k}><legend>{k}</legend>{all.filter(g=>!g.archived||entry[k].includes(g.id)).map(g=><label className="ws-inline" key={g.id}><input type="checkbox" name={k} value={g.id} defaultChecked={entry[k].includes(g.id)}/>{g.name}</label>)}</fieldset>)}<label>Private research notes<textarea rows={4} maxLength={20000} name="notes" defaultValue={entry.notes} placeholder="Add a note about this paper…"/></label>{error&&<p role="alert">{error}</p>}<button className="ws-primary" disabled={busy}>Save library details</button></form>
}
export function PaperCard({paper,onOpen,onSave,selecting,selected,onSelect}:{paper:Article;onOpen:()=>void;onSave:()=>void;selecting:boolean;selected:boolean;onSelect:()=>void}) {
 const authors=paper.authors.slice(0,3).map(a=>a.name).join(', ');
 return <article className={'ws-paper'+(selected?' selected':'')}>
 <div className="ws-paper-top"><span className="ws-venue">{paper.journal||paper.sources.join(' · ')}</span>
 <div>{selecting?<input type="checkbox" checked={selected} onChange={onSelect} aria-label={'Select '+paper.title}/>:<button className={'ws-icon bookmark'+(paper.saved?' saved':'')} aria-pressed={!!paper.saved} aria-label={(paper.saved?'Remove from library: ':'Save paper: ')+paper.title} title={paper.saved?'Remove from library':'Save paper'} onClick={onSave}><Icon name="bookmark"/></button>}</div></div>
 <h2><button onClick={onOpen}>{paper.title}</button></h2>
 <p className="ws-byline">{[authors+(paper.authors.length>3?' et al.':''),paper.publicationDate].filter(Boolean).join(' · ')}</p>
 {paper.abstract&&<p className="ws-excerpt">{paper.abstract}</p>}
 <div className="ws-metadata">{(paper.score||0)>0&&<span className="ws-match">{paper.score}% match</span>}{paper.documentType&&<span>{paper.documentType}</span>}{paper.openAccess&&<span>Open access</span>}{paper.citationCount!=null&&<span>{paper.citationCount} citations</span>}{paper.fieldsOfStudy?.[0]&&<span>{paper.fieldsOfStudy[0]}</span>}</div>
 </article>
}
export function ExportSelect({onExport}:{onExport:(f:string)=>void}){return <select aria-label="Export citations" value="" onChange={e=>onExport(e.target.value)}><option value="" disabled>Export citations</option>{formats.map(f=><option key={f} value={f.toLowerCase()}>{f}</option>)}</select>}
