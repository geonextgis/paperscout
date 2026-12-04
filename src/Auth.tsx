import { useState } from 'react';
import { configured,emailAuth,oauth,rest,signOut,localSignOut,type Session } from './backend';
import { downloadText } from './export';

export function Auth({mode}:{mode:string}){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const titles:Record<string,string>={login:'Welcome back.',register:'Create your account.',recover:'Recover your account.',magic:'Email me a sign-in link.',password:'Choose a new password.'};
 async function run(fn:()=>Promise<void>){setBusy(true);setMessage('');try{await fn()}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}
 return <main className="auth-box" id="main"><div className="kicker"><i/>Research workspace</div><h1>{titles[mode]}</h1>
 <p>{mode==='register'?'Save papers, organize your reading and personalize discovery.':mode==='recover'||mode==='magic'?'Enter your email to request a secure link.':'Access your private research library.'}</p>
 {!configured&&<p className="status-note">Accounts require a configured Supabase project on this installation. <a href="/workspace">Explore the public workspace</a>.</p>}
 <form onSubmit={e=>{e.preventDefault();void run(async()=>{
 if(await emailAuth(mode,email,password)){location.replace('/workspace');return}
 setMessage('Check your email for a confirmation link. Open it in this browser to continue.');})}}>
 {mode!=='password'&&<label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
 {['login','password','register'].includes(mode)&&<label>Password<input required type="password" minLength={mode==='login'?1:10} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
 <button disabled={busy||!configured} className="btn filled">{busy?'Please wait…':mode==='login'?'Sign in':mode==='register'?'Create account':mode==='password'?'Update password':'Send email link'}</button></form>
 {['login','register'].includes(mode)&&<><div className="oauth-row">{(['google','github'] as const).map(p=><button className="btn" disabled={busy||!configured} key={p} onClick={()=>void run(()=>oauth(p))}>Continue with {p==='google'?'Google':'GitHub'}</button>)}</div><div className="auth-links"><a href="/magic">Use a magic link</a><a href="/recover">Forgot password?</a></div></>}
 <p aria-live="polite">{message}</p><a className="textlink" href={mode==='login'?'/register':'/login'}>{mode==='login'?'Create an account':'Back to sign in'}</a></main>
}
export function Account({session}:{session:Session|null}){
 const [message,setMessage]=useState(''),[confirm,setConfirm]=useState('');
 if(!session)return <Auth mode="login"/>;
 const run=async(fn:()=>Promise<void>)=>{try{await fn()}catch(e){setMessage((e as Error).message)}};
 return <main className="form-page"><h1>Your account</h1><p>{session.user.email}</p><div className="account-actions"><a className="btn" href="/workspace">Workspace</a><button className="btn" onClick={()=>void run(async()=>downloadText(JSON.stringify(await rest('rpc/account_export',{method:'POST',body:'{}'}),null,2),'paperscout-account.json','application/json'))}>Export personal data</button><button className="btn" onClick={()=>void run(async()=>{await signOut('global');location.replace('/')})}>Sign out all sessions</button></div>
 <details><summary>Delete account</summary><p>Deletion removes your profiles, private library, notes and account. Export a copy first if needed.</p><label>Type DELETE to confirm<input value={confirm} onChange={e=>setConfirm(e.target.value)}/></label><button className="btn" disabled={confirm!=='DELETE'} onClick={()=>void run(async()=>{await rest('rpc/account_delete',{method:'POST',body:'{}'});localSignOut();location.replace('/')})}>Delete my account</button></details><p role="status">{message}</p></main>
}

