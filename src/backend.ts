export interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: { id: string; email?: string };
}

export const project = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const configured = Boolean(project && key);
const storageKey = 'paperscout-session:' + project;
const verifierKey = storageKey + ':pkce';
export function currentSession(): Session | null {
  try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { return null; }
}
function persist(session: Session | null) {
  if (session) localStorage.setItem(storageKey, JSON.stringify(session));
  else localStorage.removeItem(storageKey);
  window.dispatchEvent(new Event('sessionchange'));
}
async function request<T>(path: string, init: RequestInit, token?: string): Promise<T> {
  if (!configured) throw new Error('Connect a Supabase project to enable accounts. The public research workspace is available below.');
  const headers = new Headers(init.headers);
  headers.set('apikey', key);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(project + path, { ...init, headers, cache: 'no-store', credentials: 'omit' });
  const raw = await response.text();
  let body;
  try { body = raw && JSON.parse(raw); } catch { throw new Error('Unexpected response from the research service.'); }
  if (!response.ok) throw Object.assign(new Error(body?.msg || body?.error_description || body?.message || 'Request failed'), {status: response.status});
  return body as T;
}
function acceptSession(data: Session & { expires_in?: number }) {
  if (!data.access_token || !data.user?.id || !data.refresh_token) throw new Error('Incomplete authentication response');
  persist({...data, expires_at: data.expires_at || Math.floor(Date.now()/1000) + (data.expires_in || 3600)});
}
let refresh: Promise<void> | null = null;
export async function activeSession() {
  const session = currentSession();
  if (!session || session.expires_at > Date.now()/1000 + 60) return session;
  const renew = async () => {
    const latest = currentSession();
    if (!latest || latest.expires_at > Date.now()/1000 + 60) return;
    try {
      const updated = await request<Session>('/auth/v1/token?grant_type=refresh_token', {method:'POST', body:JSON.stringify({refresh_token:latest.refresh_token})});
      if (currentSession()?.refresh_token === latest.refresh_token) acceptSession(updated);
    } catch (e) {
      if ((e as {status:number}).status === 400 && currentSession()?.refresh_token === latest.refresh_token) persist(null);
      throw e;
    }
  };
  refresh ??= (navigator.locks ? navigator.locks.request(storageKey, renew) : renew()).finally(()=>{refresh=null;});
  await refresh;
  return currentSession();
}
export async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  return request<T>('/rest/v1/'+path.replace(/^\//,''),init,(await activeSession())?.access_token);
}
export async function invoke<T>(name:string, body:unknown) {
  return request<T>('/functions/v1/'+name,{method:'POST',body:JSON.stringify(body)}, (await activeSession())?.access_token);
}
export function localSignOut() { persist(null); localStorage.removeItem(verifierKey); }
export async function signOut(scope='local') {
  const session = await activeSession();
  if (session) await request('/auth/v1/logout?scope='+scope,{method:'POST'},session.access_token);
  localSignOut();
}
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
async function challenge() {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  localStorage.setItem(verifierKey,verifier);
  return {code_challenge:base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))),code_challenge_method:'s256'};
}
export async function oauth(provider:'github'|'google') {
  if (!configured) throw new Error('Configure Supabase Auth to connect this provider.');
  const params = new URLSearchParams({provider,redirect_to:location.origin+'/auth/callback',...await challenge()});
  location.assign(project+'/auth/v1/authorize?'+params);
}
export async function emailAuth(mode:string,email:string,password:string) {
  if (mode === 'login') {
    acceptSession(await request<Session>('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})}));
    return true;
  }
  if (mode === 'password') {
    await request('/auth/v1/user',{method:'PUT',body:JSON.stringify({password})},(await activeSession())?.access_token);
    return true;
  }
  const route = mode==='register'?'signup':mode==='recover'?'recover':'otp';
  const callback = location.origin+(mode==='recover'?'/auth/recover':'/auth/callback');
  const payload = {email,...(mode==='register'?{password}:{}),...(route==='otp'?{create_user:false}:{}),...await challenge()};
  const data = await request<Session>('/auth/v1/'+route+'?redirect_to='+encodeURIComponent(callback),{method:'POST',body:JSON.stringify(payload)});
  if (data?.access_token) {acceptSession(data); return true;}
  return false;
}
export async function completeAuth() {
  const url = new URL(location.href);
  const code = url.searchParams.get('code');
  const verifier = localStorage.getItem(verifierKey);
  if (!code || !verifier) throw new Error('Open the confirmation link in the browser where you started signing in, or request a new link.');
  acceptSession(await request<Session>('/auth/v1/token?grant_type=pkce',{method:'POST',body:JSON.stringify({auth_code:code,code_verifier:verifier})}));
  localStorage.removeItem(verifierKey);
}

