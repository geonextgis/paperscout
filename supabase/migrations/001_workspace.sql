begin;
create schema if not exists scout_private;
revoke all on schema scout_private from public, anon, authenticated;
grant usage on schema scout_private to authenticated, service_role;
create table public.papers (
  id text primary key,
  data jsonb not null check (jsonb_typeof(data)='object' and data->>'id'=id and length(data->>'title')>0),
  search_document tsvector generated always as (
    setweight(to_tsvector('simple',coalesce(data->>'title','')), 'A') ||
    setweight(to_tsvector('simple',coalesce(data->>'journal','') || ' ' || coalesce(data->>'keywords','') || ' ' || coalesce(data->>'authors','') || ' ' || coalesce(data->>'fieldsOfStudy','')), 'B') ||
    to_tsvector('simple',coalesce(data->>'abstract','') || ' ' || coalesce(data->>'doi',''))
  ) stored,
  discovered_at timestamptz not null default now()
);
create index papers_text on public.papers using gin(search_document);
create index papers_date on public.papers ((data->>'publicationDate') desc, id desc);
create index papers_new on public.papers(discovered_at desc);
create unique index papers_doi on public.papers (lower(data->>'doi')) where data ? 'doi';
create table public.journals(id text primary key, name text not null, identifier text);
create table public.authors(id text primary key, name text not null, identifier text);
create table public.paper_authors(paper_id text references public.papers on delete cascade, author_id text references public.authors, ordinal integer not null, primary key(paper_id,author_id));
create table public.paper_journals(paper_id text primary key references public.papers on delete cascade, journal_id text references public.journals);
create index paper_authors_by_author on public.paper_authors(author_id,paper_id);
create index paper_journals_by_venue on public.paper_journals(journal_id,paper_id);
create table public.paper_sources(paper_id text references public.papers on delete cascade, source text, first_seen timestamptz not null default now(), last_seen timestamptz not null default now(), primary key(paper_id,source));
create table public.profiles (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 120),
  preferences jsonb not null default '{}' check(jsonb_typeof(preferences)='object' and octet_length(preferences::text)<=65536),
  created_at timestamptz not null default now(), unique(user_id,id)
);
create table public.saved_papers (
  user_id uuid not null default auth.uid() references auth.users on delete cascade, paper_id text references public.papers on delete cascade,
  status text not null default 'to-read' check(status in ('to-read','reading','completed','archived')),
  priority integer not null default 0 check(priority between 0 and 3), favorite boolean not null default false,
  notes text not null default '' check(length(notes)<=100000), created_at timestamptz not null default now(), primary key(user_id,paper_id)
);
create table public.collections (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 200), color text not null default '#426853', icon text not null default 'folder',
  parent_id uuid, position integer not null default 0, archived boolean not null default false,
  unique(user_id,id), foreign key(user_id,parent_id) references public.collections(user_id,id) on delete set null (parent_id)
);
create function scout_private.prevent_cycle() returns trigger language plpgsql set search_path='' as $$
begin
  if new.parent_id is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
  if exists(with recursive parents(id,parent_id) as (
     select id,parent_id from public.collections where id=new.parent_id and user_id=new.user_id
     union select c.id,c.parent_id from public.collections c join parents p on p.parent_id=c.id where c.user_id=new.user_id
  ) select 1 from parents where id=new.id) or new.id=new.parent_id then
    raise exception 'Collections cannot contain a cycle' using errcode='23514';
  end if;
  return new;
