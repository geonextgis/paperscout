import { useEffect, useState } from 'react';
import { SOURCE_LABELS, type Paper } from './types/paper';
import type { Session } from './backend';

export function Brand(){return <a className="brand" href="/"><img src="/mark.svg" alt="" width="32" height="32"/>PaperScout</a>}
export function Theme(){
  const [theme,setTheme]=useState(localStorage.getItem('paperscout-theme') || 'system');
  return <label className="theme">Appearance <select value={theme} onChange={e=>{
    const v=e.target.value; setTheme(v); localStorage.setItem('paperscout-theme',v); document.documentElement.dataset.theme=v;
  }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
}
export function Header({session}:{session:Session|null}){return <header className="mast"><Brand/><nav aria-label="Main"><a className="desktop-nav" href="/#reading-room">Reading room</a><a className="desktop-nav" href="/#features">Features</a><a href={session?'/account':'/login'}>{session?'Account':'Sign in'}</a><a className="btn filled" href={session?'/workspace':'/register'}>{session?'Workspace':'Get started'}</a></nav></header>}

const topics=['Remote sensing','Agriculture','Climate','Machine learning'];
export function Landing({session}:{session:Session|null}){
 const [papers,setPapers]=useState<Paper[]>([]),[topic,setTopic]=useState(topics[0]),[error,setError]=useState(false);
 const [selected,setSelected]=useState<Paper|null>(null);
 useEffect(()=>{fetch('/data/preview.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setPapers).catch(()=>setError(true));},[]);
 const matched=papers.filter(p=>[p.title,p.abstract,...p.fieldsOfStudy||[],...p.keywords||[]].join(' ').toLowerCase().includes(topic==='Agriculture'?'agricultur':topic.toLowerCase())).slice(0,3);
 return <><Header session={session}/><main id="main" className="public-main">
 <section className="hero"><div className="hero-copy"><div className="kicker"><i/> Scientific literature discovery</div><h1>Your research,<br/><em>in focus.</em></h1><p>Follow the questions that matter to you. Discover relevant papers, keep track of new findings, and build a library of your own.</p><div className="hero-actions"><a className="btn filled" href="/workspace">Explore the workspace</a><a className="textlink" href="#reading-room">Preview the feed</a></div></div>
 <figure className="terrain"><img src="/jacksboro.webp" width="1120" height="800" alt="Shaded relief and elevation contours of the Jacksboro fault region"/><div className="terrain-cross" aria-hidden="true">⌖</div><figcaption><span>FIELD NOTES <b>/</b> TOPOGRAPHY</span><strong>Jacksboro fault</strong><small>Elevation contours · 20 m interval</small></figcaption></figure></section>
 <div className="source-strip"><span>In the preview catalogue</span><strong>Crossref</strong><strong>Semantic Scholar</strong><strong>arXiv</strong></div>
 <section className="reading-room" id="reading-room"><div className="section-title"><div><div className="kicker"><i/> Catalogue preview</div><h2>The reading room</h2></div><a className="textlink" href="/workspace">Browse all papers</a></div><div className="topic-tabs" aria-label="Research topics">{topics.map(t=><button key={t} aria-pressed={t===topic} onClick={()=>{setTopic(t);setSelected(null)}}>{t}</button>)}</div>
 {error?<p role="status">The catalogue could not be loaded. Reload to try again.</p>:!papers.length?<p role="status">Loading papers…</p>:matched.map(p=><article className="story" key={p.id}><div className="story-source">{p.sources.map(s=>SOURCE_LABELS[s]).join(' · ')}<small>{p.publicationDate}</small></div><div><button className="story-title" aria-expanded={selected?.id===p.id} onClick={()=>setSelected(selected?.id===p.id?null:p)}>{p.title}</button><p>{p.journal}</p>{selected?.id===p.id&&<div className="excerpt">{p.abstract || 'The source did not supply an abstract.'} {p.doi&&<a href={'https://doi.org/'+encodeURI(p.doi)}>Publisher record</a>}</div>}</div><span className="expand" aria-hidden="true">{selected?.id===p.id?'−':'+'}</span></article>)}
 <small className="caption">Selected records from the 7 October 2026 catalogue snapshot.</small></section>
 <section id="features" className="features"><div><div className="kicker"><i/> Discovery</div><h2>Follow a question.</h2><p>Give each line of research its own profile. Tune topics, journals and authors, then see why a paper belongs in your feed.</p></div><div><div className="kicker"><i/> Your library</div><h2>Keep the context.</h2><p>Group papers into collections, annotate what you read, and export references when it is time to write.</p><a className="textlink" href="/workspace#library">Explore the library</a></div></section>
 </main><Footer/></>
}
export function Footer(){return <footer className="site-foot"><div><Brand/><p>Stay curious. Stay informed. Discover what matters.</p></div><nav aria-label="Footer"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/contact">Contact</a><a href="https://github.com/geonextgis/paperscout">GitHub</a><Theme/></nav></footer>}
export function Info({page}:{page:string}){
 const content:Record<string,[string,string,string]>={privacy:['Privacy','Your profile, collections, notes and reading activity belong to your signed-in account. The hosted database restricts access to these records. The public preview runs in your browser.','Research interests may be sent as search terms to scholarly databases during synchronization. The optional assistant sends selected abstracts to the configured model provider when requested. Export or delete your account in Account settings.'],terms:['Terms of use','PaperScout helps you find scientific metadata. Authors and publishers retain rights to publications and full text. Follow publisher licence terms when accessing or reusing their work.','Check bibliographic details, retraction notices and original sources before citing research.'],contact:['Contact','Report a software issue or propose a change in the PaperScout GitHub repository.','Keep account information and private research notes out of public issues.']};
 const [title,a,b]=content[page];return <main className="form-page"><h1>{title}</h1><p>{a}</p><p>{b}</p><a className="textlink" href="https://github.com/geonextgis/paperscout">PaperScout on GitHub</a></main>
}
