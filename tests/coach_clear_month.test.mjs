import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {normalizeState,emptyState,applyAdmin,dateVN} from '../server/domain.mjs';
const source=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const today=dateVN(),d=new Date(today.slice(0,7)+'-01T00:00:00Z');
d.setUTCMonth(d.getUTCMonth()-1);const month=d.toISOString().slice(0,7);d.setUTCMonth(d.getUTCMonth()-1);const otherMonth=d.toISOString().slice(0,7);
const row=(id,days,bonus=0,paidDate='')=>({id,name:'HLV '+id,club:'CLB A',rate:50000,bonus,days,paidDate});
const rows=[row('a',{[month+'-01']:1,[month+'-03']:1}),row('b',{[month+'-02']:2},10000),row('paid',{[month+'-01']:2},0,today),row('empty',{})];
const init=()=>normalizeState({...emptyState(),coachPayroll:{[month]:rows,[otherMonth]:[row('previous',{[otherMonth+'-01']:1})]},ledger:[{id:'other',date:today,category:'other_out',note:'Chi khác',qty:1,price:1234}]});
function fixture(){
 let server=init();const els=new Map(['coachPayrollSection','coachPayTableBody','coachPaySummary','coachPayMonthLabel','coachPayCashNote','coachPayBulkClearMonth','coachPayBulkAll','coachPayBulkCount'].map(id=>[id,{value:'',innerHTML:'',textContent:'',disabled:false,classList:{toggle(){}}}]));
 const prompts=[],notices=[];let approve=true,fail=false,stale=false;
 const ctx=vm.createContext({structuredClone,Intl,Date,URL,console,window:{addEventListener(){}},document:{getElementById:id=>els.get(id)||null},confirm:m=>{prompts.push(m);return approve;},serverSave:raw=>{if(fail)return {ok:false,data:structuredClone(server)};if(!stale)server=applyAdmin(server,raw);return {ok:true,data:structuredClone(server)};},notice:m=>notices.push(m)});
 vm.runInContext(source,ctx);const run=s=>vm.runInContext(s,ctx);
 run(`currentSession={role:'admin',id:'admin'};appData={...emptyData(),...(${JSON.stringify(init())})};getCurrentMonth=()=>'${month}';let saves=0,ledgerRenders=0,statsRenders=0;showToast=(m)=>notice(m);renderLedger=()=>{ledgerRenders++;renderCoachPayroll();};renderDailyAttendanceStats=()=>statsRenders++;saveAppData=async()=>{saves++;const r=serverSave(appData);appData={...emptyData(),...r.data};return r.ok;};renderCoachPayroll();`);
 return {run,els,prompts,notices,server:()=>structuredClone(server),approve:v=>approve=v,fail:()=>fail=true,stale:()=>stale=true};
}
test('direct row clear: exactly 2 sessions and 100000 work pay are removed; keeps coach/rate/bonus, other months and confirmed ledger',async()=>{
 const f=fixture();
 assert.match(f.els.get('coachPayTableBody').innerHTML,/Xóa chấm công/);
 assert.equal(await f.run(`clearCoachPayMonth('a','${month}')`),true);
 assert.deepEqual(f.server().coachPayroll[month][0],{...rows[0],days:{}});
 for(const r of rows.slice(1))assert.deepEqual(f.server().coachPayroll[month].find(x=>x.id===r.id),r);
 assert.deepEqual(f.server().ledger,init().ledger);assert.deepEqual(f.server().coachPayroll[otherMonth],structuredClone(init()).coachPayroll[otherMonth]);
 assert.match(f.prompts[0],/2 buổi/);assert.match(f.prompts[0],/100\.000/);assert.match(f.prompts[0],/chuyên cần/);
 assert.equal(f.run('saves'),1);assert.equal(f.run('ledgerRenders'),1);assert.equal(f.run('statsRenders'),1);
 assert.match(f.els.get('coachPayTableBody').innerHTML,/Xóa dòng HLV/);
});
test('selected month clear acts without date choice, preserves bonus, ignores paid/empty/unselected records, refreshes totals',async()=>{
 const f=fixture();assert.equal(f.els.get('coachPayBulkClearMonth').disabled,true);
 f.run("selectCoachPayBulk('b',true)");assert.equal(f.els.get('coachPayBulkClearMonth').disabled,false);
 f.run("coachPayBulkSelection.add('paid');coachPayBulkSelection.add('empty')");
 assert.equal(await f.run('clearCoachPayMonth()'),true);
 assert.deepEqual(f.server().coachPayroll[month].find(r=>r.id==='b'),{...rows[1],days:{}});
 assert.deepEqual(f.server().coachPayroll[month].find(r=>r.id==='a'),rows[0]);
 assert.deepEqual(f.server().coachPayroll[month].find(r=>r.id==='paid'),rows[2]);
 assert.equal(f.els.get('coachPayBulkClearMonth').disabled,true);
 assert.equal(f.run(`coachPayTotals(coachPayRow('${month}','b')).total`),10000);
});
test('paid, nonexistent, wrong month, no selection and coach role cannot clear; cancellation has no write',async()=>{
 const f=fixture();
 for(const expr of [`clearCoachPayMonth('paid','${month}')`,`clearCoachPayMonth('missing','${month}')`,`clearCoachPayMonth('previous','${otherMonth}')`,'clearCoachPayMonth()',`clearCoachPayMonth('empty','${month}')`])assert.equal(await f.run(expr),false);
 f.approve(false);assert.equal(await f.run(`clearCoachPayMonth('a','${month}')`),false);
 f.run("currentSession={role:'coach'}");assert.equal(await f.run(`clearCoachPayMonth('a','${month}')`),false);
 assert.equal(f.run('saves'),0);assert.deepEqual(f.server(),structuredClone(init()));
});
test('failed save and unchanged server response never show success; data remains server-confirmed',async()=>{
 const f=fixture();f.fail();assert.equal(await f.run(`clearCoachPayMonth('a','${month}')`),false);assert.deepEqual(f.server(),structuredClone(init()));assert.equal(f.run(`coachPayTotals(coachPayRow('${month}','a')).sessions`),2);
 const g=fixture();g.stale();assert.equal(await g.run(`clearCoachPayMonth('a','${month}')`),false);assert.deepEqual(g.server(),structuredClone(init()));assert.match(g.notices.at(-1),/chưa xác nhận/);assert.equal(g.run('ledgerRenders'),1);
});