end $$;
create trigger collections_cycle before insert or update of parent_id on public.collections for each row execute function scout_private.prevent_cycle();
create table public.tags (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 100), color text not null default '#426853',
  unique(user_id,id), unique(user_id,name)
);
create table public.collection_papers (
  user_id uuid not null default auth.uid(), collection_id uuid not null, paper_id text not null, primary key(user_id,collection_id,paper_id),
  foreign key(user_id,collection_id) references public.collections(user_id,id) on delete cascade,
  foreign key(user_id,paper_id) references public.saved_papers on delete cascade
);
create table public.paper_tags (
  user_id uuid not null default auth.uid(), tag_id uuid not null, paper_id text not null, primary key(user_id,tag_id,paper_id),
  foreign key(user_id,tag_id) references public.tags(user_id,id) on delete cascade,
  foreign key(user_id,paper_id) references public.saved_papers on delete cascade
);
create table public.feedback (
  user_id uuid not null default auth.uid(), profile_id uuid not null, paper_id text references public.papers on delete cascade,
  dismissed boolean not null default true, primary key(user_id,profile_id,paper_id),
  foreign key(user_id,profile_id) references public.profiles(user_id,id) on delete cascade
);
create table public.reading_history (
  user_id uuid not null default auth.uid() references auth.users on delete cascade, paper_id text references public.papers on delete cascade,
  viewed_at timestamptz not null default now(), primary key(user_id,paper_id)
);
create table public.saved_searches (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check(length(name) between 1 and 200), query text not null check(length(query)<=1000), filters jsonb not null default '{}', notify boolean not null default false
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, profile_id uuid not null,
  paper_id text references public.papers on delete cascade, title text not null, category text not null, read boolean not null default false, created_at timestamptz not null default now(),
  foreign key(user_id,profile_id) references public.profiles(user_id,id) on delete cascade, unique(profile_id,paper_id)
);
create index notifications_inbox on public.notifications(user_id,profile_id,created_at desc);
create table public.refresh_requests (
  id uuid primary key default gen_random_uuid(), requested_by uuid references auth.users on delete cascade,
  created_at timestamptz not null default now(), processed_at timestamptz
);
create index refresh_by_user on public.refresh_requests(requested_by,created_at desc);
create table scout_private.admins(user_id uuid primary key references auth.users on delete cascade);
create table scout_private.audit_log(id bigint generated always as identity primary key, actor uuid, action text not null, created_at timestamptz not null default now());
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from scout_private.admins where user_id=auth.uid())
$$;
-- Explicit grants replace Supabase's broad default table privileges.
do $$
declare t text;
begin
  foreach t in array array['papers','authors','journals','paper_authors','paper_journals','paper_sources'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('create policy public_catalogue on public.%I for select using (true)',t);
  end loop;
  foreach t in array array['profiles','saved_papers','collections','tags','collection_papers','paper_tags','feedback','reading_history','saved_searches','notifications'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('create policy owner_only on public.%I to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  end loop;
end $$;
revoke insert,update,delete on public.notifications from authenticated;
grant update(read) on public.notifications to authenticated;
alter table public.refresh_requests enable row level security;
revoke all on public.refresh_requests from public, anon, authenticated;
grant all on public.refresh_requests to service_role;
create function public.request_refresh() returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); request_id uuid;
begin
  if u is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,1));
  select id into request_id from public.refresh_requests where requested_by=u and (created_at>now()-interval '15 minutes' or processed_at is null) order by created_at desc limit 1;
  if request_id is null then insert into public.refresh_requests(requested_by) values(u) returning id into request_id; end if;
  return request_id;
end $$;
create function public.admin_health() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  insert into scout_private.audit_log(actor,action) values(auth.uid(),'view health');
  return jsonb_build_object('users',(select count(*) from auth.users),'papers',(select count(*) from public.papers),'pending',(select count(*) from public.refresh_requests where processed_at is null));
end $$;
create function public.account_delete() returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  delete from auth.users where id=auth.uid();
end $$;
create function public.account_export() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare t text; result jsonb := jsonb_build_object('user_id',auth.uid()); rows jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  foreach t in array array['profiles','saved_papers','collections','tags','collection_papers','paper_tags','feedback','reading_history','saved_searches','notifications'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(r)),''[]'') from public.%I r where r.user_id=auth.uid()',t) into rows;
    result := result || jsonb_build_object(t,rows);
  end loop;
  return result || jsonb_build_object('bibliography',(select coalesce(jsonb_agg(p.data),'[]') from public.papers p join public.saved_papers s on s.paper_id=p.id where s.user_id=auth.uid()));
