import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {useTestPool} from '../server/db.mjs';
import {handle} from '../api/vovinam.mjs';
test('Combined family login preserves account roles, scoped child access and collision handling',async()=>{
 process.env.NODE_ENV='test';process.env.ADMIN_SETUP_TOKEN='test-only-setup-token-012345678901';
 const db=new PGlite();
 try{
  await db.exec('create role anon;create role authenticated;');
  for(const file of ['001_init.sql','002_parent_accounts.sql'])await db.exec(await readFile(new URL('../sql/'+file,import.meta.url),'utf8'));
  useTestPool({query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}})});
  const origin='http://localhost:8080';
  async function api(action,params={},cookie='',status=200){
    const res=await handle(new Request(origin+'/api/vovinam',{method:'POST',headers:{'content-type':'application/json',origin,cookie,'x-vercel-forwarded-for':'192.0.2.53'},body:JSON.stringify({action,...params})}));
    const body=await res.json();assert.equal(res.status,status,action+' '+JSON.stringify(body).slice(0,220));return {...body,cookie:res.headers.get('set-cookie')?.split(';')[0]||cookie,setCookie:res.headers.get('set-cookie')};
  }
  let admin=await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'admin-test',name:'Admin',password:'AdminTest!123'});
  const s={id:'family_a',studentCode:'VVN-A',name:'Example A',dob:'2014-09-05',phone:'0910000000',personalPhone:'0910000000',status:'Đang học',clb:'A',belt:'Lam đai',baseFee:300000,discount:0};
  const b={...s,id:'family_b',studentCode:'VVN-B',name:'Example B',personalPhone:'0930000000'};
  const c={...s,id:'family_c',studentCode:'VVN-C',name:'Example C',phone:'0940000000',personalPhone:'0950000000'};
  admin=await api('save',{revision:admin.revision,data:{...admin.data,students:[s,b,c]}},admin.cookie);
  admin=await api('student_password',{studentId:s.id,mode:'dob'},admin.cookie);
  admin=await api('student_password',{studentId:b.id,password:'Another8!'},admin.cookie);
  admin=await api('parent_create',{username:s.phone,name:'Parent',studentIds:[s.id,b.id],password:'ParTest8!'},admin.cookie);
  let stu=await api('login',{role:'family',username:'VVN-A',password:'05092014'});
  assert.equal(stu.session.role,'student');assert.equal(stu.session.mustChange,true);assert.equal(stu.data,null);
  stu=await api('password',{oldPassword:'05092014',newPassword:'StuTest8!'},stu.cookie);
  assert.deepEqual(stu.data.students.map(x=>x.id),[s.id]);
  const byPhone=await api('login',{role:'family',username:'+84 910000000',password:'StuTest8!'});
  assert.equal(byPhone.session.role,'student');assert.deepEqual(byPhone.data.students.map(x=>x.id),[s.id]);
  let par=await api('login',{role:'family',username:'091 000 0000',password:'ParTest8!'});
  assert.equal(par.session.role,'parent');assert.equal(par.session.mustChange,true);assert.equal(par.data,null);
  par=await api('password',{oldPassword:'ParTest8!',newPassword:'StuTest8!'},par.cookie);
  assert.deepEqual(par.data.students.map(x=>x.id),[s.id,b.id]);
  // Both roles match the same number and password. No session; explicit choice required.
  const collision=await api('login',{role:'family',username:s.phone,password:'StuTest8!'},'',409);
  assert.equal(collision.setCookie,null);
  const explicit=await api('login',{role:'parent',username:s.phone,password:'StuTest8!'});
  assert.equal(explicit.session.role,'parent');
  const explicitStu=await api('login',{role:'student',username:s.phone,password:'StuTest8!'});
  assert.equal(explicitStu.session.role,'student');
  const wrong=await api('login',{role:'family',username:s.phone,password:'Wrong8!A'},'',401);
  assert.equal(wrong.setCookie,null);
  // Family routing cannot authenticate supervisor/admin credentials or become an account role.
  await api('login',{role:'family',username:'admin-test',password:'AdminTest!123'},'',401);
  await api('account_create',{role:'family',username:'test-family',password:'TempPass8!'},admin.cookie,400);
  await api('save',{revision:explicit.revision,data:explicit.data},explicit.cookie,403);
  // The personal-phone alias remains available for a second student.
  const second=await api('login',{role:'family',username:b.personalPhone,password:'Another8!'});
  assert.equal(second.session.role,'student');assert.equal(second.session.studentId,b.id);
  // Login limits cannot be bypassed by alternating between family and explicit roles.
  for(let i=0;i<7;i++)await api('login',{role:i%2?'family':'student',username:b.personalPhone,password:'Incorrect9!'},'',401);
  await api('login',{role:'family',username:b.personalPhone,password:'Another8!'},'',429);
 }finally{await db.close();delete process.env.ADMIN_SETUP_TOKEN;}
});
