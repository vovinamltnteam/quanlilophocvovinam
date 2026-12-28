import {randomUUID} from 'node:crypto';
import {AppError,parentCanView} from './domain.mjs';
export const THEORY_CHUNK=1048576, THEORY_LIMIT=10*THEORY_CHUNK, THEORY_TOTAL=100*THEORY_CHUNK;
const fail=(status,message)=>{throw new AppError(status,message);};
const types=new Set(['pdf','docx','pptx','xlsx']);
const clean=(v,max)=>{if(typeof v!=='string')fail(400,'Thông tin tài liệu không hợp lệ.');v=v.normalize('NFC').trim();if(!v||v.length>max||/[\x00-\x1f\x7f]/.test(v))fail(400,'Thông tin tài liệu thiếu hoặc vượt giới hạn.');return v;};
export const theoryBeltKey=v=>String(v||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');
const fileId=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))fail(400,'Mã tài liệu không hợp lệ.');return v;};
const metaCols='id,title,belt,filename,file_type,size_bytes,part_count,created_at,updated_at,coalesce(belt_labels,ARRAY[belt]) as belts';
const meta=r=>({id:r.id,title:r.title,belt:r.belt,belts:r.belts,filename:r.filename,fileType:r.file_type,size:Number(r.size_bytes),parts:r.part_count,createdAt:r.created_at,updatedAt:r.updated_at});
const admin=a=>{if(a.role!=='admin')fail(403,'Chỉ quản trị viên được quản lý tài liệu.');};
function scopedBelt(a,data,studentId){
  if(a.role==='admin')return null;
  if(!['student','parent'].includes(a.role))fail(403,'Không có quyền xem tài liệu.');
  const st=data.students.find(s=>s.id===studentId&&(a.role==='student'?s.id===a.student_id:parentCanView(a,s)));
  if(!st)fail(403,'Hồ sơ môn sinh chưa được liên kết.');
  return theoryBeltKey(st.belt);
}
const titleBelt=b=>{
  const title=clean(b.title,160),raw=b.belts===undefined?[b.belt]:b.belts;
  if(!Array.isArray(raw)||raw.length<1||raw.length>30)fail(400,'Chọn từ 1 đến 30 cấp đai áp dụng.');
  const unique=new Map();
  for(const v of raw){
    const label=clean(v,80),key=theoryBeltKey(label);
    if(!unique.has(key))unique.set(key,label);
  }
  const belts=[...unique.values()],keys=[...unique.keys()];
  return {title,belt:belts[0],key:keys[0],belts,keys};
};
function parseChunk(b,expected,type,first){
  if(typeof b.content!=='string'||b.content.length>Math.ceil(THEORY_CHUNK/3)*4||!(/^[A-Za-z0-9+/]+={0,2}$/.test(b.content)))fail(400,'Tệp tải lên không hợp lệ.');
  const bytes=Buffer.from(b.content,'base64');
  if(bytes.length!==expected||bytes.toString('base64')!==b.content)fail(400,'Kích thước phần tệp không hợp lệ.');
  if(first){
    const valid=type==='pdf'?bytes.subarray(0,5).toString('ascii')==='%PDF-':bytes.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04]));
    if(!valid)fail(400,'Nội dung không khớp định dạng PDF/Office cho phép.');
  }
  return bytes;
}
export async function theoryAction(c,a,b,{findState,audit}){
  const action=b.action;
  if(a.must_change)fail(403,'Hãy đổi mật khẩu trước khi sử dụng.');
  if(action==='theory_list'||action==='theory_download'){
    const data=a.role==='admin'?null:(await findState(c)).data;
    const key=scopedBelt(a,data,b.studentId);
    if(action==='theory_list'){
      const {rows}=key===null?await c.query('select '+metaCols+' from vovinam.theory_files where published=true order by created_at desc,id'):await c.query('select '+metaCols+' from vovinam.theory_files where published=true and $1=ANY(coalesce(belt_keys,ARRAY[belt_key])) order by created_at desc,id',[key]);
      return {files:rows.map(meta)};
    }
    const id=fileId(b.fileId),i=b.index;
    if(!Number.isInteger(i)||i<0||i>=10)fail(400,'Phần tệp không hợp lệ.');
    const params=[id,i];if(key!==null)params.push(key);
    const {rows}=await c.query("select encode(p.content,'base64') as content from vovinam.theory_parts p join vovinam.theory_files f on f.id=p.file_id where f.id=$1 and p.part_index=$2 and f.published=true"+(key===null?'':' and $3=ANY(coalesce(f.belt_keys,ARRAY[f.belt_key]))'),params);
    if(!rows.length)fail(404,'Tài liệu không tồn tại hoặc không thuộc cấp đai hiện tại.');
    return {content:rows[0].content.replace(/\s/g,'')};
  }
  admin(a);
  if(action==='theory_begin'){
    const {title,belt,key,belts,keys}=titleBelt(b);
    const filename=clean(b.filename,180);
    if(/[\\/]/.test(filename))fail(400,'Tên tệp không hợp lệ.');
    const type=filename.split('.').pop().toLowerCase(),size=b.size;
    if(!types.has(type)||!Number.isInteger(size)||size<1||size>THEORY_LIMIT)fail(400,'Chỉ hỗ trợ PDF, DOCX, PPTX, XLSX tối đa 10 MB/tệp.');
    // Serialize quota checks across admin uploads. Stale unpublished parts expire.
    await findState(c,true);
    await c.query("delete from vovinam.theory_files where published=false and updated_at < now()-interval '1 day'");
    const totals=(await c.query('select count(*) as files,coalesce(sum(size_bytes),0) as bytes from vovinam.theory_files')).rows[0];
    if(Number(totals.files)>=200||Number(totals.bytes)+size>THEORY_TOTAL)fail(413,'Kho tài liệu đã đạt 200 tệp hoặc 100 MB. Xóa tệp không cần dùng.');
    const id=randomUUID(),parts=Math.ceil(size/THEORY_CHUNK);
    await c.query('insert into vovinam.theory_files(id,title,belt,belt_key,filename,file_type,size_bytes,part_count,created_by,belt_labels,belt_keys) values($1,$2,$3,$4,$5,$6,$7,$8,$9,ARRAY(SELECT jsonb_array_elements_text($10::jsonb)),ARRAY(SELECT jsonb_array_elements_text($11::jsonb)))',[id,title,belt,key,filename,type,size,parts,a.id,JSON.stringify(belts),JSON.stringify(keys)]);
    return {fileId:id,parts};
  }
  const id=fileId(b.fileId);
  const f=(await c.query('select * from vovinam.theory_files where id=$1 for update',[id])).rows[0];
  if(!f)fail(404,'Tài liệu không tồn tại.');
  if(action==='theory_cancel'){
    if(f.published||f.created_by!==a.id)fail(409,'Không thể hủy tài liệu đã đăng.');
    await c.query('delete from vovinam.theory_files where id=$1',[id]);return {ok:true};
  }
  if(action==='theory_delete'){
    if(!f.published&&f.created_by!==a.id)fail(403,'Không có quyền hủy lượt tải.');
    await c.query('delete from vovinam.theory_files where id=$1',[id]);
    if(f.published)await audit(c,a,'theory_deleted');
    return {ok:true};
  }
  if(action==='theory_edit'){
    if(!f.published)fail(409,'Tài liệu chưa tải lên hoàn tất.');
    if(b.belts===undefined&&Array.isArray(f.belt_labels)&&f.belt_labels.length>1)fail(409,'Hãy tải lại trang phiên bản mới để sửa tài liệu có nhiều cấp đai.');
    const {title,belt,key,belts,keys}=titleBelt(b);
    await c.query('update vovinam.theory_files set title=$1,belt=$2,belt_key=$3,belt_labels=ARRAY(SELECT jsonb_array_elements_text($5::jsonb)),belt_keys=ARRAY(SELECT jsonb_array_elements_text($6::jsonb)),updated_at=now() where id=$4',[title,belt,key,id,JSON.stringify(belts),JSON.stringify(keys)]);
    await audit(c,a,'theory_edited');return {ok:true};
  }
  if(!['theory_chunk','theory_finish'].includes(action))fail(404,'Chức năng không tồn tại.');
  if(f.published||f.created_by!==a.id)fail(403,'Không có quyền cập nhật tệp này.');
  if(action==='theory_chunk'){
    const i=b.index;if(!Number.isInteger(i)||i<0||i>=f.part_count)fail(400,'Phần tệp không hợp lệ.');
    const size=Math.min(THEORY_CHUNK,Number(f.size_bytes)-i*THEORY_CHUNK);
    parseChunk(b,size,f.file_type,i===0);
    await c.query("insert into vovinam.theory_parts(file_id,part_index,content) values($1,$2,decode($3,'base64')) on conflict(file_id,part_index) do update set content=excluded.content",[id,i,b.content]);
    await c.query('update vovinam.theory_files set updated_at=now() where id=$1',[id]);return {ok:true};
  }
  const sum=(await c.query('select count(*) as parts,coalesce(sum(octet_length(content)),0) as bytes from vovinam.theory_parts where file_id=$1',[id])).rows[0];
  if(Number(sum.parts)!==f.part_count||Number(sum.bytes)!==Number(f.size_bytes))fail(409,'Tệp chưa tải lên đủ. Hãy tải lại.');
  await c.query('update vovinam.theory_files set published=true,updated_at=now() where id=$1',[id]);await audit(c,a,'theory_uploaded');return {ok:true};
}
