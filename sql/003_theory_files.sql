-- V6: private study material storage; run once on the existing Vovinam DB.
-- Safe to run again; does not change student records, passwords or attendance.
begin;
create table if not exists vovinam.theory_files (
  id uuid primary key,
  title text not null check(char_length(title) between 1 and 160),
  belt text not null check(char_length(belt) between 1 and 80),
  belt_key text not null check(char_length(belt_key) between 1 and 160),
  filename text not null check(char_length(filename) between 1 and 180),
  file_type text not null check(file_type in ('pdf','docx','pptx','xlsx')),
  size_bytes integer not null check(size_bytes between 1 and 10485760),
  part_count integer not null check(part_count between 1 and 10),
  published boolean not null default false,
  created_by uuid not null references vovinam.accounts(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists vovinam.theory_parts (
  file_id uuid not null references vovinam.theory_files(id) on delete cascade,
  part_index integer not null check(part_index between 0 and 9),
  content bytea not null check(octet_length(content) between 1 and 1048576),
  primary key(file_id,part_index)
);
create index if not exists vvn_theory_belt on vovinam.theory_files(belt_key,published);
alter table vovinam.theory_files enable row level security;
alter table vovinam.theory_parts enable row level security;
revoke all on vovinam.theory_files,vovinam.theory_parts from public,anon,authenticated;
commit;
