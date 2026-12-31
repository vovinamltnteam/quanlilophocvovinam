import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function setup(){
 const els=new Map(),storage=new Map();
 function node(id){
  const flags=new Set();const attrs={};
  const e={id,value:'',checked:false,disabled:false,textContent:'',innerHTML:'',className:'',attrs,classList:{add(...k){k.forEach(x=>flags.add(x))},remove(...k){k.forEach(x=>flags.delete(x))},toggle(k,v){v?flags.add(k):flags.delete(k)},contains:k=>flags.has(k)},setAttribute(k,v){attrs[k]=v},remove(){els.delete(id)}};
  els.set(id,e);return e;
 }
 for(const id of ['loginTabAdmin','loginTabCoach','loginTabStudent','loginTabParent','loginUserInput','loginUserLabel','loginPassLabel','loginPassInput','loginHintBox','loginError','loginShowPass','loginRememberUser','familyLoginTypeWrap','familyLoginType'])node(id);
 const group=node('group');group.classList.add('grid-cols-2','sm:grid-cols-4');els.get('loginTabStudent').parentElement=group;
 const event={preventDefault(){},currentTarget:{querySelector(){return {disabled:false}}}};
 const ctx=vm.createContext({structuredClone,Intl,Date,URL,console,event,document:{getElementById:id=>els.get(id)||null},window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 vm.runInContext(source,ctx);const run=s=>vm.runInContext(s,ctx);
 run("configureParentSettingsUI=()=>{};let requests=[];showSession=(r)=>{currentSession=r.session};api=async(a,p)=>{requests.push(p);return {session:{role:p.role==='family'?'parent':p.role}}};");
 return {els,storage,run};
}
test('Three login tabs: merge old student/parent tabs, retain role choices in a single form',()=>{
 const {els,run}=setup();run('configureLoginFamilyUI()');
 assert.equal(els.has('loginTabParent'),false);
 assert.equal(els.get('group').classList.contains('grid-cols-3'),true);
 assert.equal(els.get('loginTabStudent').textContent,'Môn sinh / Phụ huynh');
 els.get('loginTabStudent').onclick();
 assert.equal(run('loginMode'),'family');
 assert.equal(els.get('familyLoginTypeWrap').classList.contains('hidden'),false);
 assert.equal(els.get('familyLoginType').value,'family');
 assert.equal(els.get('loginTabStudent').attrs['aria-pressed'],'true');
 run("switchLoginTab('admin')");
 assert.equal(els.get('familyLoginTypeWrap').classList.contains('hidden'),true);
});
test('Remembered parent login opens combined form, submit auto or explicit choice, store actual role',async()=>{
 const {els,run}=setup();
 run("rememberLogin('parent','0910000000',true);switchLoginTab('parent')");
 assert.equal(run('loginMode'),'family');
 assert.equal(els.get('loginUserInput').value,'0910000000');
 assert.equal(els.get('loginRememberUser').checked,true);
 els.get('loginPassInput').value='ParentPass8!';
 await run('handleLogin(event)');
 assert.equal(run('requests[0].role'),'family');assert.equal(run('readRememberedLogin().role'),'parent');
 els.get('familyLoginType').value='student';els.get('loginPassInput').value='StudentPass8!';
 await run('handleLogin(event)');
 assert.equal(run('requests[1].role'),'student');assert.equal(run('readRememberedLogin().role'),'student');
 run("switchLoginTab('coach')");els.get('loginUserInput').value='coach';els.get('loginPassInput').value='CoachPass8!';
 await run('handleLogin(event)');assert.equal(run('requests[2].role'),'coach');
});