end $$;
create function scout_private.words(obj jsonb, k text) returns setof text language sql immutable as $$
  select trim(case when jsonb_typeof(item)='object' then coalesce(item->>'name',item->>'id') else item#>>'{}' end)
  from jsonb_array_elements(case when jsonb_typeof(obj->k)='array' then obj->k else '[]' end) item
$$;
create function public.discovery_queries() returns table(kind text,query text,issn text) language sql stable set search_path='' as $$
  select distinct case k when 'journals' then 'journal' when 'authors' then 'author' else 'topic' end,
    coalesce(i->>'name',i#>>'{}'), case when k='journals' then i->'issn'->>0 end
  from public.profiles p cross join unnest(array['topics','keywords','disciplines','journals','authors']) k
  cross join lateral jsonb_array_elements(case when jsonb_typeof(p.preferences->k)='array' then p.preferences->k else '[]' end) i
  where length(coalesce(i->>'name',i#>>'{}')) between 1 and 250
  order by 1,2,3
$$;
create function public.ingest_papers(p_records jsonb) returns integer language plpgsql set search_path='' as $$
declare incoming jsonb; old jsonb; merged jsonb; paper_key text; normalized_doi text; entity text; author_record record; processed integer:=0;
begin
  if jsonb_typeof(p_records)<>'array' or jsonb_array_length(p_records)>500 then raise exception 'Expected at most 500 records'; end if;
  for incoming in select jsonb_strip_nulls(value) from jsonb_array_elements(p_records) order by value->>'id' loop
    normalized_doi:=nullif(lower(regexp_replace(trim(incoming->>'doi'), '^(https?://(dx\.)?doi\.org/|doi:\s*)','','i')),'');
    if normalized_doi is not null then
      paper_key:='doi:'||normalized_doi;
      incoming:=incoming||jsonb_build_object('id',paper_key,'doi',normalized_doi);
    else paper_key:=incoming->>'id'; end if;
    if length(coalesce(paper_key,''))=0 or length(trim(coalesce(incoming->>'title','')))=0 then raise exception 'Missing paper identity or title'; end if;
    perform pg_advisory_xact_lock(hashtextextended(paper_key,2));
    select data into old from public.papers where id=paper_key;
    if old is null then merged:=incoming;
    else
      if old->'sources' ? 'crossref' and not coalesce(incoming->'sources' ? 'crossref',false) then merged:=incoming || old;
      else merged:=old || incoming; end if;
      merged:=merged||jsonb_build_object('sources',(select coalesce(jsonb_agg(distinct s order by s),'[]') from (
        select scout_private.words(old,'sources') s union all select scout_private.words(incoming,'sources')
      ) x));
      if length(coalesce(incoming->>'abstract',''))>length(coalesce(old->>'abstract','')) then
        merged:=jsonb_set(merged,'{abstract}',incoming->'abstract');
      elsif old ? 'abstract' then merged:=jsonb_set(merged,'{abstract}',old->'abstract'); end if;
      if old ? 'citationCount' or incoming ? 'citationCount' then merged:=merged || jsonb_build_object('citationCount',
        greatest((old->>'citationCount')::bigint,(incoming->>'citationCount')::bigint)); end if;
      if old ? 'firstSeen' then merged:=jsonb_set(merged,'{firstSeen}',old->'firstSeen'); end if;
    end if;
    insert into public.papers as p(id,data) values(paper_key,merged) on conflict(id) do update set data=excluded.data where p.data is distinct from excluded.data;
    insert into public.paper_sources(paper_id,source) select paper_key,s from scout_private.words(incoming,'sources') s group by s
      on conflict(paper_id,source) do update set last_seen=now();
    if nullif(merged->>'journal','') is not null then
      entity:=coalesce(merged->'issn'->>0,'name:'||lower(merged->>'journal'));
      insert into public.journals values(entity,merged->>'journal',merged->'issn'->>0) on conflict(id) do update set name=excluded.name;
      insert into public.paper_journals values(paper_key,entity) on conflict(paper_id) do update set journal_id=excluded.journal_id;
    end if;
    delete from public.paper_authors where paper_id=paper_key;
    for author_record in select value as data,ordinality as seq from jsonb_array_elements(coalesce(merged->'authors','[]')) with ordinality loop
      if nullif(author_record.data->>'name','') is null then continue; end if;
      -- Without ORCID a display-name match is ambiguous. Assign a paper-specific key.
      entity:=coalesce(nullif(author_record.data->>'orcid',''),paper_key||'#'||author_record.seq);
      insert into public.authors values(entity,author_record.data->>'name',author_record.data->>'orcid') on conflict(id) do nothing;
      insert into public.paper_authors values(paper_key,entity,author_record.seq) on conflict do nothing;
    end loop;
    processed:=processed+1;
  end loop;
  return processed;
end $$;
create function public.browse_entities(p_kind text default 'journals',p_query text default '',p_limit int default 25)
returns table(id text,name text,identifier text,paper_count bigint) language sql stable set search_path='' as $$
  select e.id,e.name,e.identifier,count(*) from (
    select j.* from public.journals j join public.paper_journals p on p.journal_id=j.id where p_kind='journals'
    union all
    select coalesce(a.identifier,'name:'||lower(a.name)),a.name,a.identifier
    from public.authors a join public.paper_authors p on p.author_id=a.id where p_kind='authors'
  ) e where position(lower(p_query) in lower(e.name))>0 or position(lower(p_query) in lower(e.identifier))>0
  group by e.id,e.name,e.identifier order by count(*) desc,e.name,e.id limit least(100,greatest(1,p_limit))
$$;
create function scout_private.weight(p jsonb,key text,fallback numeric) returns numeric language sql immutable as $$
  select case when jsonb_typeof(p->'weights'->key)='number' then least(100,greatest(0,(p->'weights'->>key)::numeric)) else fallback end
$$;
create function scout_private.search_query(q text) returns tsquery language sql immutable as $$
  select websearch_to_tsquery('simple',regexp_replace(regexp_replace(q,'\mAND\M',' ','gi'),'\mNOT\M\s*','-','gi'))
$$;
create function public.feed(p_profile uuid default null,p_query text default '',p_mode text default 'latest',p_filters jsonb default '{}',p_after jsonb default null,p_limit int default 25)
returns jsonb language sql stable security invoker set search_path='' as $$
with context as (
  select coalesce((select preferences from public.profiles where id=p_profile and user_id=auth.uid()),'{}') prefs,
    auth.uid() uid, least(100,greatest(coalesce(p_limit,25),1)) n
), seeds as materialized (
  select p.id,p.data,p.search_document from public.papers p, context c
  where exists(select from public.saved_papers s where s.user_id=c.uid and s.paper_id=p.id)
     or exists(select from public.reading_history h where h.user_id=c.uid and h.paper_id=p.id)
     or exists(select from scout_private.words(c.prefs,'examples') e where lower(e) in (lower(p.id),lower(p.data->>'title'),lower(p.data->>'doi')))
     or p.id=p_filters->>'relatedTo'
  order by p.discovered_at desc,p.id limit 50
), candidates as (
  select p.*,c.prefs,c.uid,s.status,s.favorite,s.priority,h.viewed_at,
    nullif(p.data->>'publicationDate','') published,
    coalesce((p.data->>'citationCount')::bigint,0) citations,
    coalesce(p.data->'keywords','[]') keywords
  from public.papers p cross join context c
  left join public.saved_papers s on s.paper_id=p.id and s.user_id=c.uid
  left join public.reading_history h on h.paper_id=p.id and h.user_id=c.uid
  where (p_query='' or p.search_document @@ scout_private.search_query(p_query) or lower(p.data->>'doi')=lower(regexp_replace(p_query,'^https?://doi.org/','','i')))
    and (p_profile is null or exists(select from public.profiles where id=p_profile and user_id=c.uid))
    and not exists(select from public.feedback where user_id=c.uid and profile_id=p_profile and paper_id=p.id and dismissed)
    and not exists(select from scout_private.words(c.prefs,'excluded') e where e<>'' and p.search_document @@ phraseto_tsquery('simple',e))
    and (not exists(select from scout_private.words(c.prefs,'types')) or p.data->>'documentType' in (select scout_private.words(c.prefs,'types')))
    and (not coalesce((p_filters->>'openAccess')::boolean,false) or p.data->>'openAccess'='true')
    and (not(p_filters?'discoveredSince') or p.discovered_at>=(p_filters->>'discoveredSince')::timestamptz)
    and (not(p_filters?'from') or p.data->>'publicationDate'>=p_filters->>'from')
    and (not(p_filters?'to') or p.data->>'publicationDate'<=p_filters->>'to')
    and (not(p_filters?'type') or p.data->>'documentType'=p_filters->>'type')
    and (not(p_filters?'discipline') or p.data->'fieldsOfStudy' ? (p_filters->>'discipline'))
    and (not(p_filters?'journal') or lower(p.data->>'journal')=lower(p_filters->>'journal') or p.data->'issn' ? (p_filters->>'journal'))
    and (not(p_filters?'author') or exists(select from jsonb_array_elements(p.data->'authors') a where lower(a->>'name')=lower(p_filters->>'author') or a->>'orcid'=p_filters->>'author'))
    and coalesce((p.data->>'citationCount')::bigint,0)>=coalesce((p_filters->>'minCitations')::bigint,0)
    and (not(p_filters?'saved') or (s.paper_id is not null)=(p_filters->>'saved')::boolean)
    and (p_mode<>'library' or s.paper_id is not null)
    and (p_mode<>'reading' or s.status='reading' or (h.viewed_at is not null and coalesce(s.status,'') not in ('archived','completed')))
    and (not(p_filters?'status') or s.status=p_filters->>'status')
    and (not(p_filters?'collection') or exists(select from public.collection_papers cp where cp.user_id=c.uid and cp.paper_id=p.id and cp.collection_id=(p_filters->>'collection')::uuid))
    and (not(p_filters?'tag') or exists(select from public.paper_tags t where t.user_id=c.uid and t.paper_id=p.id and t.tag_id=(p_filters->>'tag')::uuid))
    and not exists(select from scout_private.words(p_filters,'tags') k where not exists(select from public.paper_tags t where t.user_id=c.uid and t.paper_id=p.id and t.tag_id=k::uuid))
    and (p_mode<>'digest' or exists(select from public.notifications n where n.user_id=c.uid and n.profile_id=p_profile and n.paper_id=p.id and n.created_at>=current_date-7))
), signals as (
  select c.*,
    (select t from (select scout_private.words(prefs,'topics') t union select scout_private.words(prefs,'disciplines') union select scout_private.words(prefs,'keywords')) terms
       where length(t)>0 and search_document @@ phraseto_tsquery('simple',t) order by length(t) desc limit 1) topic,
    exists(select from scout_private.words(prefs,'journals') j where lower(j)=lower(data->>'journal') or data->'issn' ? j) journal_match,
    exists(select from scout_private.words(prefs,'authors') name join lateral jsonb_array_elements(data->'authors') a on lower(a->>'name')=lower(name) or a->>'orcid'=name) author_match,
    exists(select from seeds x where x.id<>c.id and (exists(select from scout_private.words(x.data,'keywords') k where c.keywords ? k) or c.search_document @@ plainto_tsquery('simple',x.data->>'title'))) related_match,
    exists(select from seeds x where c.data->'references' ? (x.data->>'doi') or x.data->'references' ? (c.data->>'doi')) citation_link,
    case when published ~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$' then exp(-greatest(0,current_date-to_date(substr(published||'-01-01',1,10),'YYYY-MM-DD'))::numeric/60) else 0 end recency
  from candidates c
), totals as (
  select s.*,
    (case when topic is not null then scout_private.weight(prefs,'topics',40) else 0 end +
     journal_match::int*scout_private.weight(prefs,'journal',15) + author_match::int*scout_private.weight(prefs,'authors',10) +
     related_match::int*scout_private.weight(prefs,'examples',20) + citation_link::int*scout_private.weight(prefs,'citations',5) +
     recency*scout_private.weight(prefs,'recency',10)) raw_score,
    scout_private.weight(prefs,'topics',40)+scout_private.weight(prefs,'journal',15)+scout_private.weight(prefs,'authors',10)+scout_private.weight(prefs,'examples',20)+scout_private.weight(prefs,'citations',5)+scout_private.weight(prefs,'recency',10) possible,
    array_remove(array[case when topic is not null then 'Matches your interest in '||topic end,case when journal_match then 'Published in a journal you follow' end,case when author_match then 'Written by an author you follow' end,case when related_match then 'Shares terms with your research library or examples' end,case when citation_link then 'Citation link to your reading' end,case when recency>0.6 then 'Recently published' end],null) reasons
  from signals s
  where (p_mode<>'following' or journal_match or author_match)
    and (p_mode<>'related' or ((related_match or citation_link) and not exists(select from seeds x where x.id=s.id)))
), ranked as (
  select t.*,round(coalesce(100*raw_score/nullif(possible,0),0)) score from totals t
), ordered as (
  select r.*,case when p_mode='trending' then citations when p_mode='reading' then coalesce(extract(epoch from viewed_at),0)
       when p_mode in ('latest','library','digest') and p_query='' then 0
       else score + case when p_query<>'' then ts_rank(search_document,scout_private.search_query(p_query)) else 0 end end::numeric sort_value,
    coalesce(published,'') date_key
  from ranked r where score>=coalesce((p_filters->>'minRelevance')::int,0) and (p_mode<>'highly-relevant' or score>=coalesce((prefs->>'threshold')::int,40))
), page as materialized (
  select * from ordered where p_after is null or (sort_value,date_key,id)<((p_after->>'value')::numeric,p_after->>'date',p_after->>'id')
  order by sort_value desc,date_key desc,id desc limit (select n+1 from context)
), shown as (
  select * from page order by sort_value desc,date_key desc,id desc limit (select n from context)
)
select jsonb_build_object('papers',coalesce((select jsonb_agg(data||jsonb_build_object('score',score,'reasons',reasons,'saved',status is not null,'status',status,'favorite',favorite,'priority',priority) order by sort_value desc,date_key desc,id desc) from shown),'[]'),
  'next_cursor',case when (select count(*) from page)>(select n from context) then (select jsonb_build_object('value',sort_value,'date',date_key,'id',id) from shown order by sort_value,date_key,id limit 1) end)
$$;
create table scout_private.digest_state (profile_id uuid primary key references public.profiles on delete cascade, processed_at timestamptz not null);
grant select,insert,update on scout_private.digest_state to service_role;
create function public.generate_notifications() returns integer language plpgsql set search_path='' as $$
declare p record; s record; batch jsonb; item jsonb; after_cursor jsonb; previous_run timestamptz; category text; added integer:=0; row_count integer;
  original_sub text:=current_setting('request.jwt.claim.sub',true);
begin
  if not pg_try_advisory_xact_lock(17490381) then return 0; end if;
  for p in select * from public.profiles where preferences->>'frequency' in ('daily','weekly') loop
    select processed_at into previous_run from scout_private.digest_state where profile_id=p.id;
    if previous_run + (case when p.preferences->>'frequency'='daily' then interval '1 day' else interval '7 days' end) >now() then continue; end if;
    perform set_config('request.jwt.claim.sub',p.user_id::text,true);
    for s in select '' as query,'{}'::jsonb as filters,false as is_search union all
      select query,filters,true from public.saved_searches where user_id=p.user_id and notify loop
      after_cursor:=null;
      loop
        batch:=public.feed(p.id,s.query,'for-you',s.filters || jsonb_build_object('discoveredSince',coalesce(previous_run,p.created_at),'from',to_char(current_date-30,'YYYY-MM-DD')),after_cursor,100);
        for item in select value from jsonb_array_elements(batch->'papers') loop
          if s.is_search then category:='search';
          elsif item->'reasons' ? 'Written by an author you follow' then category:='author';
          elsif item->'reasons' ? 'Published in a journal you follow' then category:='journal';
          elsif exists(select from jsonb_array_elements_text(item->'reasons') v where v like 'Matches your interest in %') then category:='topic';
          else category:='relevance'; end if;
          if p.preferences ? 'categories' and not(p.preferences->'categories' ? category) then continue; end if;
          if not s.is_search and (item->>'score')::int<coalesce((p.preferences->>'threshold')::int,40) then continue; end if;
          insert into public.notifications(user_id,profile_id,paper_id,title,category) values(p.user_id,p.id,item->>'id',item->>'title',category) on conflict do nothing;
          get diagnostics row_count=row_count;
          added:=added+row_count;
        end loop;
        after_cursor:=nullif(batch->'next_cursor','null'::jsonb);
        exit when after_cursor is null;
      end loop;
    end loop;
    insert into scout_private.digest_state values(p.id,now()) on conflict(profile_id) do update set processed_at=excluded.processed_at;
  end loop;
  perform set_config('request.jwt.claim.sub',coalesce(original_sub,''),true);
  return added;
end $$;
create function public.library_bulk(p_ids text[],p_action text,p_value text default '') returns void language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null then raise insufficient_privilege; end if;
  if cardinality(p_ids) not between 1 and 500 then raise exception 'Select 1–500 papers'; end if;
  case p_action
  when 'save' then insert into public.saved_papers(paper_id) select distinct unnest(p_ids) on conflict do nothing;
  when 'remove' then delete from public.saved_papers where user_id=u and paper_id=any(p_ids);
  when 'status' then update public.saved_papers set status=p_value where user_id=u and paper_id=any(p_ids);
  when 'add-collection','move-collection' then
    if p_action='move-collection' then delete from public.collection_papers where user_id=u and paper_id=any(p_ids); end if;
    insert into public.collection_papers(collection_id,paper_id) select distinct p_value::uuid,unnest(p_ids) on conflict do nothing;
  when 'add-tag' then insert into public.paper_tags(tag_id,paper_id) select distinct p_value::uuid,unnest(p_ids) on conflict do nothing;
  when 'remove-tag' then delete from public.paper_tags where user_id=u and paper_id=any(p_ids) and tag_id=p_value::uuid;
  else raise exception 'Unsupported action';
  end case;
end $$;
do $$
declare f regprocedure;
begin
  foreach f in array array['public.ingest_papers(jsonb)'::regprocedure,'public.discovery_queries()'::regprocedure,'public.generate_notifications()'::regprocedure] loop
    execute format('revoke all on function %s from public, anon, authenticated',f);
    execute format('grant execute on function %s to service_role',f);
  end loop;
  foreach f in array array['public.feed(uuid,text,text,jsonb,jsonb,integer)'::regprocedure,'public.browse_entities(text,text,integer)'::regprocedure,'public.account_export()'::regprocedure,'public.account_delete()'::regprocedure,'public.request_refresh()'::regprocedure,'public.is_admin()'::regprocedure,'public.admin_health()'::regprocedure,'public.library_bulk(text[],text,text)'::regprocedure] loop
    execute format('revoke all on function %s from public, anon',f);
    execute format('grant execute on function %s to authenticated, service_role',f);
  end loop;
end $$;
commit;
