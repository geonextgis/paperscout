-- Run as database owner on a disposable migrated database. All fixtures are synthetic.
begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values ('11000000-0000-4000-8000-000000000001'),('11000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000001',true);
insert into public.profiles(id,name,preferences) values ('22000000-0000-4000-8000-000000000001','Test profile','{"topics":["synthetic"],"frequency":"daily","threshold":20}');
reset role;
set local role service_role;
select public.ingest_papers(jsonb_build_array(
jsonb_build_object('id','test:one','doi','https://doi.org/10.0000/SYNTHETIC','title','Synthetic first result','authors','[{"name":"Example Author","orcid":"test-author"}]'::jsonb,'journal','Test venue','issn','["0000-0000"]'::jsonb,'sources','["crossref"]'::jsonb,'publicationDate',current_date),
jsonb_build_object('id','test:two','title','Synthetic second result','authors','[]'::jsonb,'sources','["datacite"]'::jsonb,'publicationDate',current_date),
jsonb_build_object('id','test:three','title','Unrelated result','authors','[]'::jsonb,'sources','["crossref"]'::jsonb,'publicationDate','2020')));
select public.ingest_papers('[{"id":"test:again","doi":"10.0000/synthetic","title":"Secondary title","abstract":"A secondary abstract","authors":[],"sources":["europepmc"]}]');
do $$
begin
  assert (select count(*)=1 from public.papers where id='doi:10.0000/synthetic' and data->>'title'='Synthetic first result' and data->>'abstract'='A secondary abstract' and jsonb_array_length(data->'sources')=2);
  assert exists(select from public.discovery_queries() where kind='topic' and query='synthetic');
  assert public.generate_notifications()=2;
  assert public.generate_notifications()=0;
end $$;
reset role;
set local role authenticated;
insert into public.saved_papers(paper_id,notes) values ('test:two','Only reader one can see this');
insert into public.collections(id,name) values('33000000-0000-4000-8000-000000000001','Collection');
insert into public.tags(id,name) values('44000000-0000-4000-8000-000000000001','Tag');
select public.library_bulk(array['test:two'],'add-tag','44000000-0000-4000-8000-000000000001');
select public.library_bulk(array['test:two'],'add-collection','33000000-0000-4000-8000-000000000001');
do $$
declare page jsonb; page2 jsonb; profile_id uuid:='22000000-0000-4000-8000-000000000001';
begin
  assert jsonb_array_length(public.feed(profile_id,'','library','{"tags":["44000000-0000-4000-8000-000000000001"]}')->'papers')=1;
  page:=public.feed(profile_id,'"synthetic" NOT unrelated','for-you','{}',null,1);
  assert jsonb_array_length(page->'papers')=1 and jsonb_typeof(page->'next_cursor')='object';
  page2:=public.feed(profile_id,'"synthetic" NOT unrelated','for-you','{}',page->'next_cursor',1);
  assert jsonb_array_length(page2->'papers')=1 and page2->'next_cursor'='null'::jsonb;
  assert page->'papers'->0->>'id'<>page2->'papers'->0->>'id';
  assert (page->'papers'->0->>'score')::int>=40;
  assert (public.account_export()->'saved_papers'->0->>'notes')='Only reader one can see this';
  assert public.request_refresh()=public.request_refresh();
  assert exists(select from public.browse_entities('journals','0000-0000') where paper_count=1);
  assert exists(select from public.browse_entities('authors','test-author') where paper_count=1);
  assert not public.is_admin();
  begin perform public.admin_health(); raise exception 'admin permission leak'; exception when insufficient_privilege then null; end;
  begin perform public.ingest_papers('[]'); raise exception 'catalogue write permission leak'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000002',true);
insert into public.saved_papers(paper_id) values ('test:two');
do $$
begin
  assert (select count(*)=0 from public.collections);
  assert (select count(*)=0 from public.profiles);
  assert (select count(*)=0 from public.notifications);
  assert jsonb_array_length(public.feed('22000000-0000-4000-8000-000000000001')->'papers')=0;
  assert public.account_export()->'saved_papers'->0->>'notes'='';
  begin
    insert into public.collection_papers(collection_id,paper_id) values('33000000-0000-4000-8000-000000000001','test:two');
    raise exception 'Membership escaped owner boundary';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.saved_papers(user_id,paper_id) values('11000000-0000-4000-8000-000000000001','test:three');
    raise exception 'Forged owner accepted';
  exception when insufficient_privilege then null; end;
end $$;
select public.account_delete();
reset role;
insert into scout_private.admins values('11000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000001',true);
delete from public.collections;
do $$
begin
  assert public.is_admin();
  assert (public.admin_health()->>'users')::int>=1;
  assert (select count(*)=0 from public.collection_papers);
  assert (select count(*)=1 from public.saved_papers);
end $$;
reset role;
do $$
begin
  assert (select count(*)=0 from auth.users where id='11000000-0000-4000-8000-000000000002');
  assert (select count(*)=0 from public.saved_papers where user_id='11000000-0000-4000-8000-000000000002');
  assert exists(select from scout_private.audit_log where action='view health');
end $$;
rollback;
