begin;
create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  query_hash text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running','ok','partial','failed')),
  requests integer not null default 0,
  records integer not null default 0,
  error text
);
create index ingestion_runs_source_started on public.ingestion_runs(source,started_at desc);
create table public.ingestion_checkpoints (
  source text not null,
  query_hash text not null,
  last_success timestamptz,
  lease uuid,
  lease_until timestamptz,
  primary key(source,query_hash)
);
alter table public.ingestion_runs enable row level security;
alter table public.ingestion_checkpoints enable row level security;
revoke all on public.ingestion_runs,public.ingestion_checkpoints from public,anon,authenticated;
grant select on public.ingestion_runs to authenticated;
create policy admin_ingestion_runs on public.ingestion_runs for select to authenticated using (public.is_admin());
grant all on public.ingestion_runs, public.ingestion_checkpoints to service_role;

create function public.claim_ingestion(p_source text,p_query_hash text,p_interval_hours integer)
returns table(run_id uuid,last_success timestamptz) language plpgsql set search_path='' as $$
declare checkpoint public.ingestion_checkpoints; run uuid := gen_random_uuid();
begin
  insert into public.ingestion_checkpoints(source,query_hash) values(p_source,p_query_hash)
  on conflict do nothing;
  select * into checkpoint from public.ingestion_checkpoints c where c.source=p_source and c.query_hash=p_query_hash for update;
  if checkpoint.lease_until>now() or checkpoint.last_success + make_interval(hours=>greatest(0,p_interval_hours)) > now() then return; end if;
  update public.ingestion_runs set finished_at=now(),status='failed',error='Worker lease expired' where id=checkpoint.lease and status='running';
  insert into public.ingestion_runs(id,source,query_hash) values(run,p_source,p_query_hash);
  update public.ingestion_checkpoints c set lease=run,lease_until=now()+ interval '30 minutes'
  where c.source=p_source and c.query_hash=p_query_hash;
  return query select run,checkpoint.last_success;
end $$;

create function public.finish_ingestion(p_run uuid,p_status text,p_requests integer,p_records integer,p_error text)
returns void language plpgsql set search_path='' as $$
declare checkpoint public.ingestion_checkpoints; started timestamptz;
begin
  select * into checkpoint from public.ingestion_checkpoints c where c.lease=p_run for update;
  if not found then return; end if;
  update public.ingestion_runs set status=p_status,requests=p_requests,records=p_records,error=p_error,finished_at=now()
    where id=p_run returning started_at into started;
  update public.ingestion_checkpoints set lease=null,lease_until=null,
    last_success=case when p_status='ok' then started else checkpoint.last_success end
    where lease=p_run;
end $$;
revoke all on function public.claim_ingestion(text,text,integer),public.finish_ingestion(uuid,text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.claim_ingestion(text,text,integer),public.finish_ingestion(uuid,text,integer,integer,text) to service_role;
commit;
