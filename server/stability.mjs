import {randomUUID} from 'node:crypto';
import {AppError,normalizeState,dateVN,studentStatusOn,withoutCccd} from './domain.mjs';
const fail=(msg,status=409)=>{throw new AppError(status,msg);};
export const enabled=state=>state?.data?.v8Enabled===true;
export const locks=state=>Array.isArray(state?.data?.lockedMonths)?state.data.lockedMonths:[];
const equal=(a,b)=>canonical(a)===canonical(b);
function canonical(v){
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v);
}
const cleanAtt=(rows={})=>Object.fromEntries(Object.entries(rows).map(([id,days])=>[id,Object.fromEntries(Object.entries(days||{}).filter(([,v])=>v))]).filter(([,days])=>Object.keys(days).length));
const ledgerMonth=(d,m)=>(d.ledger||[]).filter(x=>x.date?.slice(0,7)===m).sort((a,b)=>a.id.localeCompare(b.id));
const cashMonth=(d,m)=>Object.entries(d.tuition||{}).flatMap(([month,rows])=>Object.entries(rows).filter(([,f])=>f.paid&&f.paidAt?.slice(0,7)===m).map(([id,f])=>({month,id,...f}))).sort((a,b)=>(a.month+a.id).localeCompare(b.month+b.id));
export function guardMonths(old,next){
  for(const m of locks(old)){
    const before=old.data;
    if(!equal(cleanAtt(before.attendance?.[m]),cleanAtt(next.attendance?.[m]))||
       !equal(before.tuition?.[m]||{},next.tuition?.[m]||{})||
       !equal(before.coachPayroll?.[m]||[],next.coachPayroll?.[m]||[])||
       !equal(ledgerMonth(before,m),ledgerMonth(next,m))||
       !equal(cashMonth(before,m),cashMonth(next,m)))
      fail('Tháng '+m+' đã khóa sổ. Admin cần mở khóa trước khi sửa dữ liệu.');
  }
}
export async function stateMeta(c,state,role){
  if(!enabled(state))return {enabled:false,lockedMonths:[]};
  return {enabled:true,lockedMonths:locks(state),...(role==='admin'?{reservedCodes:(await c.query('select code_display from vovinam.v8_codes order by code_key')).rows.map(r=>r.code_display)}:{})};
}
export async function validateCodes(c,data){
  const registered=(await c.query('select code_key,student_id,code_display from vovinam.v8_codes')).rows;
  const byCode=new Map(registered.map(x=>[x.code_key,x.student_id])),byId=new Map(registered.map(x=>[x.student_id,x.code_display]));
  for(const s of data.students){
    const code=s.studentCode.toLowerCase();
    if(byId.has(s.id)&&byId.get(s.id)!==s.studentCode)fail('Không được đổi mã số môn sinh đã cấp: '+s.studentCode+'.');
    if(byCode.has(code)&&byCode.get(code)!==s.id)fail('Mã '+s.studentCode+' đã được cấp. Hãy cập nhật hồ sơ cũ hoặc khôi phục từ thùng rác.');
  }
}
async function register(c,data){
  // One insertion for entire roster, with no changes to existing issued codes.
  await c.query(`insert into vovinam.v8_codes(code_key,student_id,code_display)
    select lower(x->>'studentCode'),x->>'id',x->>'studentCode' from jsonb_array_elements($1::jsonb) x on conflict do nothing`,[JSON.stringify(data.students)]);
}
export async function checkpoint(c,old,label){
  const id=randomUUID();
  const data=normalizeState(old.data);
  await c.query('insert into vovinam.v8_backups(id,revision,label,data) values($1,$2,$3,$4::jsonb)',[id,old.revision,label,JSON.stringify(data)]);
  // Bound DB usage: keep the eight newest checkpoints. Download independent backups as well.
  await c.query('delete from vovinam.v8_backups where id in (select id from vovinam.v8_backups order by created_at desc,id desc offset 8)');
  return id;
}
async function archiveRemoved(c,old,data){
  const keep=new Set(data.students.map(s=>s.id));
  for(const s of old.data.students.filter(s=>!keep.has(s.id))){
    const extract=src=>Object.fromEntries(Object.entries(src||{}).filter(([,rows])=>Object.hasOwn(rows,s.id)).map(([month,rows])=>[month,rows[s.id]]));
    await c.query(`insert into vovinam.v8_trash(student_id,profile,attendance,tuition) values($1,$2::jsonb,$3::jsonb,$4::jsonb)
      on conflict(student_id) do update set profile=excluded.profile,attendance=excluded.attendance,tuition=excluded.tuition,deleted_at=now()`,[s.id,JSON.stringify(withoutCccd({students:[s]}).students[0]),JSON.stringify(extract(old.data.attendance)),JSON.stringify(extract(old.data.tuition))]);
  }
}
export async function checkWrite(c,old,data){
  if(!enabled(old))return;
  guardMonths(old,data);
  await validateCodes(c,data);
}
export async function persistState(c,old,data,{backup='',lockList=null,light=false}={}){
  data=withoutCccd(data);
  if(enabled(old)){
    guardMonths(old,data);
    if(!light){
      await validateCodes(c,data);
      if(backup)await checkpoint(c,old,backup);
      await archiveRemoved(c,old,data);
      await register(c,data);
      const ids=data.students.map(s=>s.id);
      if(ids.length)await c.query('delete from vovinam.v8_trash where student_id=any($1::text[])',[ids]);
    }
    // Never allow a client or a restored checkpoint to change the lock metadata.
    data={...data,v8Enabled:true,lockedMonths:lockList??locks(old)};
    await c.query("select set_config('vovinam.v8_write','on',true)");
  }
  if(Buffer.byteLength(JSON.stringify(data))>2_700_000)fail('Dữ liệu vượt giới hạn phiên bản này.',413);
  const r=await c.query('update vovinam.state set data=$1::jsonb,revision=revision+1,updated_at=now() where id=1 and revision=$2 returning revision',[JSON.stringify(data),old.revision]);
  if(r.rows.length!==1)fail('Dữ liệu đã thay đổi.');
  return r;
}
export function preserveResetIds(old,data){
  if(!enabled(old))return data;
  const previous=new Map(old.data.students.map(s=>[s.studentCode.toLowerCase(),s]));
  const ids=new Map();
  for(const st of data.students){const prior=previous.get(st.studentCode.toLowerCase());if(prior){ids.set(st.id,prior.id);st.id=prior.id;st.studentCode=prior.studentCode;}}
  for(const rows of Object.values(data.tuition))for(const [id,record] of Object.entries(rows))if(ids.has(id)){delete rows[id];rows[ids.get(id)]=record;}
  return data;
}
export async function trashList(c){
  return (await c.query("select student_id,profile->>'studentCode' as code,profile->>'name' as name,profile->>'clb' as club,deleted_at from vovinam.v8_trash order by deleted_at desc limit 1000")).rows;
}
export async function restoreStudent(c,old,id){
  const t=(await c.query('select * from vovinam.v8_trash where student_id=$1 for update',[id])).rows[0];
  if(!t)fail('Không tìm thấy hồ sơ trong thùng rác.',404);
  const data=structuredClone(old.data);
  data.students.push(t.profile);
  for(const type of ['attendance','tuition'])for(const [m,v] of Object.entries(t[type])){data[type][m]??={};data[type][m][id]=v;}
  return normalizeState(data);
}
export async function backupList(c){
  return (await c.query('select id,revision,label,created_at from vovinam.v8_backups order by created_at desc,id desc')).rows;
}
export async function backupData(c,id){
  if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))fail('Mã bản sao lưu không hợp lệ.',400);
  const b=(await c.query('select data from vovinam.v8_backups where id=$1',[id])).rows[0];
  if(!b)fail('Bản sao lưu không còn tồn tại.',404);
  return normalizeState(b.data);
}
export function applyAttendancePatch(old,actor,edits){
  if(!Array.isArray(edits)||!edits.length||edits.length>15000)fail('Danh sách điểm danh không hợp lệ.',400);
  const data=structuredClone(old.data),pupils=new Map(data.students.map(s=>[s.id,s])),seen=new Set(),today=dateVN();
  for(const e of edits){
    if(!e||typeof e.id!=='string'||typeof e.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(e.day)||!['','C','V','T','P','L'].includes(e.value))fail('Ô điểm danh không hợp lệ.',400);
    const s=pupils.get(e.id),m=e.day.slice(0,7),key=e.id+'|'+e.day;
    const dt=new Date(e.day+'T00:00:00Z');if(!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==e.day||e.day>today||!/^20\d{2}-/.test(e.day))fail('Ngày điểm danh không hợp lệ hoặc ở tương lai.',400);
    if(!s||actor.role==='coach'&&!(actor.clubs||[]).includes(s.clb))fail('Không được điểm danh ngoài CLB phân công.',403);
    if(seen.has(key))fail('Trùng ô điểm danh.',400);seen.add(key);
    if(locks(old).includes(m))fail('Tháng '+m+' đã khóa sổ.');
    const prior=data.attendance?.[m]?.[e.id]?.[e.day]||'';
    if(prior===e.value)continue;
    if(s.enrollmentDate&&e.day<s.enrollmentDate&&e.value)fail('Không được điểm danh trước ngày vào học.',403);
    if(studentStatusOn(s,e.day)!=='Đang học')fail('Không được thay đổi điểm danh trong ngày môn sinh nghỉ.',403);
    data.attendance[m]??={};data.attendance[m][e.id]??={};
    if(e.value)data.attendance[m][e.id][e.day]=e.value;else delete data.attendance[m][e.id][e.day];
  }
  return data;
}
