-- Disposable database only. Synthetic fixtures roll back, including account deletion.
\set ON_ERROR_STOP on
begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values ('51000000-0000-4000-8000-000000000001'),('51000000-0000-4000-8000-000000000002');
insert into public.papers(id,data) values ('security:one','{"id":"security:one","title":"Synthetic security fixture","authors":[],"sources":[]}');
insert into public.ingestion_runs(source,query_hash,error) values ('synthetic','private-query','Private provider error');

set local role authenticated;
select set_config('request.jwt.claim.sub','51000000-0000-4000-8000-000000000001',true);
insert into public.profiles(id,name) values ('52000000-0000-4000-8000-000000000001','Private profile');
insert into public.saved_papers(paper_id,notes) values ('security:one','Private notes');
insert into public.collections(id,name) values ('53000000-0000-4000-8000-000000000001','Private collection');
insert into public.tags(id,name) values ('54000000-0000-4000-8000-000000000001','Private tag');
insert into public.collection_papers(collection_id,paper_id) values ('53000000-0000-4000-8000-000000000001','security:one');
insert into public.paper_tags(tag_id,paper_id) values ('54000000-0000-4000-8000-000000000001','security:one');
insert into public.feedback(profile_id,paper_id) values ('52000000-0000-4000-8000-000000000001','security:one');
insert into public.reading_history(paper_id) values ('security:one');
insert into public.saved_searches(name,query) values ('Private search','Private query');
reset role;
insert into public.notifications(user_id,profile_id,paper_id,title,category) values ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','security:one','Private notification','topic');

-- A second reader cannot see, update or delete any of the first reader's rows.
set local role authenticated;
select set_config('request.jwt.claim.sub','51000000-0000-4000-8000-000000000002',true);
do $$
declare t text; n bigint; exported jsonb := public.account_export();
begin
  foreach t in array array['profiles','saved_papers','collections','tags','collection_papers','paper_tags','feedback','reading_history','saved_searches','notifications'] loop
    execute format('select count(*) from public.%I',t) into n;
    assert n=0, 'Cross-user SELECT leak: '||t;
    assert exported->t='[]'::jsonb, 'Cross-user export leak: '||t;
    if t='notifications' then
      update public.notifications set read=read;
    else
      execute format('update public.%I set user_id=user_id',t);
    end if;
    get diagnostics n=row_count;
    assert n=0, 'Cross-user UPDATE leak: '||t;
    if t<>'notifications' then
      execute format('delete from public.%I',t);
      get diagnostics n=row_count;
      assert n=0, 'Cross-user DELETE leak: '||t;
    end if;
  end loop;
  assert exported->'bibliography'='[]'::jsonb, 'Cross-user bibliography leak';
  assert (select count(*)=0 from public.ingestion_runs), 'Worker errors visible to reader';
  begin
    insert into scout_private.admins values(auth.uid());
    raise exception 'Self-promotion to administrator accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.claim_ingestion('synthetic','forged',0);
    raise exception 'Reader claimed worker job';
  exception when insufficient_privilege then null; end;
  begin
    perform public.discovery_queries();
    raise exception 'Reader accessed other users discovery interests';
  exception when insufficient_privilege then null; end;
end $$;
-- Cross-owner relationships must fail even when the reader saves the same paper.
insert into public.saved_papers(paper_id) values ('security:one');
do $$
begin
  begin
    insert into public.paper_tags(tag_id,paper_id) values ('54000000-0000-4000-8000-000000000001','security:one');
    raise exception 'Foreign tag accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.feedback(profile_id,paper_id) values ('52000000-0000-4000-8000-000000000001','security:one');
    raise exception 'Foreign profile accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.collections(name,parent_id) values ('Forged child','53000000-0000-4000-8000-000000000001');
    raise exception 'Foreign parent accepted';
  exception when foreign_key_violation then null; end;
  begin
    perform public.library_bulk(array['security:one'],'move-collection','53000000-0000-4000-8000-000000000001');
    raise exception 'Bulk operation accepted foreign collection';
  exception when foreign_key_violation then null; end;
end $$;

-- Anonymous clients may read catalogue metadata, never personal tables or RPCs.
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare t text;
begin
  assert exists(select from public.papers where id='security:one');
  foreach t in array array['profiles','saved_papers','collections','tags','collection_papers','paper_tags','feedback','reading_history','saved_searches','notifications','refresh_requests','ingestion_runs','ingestion_checkpoints'] loop
    begin
      execute format('select * from public.%I',t);
      raise exception 'Anonymous private table access: %',t;
    exception when insufficient_privilege then null; end;
  end loop;
  begin perform public.account_export(); raise exception 'Anonymous account export'; exception when insufficient_privilege then null; end;
  begin perform public.account_delete(); raise exception 'Anonymous account deletion'; exception when insufficient_privilege then null; end;
  begin perform public.admin_health(); raise exception 'Anonymous admin access'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Admin privileges reveal operational status, while personal data stays isolated.
insert into scout_private.admins values ('51000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','51000000-0000-4000-8000-000000000002',true);
do $$
begin
  assert public.is_admin();
  assert (select count(*)=1 from public.ingestion_runs);
  assert (select count(*)=0 from public.profiles), 'Admin gained private profile access';
  assert (select count(*)=1 from public.saved_papers where notes=''), 'Admin gained private note access';
end $$;
select public.account_delete();
reset role;
-- Check that blocked writes and deletion did not damage the other account.
do $$
declare t text; n bigint;
begin
  assert exists(select from auth.users where id='51000000-0000-4000-8000-000000000001');
  assert not exists(select from auth.users where id='51000000-0000-4000-8000-000000000002');
  foreach t in array array['profiles','saved_papers','collections','tags','collection_papers','paper_tags','feedback','reading_history','saved_searches','notifications'] loop
    execute format('select count(*) from public.%I where user_id=$1',t) into n using '51000000-0000-4000-8000-000000000001'::uuid;
    assert n=1, 'Other account data damaged: '||t;
  end loop;
end $$;
rollback;
