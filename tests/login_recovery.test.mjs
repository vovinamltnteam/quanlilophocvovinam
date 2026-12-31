import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
test('If theory UI crashes, initializes authentication and still requests session',async()=>{
  let boot;const logs=[],calls=[],els=new Map();
  const el=id=>{if(!els.has(id))els.set(id,{value:'',remove(){els.delete(id)},classList:{add(){},remove(){}}});return els.get(id)};
  const ctx=vm.createContext({structuredClone,Intl,Date,URL,console:{error:(...x)=>logs.push(x)},document:{getElementById:el,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}},window:{addEventListener:(name,fn)=>{if(name==='DOMContentLoaded')boot=fn;}},localStorage:{getItem:()=>null},calls});
  vm.runInContext(source,ctx);
  vm.runInContext(`
    normalizeStudentTerminology=configureStudentExcelUI=configureLeaveUI=configureLoginFamilyUI=configurePasswordMinimumUI=configureClubLogoUI=configureExcusedAttendanceUI=configureStudentSelectionUI=renderLogos=()=>{};
    switchLoginTab=mode=>calls.push('tab:'+mode);
    configureTheoryUI=()=>{throw Error('theory fixture')};
    showToast=(msg)=>calls.push('warning');
    api=async action=>{calls.push(action);throw Object.assign(Error('Unauthorized'),{status:401})};
  `,ctx);
  await boot();
  assert.deepEqual(calls,['tab:admin','warning','me','status']);
  assert.equal(logs.length,1);
});
