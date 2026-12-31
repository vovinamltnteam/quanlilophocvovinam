import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {scopedState,normalizeState,emptyState,withoutCccd} from '../server/domain.mjs';
import {persistState,backupData} from '../server/stability.mjs';
const read=n=>fs.readFileSync(new URL('../sql/'+n,import.meta.url),'utf8');
test('007 removes only CCCD from active profiles, backups and trash; repeatable; rejects stale writes',async()=>{
 const db=new PGlite();
 try{
  await db.exec('create role anon;create role authenticated;');
  for(const n of fs.readdirSync(new URL('../sql/',import.meta.url)).filter(n=>n.startsWith('00')&&!n.startsWith('007')).sort())await db.exec(read(n));
  const old=(await db.query('select revision,data from vovinam.state where id=1')).rows[0];
  const data={...old.data,students:[{id:'a',studentCode:'VVN-A',name:'Test',cccd:'000000000001'},{id:'b',studentCode:'VVN-B',name:'Test B',cccd:''}],attendance:{'2026-01':{a:{'2026-01-01':'C'}}},tuition:{'2026-01':{a:{paid:true,amount:300000}}},logo:'example-logo'};
  await db.exec('begin;select set_config(\'vovinam.v8_write\',\'on\',true);');
  await db.query('update vovinam.state set data=$1 where id=1',[JSON.stringify(data)]);
  await db.query("insert into vovinam.v8_backups(id,revision,label,data) values('00000000-0000-4000-8000-000000000001',1,'test',$1)",[JSON.stringify(data)]);
  await db.query("insert into vovinam.v8_trash(student_id,profile,attendance,tuition) values('b',$1,'{}','{}')",[JSON.stringify(data.students[1])]);
  await db.exec('commit;');
  assert.deepEqual(scopedState(data,{role:'admin'}).students,withoutCccd(data).students);
  await db.exec(read('007_remove_cccd.sql'));
  await db.exec(read('007_remove_cccd.sql'));
  const after=(await db.query('select revision,data from vovinam.state where id=1')).rows[0];
  assert.equal(after.revision,old.revision+1);
  assert.deepEqual(after.data,withoutCccd(data));
  assert.deepEqual((await db.query('select data from vovinam.v8_backups')).rows[0].data,withoutCccd(data));
  assert.deepEqual((await db.query('select profile from vovinam.v8_trash')).rows[0].profile,withoutCccd(data).students[1]);
  await db.exec("begin;select set_config('vovinam.v8_write','on',true)");
  await assert.rejects(db.query('update vovinam.state set data=$1 where id=1',[JSON.stringify(data)]),/v9_no_cccd_state/);
  await db.exec('rollback');
 }finally{await db.close();}
});
