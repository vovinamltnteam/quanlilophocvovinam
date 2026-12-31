import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const source=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
test('Frontend starts empty, does not use browser as database, CSV and fee logic',()=>{
  const w={addEventListener(){}},context=vm.createContext({structuredClone,Intl,Date,URL,document:{getElementById(){return {value:''};}},window:w,console});
  vm.runInContext(source,context);
  const check=expr=>assert.equal(vm.runInContext(expr,context),true,expr);
  check('appData.students.length===0 && appData.adminAccounts.length===0 && currentSession===null');
  check('money(0,300000)===0');
  check('feeInfo({id:"x",baseFee:0,discount:0,status:"Đang học"}, "2026-12").isExempt===true');
  check('parseCSV(\'MaHS,HoTen,DiaChi\\r\\nVVN-001,"Tên, A","a, b"\')[1][2]==="a, b"');
  check('csvCell("=SUM(A1:A2)").charCodeAt(1)===39');
  assert.ok(!source.includes('sessionStorage'));
  assert.ok(!source.includes('demo12345'));
});

test('Delete button uses dedicated API, confirms deletion, preserves history and does not mutate on failure',async()=>{
  const context=vm.createContext({structuredClone,Intl,Date,URL,document:{getElementById(){return {value:''};}},window:{addEventListener(){}},console,confirm(){return true;}});
  vm.runInContext(source,context);
  vm.runInContext(`let calls=0, notices=[],renderCount=0;
    showToast=(message)=>notices.push(message);setBusy=(value)=>{busy=value};renderStudents=()=>{renderCount++};
    currentSession={role:'admin'};revision=2;
    appData.students=[{id:'a',studentCode:'VVN-A',name:'A'}];
    api=async(action,params)=>{calls++;if(action!=='student_delete'||params.studentId!=='a'||params.revision!==2)throw Error('wrong API action');throw Error('network failed')};
  `,context);
  await vm.runInContext(`permanentlyDeleteStudent('a')`,context);
  assert.equal(vm.runInContext('appData.students.length===1&&calls===1',context),true);
  vm.runInContext(`appData.attendance={'2026-12':{a:{'2026-12-01':'C'}}}`,context);
  await vm.runInContext(`permanentlyDeleteStudent('a')`,context);
  assert.equal(vm.runInContext('appData.students.length===1&&calls===1',context),true);
  vm.runInContext(`appData.attendance={};confirm=()=>false`,context);
  await vm.runInContext(`permanentlyDeleteStudent('a')`,context);
  assert.equal(vm.runInContext('appData.students.length===1&&calls===1',context),true);
  vm.runInContext(`confirm=()=>true;api=async(action,params)=>{calls++;return {data:{students:[]},session:{role:'admin'},revision:3}}`,context);
  await vm.runInContext(`permanentlyDeleteStudent('a')`,context);
  assert.equal(vm.runInContext('appData.students.length===0&&calls===2&&revision===3&&renderCount===1',context),true);
  assert.ok(source.includes('data-lucide="trash-2"'));
});
