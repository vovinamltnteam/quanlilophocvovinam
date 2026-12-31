-- V6: allow one theory document to be assigned to several belt levels.
-- Additive migration; existing records and uploaded bytes remain unchanged.
begin;
alter table vovinam.theory_files
  add column if not exists belt_labels text[],
  add column if not exists belt_keys text[];
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='vovinam.theory_files'::regclass
      and conname='vvn_theory_belt_arrays'
  ) then
    alter table vovinam.theory_files add constraint vvn_theory_belt_arrays check (
      (belt_labels is null and belt_keys is null)
      or (
        belt_labels is not null and belt_keys is not null
        and array_position(belt_labels,null) is null and array_position(belt_keys,null) is null
        and cardinality(belt_labels) between 1 and 30
        and cardinality(belt_labels)=cardinality(belt_keys)
        and belt_labels[1]=belt and belt_keys[1]=belt_key
      )
    );
  end if;
end $$;
commit;
