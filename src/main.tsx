import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {currentSession,completeAuth,signOut,type Session} from './backend';
import {Landing,Header,Footer,Info} from './Public';
import {Auth,Account} from './Auth';
import Workspace from './Workspace';
import './public.css';
function App(){
 const [session,setSession]=useState<Session|null>(currentSession),[error,setError]=useState('');
 const path=location.pathname;
 useEffect(()=>{const update=()=>setSession(currentSession());window.addEventListener('sessionchange',update);window.addEventListener('storage',update);return()=>{window.removeEventListener('sessionchange',update);window.removeEventListener('storage',update)}},[]);
 useEffect(()=>{if(path.startsWith('/auth/'))completeAuth().then(()=>location.replace(path==='/auth/recover'?'/password':'/workspace')).catch(e=>setError(e.message));},[path]);
 if(path==='/workspace')return <Workspace session={session} onSignOut={()=>void signOut().then(()=>location.replace('/')).catch(e=>setError(e.message))}/>;
 if(path==='/')return <Landing session={session}/>;
 return <><Header session={session}/>{error&&<p role="alert">{error}</p>}{['/login','/register','/magic','/recover','/password'].includes(path)?<Auth mode={path.slice(1)}/>:path==='/account'?<Account session={session}/>:['/privacy','/terms','/contact'].includes(path)?<Info page={path.slice(1)}/>:<main className="form-page"><h1>{path.startsWith('/auth/')?'Completing sign in…':'Page under development'}</h1><a href="/workspace">Open research workspace</a></main>}<Footer/></>;
}
const theme=localStorage.getItem('paperscout-theme');if(theme&&theme!=='system')document.documentElement.dataset.theme=theme;
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
