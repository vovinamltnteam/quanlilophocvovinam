import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {useTestPool} from '../server/db.mjs';
import {handle} from '../api/vovinam.mjs';
import {dateVN,emptyState,studentStatusOn} from '../server/domain.mjs';
const today=dateVN(),currentMonth=today.slice(0,7),oldMonth='2024-01',futureDate=new Date(new Date(today+'T00:00:00Z').getTime()+86400000).toISOString().slice(0,10);
const pupil=(id,extra={})=>({id,studentCode:'VVN-'+id,name:'Môn sinh '+id,status:'Đang học',statusHistory:[],baseFee:300000,discount:0,clb:'CLB Mẫu',belt:'Lam đai',enrollmentDate:'2023-01-01',...extra});
const retired=[{date:today,status:'Nghỉ học',reason:'Nghỉ học thử nghiệm'}];
const paid={paid:true,paidAt:'2024-01-03',amount:300000,baseFee:300000,discount:0};

test('API retired pupil is deletable after all-time personal reset, student session revoked, other records kept; protected bulk stays atomic',async()=>{
  process.env.NODE_ENV='test';process.env.ADMIN_SETUP_TOKEN='local-test-only-setup-token-0123456789';
  const db=new PGlite();
  try{
    await db.exec('create role anon;create role authenticated;');
    for(const name of ['001_init.sql','002_parent_accounts.sql','003_theory_files.sql','004_theory_multiple_belts.sql'])await db.exec(await readFile(new URL('../sql/'+name,import.meta.url),'utf8'));
    useTestPool({query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})});
    const password='Admin-local-test-1234';
    const api=async(action,params={},cookie='',status=200)=>{
      const res=await handle(new Request('http://localhost:8080/api/vovinam',{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:8080',cookie},body:JSON.stringify({action,...params})}));
      const json=await res.json();assert.equal(res.status,status,action+': '+JSON.stringify(json).slice(0,350));return {...json,cookie:res.headers.get('set-cookie')?.split(';')[0]||cookie};
    };
    let a=await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'admin',name:'Admin test',password});
    a=await api('save',{revision:a.revision,data:{...emptyState(),students:[pupil('one',{dob:'2010-01-01',phone:'0900000000'}),pupil('two'),pupil('active'),pupil('future'),pupil('other'),pupil('unused')],
      attendance:{[oldMonth]:{one:{'2024-01-02':'C'},other:{'2024-01-02':'V'}}},
      tuition:{[oldMonth]:{one:paid,other:paid},[currentMonth]:{one:{...paid,paidAt:today}}}}},a.cookie);
    await api('student_password',{studentId:'one',mode:'dob'},a.cookie);
    const oneLogin=await api('login',{role:'student',username:'VVN-one',password:'01012010'});
    const state=structuredClone(a.data);
    for(const s of state.students){
      if(['one','two'].includes(s.id))s.statusHistory=retired;
      if(s.id==='active')s.statusHistory=[{date:today,status:'Đang học',reason:''}];
      if(s.id==='future')s.statusHistory=[...retired,{date:futureDate,status:'Đang học',reason:'Lịch học lại'}];
    }
    a=await api('save',{revision:a.revision,data:state},a.cookie);
    assert.equal(studentStatusOn(a.data.students.find(s=>s.id==='one')),'Nghỉ học');
    assert.equal(a.data.students.find(s=>s.id==='one').status,'Đang học');
    assert.match((await api('student_delete',{studentId:'one',revision:a.revision},a.cookie,409)).error,/Còn dữ liệu điểm danh hoặc học phí/);
    const reset=(scope)=>({studentId:'one',scope,kinds:['attendance','tuition'],revision:a.revision,backupRevision:a.revision,backupConfirmed:true,confirmation:'VVN-one',password});
    a=await api('student_reset_one',reset(currentMonth),a.cookie);
    // A reset of the currently selected month is not sufficient.
    await api('student_delete',{studentId:'one',revision:a.revision},a.cookie,409);
    a=await api('student_reset_one',reset('all'),a.cookie);
    assert.equal(a.data.students.find(s=>s.id==='one').statusHistory.length,1);
    assert.equal(a.data.tuition[oldMonth].one,undefined);
    assert.equal(a.data.attendance[oldMonth].one,undefined);
    const before=a.revision;
    await api('student_delete',{studentId:'one',revision:before},oneLogin.cookie,403);
    a=await api('student_delete',{studentId:'one',revision:before},a.cookie);
    assert.equal(a.revision,before+1);assert.ok(!a.data.students.some(s=>s.id==='one'));
    assert.equal(a.data.tuition[oldMonth].other.paid,true);assert.equal(a.data.attendance[oldMonth].other['2024-01-02'],'V');
    await api('me',{},oneLogin.cookie,401);
    assert.equal((await db.query("select active from vovinam.accounts where student_id='one'")).rows[0].active,false);
    for(const id of ['active','future','other']){
      await api('students_delete',{studentIds:['two',id],revision:a.revision},a.cookie,409);
      assert.ok((await api('me',{},a.cookie)).data.students.some(s=>s.id==='two'));
    }
    a=await api('students_delete',{studentIds:['two','unused'],revision:a.revision},a.cookie);
    assert.equal(a.deletedCount,2);assert.deepEqual(a.data.students.map(s=>s.id),['active','future','other']);
    const audit=await api('audit',{},a.cookie);assert.ok(audit.rows.some(r=>r.event==='student_deleted:one'));assert.ok(audit.rows.some(r=>r.event==='student_deleted:two'));
  }finally{await db.close();delete process.env.ADMIN_SETUP_TOKEN;}
});

