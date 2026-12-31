import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function testContext(){
  const el=new Map(['tuitionDateError','tuitionTableBody','clbProgressWrap','tuitionClbFilter','saveState','receiptContent','receiptZaloDisplay','receiptSendZaloCheck','receiptSendZaloBtn','receiptModal'].map(k=>[k,{value:k==='tuitionClbFilter'?'all':'',classList:{toggle(){},remove(){},add(){}},innerHTML:'',textContent:''}]));
  const ctx=vm.createContext({structuredClone,Date,Intl,URL,console,confirm:()=>true,document:{getElementById:id=>el.get(id)||null},window:{addEventListener(){}}});
  vm.runInContext(src,ctx);
  const run=s=>vm.runInContext(s,ctx);
  run(`currentSession={role:'admin',id:'admin'};appData.students=[{id:'a',name:'Test A',studentCode:'VVN-A',status:'Đang học',clb:'A',belt:'Lam đai',baseFee:300000,discount:0},{id:'b',name:'Test B',studentCode:'VVN-B',status:'Đang học',clb:'A',belt:'Lam đai',baseFee:300000,discount:0}];let mo='2026-12';getCurrentMonth=()=>mo;appData.tuition[mo]={a:{paid:true,paidAt:'20:15:42 24/12/2026',amount:260000,baseFee:300000,discount:40000},b:{paid:false,paidAt:'',amount:300000,baseFee:300000,discount:0}};lastConfirmed=structuredClone(appData);let saves=0,notices=[],exported;showToast=(message)=>notices.push(message);saveAppData=async()=>{saves++;lastConfirmed=structuredClone(appData);return true};downloadExcelTable=(name,rows,options)=>{exported={name,rows,options}};populateTuitionClubFilter=()=>{};`);
  return {run,el};
}
test('Legacy local dates, ISO timestamps in VN timezone, invalid dates and missing dates',()=>{
  const {run}=testContext();
  for(const [v,expected] of [['20:15:42 24/12/2026','2026-12-24'],['20:15:42, 4/2/2026','2026-02-04'],['4/2/2026, 20:15:42','2026-02-04'],['2026-12-24','2026-12-24'],['2026-12-23T18:15:00Z','2026-12-24'],['2024-02-29','2024-02-29'],['31/02/2026',''],['2026-02-29',''],['',''],['no date','']]){
    assert.equal(run('tuitionPaidDate('+JSON.stringify(v)+')'),expected,v);
  }
  assert.equal(run("displayTuitionPaidDate({paidAt:''})"),'Chưa xác định');
});
test('Paid row only shows date and admin edit, exports actual Excel dates and receipt matches',async()=>{
  const {run,el}=testContext();
  run('renderTuitionTable()');
  assert.match(el.get('tuitionTableBody').innerHTML,/Ngày thu: <strong>24\/12\/2026<\/strong>/);
  assert.match(el.get('tuitionTableBody').innerHTML,/openTuitionDateDialog\('a','2026-12'\)/);
  assert.doesNotMatch(el.get('tuitionTableBody').innerHTML,/openTuitionDateDialog\('b'/);
  assert.equal(await run("updateTuitionPaidDate('a',mo,'2026-12-20',appData.tuition[mo].a.paidAt)"),true);
  assert.equal(run('saves'),1);
  assert.equal(run('appData.tuition[mo].a.paidAt'),'2026-12-20');
  assert.equal(run('appData.tuition[mo].a.amount'),260000);
  assert.equal(run('appData.tuition[mo].a.baseFee'),300000);
  assert.equal(run('appData.tuition[mo].a.discount'),40000);
  assert.equal(run('appData.tuition[mo].a.paid'),true);
  assert.match(el.get('tuitionTableBody').innerHTML,/20\/12\/2026/);
  run("openReceiptModal('a');exportTuitionCSV()");
  assert.match(el.get('receiptContent').innerHTML,/Ngày thu:.*20\/12\/2026/);
  assert.match(run('buildReceiptMessage(currentReceiptCtx.s,mo,currentReceiptCtx.tInfo)'),/Ngày thu: 20\/12\/2026/);
  assert.equal(run('exported.rows[1][9]'),'2026-12-20');
  assert.equal(run('exported.rows[2][9]'),'');
  assert.equal(run('exported.options.dateCols[0]'),9);
  assert.ok(run('xlsxDateSerial(exported.rows[1][9])')>0);
  run("currentSession={role:'parent'}");
  assert.doesNotMatch(run("tuitionDateStatusMarkup('a',mo,appData.tuition[mo].a)"),/openTuitionDateDialog/);
});
test('Denies non-admins, future dates, invalid dates, stale record, unpaid items; no-op preserves timestamp',async()=>{
  const {run}=testContext();
  for(const call of ["updateTuitionPaidDate('a',mo,'2026-02-30',appData.tuition[mo].a.paidAt)","updateTuitionPaidDate('a',mo,'2099-12-31',appData.tuition[mo].a.paidAt)","updateTuitionPaidDate('a',mo,'2026-12-20','stale original')","updateTuitionPaidDate('b',mo,'2026-12-20','')"]){
    assert.equal(await run(call),false);
  }
  assert.equal(await run("updateTuitionPaidDate('a',mo,'2026-12-24',appData.tuition[mo].a.paidAt)"),true);
  assert.equal(run('saves'),0);
  assert.equal(run('appData.tuition[mo].a.paidAt'),'20:15:42 24/12/2026');
  for(const role of ['coach','student','parent']){
    run('currentSession={role:'+JSON.stringify(role)+'}');
    assert.equal(await run("updateTuitionPaidDate('a',mo,'2026-12-20',appData.tuition[mo].a.paidAt)"),false);
  }
  assert.equal(run('saves'),0);
});
test('Failed save restores existing paidAt through existing rollback; no false success',async()=>{
  const {run,el}=testContext();
  run("saveAppData=async()=>{saves++;appData=structuredClone(lastConfirmed);return false}");
  assert.equal(await run("updateTuitionPaidDate('a',mo,'2026-12-20',appData.tuition[mo].a.paidAt)"),false);
  assert.equal(run('appData.tuition[mo].a.paidAt'),'20:15:42 24/12/2026');
  assert.match(el.get('tuitionDateError').textContent,/Chưa lưu được/);
  assert.ok(!run("notices.includes('Đã cập nhật ngày thu.')"));
});

test('Existing server normalization accepts a date-only paidAt and coach cannot modify tuition',async()=>{
  const {emptyState,normalizeState,applyAdmin,mergeCoach}=await import('../server/domain.mjs');
  const month='2026-12',old=normalizeState({...emptyState(),students:[{id:'a',studentCode:'VVN-A',name:'A',clb:'CLB A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:40000}],tuition:{[month]:{a:{paid:true,paidAt:'20:15:42 24/12/2026',amount:260000,baseFee:300000,discount:40000}}}});
  const proposed=structuredClone(old);proposed.tuition[month].a.paidAt='2026-12-20';
  const saved=applyAdmin(old,proposed);
  assert.equal(saved.tuition[month].a.paidAt,'2026-12-20');
  assert.equal(saved.tuition[month].a.amount,260000);
  assert.equal(mergeCoach(old,{role:'coach',clubs:['CLB A']},proposed).tuition[month].a.paidAt,'20:15:42 24/12/2026');
});
