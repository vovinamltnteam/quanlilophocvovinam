import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {dateVN,emptyState,normalizeState,applyAdmin,scopedState,coachAttendanceSummary} from '../server/domain.mjs';
const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const today=dateVN();
const d=new Date(today.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);
const month=d.toISOString().slice(0,7),day1=month+'-03',day2=month+'-05',day3=month+'-07',day4=month+'-09';
const base={club:'A',rate:100000,bonus:50000,paidDate:''};
const rows=[
 {...base,id:'one',name:'HLV One',days:{[day1]:1,[day2]:3,[day3]:2}},
 {...base,id:'two',name:'HLV Two',days:{}},
 {...base,id:'paid',name:'HLV Paid',days:{[day1]:1,[day2]:1},paidDate:today},
 {...base,id:'other',name:'HLV One',club:'B',days:{[day1]:1}},
];
function fixture(){
 const ids=['coachPayrollSection','coachPayTableBody','coachPaySummary','coachPayMonthLabel','coachPayCashNote','coachPayBulkDate','coachPayBulkQty','coachPayBulkMark','coachPayBulkClear','coachPayBulkAll','coachPayBulkCount','coach-pay-selected-day-one','coachPaySelectedDayHeading','tab-tuition','attDaySelect','attClbFilter','attendanceSyncStatus','saveState','studentBulkDateChips','studentBulkDateCount','coachBulkDateChips','coachBulkDateCount','attendanceStatsDate','attendanceStatsCards','attendanceStatsNote'];
 const els=new Map(ids.map(id=>[id,{value:'',textContent:'',innerHTML:'',checked:false,disabled:false,classList:{toggle(){}}}]));
 let server=normalizeState({...emptyState(),coachPayroll:{[month]:rows}});
 let allowConfirm=true;
 const prompts=[];
 const c=vm.createContext({structuredClone,Date,Intl,URL,console,confirm:msg=>{prompts.push(msg);return allowConfirm;},serverSave:raw=>{server=applyAdmin(server,raw);return structuredClone(server);},document:{getElementById:id=>els.get(id)||null},window:{addEventListener(){},removeEventListener(){}},setTimeout:()=>1,clearTimeout(){}});
 vm.runInContext(src,c);const run=x=>vm.runInContext(x,c);
 run(`currentSession={role:'admin',id:'admin'};appData={...emptyData(),...${JSON.stringify(server)}};let saved=0,notices=[];getCurrentMonth=()=>'${month}';showToast=x=>notices.push(x);renderLedger=()=>renderCoachPayroll();saveAppData=async()=>{saved++;appData={...emptyData(),...serverSave(appData)};return true};renderCoachPayroll();getScheduleDatesForMonth=()=>${JSON.stringify([day1,day2,day3].map(key=>({key,dayLabel:'T2',dateLabel:key.slice(8)})))};`);
 return {run,els,prompts,cancel:()=>{allowConfirm=false;}};
}
test('Multi-date HLV bulk marks and clears selected dates in one save, preserves other dates and paid rows, and displays selected total',async()=>{
 const {run,els,prompts}=fixture();
 run(`toggleBulkDate('coach','${day1}');toggleBulkDate('coach','${day2}');selectCoachPayBulk('one',true);selectCoachPayBulk('two',true);selectCoachPayBulk('paid',true)`);
 assert.equal(run("selectedBulkDays('coach').length"),2);assert.equal(run('coachPayBulkSelection.size'),2);
 assert.match(els.get('coachBulkDateCount').textContent,/Đã chọn 2\//);
 assert.match(els.get('coachBulkDateChips').innerHTML,/aria-pressed="true"/);
 assert.equal(els.get('coach-pay-selected-day-one').textContent,'4');
 els.get('coachPayBulkQty').value='2';
 assert.equal(await run("applyCoachPayBulk('mark')"),true);assert.equal(run('saved'),1);
 for(const id of ['one','two'])for(const day of [day1,day2])assert.equal(run(`coachPayRow('${month}','${id}').days['${day}']`),2);
 assert.equal(run(`coachPayRow('${month}','one').days['${day3}']`),2);
 assert.equal(run(`coachPayRow('${month}','paid').days['${day1}']`),1);
 assert.equal(run(`coachPayRow('${month}','other').days['${day1}']`),1);
 assert.equal(run('appData.ledger[0].amount'),250000);
 assert.match(prompts[0],/2 ngày/);
 assert.equal(await run("applyCoachPayBulk('clear')"),true);assert.equal(run('saved'),2);
 for(const id of ['one','two'])for(const day of [day1,day2])assert.equal(run(`coachPayRow('${month}','${id}').days['${day}']`),undefined);
 assert.equal(run(`coachPayRow('${month}','one').days['${day3}']`),2);
 assert.equal(run('appData.ledger[0].amount'),250000);
 run("selectBulkDates('coach',false)");assert.equal(run("selectedBulkDays('coach').length"),0);assert.equal(await run("applyCoachPayBulk('clear')"),false);
});
test('Pupil bulk multi-day obeys CLB, status history on each date, and scope; total/day statistics update from pending changes',()=>{
 const {run,els}=fixture();
 run(`appData.students=[
  {id:'a',name:'A',status:'Đang học',clb:'A'},
  {id:'b',name:'B',status:'Đang học',clb:'A',statusHistory:[{date:'${day2}',status:'Tạm nghỉ'}]},
  {id:'c',name:'C',status:'Đang học',clb:'A'},
  {id:'e',name:'E',status:'Đang học',clb:'A'},
  {id:'f',name:'F',status:'Đang học',clb:'A'},
  {id:'g',name:'G',status:'Đang học',clb:'A'},
  {id:'d',name:'D',status:'Đang học',clb:'B'}
 ];appData.attendance={'${month}':{a:{'${day1}':'T','${day2}':'V','${day3}':'C'},b:{'${day1}':'V'},c:{'${day1}':'P'},e:{'${day1}':'L'},f:{'${day1}':'C'},d:{'${day1}':'C','${day2}':'C'}}};`);
 els.get('attClbFilter').value='A';
 let stats=run(`getDailyAttendanceStats('${day1}')`);
 assert.equal(stats.present,2);assert.equal(stats.late,1);assert.equal(stats.absent,1);assert.equal(stats.excused,1);assert.equal(stats.holiday,1);assert.equal(stats.unmarked,1);assert.equal(stats.coaches,2);
 run(`toggleBulkDate('student','${day1}');toggleBulkDate('student','${day2}')`);
 assert.equal(run("selectedBulkDays('student').length"),2);
 run("markAllAttendance('C')");
 assert.equal(run(`attendanceValue('a','${day2}')`),'C');
 assert.equal(run(`attendanceValue('b','${day2}')`),'');
 assert.equal(run(`attendanceValue('c','${day2}')`),'C');
 stats=run(`getDailyAttendanceStats('${day1}')`);assert.equal(stats.present,6);assert.equal(stats.absent,0);
 run("markAllAttendance('')");
 stats=run(`getDailyAttendanceStats('${day1}')`);assert.equal(stats.present,0);assert.equal(stats.unmarked,6);
 assert.equal(run(`attendanceValue('d','${day1}')`),'C');
 assert.equal(run(`attendanceValue('a','${day3}')`),'C');
 assert.equal(run(`attendanceValue('b','${day2}')`),'');
 run("selectBulkDates('student',true)");assert.equal(run("selectedBulkDays('student').length"),3);
 run("selectBulkDates('student',false)");assert.equal(run("selectedBulkDays('student').length"),0);
 run('resetAttendanceQueue()');
});
test('Daily HLV aggregate counts distinct names by day and restricts non-admin access to assigned clubs; no payroll or names exposed',()=>{
 const data=normalizeState({...emptyState(),coachPayroll:{[month]:rows}});
 const summary=coachAttendanceSummary(data.coachPayroll,['A','B']);
 assert.equal(summary[month][day1].total,2);assert.deepEqual(summary[month][day1].clubs,[['A',2],['B',1]]);
 const a=scopedState(data,{role:'coach',clubs:['A']});assert.equal(a.coachAttendanceStats[month][day1].total,2);assert.deepEqual(a.coachAttendanceStats[month][day1].clubs,[['A',2]]);
 assert.deepEqual(a.coachPayroll,{});assert.equal(a.ledger.length,0);assert.doesNotMatch(JSON.stringify(a.coachAttendanceStats),/HLV One|rate|bonus|paidDate/);
 const b=scopedState(data,{role:'coach',clubs:['B']});assert.equal(b.coachAttendanceStats[month][day1].total,1);
 const student=scopedState(data,{role:'student',student_id:'none'});assert.equal(Object.hasOwn(student,'coachAttendanceStats'),false);
 const {run,els}=fixture();run(`currentSession={role:'coach',id:'coach',clubs:['A']};appData={...emptyData(),...${JSON.stringify(a)}};renderDailyAttendanceStats();`);
 els.get('attendanceStatsDate').value=day1;run('renderDailyAttendanceStats()');
 assert.match(els.get('attendanceStatsCards').innerHTML,/HLV đã chấm công/);assert.equal(run(`coachDailyCount('${day1}','all')`),2);
 run("appData.coachAttendanceStats=null");assert.equal(run(`coachDailyCount('${day1}','all')`),null);
});
test('Bulk explicit date choices are reset on month or schedule change and future HLV dates are rejected',async()=>{
 const {run}=fixture();run(`selectBulkDates('student',true);getScheduleDatesForMonth=()=>[{key:'${day4}',dayLabel:'T2',dateLabel:'09'}];renderBulkDateControls('student');`);
 assert.equal(run("selectedBulkDays('student').length"),0);
 run("selectBulkDates('coach',true)");assert.ok(run("selectedBulkDays('coach').length")>=28);
 run(`getCurrentMonth=()=>'${today.slice(0,7)}';renderCoachPayroll();`);
 assert.equal(run("bulkDateSets.coach.size"),0);
 run("toggleBulkDate('coach','2099-01-01')");assert.ok(run("selectedBulkDays('coach').every(d=>d<=dateVN())"));
});
