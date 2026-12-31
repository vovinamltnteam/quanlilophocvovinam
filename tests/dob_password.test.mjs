import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {useTestPool} from '../server/db.mjs';
import {handle} from '../api/vovinam.mjs';
import {birthDatePassword} from '../server/domain.mjs';
test('DOB formatting: require complete date, preserve leading zeroes, reject impossible and future dates', async()=>{
 const source=await readFile(new URL('../dist/app.js',import.meta.url),'utf8');
 const ctx=vm.createContext({structuredClone,Intl,Date,URL,console,document:{},window:{addEventListener(){}}});vm.runInContext(source,ctx);
 for(const [dob,expected] of [['2014-09-05','05092014'],['2016-02-29','29022016'],['2013-02-29',''],['2013',''],['2013-00-01',''],['2014-9-5',''],['2099-01-01',''],['',''],['1999-01-02','02011999']]){
   assert.equal(birthDatePassword(dob),expected);assert.equal(vm.runInContext('studentBirthDatePassword('+JSON.stringify(dob)+')',ctx),expected);
 }
});
test('Admin explicit DOB issuance for new accounts; no automatic reset; mandatory distinct password before data access',async()=>{
 process.env.NODE_ENV='test';process.env.ADMIN_SETUP_TOKEN='local-test-only-setup-token-0123456789';
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;');
 await db.exec(await readFile(new URL('../sql/001_init.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../sql/002_parent_accounts.sql',import.meta.url),'utf8'));
 useTestPool({query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}})});
 const origin='http://localhost:8080';
 async function api(action,params={},cookie='',status=200){
   const res=await handle(new Request(origin+'/api/vovinam',{method:'POST',headers:{'content-type':'application/json',origin,cookie,'x-vercel-forwarded-for':'192.0.2.13'},body:JSON.stringify({action,...params})}));
   const body=await res.json();assert.equal(res.status,status,action+' '+JSON.stringify(body).slice(0,300));return {...body,cookie:res.headers.get('set-cookie')?.split(';')[0]||cookie};
 }
 let admin=await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'testadmin',name:'Admin',password:'Admin-Test-Pass-01'});
 const pupil={id:'student_dob',studentCode:'VVN-DOB',name:'Example',dob:'2014-09-05',personalPhone:'0930000000',status:'Đang học',clb:'A',belt:'Tự vệ',baseFee:300000,discount:0};
 const missing={...pupil,id:'student_year',studentCode:'VVN-YEAR',dob:'',birthYear:'2013',personalPhone:''};
 admin=await api('save',{revision:admin.revision,data:{...admin.data,students:[pupil,missing]}},admin.cookie);
 assert.equal(admin.data.studentAccounts.length,0);
 await api('login',{role:'student',username:pupil.studentCode,password:'05092014'},'',401);
 await api('student_password',{studentId:missing.id,mode:'dob'},admin.cookie,400);
 await api('student_password',{studentId:pupil.id,password:'05092014'},admin.cookie,400);
 admin=await api('student_password',{studentId:pupil.id,mode:'dob'},admin.cookie);
 assert.deepEqual(admin.data.studentAccounts,[{studentId:pupil.id}]);
 let student=await api('login',{role:'student',username:pupil.studentCode,password:'05092014'});
 assert.equal(student.session.mustChange,true);assert.equal(student.data,null);
 assert.equal((await api('me',{},student.cookie)).data,null);
 await api('password',{oldPassword:'05092014',newPassword:'05092014'},student.cookie,400);
 await api('password',{oldPassword:'05092014',newPassword:'abcdefg'},student.cookie,400);
 await api('student_password',{studentId:missing.id,mode:'dob'},student.cookie,403);
 student=await api('password',{oldPassword:'05092014',newPassword:'Ex8!Pw78'},student.cookie);
 assert.equal(student.session.mustChange,false);assert.equal(student.data.students.length,1);
 await api('student_password',{studentId:pupil.id,mode:'dob'},admin.cookie,409);
 await api('password',{oldPassword:'Ex8!Pw78',newPassword:'05092014'},student.cookie,400);
 await api('login',{role:'student',username:pupil.studentCode,password:'05092014'},'',401);
 const phoneLogin=await api('login',{role:'student',username:pupil.personalPhone,password:'Ex8!Pw78'});
 assert.equal(phoneLogin.session.mustChange,false);
 admin=await api('student_password',{studentId:missing.id,password:'Temp8!Ab'},admin.cookie);
 assert.ok(admin.data.studentAccounts.some(s=>s.studentId===missing.id));
 }finally{await db.close();delete process.env.ADMIN_SETUP_TOKEN;}
});
