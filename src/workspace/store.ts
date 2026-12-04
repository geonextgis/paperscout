import {rest} from '../backend';
import {blankEntry,type Entry,type Group,type Profile,type Search} from './model';
export const where = (id:string) => 'eq.'+encodeURIComponent(id);
export function mutate<T>(path:string,method:string,body?:unknown,prefer='return=minimal'):Promise<T>{
 return rest<T>(path,{method,headers:{'Content-Type':'application/json',Prefer:prefer},...(body===undefined?{}:{body:JSON.stringify(body)})});
}
export function rpc<T>(name:string,body:object={}) {return mutate<T>('rpc/'+name,'POST',body,'return=representation');}
export function initialWorkspace() {
 return Promise.all([
 rest<Profile[]>('profiles?select=id,name,preferences&order=created_at'),
 rest<Group[]>('collections?select=*&order=position,name'),
 rest<Group[]>('tags?select=*&order=name'),
 rest<Search[]>('saved_searches?select=*&order=name'),
 ]);
}
export async function getEntry(id:string):Promise<Entry|null>{
 const filter='paper_id='+where(id);
 const [rows,tags,collections]=await Promise.all([
 rest<Partial<Entry>[]>('saved_papers?select=status,notes,priority,favorite&'+filter),
 rest<{tag_id:string}[]>('paper_tags?select=tag_id&'+filter),
 rest<{collection_id:string}[]>('collection_papers?select=collection_id&'+filter)
 ]);
 return rows.length?{...blankEntry(),...rows[0],tags:tags.map(r=>r.tag_id),collections:collections.map(r=>r.collection_id)}:null;
}
export async function storeEntry(id:string,next:Entry,previous:Entry|null,userId:string) {
 const {tags,collections,...details}=next;
 await mutate('saved_papers?on_conflict=user_id,paper_id','POST',{...details,paper_id:id,user_id:userId},'resolution=merge-duplicates,return=minimal');
 for(const [table,column,ids,prior] of [['paper_tags','tag_id',tags,previous?.tags||[]],['collection_papers','collection_id',collections,previous?.collections||[]]] as const) {
   for(const removed of prior.filter(item=>!ids.includes(item)))await mutate(table+'?paper_id='+where(id)+'&'+column+'='+where(removed),'DELETE');
   const additions=ids.filter(item=>!prior.includes(item)).map(groupId=>({user_id:userId,paper_id:id,[column]:groupId}));
   if(additions.length)await mutate(table,'POST',additions,'resolution=ignore-duplicates,return=minimal');
 }
}
