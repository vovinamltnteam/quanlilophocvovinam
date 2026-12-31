-- V9 PRO 9.0.1: Run only after deploying the updated API and confirming V8/V9.
-- Irreversibly removes the retired CCCD field from active profiles,
-- V8 trash and V8 application backups. All other fields remain unchanged.
begin;
do $$
begin
  if to_regclass('vovinam.v8_backups') is null
     or to_regclass('vovinam.v8_trash') is null
     or to_regclass('vovinam.v9_records') is null then
    raise exception 'Run migrations 005 and 006 first; do not reset the database.';
  end if;
  if not exists(select 1 from vovinam.state where id=1 and data->>'v8Enabled'='true') then
    raise exception 'V8 must be enabled.';
  end if;
end;
$$;
select id from vovinam.state where id=1 for update;
select set_config('vovinam.v8_write','on',true);
update vovinam.state
set data=jsonb_set(data,'{students}',(
  select coalesce(jsonb_agg(s.value-'cccd' order by s.ordinality),'[]'::jsonb)
  from jsonb_array_elements(data->'students') with ordinality s(value,ordinality)
),false), revision=revision+1, updated_at=now()
where id=1 and jsonb_path_exists(data,'$.students[*].cccd');
update vovinam.v8_backups
set data=jsonb_set(data,'{students}',(
  select coalesce(jsonb_agg(s.value-'cccd' order by s.ordinality),'[]'::jsonb)
  from jsonb_array_elements(data->'students') with ordinality s(value,ordinality)
),false)
where jsonb_path_exists(data,'$.students[*].cccd');
update vovinam.v8_trash set profile=profile-'cccd'
where profile ? 'cccd';
-- Prevent stale/old deployments from reintroducing the field.
do $$
begin
  if not exists(select 1 from pg_constraint where conrelid='vovinam.state'::regclass and conname='v9_no_cccd_state') then
    alter table vovinam.state add constraint v9_no_cccd_state check (not jsonb_path_exists(data,'$.students[*].cccd'));
  end if;
  if not exists(select 1 from pg_constraint where conrelid='vovinam.v8_backups'::regclass and conname='v9_no_cccd_backup') then
    alter table vovinam.v8_backups add constraint v9_no_cccd_backup check (not jsonb_path_exists(data,'$.students[*].cccd'));
  end if;
  if not exists(select 1 from pg_constraint where conrelid='vovinam.v8_trash'::regclass and conname='v9_no_cccd_trash') then
    alter table vovinam.v8_trash add constraint v9_no_cccd_trash check (not (profile ? 'cccd'));
  end if;
end;
$$;
commit;
