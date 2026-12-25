-- Run once in Supabase SQL Editor. No passwords or student data included.
begin;
create schema if not exists vovinam;
revoke all on schema vovinam from public, anon, authenticated;
create table if not exists vovinam.state (
  id integer primary key check(id=1),
  revision integer not null default 0 check(revision>=0),
  data jsonb not null default '{"students":[],"attendance":{},"tuition":{},"ledger":[],"logo":"","logoScale":100,"bankInfo":{"bankName":"","accountNo":"","accountHolder":"","qrImage":"","qrScale":100,"qrFit":"contain","showQr":false}}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into vovinam.state(id) values(1) on conflict do nothing;
create table if not exists vovinam.accounts (
  id uuid primary key,
  login text not null,
  display_name text not null,
  role text not null check(role in ('admin','coach','student')),
  student_id text,
  clubs jsonb not null default '[]'::jsonb,
  password_hash text not null,
  active boolean not null default true,
  must_change boolean not null default true,
  created_at timestamptz not null default now(),
  check ((role='student' and student_id is not null) or (role<>'student' and student_id is null)),
  unique(role,login), unique(student_id)
);
create table if not exists vovinam.sessions (
  token_hash text primary key,
  account_id uuid not null references vovinam.accounts(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists vvn_sessions_account on vovinam.sessions(account_id);
create index if not exists vvn_sessions_expiry on vovinam.sessions(expires_at);
create table if not exists vovinam.rate_limits (
  key text primary key,
  window_at timestamptz not null,
  count integer not null check(count>0)
);
create table if not exists vovinam.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references vovinam.accounts(id),
  event text not null,
  revision integer,
  created_at timestamptz not null default now()
);
alter table vovinam.state enable row level security;
alter table vovinam.accounts enable row level security;
alter table vovinam.sessions enable row level security;
alter table vovinam.rate_limits enable row level security;
alter table vovinam.audit_log enable row level security;
revoke all on all tables in schema vovinam from public, anon, authenticated;
revoke all on all sequences in schema vovinam from public, anon, authenticated;
commit;
