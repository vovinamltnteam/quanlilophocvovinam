-- Vovinam V6: add parent accounts to an existing installation.
-- Run AFTER initial 001_init.sql, BEFORE uploading the new code.
-- Idempotent. No existing records, sessions, or passwords are deleted.
begin;
alter table vovinam.accounts add column if not exists parent_student_ids jsonb not null default '[]'::jsonb;
alter table vovinam.accounts drop constraint if exists accounts_role_check;
alter table vovinam.accounts add constraint accounts_role_check check (role in ('admin','coach','student','parent'));
alter table vovinam.accounts drop constraint if exists vvn_parent_links_check;
alter table vovinam.accounts add constraint vvn_parent_links_check check (
  jsonb_typeof(parent_student_ids)='array' and (role='parent' or parent_student_ids='[]'::jsonb)
);
commit;
