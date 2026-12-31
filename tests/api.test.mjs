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
    await db.exec(await readFile(new URL('../sql/002_parent_accounts.sql',import.meta.url),'utf8'));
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
      {id:'test_a',studentCode:'VVN-A',name:'Test A',clb:'CLB A',belt:'Lam đai',status:'Đang học',baseFee:0,discount:0,phone:'0000000000',personalPhone:'0900000000',birthYear:'2013',cccd:'012345678901',address:'Private test address'},
      {id:'test_b',studentCode:'VVN-B',name:'Test B',clb:'CLB B',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0}
    ];
    const saved=await api('save',{revision:admin.revision,data:{...admin.data,students:pupils}},admin.cookie);
    assert.equal(saved.data.students[0].baseFee,0);assert.equal(saved.data.students.length,2);assert.equal(saved.data.students[0].personalPhone,'0900000000');assert.equal(saved.data.students[0].birthYear,'2013');
    await api('save',{revision:admin.revision,data:admin.data},admin.cookie,409);
    await api('save',{revision:saved.revision,data:{...saved.data,students:[pupils[0]]}},admin.cookie,400);
    await api('account_create',{role:'coach',username:'coach-test@example.invalid',password:'Temp-Password-1234',clubs:['CLB A']},admin.cookie);
    await api('student_password',{studentId:'test_a',password:'Temp-Password-Student-123'},admin.cookie);
    let coach=await api('login',{role:'coach',username:'coach-test@example.invalid',password:'Temp-Password-1234'});
    assert.equal(coach.session.mustChange,true);assert.equal(coach.data,null);
    await api('save',{revision:saved.revision,data:{}},coach.cookie,403);
    coach=await api('password',{oldPassword:'Temp-Password-1234',newPassword:'Fresh-Coach-Password-1234'},coach.cookie);
    assert.equal(coach.data.students.length,1);assert.equal(coach.data.students[0].id,'test_a');assert.equal('cccd' in coach.data.students[0],false);assert.equal('phone' in coach.data.students[0],false);assert.equal('personalPhone' in coach.data.students[0],false);assert.equal('birthYear' in coach.data.students[0],false);assert.deepEqual(coach.data.tuition,{});
    const day=dateVN(),m=day.slice(0,7);
    await api('save',{revision:coach.revision,data:{...coach.data,attendance:{[m]:{test_b:{[day]:'C'}}}}},coach.cookie,403);
    const coachSaved=await api('save',{revision:coach.revision,data:{...coach.data,students:[],bankInfo:{accountNo:'evil'},attendance:{[m]:{test_a:{[day]:'C'}}}}},coach.cookie);
    assert.equal(coachSaved.data.students.length,1);
    const adminNew=await api('me',{},admin.cookie);assert.equal(adminNew.data.students.length,2);assert.equal(adminNew.data.bankInfo.accountNo,'');assert.equal(adminNew.data.attendance[m].test_a[day],'C');
    let student=await api('login',{role:'student',username:'VVN-A',password:'Temp-Password-Student-123'});
    student=await api('password',{oldPassword:'Temp-Password-Student-123',newPassword:'Fresh-Student-Password-123'},student.cookie);
    assert.equal(student.data.students.length,1);assert.equal(student.data.students[0].id,'test_a');assert.equal('cccd' in student.data.students[0],false);assert.equal(student.data.attendance[m].test_a[day],'C');
    await api('save',{revision:student.revision,data:student.data},student.cookie,403);
    // Schedule a temporary leave and verify that PostgreSQL retains it on subsequent saves.
    const future=new Date(day+'T00:00:00Z');future.setUTCDate(future.getUTCDate()+1);const begin=future.toISOString().slice(0,10);future.setUTCDate(future.getUTCDate()+31);const back=future.toISOString().slice(0,10);
    const scheduled=structuredClone(adminNew.data);scheduled.students[0].statusHistory=[{date:begin,status:'Tạm nghỉ',reason:'Test'},{date:back,status:'Đang học',reason:'Học lại'}];
    scheduled.students[1].statusHistory=structuredClone(scheduled.students[0].statusHistory);
    const savedSchedule=await api('save',{revision:adminNew.revision,data:scheduled},admin.cookie);
    assert.equal(savedSchedule.data.students[0].statusHistory[1].date,back);
    await api('student_delete',{studentId:'test_b',revision:savedSchedule.revision},admin.cookie,409);
    await api('students_delete',{studentIds:['test_b'],revision:savedSchedule.revision},admin.cookie,409);
    const latest=await api('me',{},admin.cookie);
    const oldClient=structuredClone(latest.data);delete oldClient.students[0].statusHistory;
    await api('save',{revision:latest.revision,data:oldClient},admin.cookie,400);
    // Clear the future-only test schedule so the existing deletion suite remains unchanged.
    latest.data.students[0].statusHistory=[];latest.data.students[1].statusHistory=[];
    const restored=await api('save',{revision:latest.revision,data:latest.data},admin.cookie);
    adminNew.revision=restored.revision;
    // Deletion is an explicit admin action, with revision and history protection.
    await api('student_delete',{studentId:'test_b',revision:adminNew.revision},'',401);
    await api('student_delete',{studentId:'test_b',revision:adminNew.revision},coach.cookie,403);
    await api('student_delete',{studentId:'test_b',revision:adminNew.revision},student.cookie,403);
    await api('student_delete',{studentId:'test_a',revision:adminNew.revision},admin.cookie,409);
    const current=await api('me',{},admin.cookie);
    const extra=await api('save',{revision:current.revision,data:{...current.data,
      students:[...current.data.students,{...pupils[1],id:'test_c',studentCode:'VVN-C',name:'Paid test'},{...pupils[1],id:'test_d',studentCode:'VVN-D',name:'Unpaid fee test'}],
      attendance:{[m]:{...current.data.attendance[m],test_b:{}}},
      tuition:{[m]:{test_c:{paid:true,paidAt:'test date',amount:300000,baseFee:300000,discount:0},test_d:{paid:false,amount:300000,baseFee:300000,discount:0}}}
    }},admin.cookie);
    await api('student_delete',{studentId:'test_b',revision:current.revision},admin.cookie,409);
    await api('student_delete',{studentId:'test_c',revision:extra.revision},admin.cookie,409);
    await api('student_delete',{studentId:'test_d',revision:extra.revision},admin.cookie,409);
    await api('student_password',{studentId:'test_b',password:'Temp-Password-Delete-123'},admin.cookie);
    const deletedAccount=await api('login',{role:'student',username:'VVN-B',password:'Temp-Password-Delete-123'});
    const afterDelete=await api('student_delete',{studentId:'test_b',revision:extra.revision},admin.cookie);
    assert.equal(afterDelete.revision,extra.revision+1);
    assert.deepEqual(afterDelete.data.students.map(s=>s.id),['test_a','test_c','test_d']);
    assert.equal(afterDelete.data.attendance[m].test_a[day],'C');assert.equal(Object.hasOwn(afterDelete.data.attendance[m],'test_b'),false);
    assert.equal(afterDelete.data.tuition[m].test_c.paid,true);assert.equal(afterDelete.data.tuition[m].test_d.paid,false);
    assert.ok(!afterDelete.data.studentAccounts.some(s=>s.studentId==='test_b'));
    assert.equal((await db.query('select active from vovinam.accounts where student_id=$1',['test_b'])).rows[0].active,false);
    await api('me',{},deletedAccount.cookie,401);
    await api('login',{role:'student',username:'VVN-B',password:'Temp-Password-Delete-123'},'',401);
    await api('student_delete',{studentId:'test_b',revision:afterDelete.revision},admin.cookie,404);
    assert.ok((await api('audit',{},admin.cookie)).rows.some(row=>row.event==='student_deleted:test_b'&&row.revision===afterDelete.revision));
    // Bulk: one revision, protected/missing/invalid selections fail atomically.
    const bulkSeed=await api('save',{revision:afterDelete.revision,data:{...afterDelete.data,students:[...afterDelete.data.students,{...pupils[1],id:'test_e',studentCode:'VVN-E',name:'Bulk E'},{...pupils[1],id:'test_f',studentCode:'VVN-F',name:'Bulk F'}]}},admin.cookie);
    const validIds=['test_e','test_f'];
    await api('students_delete',{studentIds:validIds,revision:bulkSeed.revision},coach.cookie,403);
    await api('students_delete',{studentIds:validIds,revision:bulkSeed.revision},student.cookie,403);
    await api('students_delete',{studentIds:validIds,revision:bulkSeed.revision},'',401);
    await api('students_delete',{studentIds:['test_e','test_e'],revision:bulkSeed.revision},admin.cookie,400);
    await api('students_delete',{studentIds:[],revision:bulkSeed.revision},admin.cookie,400);
    await api('students_delete',{studentIds:['test_e','missing'],revision:bulkSeed.revision},admin.cookie,404);
    await api('students_delete',{studentIds:['test_e','test_a'],revision:bulkSeed.revision},admin.cookie,409);
    await api('students_delete',{studentIds:['test_e','test_c'],revision:bulkSeed.revision},admin.cookie,409);
    await api('students_delete',{studentIds:validIds,revision:afterDelete.revision},admin.cookie,409);
    const unchanged=await api('me',{},admin.cookie);
    assert.equal(unchanged.revision,bulkSeed.revision);assert.equal(unchanged.data.students.length,5);
    await api('student_password',{studentId:'test_e',password:'Temp-Password-Bulk-123'},admin.cookie);
    const bulkAccount=await api('login',{role:'student',username:'VVN-E',password:'Temp-Password-Bulk-123'});
    const bulkDone=await api('students_delete',{studentIds:validIds,revision:unchanged.revision},admin.cookie);
    assert.equal(bulkDone.deletedCount,2);assert.equal(bulkDone.revision,bulkSeed.revision+1);
    assert.deepEqual(bulkDone.data.students.map(s=>s.id),['test_a','test_c','test_d']);
    assert.equal(bulkDone.data.attendance[m].test_a[day],'C');
    assert.equal(bulkDone.data.tuition[m].test_c.paid,true);
    assert.equal(bulkDone.data.tuition[m].test_d.paid,false);
    await api('me',{},bulkAccount.cookie,401);
    const auditBulk=(await api('audit',{},admin.cookie)).rows;
    for(const id of validIds)assert.ok(auditBulk.some(row=>row.event==='student_deleted:'+id&&row.revision===bulkDone.revision));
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
