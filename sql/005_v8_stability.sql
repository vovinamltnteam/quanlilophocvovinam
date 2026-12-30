-- V8: run after 001–004. Does not reset any pupil, attendance, fee or account.
begin;
create table if not exists vovinam.v8_codes (
  code_key text primary key,
  student_id text not null unique,
  code_display text not null,
  issued_at timestamptz not null default now()
);
create table if not exists vovinam.v8_trash (
  student_id text primary key,
  profile jsonb not null,
  attendance jsonb not null,
  tuition jsonb not null,
  deleted_at timestamptz not null default now()
);
create table if not exists vovinam.v8_backups (
  id uuid primary key,
  revision integer not null,
  label text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table vovinam.v8_codes enable row level security;
alter table vovinam.v8_trash enable row level security;
alter table vovinam.v8_backups enable row level security;
revoke all on vovinam.v8_codes,vovinam.v8_trash,vovinam.v8_backups from public,anon,authenticated;
-- Serialize with concurrent state writes. Existing codes are registered.
select id from vovinam.state where id=1 for update;
insert into vovinam.v8_codes(code_key,student_id,code_display)
select lower(s->>'studentCode'),s->>'id',s->>'studentCode'
from vovinam.state cross join lateral jsonb_array_elements(data->'students') s
where id=1 on conflict do nothing;
update vovinam.state set data=data||'{"v8Enabled":true,"lockedMonths":[]}'::jsonb,
 revision=revision+1,updated_at=now()
where id=1 and coalesce(data->>'v8Enabled','false')<>'true';
-- Prevent an older deployment from changing the shared state after V8 is active.
-- The V8 API sets this transaction-local flag immediately before its guarded update.
create or replace function vovinam.v8_require_guarded_write() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  if old.data->>'v8Enabled'='true' and
     (current_setting('vovinam.v8_write',true) is distinct from 'on'
      or new.data->>'v8Enabled' is distinct from 'true') then
    raise exception 'V8 state writes must use the upgraded API' using errcode='55000';
  end if;
  return new;
end;
$$;
drop trigger if exists v8_guard_state on vovinam.state;
create trigger v8_guard_state before update on vovinam.state
for each row execute function vovinam.v8_require_guarded_write();
commit;
