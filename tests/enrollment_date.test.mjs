import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
import {normalizeState,emptyState,applyAdmin,mergeCoach,scopedState} from '../server/domain.mjs';
const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const student={id:'a',studentCode:'VVN-A',name:'Test A',clb:'CLB A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:40000,phone:'0911111111'};
const month='2026-12';
const day='2026-12-20';
const oldState=()=>normalizeState({...emptyState(),students:[student,{...student,id:'b',studentCode:'VVN-B',name:'Test B'}],attendance:{[month]:{a:{[day]:'C'}}},tuition:{[month]:{a:{paid:true,paidAt:'2026-12-24',amount:260000,baseFee:300000,discount:40000}}}});
test('Server persists enrollment date, preserves historical data and old client omission; invalid and future dates blocked',()=>{
 const old=oldState();assert.equal(old.students[0].enrollmentDate,'');
 let submitted=structuredClone(old);submitted.students[0].enrollmentDate='2025-08-15';
 const saved=applyAdmin(old,submitted);
 assert.equal(saved.students[0].enrollmentDate,'2025-08-15');
 assert.deepEqual(saved.attendance,old.attendance);assert.deepEqual(saved.tuition,old.tuition);
 const legacy=structuredClone(saved);delete legacy.students[0].enrollmentDate;
 assert.equal(applyAdmin(saved,legacy).students[0].enrollmentDate,'2025-08-15');
 for(const date of ['2026-02-30','invalid','2099-01-01','2026-1-1']){
   const next=structuredClone(saved);next.students[0].enrollmentDate=date;
   assert.throws(()=>applyAdmin(saved,next),/Ngày không hợp lệ|Ngày vào học/);
 }
 submitted=structuredClone(saved);submitted.students[0].enrollmentDate='';
 assert.equal(applyAdmin(saved,submitted).students[0].enrollmentDate,'');
 const coach=structuredClone(saved);coach.students[0].enrollmentDate='2026-01-01';
 assert.equal(mergeCoach(saved,{role:'coach',clubs:['CLB A']},coach).students[0].enrollmentDate,'2025-08-15');
 const portal=scopedState(saved,{role:'parent',login:'0911111111',parent_student_ids:['a']});
 assert.equal(portal.students.length,1);assert.equal(portal.students[0].enrollmentDate,'2025-08-15');
 assert.equal('phone' in portal.students[0],false);
});
function fixture(){
 const elements=new Map(['tuitionDateError','tuitionTableBody','clbProgressWrap','tuitionClbFilter','saveState'].map(id=>[id,{value:id==='tuitionClbFilter'?'all':'',textContent:'',innerHTML:'',classList:{toggle(){}}}]));
 const context=vm.createContext({structuredClone,Date,Intl,URL,crypto:{randomUUID},console,window:{addEventListener(){}},document:{getElementById:id=>elements.get(id)||null}});
 vm.runInContext(src,context);
 const run=s=>vm.runInContext(s,context);
 const base=JSON.stringify(oldState());
 run(`currentSession={role:'admin',id:'admin'};appData={...emptyData(),...${base}};lastConfirmed=structuredClone(appData);let count=0,notices=[],exported;getCurrentMonth=()=>'${month}';populateTuitionClubFilter=()=>{};showToast=x=>notices.push(x);saveAppData=async()=>{count++;lastConfirmed=structuredClone(appData);return true};downloadExcelTable=(name,rows,options)=>{exported={name,rows,options}};`);
 return {run,elements};
}
test('Admin edits date in tuition list without modifying paid status, fees or attendance; both Excel exports include it',async()=>{
 const {run,elements}=fixture();
 run('renderTuitionTable()');assert.match(elements.get('tuitionTableBody').innerHTML,/Ngày vào học: <strong>Chưa cập nhật/);
 assert.match(elements.get('tuitionTableBody').innerHTML,/openEnrollmentDateDialog\('a'\)/);
 assert.match(elements.get('tuitionTableBody').innerHTML,/Ngày thu: <strong>24\/12\/2026/);
 assert.equal(await run("updateEnrollmentDate('a','2025-08-15','')"),true);
 assert.equal(run("appData.students[0].enrollmentDate"),'2025-08-15');
 assert.equal(run("appData.tuition['2026-12'].a.amount"),260000);
 assert.equal(run("appData.tuition['2026-12'].a.paidAt"),'2026-12-24');
 assert.equal(run("appData.attendance['2026-12'].a['2026-12-20']"),'C');
 assert.match(elements.get('tuitionTableBody').innerHTML,/15\/08\/2025/);
 run('exportStudentsCSV()');assert.equal(run('exported.rows[0][15]'),'Ngày vào học');assert.equal(run('exported.rows[1][15]'),'2025-08-15');assert.equal(run('exported.rows[0].length'),run('exported.rows[1].length'));assert.equal(run('exported.options.dateCols.includes(15)'),true);
 run('exportTuitionCSV()');assert.equal(run('exported.rows[0][10]'),'Ngày vào học');assert.equal(run('exported.rows[1][10]'),'2025-08-15');assert.equal(run('exported.rows[1][9]'),'2026-12-24');assert.equal(run('exported.options.dateCols.includes(10)'),true);
 run("currentSession={role:'coach'}");assert.doesNotMatch(run('enrollmentDateMarkup(appData.students[0],true)'),/openEnrollmentDateDialog/);
 assert.equal(await run("updateEnrollmentDate('a','2025-08-16','2025-08-15')"),false);
 assert.equal(run('count'),1);
});
test('Quick edit validates date, protects stale edits and reports missing server upgrade',async()=>{
 const {run,elements}=fixture();
 assert.equal(await run("updateEnrollmentDate('a','2099-01-01','')"),false);
 assert.equal(await run("updateEnrollmentDate('a','2025-02-29','')"),false);
 assert.equal(await run("updateEnrollmentDate('a','2025-08-15','stale')"),false);
 assert.equal(run('count'),0);
 run("saveAppData=async()=>{count++;delete appData.students[0].enrollmentDate;return true}");
 assert.equal(await run("updateEnrollmentDate('a','2025-08-15','')"),false);
 assert.match(elements.get('tuitionDateError').textContent,/server\/domain.mjs/);
});
test('Old template remains valid; optional enrollment date imports and malformed dates rejected',()=>{
 const {run}=fixture();
 const input=JSON.stringify([{rowNo:1,cells:['Mã số','Họ tên','Ngày vào học']},{rowNo:2,cells:['VVN-C','Test C','15/08/2025']},{rowNo:3,cells:['VVN-D','Test D','30/02/2025']},{rowNo:4,cells:['VVN-E','Test E','']}]);
 run('let imp=prepareStudentImport('+input+',false,[])');
 assert.equal(run('imp.added.length'),2);assert.equal(run('imp.errors.length'),1);assert.equal(run('imp.added[0].enrollmentDate'),'2025-08-15');assert.equal(run('imp.added[1].enrollmentDate'),'');
 const legacy=JSON.stringify([{rowNo:1,cells:['Mã số','Họ tên']},{rowNo:2,cells:['VVN-F','Test F']}]);
 run('let legacy=prepareStudentImport('+legacy+',false,[])');assert.equal(run('legacy.added[0].enrollmentDate'),'');
 assert.match(src,/addField\('stuBeltDate','stuEnrollmentDate','Ngày vào học'/);
 assert.match(src,/enrollmentDate:document.getElementById\('stuEnrollmentDate'\)/);
});
