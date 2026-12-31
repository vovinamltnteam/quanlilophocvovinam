import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function fixture(){
 const els=new Map(['saveState','attendanceSyncStatus','attendanceSyncSave','attendanceSyncDiscard','attDaySelect','attClbFilter'].map(id=>[id,{value:'',textContent:'',classList:{toggle(){}}}]));
 const timers=new Map(),listeners=new Map();let next=0;
 const box=vm.createContext({structuredClone,Date,Intl,URL,console,confirm:()=>true,document:{getElementById:id=>els.get(id)||null},window:{addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k)},setTimeout:(fn,delay)=>{timers.set(++next,{fn,delay});return next;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(src,box);
 const run=s=>vm.runInContext(s,box);
 run(`currentSession={role:'admin',id:'admin'};appData.students=[{id:'a',name:'A',status:'Đang học',clb:'A'},{id:'b',name:'B',status:'Đang học',clb:'A'},{id:'c',name:'C',status:'Tạm nghỉ',clb:'A'},{id:'d',name:'D',status:'Đang học',clb:'B'}];appData.tuition={'2026-01':{a:{paid:true}}};
 let day=dateVN(),month=day.slice(0,7);getCurrentMonth=()=>month;getScheduleDatesForMonth=()=>[{key:day,dateLabel:'01/01'}];let requests=[],waiters=[],notices=[];
 api=(action,params)=>{requests.push({action,params});return new Promise((resolve,reject)=>waiters.push({resolve,reject}));};showToast=(msg)=>notices.push(msg);renderAttendanceTable=()=>{};`);
 els.get('attDaySelect').value=run('day');els.get('attClbFilter').value='all';
 return {run,els,timers,listeners};
}
test('Fast taps batch, update the visible cell, save once and queue a late edit without changing unrelated data',async()=>{
 const {run,els,timers,listeners}=fixture();
 const day=run('day'),cell={setAttribute(){}},rate={};
 els.set('att-cell-a-'+day,cell);els.set('att-rate-a',rate);
 run("cycleAttendance('a',day);cycleAttendance('a',day);cycleAttendance('b',day)");
 assert.equal(cell.textContent,'V');assert.match(cell.className,/ring-amber/);assert.equal(rate.textContent,'100%');
 assert.equal(run('requests.length'),0);assert.equal(run('attendanceDrafts.size'),2);assert.equal(run("attendanceConfirmed('a',day)"),'');assert.equal(timers.size,1);assert.ok([...timers.values()][0].delay<=650);assert.ok(listeners.has('beforeunload'));
 const first=run('flushAttendance()');assert.equal(run("requests[0].params.data.attendance[month].a[day]"),'V');assert.equal(run("requests[0].params.data.attendance[month].b[day]"),'C');assert.equal(run("requests[0].params.data.tuition['2026-01'].a.paid"),true);
 run("cycleAttendance('a',day);cycleAttendance('a',day);cycleAttendance('a',day);cycleAttendance('a',day)");
 assert.equal(cell.textContent,'-');assert.equal(run('requests.length'),1);
 run("waiters[0].resolve({session:currentSession,revision:1,data:requests[0].params.data})");await first;
 assert.equal(run("attendanceConfirmed('a',day)"),'V');assert.equal(run("attendanceValue('a',day)"),'');assert.equal(run('attendanceDrafts.size'),1);
 const second=run('flushAttendance()');
 assert.equal(run("requests[1].params.revision"),1);assert.equal(run("requests[1].params.data.attendance[month].a[day]"),undefined);assert.equal(run("requests[1].params.data.attendance[month].b[day]"),'C');
 run("waiters[1].resolve({session:currentSession,revision:2,data:requests[1].params.data})");await second;
 assert.equal(run('attendanceHasPending()'),false);assert.equal(run('busy'),false);assert.ok(!listeners.has('beforeunload'));assert.match(els.get('attendanceSyncStatus').textContent,/Đã đồng bộ/);assert.doesNotMatch(cell.className,/ring-amber/);
});
test('A failed write preserves draft, a conflict cannot overwrite a different server value, discard reloads',async()=>{
 const {run,els}=fixture();
 run("cycleAttendance('a',day)");
 const first=run('flushAttendance()');run("waiters[0].reject(Object.assign(Error('conflict'),{status:409}))");await first;
 assert.equal(run('attendanceDrafts.size'),1);assert.match(els.get('attendanceSyncStatus').textContent,/thiết bị khác/);assert.equal(els.get('attendanceSyncSave').textContent,'Thử lưu lại');
 const retry=run('requestAttendanceSave()');run("let serverData=structuredClone(appData);serverData.attendance[month]={a:{[day]:'T'}};waiters[1].resolve({session:currentSession,revision:6,data:serverData})");await retry;
 assert.equal(run('requests.length'),2);assert.match(run('attendanceError'),/xung đột/);assert.equal(run("attendanceConfirmed('a',day)"),'T');assert.equal(run("attendanceValue('a',day)"),'C');
 const discard=run('discardAttendanceDrafts()');run("waiters[2].resolve({session:currentSession,revision:6,data:serverData})");await discard;
 assert.equal(run('attendanceHasPending()'),false);assert.equal(run("attendanceValue('a',day)"),'T');
});
test('Retry after an unrelated server change uses the latest revision and preserves other updates',async()=>{
 const {run}=fixture();run("cycleAttendance('a',day)");
 const first=run('flushAttendance()');run("waiters[0].reject(Error('network'))");await first;
 const retry=run('requestAttendanceSave()');run("let serverData=structuredClone(appData);serverData.attendance[month]={b:{[day]:'V'}};waiters[1].resolve({session:currentSession,revision:8,data:serverData})");
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run('requests.length'),3);assert.equal(run('requests[2].params.revision'),8);assert.equal(run("requests[2].params.data.attendance[month].b[day]"),'V');assert.equal(run("requests[2].params.data.attendance[month].a[day]"),'C');
 run("waiters[2].resolve({session:currentSession,revision:9,data:requests[2].params.data})");await retry;
 assert.equal(run('attendanceHasPending()'),false);
});
test('Coach cannot change other clubs, paused students or future dates; bulk obeys filters; pending export blocked',()=>{
 const {run,els}=fixture();run("currentSession={role:'coach',id:'coach',clubs:['A']};cycleAttendance('c',day);cycleAttendance('d',day);cycleAttendance('a','2999-01-01')");
 assert.equal(run('attendanceDrafts.size'),0);
 els.get('attClbFilter').value='A';run("markAllAttendance('C')");
 assert.equal(run('attendanceDrafts.size'),2);assert.equal(run("attendanceValue('a',day)"),'C');assert.equal(run("attendanceValue('c',day)"),'');assert.equal(run("attendanceValue('d',day)"),'');
 run("exportAttendanceCSV()");assert.match(run('notices.at(-1)'),/lưu xong/);
 run('resetAttendanceQueue()');assert.equal(run('busy'),false);
});
test('V8 sends only changed cells and keeps late taps, tuition and other marks intact',async()=>{
 const {run}=fixture();
 run("v8={enabled:true,lockedMonths:[],reservedCodes:[]};cycleAttendance('a',day);cycleAttendance('b',day)");
 const first=run('flushAttendance()');
 assert.equal(run('requests[0].action'),'attendance_patch');
 assert.equal(run('requests[0].params.edits.length'),2);
 assert.equal(run('requests[0].params.data'),undefined);
 run("cycleAttendance('a',day);waiters[0].resolve({revision:1})");await first;
 assert.equal(run("attendanceConfirmed('a',day)"),'C');assert.equal(run("attendanceValue('a',day)"),'V');
 const second=run('flushAttendance()');assert.equal(run('requests[1].params.revision'),1);assert.equal(run('requests[1].params.edits.length'),1);
 run("waiters[1].resolve({revision:2})");await second;
 assert.equal(run("attendanceConfirmed('a',day)"),'V');assert.equal(run("attendanceConfirmed('b',day)"),'C');assert.equal(run("appData.tuition['2026-01'].a.paid"),true);assert.equal(run('attendanceHasPending()'),false);
 run("v8.lockedMonths=[month];cycleAttendance('a',day)");assert.equal(run('attendanceDrafts.size'),0);
});
