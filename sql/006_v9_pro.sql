-- V9 PRO: additions only. No legacy state, accounts or payment records are modified.
begin;
do $$ begin
  if not exists(select 1 from vovinam.state where id=1 and data->>'v8Enabled'='true') then
    raise exception 'V9 requires the V8 migration (005_v8_stability.sql) first.';
  end if;
end $$;
create table if not exists vovinam.v9_records (
  id uuid primary key,
  kind text not null check(kind in ('registration','leave','schedule','exam','exam_result','evaluation','lesson','event','achievement','notice','transfer','coach_profile','product','stock_move')),
  payload jsonb not null check(jsonb_typeof(payload)='object'),
  creator_id text not null,
  version integer not null default 1 check(version>=1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists v9_records_kind_time on vovinam.v9_records(kind,updated_at desc,id);
create index if not exists v9_records_student on vovinam.v9_records((payload->>'studentId'),kind);
create index if not exists v9_records_club on vovinam.v9_records((payload->>'club'),kind);
alter table vovinam.v9_records enable row level security;
revoke all on vovinam.v9_records from public,anon,authenticated;
commit;
