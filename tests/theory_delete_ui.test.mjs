import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
function setup(){
 const els=new Map();
 function node(id){
  const classes=new Set();const el={id,value:'',disabled:false,textContent:'',innerHTML:'',classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},open:false,showModal(){this.open=true},close(){this.open=false}};
  els.set(id,el);return el;
 }
 for(const id of ['theoryFile','theoryRemoveSelected','theoryUploadProgress','theoryUploadDialog','theoryCancelUpload','theoryUploadDialogStatus','theoryUploadDialogFile','theoryUploadMeter','theoryTitle','theoryBelt','mainApp','studentModal','receiptModal','saveState'])node(id);
 const input=els.get('theoryFile');let filename='test.pdf';Object.defineProperty(input,'value',{get:()=>filename,set:v=>{filename=v;if(!v)input.files=[]}});
 input.files=[{name:'test.pdf',size:1048580,slice:()=>({arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer})}];
 els.get('theoryTitle').value='Example';
 els.get('theoryBelt').value='Lam đai';
 const form={reset(){input.value='';els.get('theoryTitle').value='';els.get('theoryBelt').value='';}};
 const event={preventDefault(){},currentTarget:form};
 const ctx=vm.createContext({structuredClone,Intl,Date,URL,console,btoa,confirm:()=>true,document:{getElementById:id=>els.get(id)||null},window:{addEventListener(){}},event});
 vm.runInContext(source,ctx);
 const run=s=>vm.runInContext(s,ctx);
 run("currentSession={id:'admin',role:'admin'};let messages=[],calls=[];showToast=(s,t)=>messages.push([s,t]);loadTheoryAdmin=async()=>{};updateTheoryOptions=()=>{};renderTheoryAdminList=()=>{};");
 return {els,run,input};
}
test('Remove chosen file without resetting title, belt, or calling deletion API',()=>{
 const {els,run,input}=setup();
 run("api=async(a)=>calls.push(a);syncTheoryFileSelection()");
 assert.equal(els.get('theoryRemoveSelected').disabled,false);
 assert.equal(els.get('theoryRemoveSelected').classList.contains('hidden'),false);
 run('removeSelectedTheoryFile()');
 assert.equal(input.files.length,0);
 assert.equal(els.get('theoryRemoveSelected').classList.contains('hidden'),true);
 assert.equal(els.get('theoryTitle').value,'Example');assert.equal(els.get('theoryBelt').value,'Lam đai');
 assert.equal(run('calls.length'),0);
});
test('Cancel while upload begins: waits for file ID then cancels staging, no chunk or finish',async()=>{
 const {els,run,input}=setup();
 run("let beginResolve;api=async(a)=>{calls.push(a);if(a==='theory_begin')return new Promise(r=>beginResolve=r);return {ok:true}}");
 const promise=run('uploadTheoryFile(event)');
 assert.equal(els.get('theoryUploadDialog').open,true);
 assert.equal(els.get('mainApp').inert,true);
 run("requestTheoryUploadCancel();beginResolve({fileId:'new',parts:2})");await promise;
 assert.equal(run("calls.join(',')"),'theory_begin,theory_cancel');
 assert.equal(els.get('theoryUploadDialog').open,false);
 assert.equal(els.get('mainApp').inert,false);
 assert.equal(els.get('theoryRemoveSelected').classList.contains('hidden'),true);
 assert.equal(input.files.length,0);assert.equal(els.get('theoryTitle').value,'Example');
 assert.match(els.get('theoryUploadProgress').textContent,/Đã hủy tải lên/);
});
test('Cancel an in-flight chunk: no further chunks or finish, cleanup acknowledged',async()=>{
 const {els,run}=setup();
 run("let chunkResolve;api=async(a)=>{calls.push(a);if(a==='theory_begin')return {fileId:'new',parts:2};if(a==='theory_chunk')return new Promise(r=>chunkResolve=r);return {ok:true}}");
 const promise=run('uploadTheoryFile(event)');await new Promise(r=>setImmediate(r));
 assert.equal(run("calls.join(',')"),'theory_begin,theory_chunk');
 run("requestTheoryUploadCancel();chunkResolve({ok:true})");await promise;
 assert.equal(run("calls.join(',')"),'theory_begin,theory_chunk,theory_cancel');
 assert.match(els.get('theoryUploadProgress').textContent,/Đã hủy tải lên/);
});
test('Once publishing begins, cancel is disabled and never issues deletion',async()=>{
 const {els,run}=setup();
 run("let finishResolve;api=async(a)=>{calls.push(a);if(a==='theory_begin')return {fileId:'new',parts:2};if(a==='theory_finish')return new Promise(r=>finishResolve=r);return {ok:true}}");
 const promise=run('uploadTheoryFile(event)');await new Promise(r=>setImmediate(r));
 assert.equal(els.get('theoryCancelUpload').disabled,true);
 run("requestTheoryUploadCancel();finishResolve({ok:true})");await promise;
 assert.equal(run("calls.join(',')"),'theory_begin,theory_chunk,theory_chunk,theory_finish');
 assert.match(els.get('theoryUploadProgress').textContent,/Đã đăng tài liệu/);
 assert.equal(els.get('theoryRemoveSelected').classList.contains('hidden'),true);
});
test('Failed cancel cleanup warns, does not falsely confirm deletion',async()=>{
 const {els,run}=setup();
 run("let beginResolve;api=async(a)=>{calls.push(a);if(a==='theory_begin')return new Promise(r=>beginResolve=r);throw Error('Network')}");
 const promise=run('uploadTheoryFile(event)');
 run("requestTheoryUploadCancel();beginResolve({fileId:'new',parts:2})");await promise;
 assert.match(els.get('theoryUploadProgress').textContent,/chưa xác nhận xóa/);
});
test('Published file deletion needs confirmation and admin, removes only target, refreshes list',async()=>{
 const {run}=setup();
 run("theoryAdminFiles=[{id:'a',title:'A'},{id:'b',title:'B'}];api=async(a,p)=>{calls.push(a+':'+p.fileId);return {ok:true}};confirm=()=>false");
 await run("deleteTheoryFile(theoryAdminFiles[0])");
 assert.equal(run('calls.length'),0);
 run("confirm=()=>true;currentSession={id:'p',role:'parent'}");
 await run("deleteTheoryFile(theoryAdminFiles[0])");
 assert.equal(run('calls.length'),0);
 run("currentSession={id:'admin',role:'admin'}");
 await run("deleteTheoryFile(theoryAdminFiles[0])");
 assert.equal(run("calls.join(',')"),'theory_delete:a');
 assert.equal(run("theoryAdminFiles.map(f=>f.id).join(',')"),'b');
});
