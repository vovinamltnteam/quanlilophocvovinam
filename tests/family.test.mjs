import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';import {useTestPool} from '../server/db.mjs';import {handle} from '../api/vovinam.mjs';import {dateVN} from '../server/domain.mjs';
test('Existing DB migration, scoped family accounts, phone aliases, excused attendance, logo reset and future attendance protection',async()=>{
 process.env.NODE_ENV='test';process.env.ADMIN_SETUP_TOKEN='local-test-only-setup-token-0123456789';
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;');
 await db.exec(await readFile(new URL('../sql/001_init.sql',import.meta.url),'utf8'));
 // Demonstrate upgrade does not erase preexisting data or credentials.
 const pool={query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
 useTestPool(pool);
 const migration=await readFile(new URL('../sql/002_parent_accounts.sql',import.meta.url),'utf8');
 await db.exec(migration);await db.exec(migration);
 const origin='http://localhost:8080';
 let ip=0;
 async function api(action,params={},cookie='',status=200){
   const res=await handle(new Request(origin+'/api/vovinam',{method:'POST',headers:{'content-type':'application/json',origin,cookie,'x-vercel-forwarded-for':'192.0.2.'+(1+Math.floor(ip++/20))},body:JSON.stringify({action,...params})}));
   const body=await res.json();assert.equal(res.status,status,action+' '+JSON.stringify(body).slice(0,300));return {...body,cookie:res.headers.get('set-cookie')?.split(';')[0]||cookie};
 }
 let admin=await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'testadmin',name:'Admin',password:'Local-Admin-Pass-01'});
 const parentPhone='0910000000',personalPhone='0930000000',m=dateVN().slice(0,7),day=dateVN();
 const pupils=[{id:'family_a',studentCode:'VVN-A',name:'Test A',phone:parentPhone,personalPhone,clb:'A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0},{id:'family_b',studentCode:'VVN-B',name:'Test B',phone:'910000000',clb:'A',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0},{id:'other_c',studentCode:'VVN-C',name:'Other C',phone:'0920000000',clb:'B',belt:'Lam đai',status:'Đang học',baseFee:300000,discount:0}];
 admin=await api('save',{revision:admin.revision,data:{...admin.data,students:pupils,attendance:{[m]:{family_a:{[day]:'P'},other_c:{[day]:'V'}}},logo:'data:image/png;base64,AA==',logoScale:150}},admin.cookie);
 await db.exec(migration);
 assert.equal((await api('me',{},admin.cookie)).data.students.length,3);
 await api('student_password',{studentId:'family_a',password:'Stu7!ab'},admin.cookie,400);
 await api('student_password',{studentId:'family_a',password:'Stu8!aBc'},admin.cookie);
 let student=await api('login',{role:'student',username:'+84 930000000',password:'Stu8!aBc'});
 assert.equal(student.session.mustChange,true);
 await api('password',{oldPassword:'Stu8!aBc',newPassword:'Stu7!ab'},student.cookie,400);
 student=await api('password',{oldPassword:'Stu8!aBc',newPassword:'Stu8!nEw'},student.cookie);
 assert.equal(student.data.attendance[m].family_a[day],'P');
 assert.deepEqual(student.data.students.map(s=>s.id),['family_a']);
 const codeLogin=await api('login',{role:'student',username:'VVN-A',password:'Stu8!nEw'});
 assert.equal(codeLogin.session.role,'student');
 await api('login',{role:'student',username:parentPhone,password:'Stu8!nEw'},'',401);
 await api('parent_create',{username:parentPhone,name:'Test parent',studentIds:['family_a','other_c'],password:'Par8!aBc'},admin.cookie,400);
 await api('parent_create',{username:parentPhone,name:'Test parent',studentIds:['family_a'],password:'Par8!aBc'},student.cookie,403);
 admin=await api('parent_create',{username:'+84 910000000',name:'Test parent',studentIds:['family_a','family_b'],password:'Par8!aBc'},admin.cookie);
 assert.deepEqual(admin.data.parentAccounts[0].studentIds,['family_a','family_b']);
 let parent=await api('login',{role:'parent',username:'0910 000 000',password:'Par8!aBc'});
 assert.equal(parent.session.mustChange,true);assert.equal(parent.data,null);
 parent=await api('password',{oldPassword:'Par8!aBc',newPassword:'Par8!nEw'},parent.cookie);
 assert.deepEqual(parent.data.students.map(s=>s.id),['family_a','family_b']);
 assert.equal(parent.data.attendance[m].family_a[day],'P');
 assert.ok(!parent.data.attendance[m].other_c&&!('phone' in parent.data.students[0])&&!parent.data.parentAccounts);
 await api('save',{revision:parent.revision,data:parent.data},parent.cookie,403);
 await api('parent_links',{username:parentPhone,name:'Test parent',studentIds:['other_c']},parent.cookie,403);
 await api('audit',{},parent.cookie,403);
 admin=await api('parent_links',{username:parentPhone,name:'Test parent',studentIds:['family_a']},admin.cookie);
 await api('me',{},parent.cookie,401);
 parent=await api('login',{role:'parent',username:parentPhone,password:'Par8!nEw'});
 assert.deepEqual(parent.data.students.map(s=>s.id),['family_a']);
 // Phones are checked on each save and old links removed permanently.
 let update=structuredClone(admin.data);update.students[0].phone='0940000000';update.students[1].personalPhone=personalPhone;
 admin=await api('save',{revision:admin.revision,data:update},admin.cookie);
 await api('me',{},parent.cookie,401);
 await api('login',{role:'student',username:personalPhone,password:'Stu8!nEw'},'',401);
 const stillCode=await api('login',{role:'student',username:'VVN-A',password:'Stu8!nEw'});
 assert.equal(stillCode.session.role,'student');
 update=structuredClone(admin.data);update.students[0].phone=parentPhone;update.logo='';update.logoScale=100;
 admin=await api('save',{revision:admin.revision,data:update},admin.cookie);
 assert.equal(admin.data.logo,'');assert.equal(admin.data.logoScale,100);
 parent=await api('login',{role:'parent',username:parentPhone,password:'Par8!nEw'});
 assert.equal(parent.data.students.length,0);
 // P may be written by assigned coach, never for a future day.
 admin=await api('account_create',{role:'coach',username:'coach-test',password:'Test-Coach-Pass-01',clubs:['A']},admin.cookie);
 let coach=await api('login',{role:'coach',username:'coach-test',password:'Test-Coach-Pass-01'});
 coach=await api('password',{oldPassword:'Test-Coach-Pass-01',newPassword:'Test-Coach-New-01'},coach.cookie);
 const rec=structuredClone(coach.data);rec.attendance[m].family_b={[day]:'P'};
 coach=await api('save',{revision:coach.revision,data:rec},coach.cookie);assert.equal(coach.data.attendance[m].family_b[day],'P');
 const next=new Date(day+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);const future=next.toISOString().slice(0,10),fm=future.slice(0,7);
 const invalid=structuredClone(coach.data);invalid.attendance[fm]||={};invalid.attendance[fm].family_a={...(invalid.attendance[fm].family_a||{}),[future]:'P'};
 await api('save',{revision:coach.revision,data:invalid},coach.cookie,400);
 const current=await api('me',{},admin.cookie);
 admin=await api('account_disable',{role:'parent',username:parentPhone},admin.cookie);
 assert.equal(admin.data.parentAccounts[0].active,false);await api('me',{},parent.cookie,401);
 assert.equal(current.data.attendance[m].family_b[day],'P');
 }finally{await db.close();delete process.env.ADMIN_SETUP_TOKEN;}
});
