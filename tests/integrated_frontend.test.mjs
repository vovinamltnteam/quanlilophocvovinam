import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function context(){
 const elements=new Map(),storage=new Map();
 for(const id of ['clubLogoFileInput','logoScaleRange','logoScaleVal','removeClubLogoBtn','loginLogoWrap','headerLogoWrap','settingsLogoPreview'])elements.set(id,{value:'old',textContent:'',innerHTML:'',style:{},disabled:false});
 const sandbox={structuredClone,Intl,Date,URL,console,setTimeout,clearTimeout,confirm:()=>true,document:{getElementById:id=>elements.get(id)||null},window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}};
 const ctx=vm.createContext(sandbox);vm.runInContext(src,ctx);return {run:s=>vm.runInContext(s,ctx),elements,storage};
}
test('Logo deletion is admin-only, confirmed, persisted, reset to 100%; opt-in remembers username only; portal selects only returned records',async()=>{
 const {run,elements,storage}=context();
 run("currentSession={role:'admin',id:'admin'};appData.logo='data:image/png;base64,AA==';appData.logoScale=150;let calls=0;showToast=()=>{};saveAppData=async()=>{calls++;return true}");
 await run('removeClubLogo()');
 assert.equal(run('calls'),1);assert.equal(run('appData.logo'), '');assert.equal(run('appData.logoScale'),100);
 assert.equal(elements.get('clubLogoFileInput').value,'');assert.equal(elements.get('removeClubLogoBtn').disabled,true);
 run("appData.logo='data:image/png;base64,AA==';confirm=()=>false");
 await run('removeClubLogo()');assert.equal(run('calls'),1);assert.ok(run('appData.logo'));
 run("currentSession={role:'parent'};confirm=()=>true");
 await run('removeClubLogo()');assert.equal(run('calls'),1);assert.ok(run('appData.logo'));
 run("rememberLogin('parent','0910000000',true)");
 assert.equal(JSON.parse(storage.get('vvn_saved_username_v6')).username,'0910000000');
 assert.deepEqual(Object.keys(JSON.parse(storage.get('vvn_saved_username_v6'))).sort(),['role','username']);
 run("appData.students=[{id:'a',name:'A'},{id:'b',name:'B'}];portalChildId='b'");
 assert.equal(run('getPortalStudent().id'),'b');
 run("portalChildId='unlinked'");
 assert.equal(run('getPortalStudent().id'),'a');
 run("rememberLogin('parent','0910000000',false)");assert.equal(storage.size,0);
});
test('P cycles after late, excluded from monthly absence, preserves future-day lock',async()=>{
 const {run}=context();
 run("currentSession={role:'admin'};appData.students=[{id:'a',status:'Đang học',clb:'A'}];let d=dateVN(),mo=d.slice(0,7);getCurrentMonth=()=>mo;getScheduleDatesForMonth=()=>[{key:d}];saveAppData=async()=>true;renderAttendanceTable=()=>{};");
 for(const v of ['C','V','T','P','L','']){await run("cycleAttendance('a',d)");assert.equal(run("attendanceValue('a',d)"),v);assert.equal(run("attendanceConfirmed('a',d)"),'');}
 run("appData.attendance[mo]||={};appData.attendance[mo].a={[d]:'P'}");
 assert.equal(run("getStudentAbsenceRate('a',mo)"),0);
 run("let first=mo+'-01';appData.attendance[mo].a={[first]:'V',[d]:'P'};if(first===d)appData.attendance[mo].a[d]='P';");
 if(run('first!==d'))assert.equal(run("getStudentAbsenceRate('a',mo)"),100);
 run("let tomorrow=new Date(d+'T00:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);let future=tomorrow.toISOString().slice(0,10);getScheduleDatesForMonth=()=>[{key:future}]");
 await run("cycleAttendance('a',future)");assert.equal(run('appData.attendance[mo].a[future]'),undefined);
 assert.ok(src.includes('P, L không tính vào tỷ lệ vắng')&&src.includes('Số buổi nghỉ có phép')&&src.includes('stats.P'));
});
