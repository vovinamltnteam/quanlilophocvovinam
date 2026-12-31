import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function cls(initial=[]){const s=new Set(initial);return {add:(...v)=>v.forEach(x=>s.add(x)),remove:(...v)=>v.forEach(x=>s.delete(x)),contains:v=>s.has(v),toggle:(v,force)=>{const x=force===undefined?!s.has(v):!!force;x?s.add(v):s.delete(v);return x;}}}
function el(id=''){return {id,classList:cls(),dataset:{},attributes:{},value:'',textContent:'',innerHTML:'',children:[],setAttribute(k,v){this.attributes[k]=v;},append(...children){this.children.push(...children);children.forEach(c=>c.parentElement=this);},contains(n){return this.children.includes(n)||this.children.some(c=>c.contains?.(n));},querySelector(){return null;},closest(){return null;}};}
function context(elements={},opts={}){const doc={getElementById:id=>elements[id]??null,querySelectorAll:()=>[],querySelector:()=>null,...opts.document};const c=vm.createContext({structuredClone,Intl,Date,URL,console,document:doc,window:{addEventListener(){},matchMedia:()=>({matches:opts.desktop??true})},...opts.context});vm.runInContext(source,c);return x=>vm.runInContext(x,c);}

test('V7 dashboard counts only recorded current active and enrolled pupils, distinct HLV names, no mutation',()=>{
 const run=context();
 run(`currentSession={role:'admin',id:'admin'};dateVNOverride = null;`.replace('dateVNOverride = null;',''));
 run(`let d=dateVN(), m=d.slice(0,7);appData=emptyData();appData.students=[
 {id:'p',name:'P',status:'Đang học',clb:'A',enrollmentDate:'2026-01-01'},
 {id:'q',name:'Q',status:'Đang học',clb:'A'},
 {id:'r',name:'R',status:'Đang học',clb:'B'},
 {id:'s',name:'S',status:'Đang học',clb:'B'},
 {id:'t',name:'T',status:'Tạm nghỉ',clb:'B'},
 {id:'future',name:'F',status:'Đang học',clb:'B',enrollmentDate:'2099-01-01'}];
 appData.attendance={[m]:{p:{[d]:'T'},q:{[d]:'V'},r:{[d]:'P'},s:{[d]:'L'},t:{[d]:'C'},future:{[d]:'C'}}};
 appData.coachPayroll={[m]:[{id:'h1',name:'HLV A',club:'A',days:{[d]:1}},{id:'h2',name:'HLV A',club:'B',days:{[d]:2}},{id:'h3',name:'HLV B',club:'A',days:{[d]:1}}]};
 let old=JSON.stringify(appData);`);
 assert.equal(run('JSON.stringify(v7DailyCounts(d))'),JSON.stringify({present:1,absent:1,excused:1,holiday:1,coaches:2}));
 assert.equal(run('JSON.stringify(appData)===old'),true);
 run("currentSession={role:'coach',clubs:['A']}");
 assert.equal(run('JSON.stringify(v7DailyCounts(d))'),JSON.stringify({present:0,absent:0,excused:0,holiday:0,coaches:0}));
});

test('V7 day view only hides columns; same attendance cells and bulk selections are retained',()=>{
 const ids=['v7DayPick','attendanceHeadRow','attendanceTableBody','tab-attendance','v7DayLabel','v7DailyView','v7MonthView','attDaySelect'];
 const e=Object.fromEntries(ids.map(id=>[id,el(id)]));
 const head=Array.from({length:5},()=>el()),cells=Array.from({length:5},()=>el());
 e.attendanceHeadRow.children=head;e.attendanceTableBody.rows=[{cells}];
 const run=context(e,{desktop:false});
 run(`let d=dateVN(),m=d.slice(0,7);getCurrentMonth=()=>m;getScheduleDatesForMonth=()=>[{key:m+'-01',dayLabel:'T2',dateLabel:'01'},{key:m+'-02',dayLabel:'T4',dateLabel:'02'},{key:m+'-03',dayLabel:'T6',dateLabel:'03'}];currentSession={role:'admin'};setBulkDays('student',[m+'-01',m+'-02']);v7AttendanceMode='day';v7AttendanceDay=m+'-02';v7ApplyAttendanceMode();`);
 assert.equal(head[1].classList.contains('v7-day-hidden'),true);
 assert.equal(head[2].classList.contains('v7-day-hidden'),false);
 assert.equal(head[3].classList.contains('v7-day-hidden'),true);
 assert.equal(cells[2].classList.contains('v7-day-hidden'),false);
 assert.equal(run("selectedBulkDays('student').length"),2);
 run("v7AttendanceMode='month';v7ApplyAttendanceMode()");
 assert.ok(head.every(x=>!x.classList.contains('v7-day-hidden')));
 assert.ok(cells.every(x=>!x.classList.contains('v7-day-hidden')));
 assert.equal(run("selectedBulkDays('student').length"),2);
});
test('V7 coach cannot enter payroll, ledger or any other admin panel; admin navigation renders separate content',()=>{
 const tabs=['dashboard','students','attendance','tuition','payroll','ledger','theory','settings'];
 const elements={pageTitle:el('pageTitle')},buttons=[];
 for(const t of tabs){elements['tab-'+t]=el('tab-'+t);buttons.push({...el(),dataset:{tab:t}});}
 const run=context(elements,{document:{querySelectorAll:s=>s==='.tab-panel'?tabs.map(t=>elements['tab-'+t]):s==='.nav-tab-btn'?buttons:[]}});
 run(`let called=[];updateStudentSelectionUI=()=>{};renderLedger=()=>called.push('ledger');renderCoachPayroll=()=>called.push('payroll');renderTuitionTable=()=>called.push('tuition');currentSession={role:'admin'};switchMainTab('payroll');switchMainTab('ledger');switchMainTab('tuition');`);
 assert.equal(run('called.join(",")'),'payroll,ledger,tuition');
 assert.equal(elements['tab-tuition'].classList.contains('hidden'),false);
 assert.equal(elements['tab-payroll'].classList.contains('hidden'),true);
 run("currentSession={role:'coach'};switchMainTab('payroll');switchMainTab('ledger')");
 assert.equal(run('called.join(",")'),'payroll,ledger,tuition');
});
test('V7 embedded visual layer and exact legacy table hooks are present, no separate stylesheet required',()=>{
 assert.match(source,/const V7_STYLES=/);
 assert.match(source,/configureV7UI\(\);\}catch/);
 assert.match(source,/tab-payroll'\)\|\|document.getElementById\('tab-tuition'/);
 assert.match(source,/v7ApplyAttendanceMode\(\);\n    \}\n    function refreshAttendanceCells/);
 assert.match(source,/attendanceKey=\(id,day\)/);
});
