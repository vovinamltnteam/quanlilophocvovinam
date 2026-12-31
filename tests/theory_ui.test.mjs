import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function makeContext(){
 const els=new Map();
 function el(tag='div'){
   let id='';
   const node={tag,dataset:{},checked:false,disabled:false,value:'',textContent:'',innerHTML:'',isConnected:true,events:{},append(){},after(){},addEventListener(k,fn){this.events[k]=fn},fire(k){this.events[k]?.()},parentElement:{after(){}}};
   Object.defineProperty(node,'id',{get:()=>id,set:v=>{id=v;els.set(v,node)}});
   return node;
 }
 const sandbox={structuredClone,Intl,Date,URL,console,document:{getElementById:id=>els.get(id)||null,createElement:tag=>el(tag),createTextNode:s=>s},window:{addEventListener(){}}};
 const ctx=vm.createContext(sandbox);vm.runInContext(source,ctx);
 return {els,el,run:s=>vm.runInContext(s,ctx)};
}
test('New student DOB creates temporary password automatically, opt-out preserved, existing accounts disabled',()=>{
 const {els,el,run}=makeContext();
 const pwd=el('input'),dob=el('input');pwd.id='stuPasswordInput';dob.id='stuDob';
 run("configureStudentBirthPasswordUI('')");
 const choice=els.get('stuUseBirthPassword');assert.equal(choice.checked,false);
 dob.value='2014-09-05';dob.fire('change');assert.equal(choice.checked,true);assert.equal(pwd.value,'05092014');
 dob.value='2014-09-06';dob.fire('input');assert.equal(pwd.value,'06092014');
 choice.checked=false;choice.fire('change');
 dob.value='2014-09-07';dob.fire('change');assert.equal(choice.checked,false);assert.equal(pwd.value,'');
 run("appData.studentAccounts=[{studentId:'existing'}];configureStudentBirthPasswordUI('existing')");
 assert.equal(choice.disabled,true);dob.fire('change');assert.equal(choice.checked,false);
 run("configureStudentBirthPasswordUI('not-created')");
 assert.equal(choice.disabled,false);dob.fire('change');assert.equal(choice.checked,false);
 choice.checked=true;choice.fire('change');assert.equal(pwd.value,'07092014');
});
test('Theory rows escape metadata; family portal drops stale child response',async()=>{
 const {run,el}=makeContext();
 run("currentSession={id:'parent',role:'parent'};appData.students=[{id:'a'},{id:'b'}];portalChildId='a';let resolve;api=()=>new Promise(r=>resolve=r);");
 const box=el();const props={fileType:'pdf',size:123,filename:'<script>.pdf',id:'id',title:'<img src=x onerror=alert(1)>',belt:'Lam đai'};
 const row=run('theoryRow('+JSON.stringify(props)+',true)');
 assert.ok(row.includes('&lt;img')&&!row.includes('<img')&&row.includes('Tải xuống'));
 // Create a present portal container and swap selected child while the response is pending.
 // Reuse a sandbox-created element object for this scope.
 const boxRef=run("let testBox={textContent:'',innerHTML:'',isConnected:true};testBox");
 const promise=run("loadTheoryPortal(appData.students[0],testBox)");
 run("portalChildId='b';resolve({files:["+JSON.stringify(props)+"]})");await promise;
 assert.equal(boxRef.innerHTML,'');
});
test('Multi-belt selection deduplicates, lists all grades, filters by any selected grade',()=>{
 const {run,el,els}=makeContext();
 for(const id of ['theoryBeltChoices','theoryBeltCount','theoryBelt','theoryBeltOptions','theoryFilterBelt','theoryAdminList','theorySpace']){const node=el();node.id=id;}
 run("currentSession={role:'admin'};appData.students=[{belt:'Lam đai'},{belt:'Tự vệ'},{belt:'Lam đai I'}];setTheoryBelts('theory',['Lam đai',' LAM  ĐAI ','Tự vệ']);renderTheoryBeltChoices('theory')");
 assert.equal(els.get('theoryBeltCount').textContent,'Đã chọn 2 cấp đai');
 assert.equal((els.get('theoryBeltChoices').innerHTML.match(/checked/g)||[]).length,2);
 els.get('theoryBelt').value='Lam đai I';
 assert.deepEqual(JSON.parse(run("JSON.stringify(gatherTheoryBelts('theory'))")),['Lam đai','Tự vệ','Lam đai I']);
 run("theoryAdminFiles=[{id:'multi',title:'Shared',belts:['Lam đai','Tự vệ'],belt:'Lam đai',fileType:'pdf',size:100,filename:'one.pdf'},{id:'legacy',title:'Legacy',belt:'Lam đai I',fileType:'pdf',size:10,filename:'two.pdf'}];updateTheoryOptions()");
 els.get('theoryFilterBelt').value='tự vệ';run('renderTheoryAdminList()');
 assert.match(els.get('theoryAdminList').innerHTML,/Shared/);
 assert.match(els.get('theoryAdminList').innerHTML,/Lam đai · Tự vệ/);
 assert.doesNotMatch(els.get('theoryAdminList').innerHTML,/Legacy/);
 els.get('theoryFilterBelt').value='lam đai i';run('renderTheoryAdminList()');
 assert.match(els.get('theoryAdminList').innerHTML,/Legacy/);
 assert.doesNotMatch(els.get('theoryAdminList').innerHTML,/Shared/);
});
