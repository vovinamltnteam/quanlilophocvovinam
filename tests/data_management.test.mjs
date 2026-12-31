import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
const {xml2js}=createRequire(import.meta.url)('xml-js');
const src=await readFile(new URL('../dist/app.js',import.meta.url),'utf8');
class El {
 constructor(n,parentNode=null){this.n=n;this.parentNode=parentNode;this.localName=(n.name||'').split(':').at(-1);this.elements=(n.elements||[]).map(x=>new El(x,this));}
 get textContent(){return this.n.text??this.n.cdata??this.elements.map(x=>x.textContent).join('');}
 getAttribute(k){return String(this.n.attributes?.[k]??'');}
 getAttributeNS(ns,k){return this.getAttribute('r:'+k);}
 getElementsByTagNameNS(ns,tag){return this.elements.flatMap(e=>[...(e.localName===tag?[e]:[]),...e.getElementsByTagNameNS(ns,tag)]);}
 getElementsByTagName(tag){return this.getElementsByTagNameNS('*',tag);}
}
class DOMParser{parseFromString(s){return new El(xml2js(s,{compact:false}));}}
function setup(extra={}){
 const ctx=vm.createContext({structuredClone,Date,Intl,URL,Blob,TextEncoder,TextDecoder,Uint8Array,Uint32Array,DataView,DOMParser,console,crypto:{randomUUID},window:{addEventListener(){}},document:{},...extra});
 vm.runInContext(src,ctx);return {ctx,run:code=>vm.runInContext(code,ctx)};
}
test('Real Excel single-sheet upload with sparse/reordered headers, current export, and fee-only import',async()=>{
 const {ctx,run}=setup();
 async function parse(expr){
   const b=run(expr);ctx.input={name:'fixture.xlsx',size:b.size,arrayBuffer:()=>b.arrayBuffer()};
   return await run('readStudentUpdateWorkbook(input)');
 }
 let a=await parse("makeTableXlsx([['SĐT Phụ huynh','Mã số','Họ tên','Miễn giảm'],['0900000000','VVN-001','Tên mới',0]],{sheetName:'Môn sinh',textCols:[0,1]})");
 assert.equal(a.errors.length,0);assert.equal(a.profiles[0].studentCode,'VVN-001');assert.equal(a.profiles[0].fields.phone,'0900000000');assert.equal(a.profiles[0].fields.discount,0);assert.equal(Object.hasOwn(a.profiles[0].fields,'address'),false);assert.equal(a.fees.length,0);
 a=await parse("makeTableXlsx([['Mã số','Tháng học','Ngày đóng','Số tiền đã thu','Trạng thái'],['VVN-001',dateVN().slice(0,7),dateVN(),300000,'Đã thu']],{sheetName:'Học phí',textCols:[0,1],dateCols:[2]})");
 assert.equal(a.profiles.length,0);assert.equal(a.errors.length,0);assert.equal(a.fees[0].paid,true);assert.equal(a.fees[0].received,300000);
 a=await parse("makeTableXlsx([[...STUDENT_HEADERS.slice(0,3),'Số CCCD',...STUDENT_HEADERS.slice(3),'Lịch thay đổi sắp tới'],['VVN-001','Tên mới','2010-01-01','012345678901','','0900000000','','CLB thử','Lam đai','','','Đang học',300000,0,'Nam','','2024-01-01','Lịch cũ']],{sheetName:'Môn sinh',textCols:[0,3,5],dateCols:[2,16]})");
 assert.equal(a.errors.length,0);assert.equal(Object.hasOwn(a.profiles[0].fields,'cccd'),false);assert.equal(a.profiles[0].fields.enrollmentDate,'2024-01-01');
 await assert.rejects(()=>parse("makeTableXlsx([['Mã số','SĐT sai tên'],['VVN-001','0900000000']],{sheetName:'Môn sinh'})"),/không nhận diện/);
 await assert.rejects(()=>parse("makeTableXlsx([['Mã số','Mã số'],['VVN-001','VVN-002']],{sheetName:'Môn sinh'})"),/trùng tiêu đề/);
 await assert.rejects(()=>parse("makeTableXlsx([['Họ tên'],['Tên mới']],{sheetName:'Môn sinh'})"),/thiếu cột Mã số/);
 a=await parse('makeStudentResetWorkbook()');assert.equal(a.errors.length,1);assert.equal(a.profiles.length,0);
});
test('Distinct import, individual and full-reset panels; searchable picker targets exact ID and disables unselected actions',()=>{
 const select={value:'',options:[],replaceChildren(...opts){this.options=opts;this.value='';}},input={value:''},count={textContent:''},button={disabled:false};let captured;
 class Option{constructor(text,value){this.text=text;this.value=value;}}
 const {ctx,run}=setup({Option,document:{getElementById(id){return ({studentIndividualResetSearch:input,studentIndividualResetSelect:select,studentIndividualResetCount:count,studentIndividualResetButton:button})[id]||null;}},capture:(mode,id)=>captured={mode,id}});
 run("currentSession={role:'admin',id:'admin'}; appData.students=[{id:'a',studentCode:'VVN-001',name:'Môn sinh A',clb:'CLB Bắc'},{id:'b',studentCode:'VVN-002',name:'Môn sinh B',clb:'CLB Nam'}];openStudentUpdateDialog=(mode,id)=>capture(mode,id);refreshStudentResetPicker()");
 assert.equal(select.options.length,3);assert.equal(button.disabled,true);
 input.value='vvn-002';run('refreshStudentResetPicker()');assert.equal(select.options.length,2);assert.equal(select.options[1].value,'b');
 select.value='b';run('refreshStudentResetPickerButton();resetIndividualFromPicker()');assert.equal(button.disabled,false);assert.deepEqual(captured,{mode:'individual',id:'b'});
 input.value='Bắc';run('refreshStudentResetPicker()');assert.equal(select.value,'');assert.equal(button.disabled,true);
 assert.match(src,/id="studentExcelManagement"/);assert.match(src,/id="studentIndividualResetPanel"/);assert.match(src,/id="studentFullResetPanel"/);assert.match(src,/id="studentUpdateImportMode"/);
});

test('New Excel headers and legacy full imports omit CCCD without shifting other fields',()=>{
 const {run}=setup();
 assert.equal(run('STUDENT_HEADERS.length'),16);
 assert.equal(run("STUDENT_HEADERS.some(x=>/CCCD/i.test(x))"),false);
 const result=run("prepareStudentImport([{rowNo:1,cells:[...STUDENT_HEADERS.slice(0,3),'Số CCCD',...STUDENT_HEADERS.slice(3)]},{rowNo:2,cells:['VVN-099','Test','2010-01-01','000000000000','Địa chỉ','0911111111','0922222222','CLB','Lam đai','Khóa thi','2020-01-01','Đang học',300000,20000,'Nam','0933333333','2024-01-01']}],false,[])");
 assert.equal(result.errors.length,0);const s=result.added[0];assert.equal(Object.hasOwn(s,'cccd'),false);assert.equal(s.phone,'0911111111');assert.equal(s.address,'Địa chỉ');assert.equal(s.discount,20000);assert.equal(s.enrollmentDate,'2024-01-01');
});
