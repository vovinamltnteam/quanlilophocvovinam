import {randomUUID} from 'node:crypto';
import {AppError,parentCanView,dateVN} from './domain.mjs';

const fail=(s,m)=>{throw new AppError(s,m);};
const admin=a=>a.role==='admin';
const family=a=>['student','parent'].includes(a.role);
const text=(v,n=160,required=true)=>{if(v==null)v='';if(typeof v!=='string'||v.trim().length>n||required&&!v.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))fail(400,'Thông tin thiếu hoặc quá dài.');return v.trim();};
const date=v=>{if(typeof v!=='string'||!/^20\d\d-\d\d-\d\d$/.test(v)||!Number.isFinite(Date.parse(v+'T00:00:00Z'))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)fail(400,'Ngày không hợp lệ.');return v;};
const number=(v,n,max=1e9)=>{if(!/^\d+$/.test(String(v))||!Number.isSafeInteger(Number(v))||Number(v)<n||Number(v)>max)fail(400,'Số lượng hoặc số tiền không hợp lệ.');return Number(v);};
const option=(v,values)=>{if(!values.includes(v))fail(400,'Lựa chọn không hợp lệ.');return v;};
const uuid=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))fail(400,'Mã bản ghi không hợp lệ.');return v;};
const kinds=['registration','leave','schedule','exam','exam_result','evaluation','lesson','event','achievement','notice','transfer','coach_profile','product','stock_move'];
const clubKinds=['schedule','exam','lesson','event','notice'];
const studentKinds=['leave','exam_result','evaluation','achievement','transfer'];
const adminOnly=['product','stock_move','coach_profile'];
const statuses=['Chờ duyệt','Đã duyệt','Từ chối'];
const canStudent=(a,s)=>!!s&&(admin(a)||a.role==='coach'&&(a.clubs||[]).includes(s.clb)||a.role==='student'&&a.student_id===s.id||parentCanView(a,s));
const scopeStudents=(a,data)=>data.students.filter(s=>canStudent(a,s));
const canCreate=(a,k)=>admin(a)||family(a)&&['registration','leave','exam_result'].includes(k)||a.role==='coach'&&k==='evaluation';
const canRead=(a,k)=>admin(a)||!adminOnly.includes(k);
function canReadRow(a,r,data){
 if(admin(a))return true;
 if(!canRead(a,r.kind))return false;
 if(r.kind==='registration')return family(a)&&r.creator_id===a.id;
 const p=r.payload;
 if(studentKinds.includes(r.kind))return canStudent(a,data.students.find(s=>s.id===p.studentId));
 if(clubKinds.includes(r.kind)){
  const clubs=a.role==='coach'?(a.clubs||[]):scopeStudents(a,data).map(s=>s.clb);
  return p.club==='all'||clubs.includes(p.club);
 }
 return false;
}
const existingClub=(data,v,all=true)=>{
 const club=text(v,150);
 if(all&&club==='all')return club;
 if(!data.students.some(s=>s.clb===club)&&!data.coachAccounts?.some(c=>c.clubs?.includes(club)))fail(400,'CLB chưa tồn tại trong danh sách môn sinh.');
 return club;
};
async function get(c,id,kind){
 const r=(await c.query('select * from vovinam.v9_records where id=$1 and kind=$2',[uuid(id),kind])).rows[0];if(!r)fail(404,'Không tìm thấy bản ghi.');return r;
}
async function normalize(c,a,k,v,data,old){
 if(!v||typeof v!=='object'||Array.isArray(v))fail(400,'Dữ liệu không hợp lệ.');
 const note=text(v.note,1200,false);
 const status=admin(a)?option(v.status||'Chờ duyệt',k==='exam_result'?[...statuses,'Đạt','Chưa đạt']:statuses):'Chờ duyệt';
 let s,p={};
 if(studentKinds.includes(k)){
  s=data.students.find(x=>x.id===v.studentId);if(!canStudent(a,s))fail(403,'Không có quyền với môn sinh này.');
  p={studentId:s.id,studentCode:s.studentCode,studentName:s.name,club:s.clb};
 }
 if(k==='registration')return {name:text(v.name),club:existingClub(data,v.club,false),phone:text(v.phone,30,false),status,note};
 if(k==='leave'){
  const from=date(v.from),to=date(v.to);
  if(to<from)fail(400,'Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  return {...p,from,to,status,note:text(v.note,1200)};
 }
 if(k==='schedule'){
  const time=text(v.time,40,false);return {title:text(v.title),club:existingClub(data,v.club),date:date(v.date),time,type:option(v.type,['Buổi thường','Học bù','Hủy buổi']),note};
 }
 if(k==='exam')return {title:text(v.title),club:existingClub(data,v.club),date:date(v.date),belt:text(v.belt,80),criteria:text(v.criteria,500,false),note};
 if(k==='exam_result'){
  const e=await get(c,v.examId,'exam');
  if(!canReadRow(a,e,data)||e.payload.club!=='all'&&e.payload.club!==s.clb)fail(403,'Kỳ thi không dành cho CLB này.');
  const duplicate=await c.query("select id from vovinam.v9_records where kind='exam_result' and payload->>'examId'=$1 and payload->>'studentId'=$2",[e.id,s.id]);if(duplicate.rows.some(r=>r.id!==old?.id))fail(409,'Môn sinh đã có hồ sơ kỳ thi này.');
  return {...p,examId:e.id,examTitle:e.payload.title,belt:e.payload.belt,status:admin(a)?option(v.status||'Chờ duyệt',[...statuses,'Đạt','Chưa đạt']):'Chờ duyệt',note};
 }
 if(k==='evaluation')return {...p,date:date(v.date),score:option(v.score,['Tốt','Khá','Đạt','Cần cố gắng']),note:text(v.note,1200)};
 if(k==='lesson')return {title:text(v.title),club:existingClub(data,v.club),belt:text(v.belt,80,false),date:date(v.date),note};
 if(k==='event'||k==='notice')return {title:text(v.title),club:existingClub(data,v.club),date:date(v.date),note:text(v.note,1200)};
 if(k==='achievement')return {...p,title:text(v.title),date:date(v.date),note};
 if(k==='transfer')return {...p,date:date(v.date),toClub:existingClub(data,v.toClub,false),note:text(v.note,1200),status};
 if(k==='coach_profile'){
  const login=text(v.login,150);
  const r=(await c.query("select display_name from vovinam.accounts where role='coach' and login=$1",[login])).rows[0];
  if(!r)fail(400,'Không tìm thấy tài khoản HLV.');
  return {login,name:r.display_name,qualification:text(v.qualification,200,false),phone:text(v.phone,30,false),note};
 }
 if(k==='product'){
  const sku=text(v.sku,80).toUpperCase();
  const r=await c.query("select id from vovinam.v9_records where kind='product' and payload->>'sku'=$1",[sku]);
  if(r.rows.some(x=>x.id!==old?.id))fail(409,'Mã hàng đã tồn tại.');
  return {sku,title:text(v.title),size:text(v.size,80,false),cost:number(v.cost,0),price:number(v.price,0),note};
 }
 if(k==='stock_move'){
  const product=await get(c,v.productId,'product'),qty=number(v.qty,1,100000),direction=option(v.direction,['Nhập','Xuất']);
  const total=await c.query("select coalesce(sum(case when payload->>'direction'='Nhập' then (payload->>'qty')::int else -(payload->>'qty')::int end),0) as stock from vovinam.v9_records where kind='stock_move' and payload->>'productId'=$1",[product.id]);
  if(direction==='Xuất'&&Number(total.rows[0].stock)<qty)fail(409,'Số lượng xuất vượt tồn kho.');
  return {productId:product.id,sku:product.payload.sku,title:product.payload.title,date:date(v.date),qty,direction,price:number(v.price,0),note:text(v.note,1200)};
 }
 fail(400,'Loại dữ liệu không hợp lệ.');
}
function safeRow(r){return {id:r.id,kind:r.kind,payload:r.payload,version:r.version,created_at:r.created_at,updated_at:r.updated_at};}
export async function v9Action(c,a,b,{findState,audit}){
 const action=b.action,mutating=['v9_save','v9_delete'].includes(action);
 if(action.startsWith('v9_avatar_'))fail(404,'Chức năng ảnh đại diện đã bị loại bỏ.');
 const state=await findState(c,mutating);
 if(!state)fail(503,'Không tìm thấy cơ sở dữ liệu.');
 const enabled=!!(await c.query("select to_regclass('vovinam.v9_records') as t")).rows[0]?.t&&state.data.v8Enabled===true;
 if(action==='v9_status')return {enabled};
 if(!enabled)fail(409,'Cần chạy SQL 006_v9_pro.sql sau khi V8 hoạt động.');
 const data=state.data;
 if(action==='v9_export'){
  if(!admin(a))fail(403,'Chỉ Admin được xuất dữ liệu.');
  // Bounded pages avoid large serverless responses.
  const offset=number(b.offset??0,0,1000000);
  const rows=(await c.query('select * from vovinam.v9_records order by id limit 500 offset $1',[offset])).rows;
  return {rows:rows.map(safeRow),next:rows.length===500?offset+500:null};
 }
 const kind=option(b.kind,kinds);
 if(!canRead(a,kind))fail(403,'Bạn không có quyền vào mục này.');
 if(action==='v9_list'){
  const offset=number(b.offset??0,0,1000000),ids=scopeStudents(a,data).map(s=>s.id);
  const clubs=a.role==='coach'?a.clubs||[]:scopeStudents(a,data).map(s=>s.clb);
  let where='kind=$1',params=[kind];
  if(!admin(a)){
   if(kind==='registration'){where+=' and creator_id=$2';params.push(a.id);}
   else if(studentKinds.includes(kind)){where+=" and payload->>'studentId'=any($2::text[])";params.push(ids);}
   else if(clubKinds.includes(kind)){where+=" and (payload->>'club'='all' or payload->>'club'=any($2::text[]))";params.push(clubs);}
   else fail(403,'Không có quyền.');
  }
  params.push(offset);
  const rows=(await c.query('select * from vovinam.v9_records where '+where+' order by updated_at desc,id limit 101 offset $'+params.length,params)).rows;
  let result=rows.slice(0,100).filter(r=>canReadRow(a,r,data)).map(safeRow);
  if(kind==='product'){
   const balances=(await c.query("select payload->>'productId' as id,sum(case when payload->>'direction'='Nhập' then (payload->>'qty')::int else -(payload->>'qty')::int end) as stock from vovinam.v9_records where kind='stock_move' group by payload->>'productId'")).rows;
   result=result.map(r=>({...r,stock:Number(balances.find(s=>s.id===r.id)?.stock||0)}));
  }
  return {rows:result,next:rows.length>100?offset+100:null,canCreate:canCreate(a,kind),canEdit:admin(a)&&kind!=='stock_move'};
 }
 if(action==='v9_save'){
  if(!canCreate(a,kind)||b.id&&!admin(a))fail(403,'Không có quyền chỉnh sửa.');
  const old=b.id?await get(c,b.id,kind):null;
  if(old&&(kind==='stock_move'||old.version!==b.version))fail(409,'Bản ghi đã thay đổi hoặc không được sửa. Tải lại danh sách.');
  const p=await normalize(c,a,kind,b.payload,data,old);
  const id=old?.id||randomUUID();
  const r=old?await c.query('update vovinam.v9_records set payload=$2::jsonb,version=version+1,updated_at=now() where id=$1 returning *',[id,JSON.stringify(p)]):await c.query('insert into vovinam.v9_records(id,kind,payload,creator_id) values($1,$2,$3::jsonb,$4) returning *',[id,kind,JSON.stringify(p),a.id]);
  await audit(c,a,'v9_save:'+kind+':'+id,state.revision);
  return {row:safeRow(r.rows[0])};
 }
 if(action==='v9_delete'){
  if(!admin(a)||kind==='stock_move')fail(403,'Không có quyền xóa. Giao dịch kho cần ghi giao dịch điều chỉnh.');
  if(b.confirmed!==true)fail(400,'Cần xác nhận xóa.');
  const old=await get(c,b.id,kind);if(old.version!==b.version)fail(409,'Bản ghi đã thay đổi. Tải lại danh sách.');
  if(['product','exam'].includes(kind)){
   const key=kind==='product'?'productId':'examId';
   if((await c.query("select id from vovinam.v9_records where payload->>$1=$2 limit 1",[key,old.id])).rows.length)fail(409,'Bản ghi đang có lịch sử liên quan, không thể xóa.');
  }
  await c.query('delete from vovinam.v9_records where id=$1',[old.id]);await audit(c,a,'v9_delete:'+kind+':'+old.id,state.revision);return {ok:true};
 }
 fail(404,'Chức năng V9 không tồn tại.');
}
