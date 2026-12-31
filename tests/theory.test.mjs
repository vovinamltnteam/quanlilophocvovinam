import test from 'node:test';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {useTestPool} from '../server/db.mjs';
import {handle} from '../api/vovinam.mjs';
import {THEORY_CHUNK,theoryBeltKey} from '../server/theory.mjs';
test('Theory uploads are staged, chunked, private, belt-scoped, parent-linked, editable and deletable',async()=>{
 process.env.NODE_ENV='test';process.env.ADMIN_SETUP_TOKEN='test-local-setup-token-012345678901';
 const db=new PGlite();
 try{
 await db.exec('create role anon;create role authenticated;');
 for(const file of ['001_init.sql','002_parent_accounts.sql','003_theory_files.sql','003_theory_files.sql'])await db.exec(await readFile(new URL('../sql/'+file,import.meta.url),'utf8'));
 useTestPool({query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}})});
 const origin='http://localhost:8080';
 async function api(action,params={},cookie='',status=200){
   const res=await handle(new Request(origin+'/api/vovinam',{method:'POST',headers:{'content-type':'application/json',origin,cookie,'x-vercel-forwarded-for':'192.0.2.44'},body:JSON.stringify({action,...params})}));
   const body=await res.json();assert.equal(res.status,status,action+' '+JSON.stringify(body).slice(0,200));return {...body,cookie:res.headers.get('set-cookie')?.split(';')[0]||cookie};
 }
 let admin=await api('setup',{setupToken:process.env.ADMIN_SETUP_TOKEN,username:'testadmin',name:'Admin',password:'Admin-Test-Pass-01'});
 const s={id:'theory_a',studentCode:'VVN-A',name:'Example A',dob:'2014-09-05',phone:'0910000000',status:'Đang học',clb:'A',belt:'Lam đai',baseFee:300000,discount:0};
 const s2={...s,id:'theory_b',studentCode:'VVN-B',name:'Example B',phone:'0920000000',belt:'Tự vệ'};
 admin=await api('save',{revision:admin.revision,data:{...admin.data,students:[s,s2]}},admin.cookie);
 // A legacy record predating the migration retains its metadata and actual bytes.
 const legacy=randomUUID(),legacyBytes=Buffer.from('%PDF-legacy');
 const creator=(await db.query("select id from vovinam.accounts where role='admin'")).rows[0].id;
 await db.query("insert into vovinam.theory_files(id,title,belt,belt_key,filename,file_type,size_bytes,part_count,published,created_by) values($1,'Legacy','Lam đai','lam đai','legacy.pdf','pdf',$2,1,true,$3)",[legacy,legacyBytes.length,creator]);
 await db.query("insert into vovinam.theory_parts(file_id,part_index,content) values($1,0,decode($2,'base64'))",[legacy,legacyBytes.toString('base64')]);
 for(let i=0;i<2;i++)await db.exec(await readFile(new URL('../sql/004_theory_multiple_belts.sql',import.meta.url),'utf8'));
 const legacyMeta=(await api('theory_list',{},admin.cookie)).files[0];
 assert.deepEqual(legacyMeta.belts,['Lam đai']);
 assert.equal(legacyMeta.id,legacy);
 assert.equal((await api('theory_download',{fileId:legacy,index:0},admin.cookie)).content,legacyBytes.toString('base64'));
 await api('theory_delete',{fileId:legacy},admin.cookie);
 const pdf=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(THEORY_CHUNK+3-9,0x41)]);
 const begin={title:'Tài liệu Lam đai',belt:'LAM   ĐAI',filename:'ly-thuyet.pdf',size:pdf.length};
 assert.equal(theoryBeltKey(begin.belt),theoryBeltKey(s.belt));
 await api('theory_begin',{...begin,filename:'bad.html'},admin.cookie,400);
 await api('theory_begin',{...begin,size:11*THEORY_CHUNK},admin.cookie,400);
 const aborted=await api('theory_begin',begin,admin.cookie);
 await api('theory_chunk',{fileId:aborted.fileId,index:0,content:pdf.subarray(0,THEORY_CHUNK).toString('base64')},admin.cookie);
 await api('theory_cancel',{fileId:aborted.fileId},admin.cookie);
 assert.equal(Number((await db.query('select count(*) as n from vovinam.theory_parts where file_id=$1',[aborted.fileId])).rows[0].n),0);
 assert.equal(Number((await db.query('select count(*) as n from vovinam.theory_files where id=$1',[aborted.fileId])).rows[0].n),0);
 await api('theory_finish',{fileId:aborted.fileId},admin.cookie,404);
 const file=await api('theory_begin',begin,admin.cookie);assert.equal(file.parts,2);
 assert.equal((await api('theory_list',{},admin.cookie)).files.length,0);
 await api('theory_download',{fileId:file.fileId,index:0},admin.cookie,404);
 await api('theory_finish',{fileId:file.fileId},admin.cookie,409);
 await api('theory_chunk',{fileId:file.fileId,index:0,content:Buffer.alloc(THEORY_CHUNK).toString('base64')},admin.cookie,400);
 for(let i=0;i<file.parts;i++)await api('theory_chunk',{fileId:file.fileId,index:i,content:pdf.subarray(i*THEORY_CHUNK,(i+1)*THEORY_CHUNK).toString('base64')},admin.cookie);
 await api('theory_finish',{fileId:file.fileId},admin.cookie);
 await api('theory_cancel',{fileId:file.fileId},admin.cookie,409);
 assert.equal((await api('theory_list',{},admin.cookie)).files[0].size,pdf.length);
 await api('theory_list',{},'',401);
 admin=await api('student_password',{studentId:s.id,mode:'dob'},admin.cookie);
 let student=await api('login',{role:'student',username:s.studentCode,password:'05092014'});
 await api('theory_list',{studentId:s.id},student.cookie,403);
 student=await api('password',{oldPassword:'05092014',newPassword:'StuPass8!'},student.cookie);
 assert.equal((await api('theory_list',{studentId:s.id},student.cookie)).files.length,1);
 await api('theory_list',{studentId:s2.id},student.cookie,403);
 await api('theory_begin',begin,student.cookie,403);
 await api('theory_delete',{fileId:file.fileId},student.cookie,403);
 const parts=[];for(let i=0;i<file.parts;i++){const r=await api('theory_download',{fileId:file.fileId,studentId:s.id,index:i},student.cookie);parts.push(Buffer.from(r.content,'base64'));}
 assert.deepEqual(Buffer.concat(parts),pdf);
 admin=await api('parent_create',{username:s.phone,name:'Parent',studentIds:[s.id],password:'ParentPass8!'},admin.cookie);
 let parent=await api('login',{role:'parent',username:s.phone,password:'ParentPass8!'});
 parent=await api('password',{oldPassword:'ParentPass8!',newPassword:'ParentNew8!'},parent.cookie);
 assert.equal((await api('theory_list',{studentId:s.id},parent.cookie)).files.length,1);
 await api('theory_download',{fileId:file.fileId,studentId:s2.id,index:0},parent.cookie,403);
 await api('theory_edit',{fileId:file.fileId,title:'Lý thuyết tự vệ',belt:s2.belt},admin.cookie);
 assert.equal((await api('theory_list',{studentId:s.id},student.cookie)).files.length,0);
 await api('theory_download',{fileId:file.fileId,studentId:s.id,index:0},student.cookie,404);
 // A belt promotion grants the correct new material without changing account or password.
 admin=await api('save',{revision:admin.revision,data:{...admin.data,students:admin.data.students.map(p=>p.id===s.id?{...p,belt:s2.belt}:p)}},admin.cookie);
 assert.equal((await api('theory_list',{studentId:s.id},student.cookie)).files[0].id,file.fileId);
 assert.equal((await api('theory_list',{studentId:s.id},parent.cookie)).files[0].id,file.fileId);
 // One document, several distinct normalized belt levels, one stored copy.
 const small=Buffer.from('%PDF-shared');
 const shared={title:'Dùng chung',belts:['Lam đai','  TỰ VỆ ','LAM   ĐAI'],filename:'shared.pdf',size:small.length};
 await api('theory_begin',{...shared,belts:[]},admin.cookie,400);
 await api('theory_begin',{...shared,belts:['Lam đai',null]},admin.cookie,400);
 const multi=await api('theory_begin',shared,admin.cookie);
 await api('theory_chunk',{fileId:multi.fileId,index:0,content:small.toString('base64')},admin.cookie);
 await api('theory_finish',{fileId:multi.fileId},admin.cookie);
 const sharedMeta=(await api('theory_list',{},admin.cookie)).files.find(f=>f.id===multi.fileId);
 assert.deepEqual(sharedMeta.belts,['Lam đai','TỰ VỆ']);
 await api('theory_edit',{fileId:multi.fileId,title:'Old UI',belt:'Lam đai'},admin.cookie,409);
 assert.equal(Number((await db.query('select count(*) as n from vovinam.theory_parts where file_id=$1',[multi.fileId])).rows[0].n),1);
 assert.ok((await api('theory_list',{studentId:s.id},student.cookie)).files.some(f=>f.id===multi.fileId)); // second selected belt
 assert.equal((await api('theory_download',{fileId:multi.fileId,studentId:s.id,index:0},parent.cookie)).content,small.toString('base64'));
 // Same existing account sees material for first selected belt after promotion.
 admin=await api('save',{revision:admin.revision,data:{...admin.data,students:admin.data.students.map(p=>p.id===s.id?{...p,belt:'Lam đai'}:p)}},admin.cookie);
 assert.ok((await api('theory_list',{studentId:s.id},student.cookie)).files.some(f=>f.id===multi.fileId));
 assert.equal((await api('theory_download',{fileId:multi.fileId,studentId:s.id,index:0},student.cookie)).content,small.toString('base64'));
 // An unselected belt cannot list or download, even knowing the file ID.
 admin=await api('save',{revision:admin.revision,data:{...admin.data,students:admin.data.students.map(p=>p.id===s.id?{...p,belt:'Lam đai II'}:p)}},admin.cookie);
 assert.ok(!(await api('theory_list',{studentId:s.id},student.cookie)).files.some(f=>f.id===multi.fileId));
 await api('theory_download',{fileId:multi.fileId,studentId:s.id,index:0},student.cookie,404);
 await api('theory_edit',{fileId:multi.fileId,title:'Mới',belts:['Lam đai II','Tự vệ']},admin.cookie);
 assert.ok((await api('theory_list',{studentId:s.id},student.cookie)).files.some(f=>f.id===multi.fileId));
 await api('theory_edit',{fileId:multi.fileId,title:'Mới',belts:['Tự vệ']},admin.cookie);
 await api('theory_download',{fileId:multi.fileId,studentId:s.id,index:0},parent.cookie,404);
 await api('theory_delete',{fileId:multi.fileId},admin.cookie);
 // New private table is not accessible to the public database roles.
 await db.exec('set role anon');await assert.rejects(()=>db.query('select * from vovinam.theory_files'));await db.exec('reset role');
 await api('theory_delete',{fileId:file.fileId},admin.cookie);
 assert.equal((await api('theory_list',{},admin.cookie)).files.length,0);
 assert.equal(Number((await db.query('select count(*) as n from vovinam.theory_parts')).rows[0].n),0);
 }finally{await db.close();delete process.env.ADMIN_SETUP_TOKEN;}
});
