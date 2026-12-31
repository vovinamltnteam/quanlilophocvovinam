import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function context(){
 const els={globalMonthPicker:{value:'2026-12'},studentPortalCard:{innerHTML:'',querySelector(){return null}},parentChildSelector:{classList:{toggle(){}}},parentChildPicker:{innerHTML:'',value:''}};
 const ctx=vm.createContext({structuredClone,Intl,Date,URL,console,document:{getElementById:id=>els[id]||null},window:{addEventListener(){}}});
 vm.runInContext(source,ctx);const run=s=>vm.runInContext(s,ctx);
 run("loadTheoryPortal=()=>{};let clipboard=[];copyText=(text,label)=>clipboard.push(text);appData.bankInfo={accountNo:'123456',bankName:'Example',accountHolder:'Example'};appData.students=[{id:'a',name:'Nguyễn Văn An',studentCode:'VVN-027',clb:'A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0},{id:'b',name:'Đặng  Thị Ánh',studentCode:'VVN-028',clb:'A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0}]");
 return {els,run};
}
test('Transfer memo uses full uppercase unaccented name and preserves selected month',()=>{
 const {run}=context();
 assert.equal(run("studentTransferNote(appData.students[0],'2026-12')"),'NGUYEN VAN AN HP 12-2026');
 assert.equal(run("studentTransferNote(appData.students[1],'2027-01')"),'DANG THI ANH HP 01-2027');
 assert.equal(run("studentTransferNote({name:'  Trần Ngọc  Đăng  '},'2026-03')"),'TRAN NGOC DANG HP 03-2026');
});
test('Student portal renders and copies identical name memo; keeps actual student code separate',()=>{
 const {els,run}=context();
 run("currentSession={id:'a-account',role:'student',studentId:'a'};renderStudentPortalCard();copyStudentTransferNote()");
 assert.ok(els.studentPortalCard.innerHTML.includes('NGUYEN VAN AN HP 12-2026'));
 assert.ok(els.studentPortalCard.innerHTML.includes('VVN-027'));
 assert.ok(!els.studentPortalCard.innerHTML.includes('VVN-027 HP'));
 assert.equal(run('clipboard[0]'),'NGUYEN VAN AN HP 12-2026');
});
test('Parent switching child or month updates both displayed memo and clipboard',()=>{
 const {els,run}=context();
 run("currentSession={id:'parent-account',role:'parent',name:'Phụ huynh'};portalChildId='a';renderStudentPortalCard();copyStudentTransferNote()");
 assert.equal(run('clipboard[0]'),'NGUYEN VAN AN HP 12-2026');
 els.globalMonthPicker.value='2027-01';
 run("portalChildId='b';renderStudentPortalCard();copyStudentTransferNote()");
 assert.ok(els.studentPortalCard.innerHTML.includes('DANG THI ANH HP 01-2027'));
 assert.equal(run('clipboard[1]'),'DANG THI ANH HP 01-2027');
 assert.ok(!els.studentPortalCard.innerHTML.includes('NGUYEN VAN AN HP'));
});
