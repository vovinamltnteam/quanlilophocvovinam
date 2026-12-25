import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {useTestPool} from '../server/db.mjs';
import {handle} from '../api/vovinam.mjs';
import {dateVN} from '../server/domain.mjs';

test('Production API + temporary PostgreSQL engine: setup, save, roles, passwords, conflict, logout, export audit',async()=>{
  process.env.NODE_ENV='test';process.env.ADMIN_SETUP_TOKEN='local-test-only-setup-token-0123456789';
  const db=new PGlite();
  try{
    await db.exec('create role anon;create role authenticated;');
    await db.exec(await readFile(new URL('../sql/001_init.sql',import.meta.url),'utf8'));
    const fakePool={query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
    useTestPool(fakePool);
    const origin='http://localhost:8080';
    async function api(action,data={},cookie='',expected=200,requestOrigin=origin){
      const res=await handle(new Request(origin+'/api/vovinam',{method:'POST',headers:{'content-type':'application/json',origin:requestOrigin,cookie,'x-vercel-forwarded-for':'192.0.2.19'},body:JSON.stringify({action,...data})}));
      const result=await res.json();assert.equal(res.status,expected,action+': '+JSON.stringify(result));
      return {...result,cookie:res.headers.get('set-cookie')?.split(';')[0]||cookie,header:res.headers.get('set-cookie')};
    }
    assert.equal((await api('status')).configured,false);
    await api('setup',{setupToken:'wrong',username:'localadmin',name:'Admin test',password:'Local-test-Password-01'},'',403);
    await api('status',{},'',403,'https://other.invalid');
    const admin=await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'localadmin',name:'Admin test',password:'Local-test-Password-01'});
    assert.ok(admin.header.includes('HttpOnly')&&admin.header.includes('SameSite=Strict'));assert.equal(admin.data.students.length,0);
    assert.equal((await api('status')).configured,true);
    await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'second',name:'Admin test',password:'Local-test-Password-01'},'',409);
    await api('me',{},'',401);
    const pupils=[
      {id:'test_a',studentCode:'VVN-A',name:'Test A',clb:'CLB A',belt:'Lam đai',status:'Đang học',baseFee:0,discount:0,phone:'0000000000',cccd:'012345678901',address:'Private test address'},
      {id:'test_b',studentCode:'VVN-B',name:'Test B',clb:'CLB B',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0}
    ];
    const saved=await api('save',{revision:admin.revision,data:{...admin.data,students:pupils}},admin.cookie);
    assert.equal(saved.data.students[0].baseFee,0);assert.equal(saved.data.students.length,2);
    await api('save',{revision:admin.revision,data:admin.data},admin.cookie,409);
    await api('save',{revision:saved.revision,data:{...saved.data,students:[pupils[0]]}},admin.cookie,400);
    await api('account_create',{role:'coach',username:'coach-test@example.invalid',password:'Temp-Password-1234',clubs:['CLB A']},admin.cookie);
    await api('student_password',{studentId:'test_a',password:'Temp-Password-Student-123'},admin.cookie);
    let coach=await api('login',{role:'coach',username:'coach-test@example.invalid',password:'Temp-Password-1234'});
    assert.equal(coach.session.mustChange,true);assert.equal(coach.data,null);
    await api('save',{revision:saved.revision,data:{}},coach.cookie,403);
    coach=await api('password',{oldPassword:'Temp-Password-1234',newPassword:'Fresh-Coach-Password-1234'},coach.cookie);
    assert.equal(coach.data.students.length,1);assert.equal(coach.data.students[0].id,'test_a');assert.equal('cccd' in coach.data.students[0],false);assert.equal('phone' in coach.data.students[0],false);assert.deepEqual(coach.data.tuition,{});
    const day=dateVN(),m=day.slice(0,7);
    await api('save',{revision:coach.revision,data:{...coach.data,attendance:{[m]:{test_b:{[day]:'C'}}}}},coach.cookie,403);
    const coachSaved=await api('save',{revision:coach.revision,data:{...coach.data,students:[],bankInfo:{accountNo:'evil'},attendance:{[m]:{test_a:{[day]:'C'}}}}},coach.cookie);
    assert.equal(coachSaved.data.students.length,1);
    const adminNew=await api('me',{},admin.cookie);assert.equal(adminNew.data.students.length,2);assert.equal(adminNew.data.bankInfo.accountNo,'');assert.equal(adminNew.data.attendance[m].test_a[day],'C');
    let student=await api('login',{role:'student',username:'VVN-A',password:'Temp-Password-Student-123'});
    student=await api('password',{oldPassword:'Temp-Password-Student-123',newPassword:'Fresh-Student-Password-123'},student.cookie);
    assert.equal(student.data.students.length,1);assert.equal(student.data.students[0].id,'test_a');assert.equal('cccd' in student.data.students[0],false);assert.equal(student.data.attendance[m].test_a[day],'C');
    await api('save',{revision:student.revision,data:student.data},student.cookie,403);
    const audits=await api('audit',{},admin.cookie);assert.ok(audits.rows.length>=6);await api('audit',{},student.cookie,403);
    const dbRows=await db.query('select password_hash from vovinam.accounts');
    assert.ok(dbRows.rows.every(row=>row.password_hash.startsWith('scrypt-v1$')&&!row.password_hash.includes('Password')));
    await api('account_disable',{role:'coach',username:'coach-test@example.invalid'},admin.cookie);
    await api('me',{},coach.cookie,401);
    await api('logout',{},student.cookie);
    await api('me',{},student.cookie,401);
    console.log('Verified: zero seeded records, setup once, database writes, role-scoped data, tamper rejection, password hashing/rotation, session revocation, concurrent-write conflict, audit and logout.');
  }finally{await db.close();delete process.env.ADMIN_SETUP_TOKEN;}
});
