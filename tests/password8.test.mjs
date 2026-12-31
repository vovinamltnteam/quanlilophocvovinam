import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
import {passwordOK,hashPassword,verifyPassword} from '../server/security.mjs';
test('Password policy: 8–128 chars on server and browser; existing hashes remain valid; HTML constraints updated',async()=>{
  for(const [p,ok] of [['Aa2!xyz',false],['Aa2!xyza',true],['Aa2!xyzabcde',true],['x'.repeat(128),true],['x'.repeat(129),false]])assert.equal(passwordOK(p),ok);
  await assert.rejects(()=>hashPassword('Aa2!xyz'),/8 đến 128/);
  const shortHash=await hashPassword('Aa2!xyza');assert.equal(await verifyPassword('Aa2!xyza',shortHash),true);
  const longHash=await hashPassword('LongTestPass-1234');assert.equal(await verifyPassword('LongTestPass-1234',longHash),true);
  const source=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
  const label={childNodes:[{nodeType:3,textContent:'Mật khẩu mới (tối thiểu 12 ký tự)'}]};
  const field={minLength:12,placeholder:'Mật khẩu từ 12 ký tự',parentElement:{querySelector:()=>label}};
  const ctx=vm.createContext({structuredClone,Intl,Date,URL,console,document:{getElementById:id=>id==='newStuPwd'?field:null},window:{addEventListener(){}}});
  vm.runInContext(source,ctx);
  assert.equal(vm.runInContext("validPassword('Aa2!xyz')",ctx),false);
  assert.equal(vm.runInContext("validPassword('Aa2!xyza')",ctx),true);
  vm.runInContext('configurePasswordMinimumUI()',ctx);
  assert.equal(field.minLength,8);assert.equal(field.maxLength,128);assert.match(field.placeholder,/8 ký tự/);assert.match(label.childNodes[0].textContent,/8 ký tự/);
});
