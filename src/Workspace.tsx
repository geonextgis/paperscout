import {useEffect,useMemo,useRef,useState} from 'react';
import {rest,type Session} from './backend';
import {citation,downloadPapers} from './citations';
import {SOURCE_LABELS,type Paper} from './types/paper';
import {Icon} from './workspace/Icon';
import {Modal,FiltersForm,GroupForm,LibraryEditor,PaperCard,ProfileForm,ExportSelect} from './workspace/forms';
import {blankEntry,dateLabel,previewFeed,safeLink,views,type View,type Article,type Entry,type Profile,type Group,type Filters,type Search,type Preferences} from './workspace/model';
import {getEntry,initialWorkspace,mutate,rpc,storeEntry,where} from './workspace/store';
import './workspace.css';

type Props={session:Session|null;onSignOut:()=>void};
type Notice={id:string;paper_id:string;title:string;created_at:string;read:boolean};
type Entity={id:string;name:string;identifier?:string;paper_count:number};
type Dialog='newProfile'|'profile'|'filters'|'group'|'search'|'palette'|'bulk'|null;
type Page={papers:Article[];next_cursor:unknown};
const pageSize=15;
const guest:Profile={id:'preview',name:'Research preview',preferences:{}};
const navGroups:[string,[View,string][]][]=[
 ['Discover',[['overview','home'],['for-you','feed'],['explore','search'],['latest','clock'],['following','follow']]],
 ['Library',[['library','bookmark'],['reading','book'],['collections','folder'],['tags','tag']]],
 ['Workspace',[['notifications','bell'],['settings','settings']]],
];
const feedViews:View[]=['overview','for-you','explore','latest','following','highly-relevant','trending','related','reading','library','digest'];
const labels:Partial<Record<View,string>>={reading:'Reading list'};
const sectionFromHash=():View=>{const key=location.hash.slice(1);return Object.hasOwn(views,key)?key as View:'for-you';};
const msg=(e:unknown)=>e instanceof Error?e.message:String(e);
export default function Workspace(props:Props){return <ResearchDesk key={props.session?.user.id??'preview'} {...props}/>;}
function ResearchDesk({session,onSignOut}:Props) {
 const live=!!session;
 const [view,setView]=useState<View>(sectionFromHash);
 const [mobile,setMobile]=useState(false),[dialog,setDialog]=useState<Dialog>(null);
 const [query,setQuery]=useState(''),[debounced,setDebounced]=useState('');
 const [filters,setFilters]=useState<Filters>({}),[layout,setLayout]=useState('comfortable');
 const [profiles,setProfiles]=useState<Profile[]>(live?[]:[guest]),[activeId,setActiveId]=useState('');
 const profile=profiles.find(p=>p.id===activeId)||profiles[0]||guest;
 const [collections,setCollections]=useState<Group[]>([]),[tags,setTags]=useState<Group[]>([]),[editingGroup,setEditingGroup]=useState<Group>();
 const [searches,setSearches]=useState<Search[]>([]),[selected,setSelected]=useState<string[]>([]),[selecting,setSelecting]=useState(false);
 const [library,setLibrary]=useState<Record<string,Entry>>({}),[dismissed,setDismissed]=useState<Record<string,string[]>>({});
 const [catalogue,setCatalogue]=useState<Paper[]>([]),[ready,setReady]=useState(false),[initError,setInitError]=useState('');
 const [page,setPage]=useState<Page>({papers:[],next_cursor:null}),[cursor,setCursor]=useState<unknown>(null),[trail,setTrail]=useState<unknown[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[loadError,setLoadError]=useState(''),[message,setMessage]=useState(''),[version,setVersion]=useState(0);
 const [article,setArticle]=useState<Article|null>(null),[entry,setEntry]=useState<Entry|null>(null),[entryReady,setEntryReady]=useState(false),[readerTab,setReaderTab]=useState('Article');
 const [entities,setEntities]=useState<Entity[]>([]),[notices,setNotices]=useState<Notice[]>([]),[admin,setAdmin]=useState(false),[health,setHealth]=useState<unknown>();
 const [palette,setPalette]=useState(''),[sort,setSort]=useState('default'),[theme,setTheme]=useState(()=>localStorage.getItem('paperscout-theme')||'system');
 const readerVersion=useRef(0),working=useRef(false),readerRef=useRef<HTMLDivElement>(null),opener=useRef<HTMLElement|null>(null);
 const resetPages=()=>{setCursor(null);setTrail([]);setSelected([]);};
 function closeReader(){readerVersion.current++;setArticle(null);setEntry(null);if(opener.current?.isConnected)opener.current.focus();}
 function activate(v:View,f:Filters={},q=''){
   setView(v);history.replaceState(null,'','#'+v);setMobile(false);setDialog(null);closeReader();
   setQuery(q);setDebounced(q);setFilters(f);setSort('default');setSelecting(false);setError('');resetPages();window.scrollTo(0,0);
 }
 function chooseProfile(id:string) {setActiveId(id);activate('for-you');}
 useEffect(()=>{const timer=setTimeout(()=>{setDebounced(query);setCursor(null);setTrail([]);setSelected([]);},220);return()=>clearTimeout(timer)},[query]);
 useEffect(()=>{const handle=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setPalette('');setDialog(d=>d==='palette'?null:'palette');}else if(e.key==='Escape'&&!document.querySelector('dialog[open]')){setMobile(false);closeReader();}};
 const hash=()=>activate(sectionFromHash());window.addEventListener('keydown',handle);window.addEventListener('hashchange',hash);return()=>{window.removeEventListener('keydown',handle);window.removeEventListener('hashchange',hash);};},[]);
 useEffect(()=>{let mounted=true;async function init(){
   if(live){const [p,c,t,s]=await initialWorkspace();if(!mounted)return;setProfiles(p);setCollections(c);setTags(t);setSearches(s);if(!p.length)setDialog('newProfile');
     rpc<boolean>('is_admin').then(result=>{if(mounted)setAdmin(result);}).catch(()=>{});
   }else{const response=await fetch('/data/preview.json');if(!response.ok)throw Error('The preview catalogue could not be loaded.');const items:Paper[]=await response.json();if(mounted)setCatalogue(items);}
   if(mounted)setReady(true);
 }init().catch(e=>{if(mounted)setInitError(msg(e));});return()=>{mounted=false;};},[live]);
 useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),4000);return()=>clearTimeout(t);},[message]);
 const sample=useMemo(()=>live?[]:previewFeed(catalogue,profile,view,debounced,filters,library,dismissed[profile.id]||[]),[live,catalogue,profile,view,debounced,filters,library,dismissed]);
 function feedParams(after:unknown,limit=pageSize) {
   const mode=view==='overview'?'for-you':view==='explore'?'latest':view;
   return {p_profile:profile.id===guest.id?null:profile.id,p_query:debounced,p_mode:mode,p_filters:{...filters,...(sort==='default'?{}:{sort})},p_after:after,p_limit:limit};
 }
 useEffect(()=>{if(!ready)return;let mounted=true;setBusy(true);setLoadError('');
 async function load(){
   if(feedViews.includes(view)) {
     const ordered=sort==='date'?[...sample].sort((a,b)=>(b.publicationDate||'').localeCompare(a.publicationDate||'')):sort==='citations'?[...sample].sort((a,b)=>(b.citationCount??0)-(a.citationCount??0)):sample;
     const start=Number(cursor)||0;
     const result=live?await rpc<Page>('feed',feedParams(cursor)):{papers:ordered.slice(start,start+pageSize),next_cursor:start+pageSize<ordered.length?start+pageSize:null};
     if(mounted)setPage(result);
   }else if(view==='journals'||view==='authors'){
     let items:Entity[];
     if(live)items=await rpc<Entity[]>('browse_entities',{p_kind:view,p_query:debounced,p_limit:75});
     else{const entries=new Map<string,Entity>();for(const p of catalogue){
       const vals=view==='journals'?(p.journal?[{name:p.journal,id:p.issn?.[0]}]:[]):p.authors.map(a=>({name:a.name,id:a.orcid}));
       for(const v of vals){if(![v.name,v.id].join(' ').toLowerCase().includes(debounced.toLowerCase()))continue;const id=v.id||v.name;const prev=entries.get(id);entries.set(id,{name:v.name,id,identifier:v.id,paper_count:(prev?.paper_count||0)+1});}
     }items=Array.from(entries.values()).sort((a,b)=>b.paper_count-a.paper_count||a.name.localeCompare(b.name)).slice(0,75);}
     if(mounted)setEntities(items);
   }else if(view==='notifications'){const data=live&&profiles.length?await rest<Notice[]>('notifications?select=id,paper_id,title,created_at,read&profile_id='+where(profile.id)+'&order=created_at.desc&limit=100'):[];if(mounted)setNotices(data);}
   else if(view==='admin'&&admin){const data=await rpc('admin_health');if(mounted)setHealth(data);}
 }
 load().catch(e=>{if(mounted)setLoadError(msg(e));}).finally(()=>{if(mounted)setBusy(false);});return()=>{mounted=false;};
 },[ready,live,view,debounced,filters,profile,cursor,version,sample,admin,sort]);
 async function act(operation:()=>Promise<void>){if(working.current)return;working.current=true;setError('');try{await operation();}catch(e){setError(msg(e));}finally{working.current=false;}}
 async function updateProfile(name:string,preferences:Preferences,create=false) {
   if(!name.trim())throw Error('Enter a profile name.');
   const body={name,preferences};
   const row=live?(await mutate<Profile[]>(create?'profiles':'profiles?id='+where(profile.id),create?'POST':'PATCH',body,'return=representation'))[0]:{...body,id:create?crypto.randomUUID():profile.id};
   setProfiles(old=>[...old.filter(x=>x.id!==row.id),row]);setActiveId(row.id);setDialog(null);resetPages();setMessage('Profile saved.');
 }
 async function saveEntry(p:Article,next:Entry,prior:Entry|null) {
   if(session)await storeEntry(p.id,next,prior,session.user.id);
   else setLibrary(old=>({...old,[p.id]:next}));
   setPage(old=>({...old,papers:old.papers.map(v=>v.id===p.id?{...v,saved:true,status:next.status}:v)}));
   if(article?.id===p.id){setEntry(next);setArticle({...p,saved:true,status:next.status});}
   setVersion(v=>v+1);
 }
 async function removeEntry(p:Article) {
   if(session)await mutate('saved_papers?paper_id='+where(p.id),'DELETE');else setLibrary(old=>{const next={...old};delete next[p.id];return next;});
   if(article?.id===p.id){setEntry(null);setArticle({...p,saved:false});}
   setVersion(v=>v+1);
 }
 async function toggleSave(p:Article){if(p.saved){if(confirm('Remove this paper and its notes from your library?'))await removeEntry(p);}else{await saveEntry(p,blankEntry(),null);setMessage('Saved to your library.');}}
 async function openPaper(p:Article){opener.current=document.activeElement as HTMLElement;const n=++readerVersion.current;setArticle(p);setReaderTab('Article');setEntryReady(false);setEntry(null);
 requestAnimationFrame(()=>readerRef.current?.focus());try{const record=session?await getEntry(p.id):library[p.id];
 if(n===readerVersion.current){setEntry(record||null);setEntryReady(true);setArticle({...p,saved:!!record});}
 if(session)await mutate('reading_history?on_conflict=user_id,paper_id','POST',{paper_id:p.id,user_id:session.user.id,viewed_at:new Date().toISOString()},'resolution=merge-duplicates,return=minimal');}catch(e){if(n===readerVersion.current)setError(msg(e));}}
 async function saveGroup(data:Partial<Group>) {
   const kind=view==='tags'?'tags':'collections';const list=kind==='tags'?tags:collections;
   if(!data.name?.trim())throw Error('Enter a name.');
   if(kind==='collections'){let ancestor=data.parent_id;const visited=new Set<string>();while(ancestor){if(ancestor===editingGroup?.id||visited.has(ancestor))throw Error('Choose a parent outside this collection.');visited.add(ancestor);ancestor=list.find(x=>x.id===ancestor)?.parent_id;}}
   const result=live?(await mutate<Group[]>(kind+(editingGroup?'?id='+where(editingGroup.id):''),editingGroup?'PATCH':'POST',data,'return=representation'))[0]:{...data,name:data.name,id:editingGroup?.id||crypto.randomUUID()};
   (kind==='tags'?setTags:setCollections)(old=>[...old.filter(x=>x.id!==result.id),result].sort((a,b)=>(a.position||0)-(b.position||0)||a.name.localeCompare(b.name)));
   setDialog(null);setMessage('Saved.');
 }
 async function deleteGroup(){if(!editingGroup)return;const kind=view==='tags'?'tags':'collections';if(live)await mutate(kind+'?id='+where(editingGroup.id),'DELETE');
 (kind==='tags'?setTags:setCollections)(old=>old.filter(x=>x.id!==editingGroup.id).map(x=>x.parent_id===editingGroup.id?{...x,parent_id:null}:x));if(!live)setLibrary(old=>Object.fromEntries(Object.entries(old).map(([k,e])=>[k,{...e,[kind]:e[kind].filter(x=>x!==editingGroup.id)}])));setDialog(null);}
 async function exportGroup(id:string,f:string){
 let data:Article[]=[];
 if(live){let after:unknown=null;do{const result:Page=await rpc<Page>('feed',{p_mode:'library',p_filters:{collection:id},p_after:after,p_limit:100});data.push(...result.papers);after=result.next_cursor;}while(after);}
 else data=catalogue.filter(p=>library[p.id]?.collections.includes(id));
 if(!data.length)throw Error('This collection has no papers to export.');downloadPapers(data,f);
 }
 async function dismissPaper(p:Article){if(live){if(!profiles.length){setDialog('newProfile');return;}await mutate('feedback?on_conflict=user_id,profile_id,paper_id','POST',{profile_id:profile.id,paper_id:p.id,dismissed:true},'resolution=merge-duplicates,return=minimal');}else setDismissed(old=>({...old,[profile.id]:[...(old[profile.id]||[]),p.id]}));closeReader();setVersion(v=>v+1);setMessage('Paper dismissed for this profile.');}
 async function follow(kind:'journals'|'authors',value:string){
 const list=profile.preferences[kind]||[];if(live&&!profiles.length){setDialog('newProfile');return;}
 await updateProfile(profile.name,{...profile.preferences,[kind]:list.includes(value)?list.filter(x=>x!==value):[...list,value]});
 }
 function applyTheme(value:string){setTheme(value);localStorage.setItem('paperscout-theme',value);if(value==='system')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=value;}
 function groupDialog(g?:Group){setEditingGroup(g);setDialog('group');}
 const groupList=view==='tags'?tags:collections;
 const feed=feedViews.includes(view),directory=view==='journals'||view==='authors';
 const options=(Object.keys(views) as View[]).filter(v=>v!=='admin'||admin);
 return <div className="workspace"><aside className={'ws-sidebar'+(mobile?' open':'')}><a className="brand" href="/">PaperScout</a><select aria-label="Research profile" value={profile.id} onChange={e=>chooseProfile(e.target.value)}>{profiles.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button onClick={()=>setDialog('newProfile')}>New research profile</button>{navGroups.map(([group,items])=><nav key={group} aria-label={group}><small>{group}</small>{items.map(([v,icon])=><button key={v} aria-current={v===view?'page':undefined} onClick={()=>activate(v)}><Icon name={icon}/>{labels[v]||views[v][0]}</button>)}</nav>)}<a href="/account">Account</a><button onClick={onSignOut}>{live?'Sign out':'Leave preview'}</button></aside>
 <main className="ws-main" id="main"><header className="ws-topbar"><button onClick={()=>setMobile(!mobile)} aria-label="Toggle navigation"><Icon name="menu"/></button><span>{profile.name}</span><button onClick={()=>setDialog('palette')}>Search workspace ⌘ K</button></header>{!live&&<p className="status-note">Public preview · 7 October 2026 catalogue. Changes last for this visit. <a href="/register">Create an account</a></p>}
 <div className="ws-heading"><div><h1>{views[view][0]}</h1><p>{views[view][1]}</p></div><button onClick={()=>void act(async()=>{if(live)await rpc('request_refresh');setVersion(v=>v+1);setMessage(live?'Refresh queued.':'Preview refreshed.');})}>Refresh</button></div>
 {(initError||error||loadError)&&<p role="alert">{initError||error||loadError}</p>}{message&&<p role="status">{message}</p>}
 {(feed||directory)&&<div className="ws-toolbar"><input aria-label="Search papers" placeholder="Search title, author, DOI or keywords…" value={query} onChange={e=>setQuery(e.target.value)}/><button onClick={()=>setDialog('filters')}>Filters</button><select aria-label="Sort papers" value={sort} onChange={e=>{setSort(e.target.value);resetPages()}}><option value="default">Recommended order</option><option value="date">Publication date</option><option value="citations">Citations</option></select><select aria-label="Reading layout" value={layout} onChange={e=>setLayout(e.target.value)}>{['comfortable','compact','grid'].map(x=><option key={x}>{x}</option>)}</select><button onClick={()=>setSelecting(!selecting)}>Select</button><ExportSelect onExport={f=>downloadPapers(page.papers.filter(p=>!selected.length||selected.includes(p.id)),f)}/></div>}
 {feed&&<><nav className="ws-tabs" aria-label="Feed views">{(['for-you','latest','highly-relevant','following','trending','related','reading','digest'] as View[]).map(v=><button key={v} onClick={()=>activate(v)}>{views[v][0]}</button>)}</nav>{busy?<p role="status">Loading research…</p>:<div className={'ws-papers '+layout}>{page.papers.map(p=><PaperCard key={p.id} paper={p} selecting={selecting} selected={selected.includes(p.id)} onSelect={()=>setSelected(old=>old.includes(p.id)?old.filter(x=>x!==p.id):[...old,p.id])} onOpen={()=>void openPaper(p)} onSave={()=>void act(()=>toggleSave(p))}/>)}</div>}{ready&&!busy&&!page.papers.length&&<p>No papers match this view. Try another topic or adjust your filters.</p>}<div className="ws-actions"><button disabled={!trail.length} onClick={()=>{setCursor(trail.at(-1));setTrail(t=>t.slice(0,-1))}}>Previous</button><button disabled={!page.next_cursor} onClick={()=>{setTrail(t=>[...t,cursor]);setCursor(page.next_cursor)}}>Next page</button>{selected.length>0&&<button onClick={()=>setDialog('bulk')}>Edit {selected.length} selected papers</button>}</div></>}
 {(view==='collections'||view==='tags')&&<><button onClick={()=>groupDialog()}>Create {view==='tags'?'tag':'collection'}</button>{groupList.map(g=><article className="ws-group" key={g.id}><button onClick={()=>activate('library',view==='tags'?{tags:[g.id]}:{collection:g.id})}>{g.name}{g.archived?' · Archived':''}</button><button onClick={()=>groupDialog(g)}>Edit</button>{view==='collections'&&<ExportSelect onExport={f=>void act(()=>exportGroup(g.id,f))}/>}</article>)}</>}
 {directory&&entities.map(e=><article className="ws-group" key={e.id}><button onClick={()=>activate('latest',view==='journals'?{journal:e.name}:{author:e.name})}>{e.name} · {e.paper_count} papers</button><button onClick={()=>void act(()=>follow(view,e.identifier||e.name))}>{profile.preferences[view]?.includes(e.identifier||e.name)?'Unfollow':'Follow'}</button></article>)}
 {view==='notifications'&&<>{!notices.length&&<p>No notifications for this profile.</p>}{notices.map(n=><article key={n.id}><p>{n.title} · {dateLabel(n.created_at)}</p><button disabled={n.read} onClick={()=>void act(async()=>{await mutate('notifications?id='+where(n.id),'PATCH',{read:true});setVersion(v=>v+1)})}>{n.read?'Read':'Mark read'}</button></article>)}</>}
 {view==='settings'&&<><button onClick={()=>setDialog('profile')}>Edit research profile</button><button onClick={()=>setDialog('newProfile')}>New profile</button><label>Appearance<select value={theme} onChange={e=>applyTheme(e.target.value)}>{['system','light','dark'].map(x=><option key={x}>{x}</option>)}</select></label><div className="ws-actions"><a href="/account">Account settings</a><a href="/import">Import papers</a><button onClick={()=>activate('journals')}>Find journals</button><button onClick={()=>activate('authors')}>Find authors</button>{admin&&<button onClick={()=>activate('admin')}>Administration</button>}</div>{searches.map(s=><button key={s.id} onClick={()=>activate('explore',s.filters,s.query)}>{s.name}</button>)}</>}
 {view==='admin'&&admin&&<pre>{JSON.stringify(health,null,2)}</pre>}
 </main>
 {article&&<aside className="ws-reader" ref={readerRef} tabIndex={-1} aria-label="Paper details"><button onClick={closeReader}>Close reader</button><small>{article.journal}</small><h2>{article.title}</h2><p>{article.authors.map(a=>a.name).join(', ')}</p><p>{dateLabel(article.publicationDate)} · {article.sources.map(s=>SOURCE_LABELS[s]).join(', ')}</p><div className="ws-tabs">{['Article','Library'].map(t=><button key={t} onClick={()=>setReaderTab(t)}>{t}</button>)}</div>{readerTab==='Article'?<><p>{article.abstract||'The source did not supply an abstract.'}</p>{article.reasons?.map((r,i)=><p key={i}>{typeof r==='string'?r:r.text}</p>)}<div className="ws-actions">{safeLink(article.url)&&<a target="_blank" rel="noreferrer" href={safeLink(article.url)}>Publisher</a>}{safeLink(article.pdfUrl)&&<a target="_blank" rel="noreferrer" href={safeLink(article.pdfUrl)}>Legal full text</a>}<button onClick={()=>void act(async()=>{await navigator.clipboard.writeText(article.doi||'');setMessage('DOI copied.');})}>Copy DOI</button><button onClick={()=>void act(async()=>{await navigator.clipboard.writeText(citation(article));setMessage('Citation copied.');})}>Copy citation</button><button onClick={()=>void act(()=>dismissPaper(article))}>Not interested</button><ExportSelect onExport={f=>downloadPapers([article],f)}/></div></>:entryReady?<LibraryEditor key={article.id} entry={entry||blankEntry()} groups={collections} tags={tags} onSave={next=>saveEntry(article,next,entry)}/>:<p>Loading library details…</p>}</aside>}
 {dialog&&<Modal title={dialog==='palette'?'Go to workspace':dialog==='filters'?'Filter research':dialog==='group'?'Edit organization':dialog==='bulk'?'Update selected papers':'Research profile'} onClose={()=>setDialog(null)}>
 {(dialog==='profile'||dialog==='newProfile')&&<ProfileForm profile={dialog==='profile'?profile:undefined} onSave={(n,p)=>updateProfile(n,p,dialog==='newProfile')}/>}
 {dialog==='filters'&&<FiltersForm filters={filters} tags={tags} onSave={f=>{setFilters(f);resetPages();setDialog(null)}}/>}
 {dialog==='group'&&<GroupForm kind={view==='tags'?'tags':'collections'} item={editingGroup} groups={groupList} onSave={saveGroup} onDelete={editingGroup?deleteGroup:undefined}/>}
 {dialog==='palette'&&<><input aria-label="Find workspace view" value={palette} onChange={e=>setPalette(e.target.value)}/>{options.filter(v=>views[v][0].toLowerCase().includes(palette.toLowerCase())).map(v=><button className="ws-command" key={v} onClick={()=>activate(v)}>{views[v][0]}</button>)}</>}
 {dialog==='bulk'&&<LibraryEditor entry={blankEntry()} groups={collections} tags={tags} onSave={async next=>{for(const p of page.papers.filter(p=>selected.includes(p.id))){const prior=live?await getEntry(p.id):library[p.id];await saveEntry(p,{...next,notes:prior?.notes||'',collections:[...new Set([...(prior?.collections||[]),...next.collections])],tags:[...new Set([...(prior?.tags||[]),...next.tags])]},prior)}setDialog(null);setSelected([])}}/>}
 </Modal>}
 </div>;
}
