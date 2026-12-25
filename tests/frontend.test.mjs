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