test('UI recognizes effective retired status, keeps active/scheduled pupils and blocks residual old tuition',async()=>{
  const src=await readFile(new URL('../dist/app.js',import.meta.url),'utf8');
  const ctx=vm.createContext({structuredClone,Intl,Date,URL,window:{addEventListener(){}},document:{getElementById(){return null}},console,confirm(){return true}});
  vm.runInContext(src,ctx);
  const run=s=>vm.runInContext(s,ctx);
  const sample=[pupil('one',{statusHistory:retired}),pupil('two',{statusHistory:retired}),pupil('active',{statusHistory:[{date:today,status:'Đang học'}]}),pupil('future',{statusHistory:[...retired,{date:futureDate,status:'Đang học'}]}),pupil('paid',{statusHistory:retired}),pupil('unused')];
  run('appData.students='+JSON.stringify(sample)+';appData.attendance='+JSON.stringify({[oldMonth]:{one:{},paid:{}}})+';appData.tuition='+JSON.stringify({[oldMonth]:{paid}})+';');
  assert.deepEqual(JSON.parse(run('JSON.stringify([...historyProtectedStudents()].sort())')),['active','future','paid']);
  assert.equal(run("studentDeletionBlockReason(appData.students[0])"),'');
  assert.match(run("studentDeletionBlockReason(appData.students.find(s=>s.id==='paid'))"),/học phí/);
  run(`let calls=[];currentSession={role:'admin'};revision=5;showToast=()=>{};setBusy=v=>busy=v;renderStudents=()=>{};updateStudentSelectionUI=()=>{};acceptSnapshot=r=>{appData=r.data;revision=r.revision};api=async(action,params)=>{calls.push({action,params});const ids=params.studentIds||[params.studentId];return {deletedCount:ids.length,revision:revision+1,data:{...appData,students:appData.students.filter(s=>!ids.includes(s.id))}}}`);
  await run("permanentlyDeleteStudent('one')");
  assert.equal(run("calls[0].action"),'student_delete');assert.ok(run("!appData.students.some(s=>s.id==='one')"));
  await run("permanentlyDeleteStudent('paid')");assert.equal(run('calls.length'),1);
  run("visibleStudentIds=appData.students.map(s=>s.id);selectedStudentIds.clear();for(const id of ['two','active','future','paid','unused'])selectedStudentIds.add(id)");
  await run("permanentlyDeleteSelectedStudents()");
  assert.deepEqual(JSON.parse(run("JSON.stringify(calls[1].params.studentIds)")),['two','unused']);
  assert.deepEqual(JSON.parse(run('JSON.stringify(appData.students.map(s=>s.id))')),['active','future','paid']);
});
