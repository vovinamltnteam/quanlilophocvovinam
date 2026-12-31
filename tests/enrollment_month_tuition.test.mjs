import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {dateVN,emptyState,normalizeState,applyAdmin,scopedState} from '../server/domain.mjs';
const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const base={clb:'CLB A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0};
const feb='2026-02',jan='2026-01';
const students=[
 {...base,id:'a',studentCode:'VVN-A',name:'A February',enrollmentDate:'2026-02-01'},
 {...base,id:'b',studentCode:'VVN-B',name:'B Unknown',enrollmentDate:''},
 {...base,id:'c',studentCode:'VVN-C',name:'C Midmonth',enrollmentDate:'2026-02-15'},
 {...base,id:'d',studentCode:'VVN-D',name:'D Historical Paid',enrollmentDate:'2026-02-01'},
 {...base,id:'e',studentCode:'VVN-E',name:'E January',enrollmentDate:'2026-01-05'},
];
const paid={paid:true,paidAt:'2026-01-10',baseFee:300000,discount:0,amount:300000};
const unPaid={...paid,paid:false,paidAt:''};
const data=()=>normalizeState({...emptyState(),students,tuition:{[jan]:{d:paid}},attendance:{[feb]:{c:{'2026-02-02':'V','2026-02-04':'V','2026-02-16':'C'}}}});
function fixture(){
 const ids=['tuitionClbFilter','tuitionTableBody','tuitionKpiCards','clbProgressWrap','tuitionFilterPills','tuitionSearchInput','dashSubtitle','dashboardClubs','kpiCards','saveState','tuitionDateError','studentPortalCard'];
 const elements=new Map(ids.map(id=>[id,{value:id==='tuitionClbFilter'?'all':'',innerHTML:'',textContent:'',classList:{toggle(){}},querySelector(){return null}}]));
 const c=vm.createContext({structuredClone,Date,Intl,URL,console,confirm:()=>true,window:{addEventListener(){}},document:{getElementById:id=>elements.get(id)||null}});
 vm.runInContext(src,c);const run=x=>vm.runInContext(x,c);
 run(`currentSession={role:'admin',id:'admin'};appData={...emptyData(),...${JSON.stringify(data())}};let month='${jan}',saved=0,notices=[],exported,copied;getCurrentMonth=()=>month;populateTuitionClubFilter=()=>{};showToast=x=>notices.push(x);saveAppData=async()=>{saved++;return true};downloadExcelTable=(name,rows,options)=>{exported={name,rows,options}};copyText=x=>{copied=x};loadTheoryPortal=()=>{};`);
 return {run,elements};
}
test('January list, pills, tuition summary, export and reminders exclude pre-enrollment pupils entirely; February includes them',()=>{
 const {run,elements}=fixture();run('renderTuitionTable();renderDashboard();exportTuitionCSV();notifyUnpaidViaZalo()');
 const body=elements.get('tuitionTableBody').innerHTML;
 assert.match(body,/B Unknown/);assert.match(body,/E January/);
 assert.doesNotMatch(body,/A February|C Midmonth|D Historical Paid/);
 assert.match(elements.get('tuitionFilterPills').innerHTML,/Tất cả \(2\)/);
 assert.match(elements.get('tuitionKpiCards').innerHTML,/600\.000/);
 assert.match(elements.get('dashSubtitle').textContent,/300\.000.*đã thu trước tháng vào học/);
 assert.equal(run('exported.rows.length'),3);
 assert.doesNotMatch(run('copied'),/A February|C Midmonth|D Historical Paid/);
 assert.equal(run("feeInfo(appData.students[0],month).mustPay"),0);
 assert.equal(run("feeInfo(appData.students[3],month).rec.paid"),true);
 run("month='2026-02';renderTuitionTable();exportTuitionCSV()");
 assert.match(elements.get('tuitionTableBody').innerHTML,/A February/);
 assert.match(elements.get('tuitionTableBody').innerHTML,/C Midmonth/);
 assert.equal(run('exported.rows.length'),6);
 assert.equal(run("feeInfo(appData.students[2],month).mustPay"),300000);
 assert.equal(run("getStudentAbsenceRate('c',month)"),0);
});
test('Browser rejects new pre-enrollment charges and receipts, allows historical paid confirmation cancellation without corrupting amount',async()=>{
 const {run}=fixture();
 await run("togglePaid('a')");await run("updateStudentFeeField('a','baseFee','100000')");run("openReceiptModal('a')");
 assert.equal(run('saved'),0);
 assert.equal(run("appData.tuition['2026-01'].a"),undefined);
 await run("togglePaid('d')");assert.equal(run('saved'),1);
 assert.equal(run("appData.tuition['2026-01'].d.paid"),false);
 assert.equal(run("appData.tuition['2026-01'].d.amount"),300000);
 await run("togglePaid('d')");assert.equal(run('saved'),1);
});
test('Server enforces enrollment-month boundary; old receipts remain unchanged when start date moves; cancellation of old receipt is allowed, reconfirmation forbidden',()=>{
 const old=data();
 for(const item of [paid,unPaid]){
   const next=structuredClone(old);next.tuition[jan].a=item;
   assert.throws(()=>applyAdmin(old,next),/trước ngày vào học/);
 }
 const invited=structuredClone(old);invited.tuition[feb]={a:paid};assert.equal(applyAdmin(old,invited).tuition[feb].a.paid,true);
 const corrected=structuredClone(old);corrected.students[4].enrollmentDate='2026-02-01';
 const oldPaid=structuredClone(old);oldPaid.tuition[jan].e=paid;corrected.tuition[jan].e=paid;
 const saved=applyAdmin(oldPaid,corrected);assert.equal(saved.students[4].enrollmentDate,'2026-02-01');assert.equal(saved.tuition[jan].e.paid,true);
 const removed=structuredClone(old);delete removed.tuition[jan].d;assert.throws(()=>applyAdmin(old,removed),/hủy xác nhận/);
 const changed=structuredClone(old);changed.tuition[jan].d={...paid,baseFee:100000,amount:100000};assert.throws(()=>applyAdmin(old,changed),/trước ngày vào học/);
 const cancellation=structuredClone(old);cancellation.tuition[jan].d=unPaid;
 const cancelled=applyAdmin(old,cancellation);assert.equal(cancelled.tuition[jan].d.paid,false);
 const attempt=structuredClone(cancelled);attempt.tuition[jan].d=paid;assert.throws(()=>applyAdmin(cancelled,attempt),/trước ngày vào học/);
 const legacy=structuredClone(old);delete legacy.students[0].enrollmentDate;legacy.tuition[jan].a=paid;assert.throws(()=>applyAdmin(old,legacy),/trước ngày vào học/);
});
test('Parent/student portal explicitly displays not enrolled and omits bank/payment prompt before enrollment',()=>{
 const {run,elements}=fixture();
 run("currentSession={role:'student',id:'account',studentId:'a'};appData.students=[appData.students[0]];appData.bankInfo={bankName:'Bank',accountNo:'123456',accountHolder:'Example',showQr:false};renderStudentPortalCard()");
 const html=elements.get('studentPortalCard').innerHTML;
 assert.match(html,/CHƯA VÀO HỌC/);assert.match(html,/Không phát sinh học phí/);
 assert.doesNotMatch(html,/123456|CHƯA ĐÓNG HỌC PHÍ|Nội dung CK/);
});
