import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {useTestPool} from '../server/db.mjs';
import {handle} from '../api/vovinam.mjs';
import {dateVN,emptyState,normalizeState,resetStudentRecords,mergeStudentWorkbook} from '../server/domain.mjs';
const today=dateVN(),month=today.slice(0,7),older='2024-01',st={id:'one',studentCode:'VVN-001',name:'Môn sinh A',phone:'0900000000',dob:'2010-01-01',clb:'CLB A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0,enrollmentDate:'2024-01-01'};
const fee={paid:true,paidAt:today,amount:300000,baseFee:300000,discount:0};
const old=normalizeState({...emptyState(),students:[st,{...st,id:'two',studentCode:'VVN-002',name:'Môn sinh B',phone:'0900000001'}],attendance:{[month]:{one:{[today]:'C'},two:{[today]:'T'}},[older]:{one:{'2024-01-01':'V'}}},tuition:{[month]:{one:fee,two:fee},[older]:{one:fee}},ledger:[{id:'other',date:today,category:'other_out',note:'Chi khác',qty:1,price:15000}]});
test('Reset scope preserves roster, another pupil, previous month and unrelated data',()=>{
 let r=resetStudentRecords(old,'one',month,['tuition']);
 assert.equal(r.summary.paidTotal,300000);assert.equal(r.summary.tuitionMonths,1);
 assert.deepEqual(r.data.students,structuredClone(old.students));assert.deepEqual(r.data.attendance,structuredClone(old.attendance));
 assert.equal(r.data.tuition[month].one,undefined);assert.deepEqual(r.data.tuition[month].two,fee);assert.deepEqual(r.data.tuition[older].one,fee);
 r=resetStudentRecords(old,'one','all',['attendance','tuition']);
 assert.equal(r.summary.attendanceCells,2);assert.equal(r.summary.paidTotal,600000);assert.deepEqual(r.data.attendance,{[month]:{two:{[today]:'T'}}});
 assert.deepEqual(r.data.ledger,structuredClone(old.ledger));assert.equal(old.tuition[month].one.paid,true);
 assert.throws(()=>resetStudentRecords(old,'one',month,[]),/Chọn/);
});
test('Sparse import matches code; zero is explicit, blanks preserve, repeated import is idempotent',()=>{
 const profiles=[{studentCode:'vvn-001',fields:{name:'Tên mới',phone:'',discount:0}},{studentCode:'VVN-003',fields:{name:'Mới',clb:'CLB A',belt:'Lam đai'}}];
 const fees=[{studentCode:'VVN-001',month,paidAt:today},{studentCode:'VVN-003',month,baseFee:300000,discount:50000,received:250000,paid:true,paidAt:today}];
 let r=mergeStudentWorkbook(old,profiles,fees,randomUUID);
 assert.equal(r.summary.newStudents,1);assert.equal(r.summary.updatedStudents,1);assert.equal(r.summary.newFees,1);assert.equal(r.summary.unchangedFees,1);
 assert.equal(r.data.students[0].id,'one');assert.equal(r.data.students[0].studentCode,'VVN-001');assert.equal(r.data.students[0].phone,st.phone);assert.equal(r.data.students[0].name,'Tên mới');assert.deepEqual(r.data.attendance,structuredClone(old.attendance));assert.deepEqual(r.data.tuition[month].two,fee);assert.deepEqual(r.data.ledger,structuredClone(old.ledger));
 let r2=mergeStudentWorkbook(r.data,profiles,fees,randomUUID);
 assert.equal(r2.summary.newStudents+r2.summary.updatedStudents+r2.summary.newFees+r2.summary.updatedFees,0);assert.deepEqual(r2.data,r.data);
 let reversed=mergeStudentWorkbook(old,[],[{studentCode:'VVN-001',month,paid:false,received:0}],randomUUID);
 assert.equal(reversed.summary.changedPaid,1);assert.equal(reversed.summary.reversedPaid,1);
 assert.throws(()=>mergeStudentWorkbook(old,[profiles[0],profiles[0]],[],randomUUID),/Trùng/);
 assert.throws(()=>mergeStudentWorkbook(old,[],[{studentCode:'VVN-001',month:'2023-12',paid:false}],randomUUID),/trước tháng/);
 assert.throws(()=>mergeStudentWorkbook(old,[],[{studentCode:'UNKNOWN',month,paid:false}],randomUUID),/không tồn tại/);
 assert.throws(()=>mergeStudentWorkbook(old,[],[{studentCode:'VVN-001',month,received:100}],randomUUID),/khớp/);
});
test('Workbook parser supports empty profile sheet, blank cells and zero',async()=>{
 const source=await readFile(new URL('../dist/app.js',import.meta.url),'utf8');
 const ctx=vm.createContext({structuredClone,Date,Intl,URL,Blob,TextEncoder,Uint8Array,Uint32Array,DataView,console,crypto:{randomUUID},window:{addEventListener(){}},document:{}});
 vm.runInContext(source,ctx);
 const run=code=>vm.runInContext(code,ctx);
 run('let a={rows:[{rowNo:1,cells:STUDENT_HEADERS}]}, b={rows:[{rowNo:1,cells:RESET_FEE_HEADERS},{rowNo:2,cells:'+JSON.stringify(['VVN-001',month,'',0,300000,today,'Đã thu'])+'}]};');
 assert.equal(run('prepareUpdateWorkbook(a,b).errors.length'),0);assert.equal(run('prepareUpdateWorkbook(a,b).profiles.length'),0);
 assert.equal(run('prepareUpdateWorkbook(a,b).fees[0].discount'),0);assert.equal(run("Object.hasOwn(prepareUpdateWorkbook(a,b).fees[0],'baseFee')"),false);
 run("a.rows.push({rowNo:2,cells:['VVN-001','Tên mới']});");
 assert.equal(run('prepareUpdateWorkbook(a,b).profiles[0].fields.name'),'Tên mới');assert.equal(run("Object.hasOwn(prepareUpdateWorkbook(a,b).profiles[0].fields,'phone')"),false);
});
test('API preview/commit revision and payment confirmation; individual reset reauth, preserves login & other pupil',async()=>{
 process.env.NODE_ENV='test';process.env.ADMIN_SETUP_TOKEN='local-test-only-setup-token-0123456789';
 const db=new PGlite();
 try {
  await db.exec('create role anon; create role authenticated;');
  for(const name of ['001_init.sql','002_parent_accounts.sql','003_theory_files.sql','004_theory_multiple_belts.sql'])await db.exec(await readFile(new URL('../sql/'+name,import.meta.url),'utf8'));
  useTestPool({query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})});
  const pw='Admin-test-only-123';
  async function api(action,params={},cookie='',status=200){
   const res=await handle(new Request('http://localhost:8080/api/vovinam',{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:8080',cookie},body:JSON.stringify({action,...params})}));
   const b=await res.json();assert.equal(res.status,status,action+': '+JSON.stringify(b).slice(0,250));return {...b,cookie:res.headers.get('set-cookie')?.split(';')[0]||cookie};
  }
  let admin=await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'admin',name:'Admin test',password:pw});
  admin=await api('save',{revision:admin.revision,data:old},admin.cookie);
  await api('student_password',{studentId:'one',mode:'dob'},admin.cookie);
  const pupil=await api('login',{role:'student',username:st.studentCode,password:'01012010'});
  const payload={revision:admin.revision,profiles:[{studentCode:'vvn-001',fields:{name:'Tên cập nhật'}}],fees:[{studentCode:'VVN-001',month,paid:false,received:0}]};
  await api('students_upsert_preview',payload,pupil.cookie,403);
  const wrongCode={revision:admin.revision,profiles:[{studentCode:'VVN-NEW',fields:{name:'Mã mới thử'}}],fees:[],existingOnly:true};
  await api('students_upsert_preview',wrongCode,admin.cookie,400);
  await api('students_upsert_commit',{...wrongCode,backupConfirmed:true,backupRevision:admin.revision,confirmed:true},admin.cookie,400);
  assert.equal((await api('me',{},admin.cookie)).revision,admin.revision);
  payload.existingOnly=true;
  const p=await api('students_upsert_preview',payload,admin.cookie);
  assert.equal(p.summary.changedPaid,1);assert.equal((await api('me',{},admin.cookie)).revision,admin.revision);
  const commit={...payload,backupConfirmed:true,backupRevision:admin.revision,confirmed:true};
  await api('students_upsert_commit',commit,admin.cookie,400);
  await api('students_upsert_commit',{...commit,confirmPaidChanges:true,backupRevision:0},admin.cookie,400);
  const done=await api('students_upsert_commit',{...commit,confirmPaidChanges:true},admin.cookie);
  assert.equal(done.data.students[0].id,'one');assert.equal(done.data.students[0].name,'Tên cập nhật');assert.equal(done.data.tuition[month].one.paid,false);assert.equal(done.data.tuition[month].two.paid,true);
  await api('students_upsert_commit',{...commit,confirmPaidChanges:true},admin.cookie,409);
  const reset={studentId:'one',revision:done.revision,backupRevision:done.revision,backupConfirmed:true,confirmation:st.studentCode,password:pw,scope:month,kinds:['attendance','tuition']};
  await api('student_reset_one',reset,pupil.cookie,403);
  await api('student_reset_one',{...reset,confirmation:'VVN-002'},admin.cookie,400);
  await api('student_reset_one',{...reset,password:'wrong'},admin.cookie,403);
  const r=await api('student_reset_one',reset,admin.cookie);
  assert.equal(r.data.students[0].id,'one');assert.equal(r.data.attendance[month].one,undefined);assert.equal(r.data.attendance[month].two[today],'T');assert.equal(r.data.tuition[older].one.paid,true);
  assert.equal((await api('me',{},pupil.cookie)).session.studentId,'one');
 }finally{await db.close();delete process.env.ADMIN_SETUP_TOKEN;}
});
