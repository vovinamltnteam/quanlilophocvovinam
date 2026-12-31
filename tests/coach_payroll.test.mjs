import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
import {normalizeState,emptyState,applyAdmin,mergeCoach,scopedState,coachPayTotals,dateVN} from '../server/domain.mjs';

const today=dateVN(), currentMonth=today.slice(0,7);
const dt=new Date(currentMonth+'-01T00:00:00Z');dt.setUTCMonth(dt.getUTCMonth()-1);
const month=dt.toISOString().slice(0,7),day1=month+'-01',day2=month+'-03',day3=month+'-05';
const row={id:'coach-test',name:'HLV A',club:'CLB A',days:{[day1]:1,[day2]:2,[day3]:1},rate:100000,bonus:50000,paidDate:''};
const state=()=>normalizeState({...emptyState(),coachPayroll:{[month]:[row]},ledger:[{id:'other',date:today,category:'other_out',note:'Chi khác',qty:1,price:5000}]});
const clone=structuredClone;
test('Monthly coach payroll produces one cash expense only after confirmation; prior client omission preserves it',()=>{
 const old=state();assert.deepEqual(coachPayTotals(old.coachPayroll[month][0]),{sessions:4,workPay:400000,total:450000});
 assert.equal(old.ledger.length,1);
 const raw=clone(old);raw.coachPayroll[month][0].paidDate=today;
 raw.ledger.push({category:'coach_pay',id:'fake',amount:1});
 const paid=applyAdmin(old,raw);
 const entries=paid.ledger.filter(x=>x.category==='coach_pay');assert.equal(entries.length,1);
 assert.equal(entries[0].id,'coach_pay_coach-test');assert.equal(entries[0].date,today);assert.equal(entries[0].amount,450000);
 assert.equal(applyAdmin(paid,paid).ledger.filter(x=>x.category==='coach_pay').length,1);
 const legacy=clone(paid);delete legacy.coachPayroll;
 assert.equal(applyAdmin(paid,legacy).ledger.filter(x=>x.category==='coach_pay').length,1);
 for(const changed of ['rate','bonus','paidDate']){
   const raw=clone(paid);raw.coachPayroll[month][0][changed]=changed==='paidDate'?day3:1;
   assert.throws(()=>applyAdmin(paid,raw),/bị khóa|Ngày chi/);
 }
 const removed=clone(paid);removed.coachPayroll[month]=[];assert.throws(()=>applyAdmin(paid,removed),/không được xóa/i);
 const cancelled=clone(paid);cancelled.coachPayroll[month][0].paidDate='';
 const reopened=applyAdmin(paid,cancelled);assert.equal(reopened.ledger.length,1);
 const revised=clone(reopened);revised.coachPayroll[month][0].bonus=100000;
 assert.equal(coachPayTotals(applyAdmin(reopened,revised).coachPayroll[month][0]).total,500000);
 const cleared=clone(reopened);cleared.coachPayroll[month]=[];
 assert.throws(()=>applyAdmin(reopened,cleared),/có chấm công/);
});
test('Admin only; invalid dates, quantities, negative money, duplicate names and forged expense IDs rejected',()=>{
 const old=state();
 const forged=clone(old);forged.coachPayroll[month][0].bonus=100000;
 assert.equal(mergeCoach(old,{role:'coach',clubs:['CLB A']},forged).coachPayroll[month][0].bonus,50000);
 for(const actor of [{role:'coach',clubs:['CLB A']},{role:'student'},{role:'parent'}]){
   const scoped=scopedState(old,actor);assert.equal(Object.keys(scoped.coachPayroll).length,0);assert.equal(scoped.ledger.length,0);
 }
 for(const patch of [
   {rate:-1},{bonus:0.5},{days:{[day1]:21}},{days:{[day1]:-1}},{days:{'2099-01-01':1}},
   {days:{[month+'-99']:1}},{paidDate:day1},{paidDate:'2099-01-01'}]){
   const raw=clone(old);Object.assign(raw.coachPayroll[month][0],patch);assert.throws(()=>applyAdmin(old,raw));
 }
 const dup=clone(old);dup.coachPayroll[month].push({...row,id:'new',name:'hlv a'});assert.throws(()=>applyAdmin(old,dup),/Trùng HLV/);
 const bad=clone(old);bad.ledger[0].id='coach_pay_coach-test';assert.throws(()=>applyAdmin(old,bad),/dành riêng/);
});
const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function fixture(){
 const els=new Map(['coachPayrollSection','coachPayTableBody','coachPaySummary','coachPayMonthLabel','coachPayCashNote','coachPayRate','coachPayBonus','coachPayDraftTotal','coachPayError','tab-tuition','coach-pay-date-coach-test'].map(id=>[id,{value:id==='coach-pay-date-coach-test'?today:'',textContent:'',innerHTML:'',classList:{toggle(){}}}]));
 let server=normalizeState(emptyState());
 const serverSave=raw=>{server=applyAdmin(server,raw);return clone(server);};
 const c=vm.createContext({structuredClone,Date,Intl,URL,crypto:{randomUUID},serverSave,console,confirm:()=>true,window:{addEventListener(){}},document:{getElementById:id=>els.get(id)||null}});
 vm.runInContext(src,c);const run=s=>vm.runInContext(s,c);
 run(`currentSession={role:'admin',id:'admin'};appData=emptyData();let count=0,notices=[],exported;getCurrentMonth=()=>'${month}';showToast=x=>notices.push(x);renderLedger=()=>renderCoachPayroll();saveAppData=async()=>{count++;appData={...emptyData(),...serverSave(appData)};return true};downloadExcelTable=(name,rows,options)=>{exported={name,rows,options}};`);
 return {run,els};
}
test('Browser logic previews count locally; save, confirmation, cancellation and Excel use actual totals',async()=>{
 const {run,els}=fixture();els.get('coachPayRate').value='100000';els.get('coachPayBonus').value='50000';
 run(`coachPayDraft={month:'${month}',row:{days:{}},readOnly:false};toggleCoachPayDay('${day1}');setCoachPayDay('${day2}',2);toggleCoachPayDay('${day3}');`);
 assert.equal(run('count'),0);assert.match(els.get('coachPayDraftTotal').innerHTML,/450\.000/);
 run("setCoachPayDay('2099-01-01',1)");assert.equal(run('Object.keys(coachPayDraft.row.days).length'),3);
 assert.equal(await run(`persistCoachPayRow('${month}',${JSON.stringify(row)},null)`),true);
 assert.match(els.get('coachPayTableBody').innerHTML,/450\.000/);
 assert.match(els.get('coachPayTableBody').innerHTML,/Chưa chi/);
 await run(`confirmCoachPay('${row.id}','${month}')`);assert.equal(run('appData.ledger.length'),1);
 assert.match(els.get('coachPayTableBody').innerHTML,/Đã chi/);
 await run(`confirmCoachPay('${row.id}','${month}')`);assert.equal(run('count'),2);
 run('exportCoachPayExcel()');assert.equal(run('exported.rows[0].length'),run('exported.rows[1].length'));assert.equal(run('exported.rows[1].at(-1)'),today);assert.equal(run('exported.rows[1].at(-3)'),450000);
 await run(`cancelCoachPay('${row.id}','${month}')`);assert.equal(run('appData.ledger.length'),0);
 run(`getCurrentMonth=()=>'${currentMonth}'`);await run('copyPreviousCoachPay()');
 assert.equal(run(`coachPayRows('${currentMonth}')[0].rate`),100000);
 assert.equal(run(`coachPayTotals(coachPayRows('${currentMonth}')[0]).total`),0);
 run("currentSession={role:'coach'}");
 assert.equal(await run(`persistCoachPayRow('${month}',${JSON.stringify(row)},null)`),false);assert.equal(run('count'),4);
});
