import {randomUUID} from 'node:crypto';
import {getPool,transaction} from '../server/db.mjs';
import * as V8 from '../server/stability.mjs';
import {v9Action} from '../server/v9-pro.mjs';
import {theoryAction} from '../server/theory.mjs';
import {AppError,loginName,birthDatePassword,normalizePhone,parentCanView,publicAccount,scopedState,applyAdmin,mergeCoach,replaceStudentDataset,resetStudentRecords,mergeStudentWorkbook,dateVN,studentStatusOn,normalizeState} from '../server/domain.mjs';
import {sha,token,hashPassword,verifyPassword,passwordOK,equalSecret,cookieValue,sessionCookie} from '../server/security.mjs';
const fail=(status,msg)=>{throw new AppError(status,msg);};
const json=(status,body,cookie)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff',...(cookie?{'Set-Cookie':cookie}:{})}});
const count=(result)=>result.rowCount??result.rows.length;
const findState=async(c,lock=false)=>(await c.query('select revision,data from vovinam.state where id=1'+(lock?' for update':''))).rows[0];
async function lookup(req,c,lock=false){
  const t=cookieValue(req);if(!t)fail(401,'Vui lòng đăng nhập.');
  const r=await c.query('select a.* from vovinam.sessions s join vovinam.accounts a on a.id=s.account_id where s.token_hash=$1 and s.expires_at>now() and a.active=true'+(lock?' for update of a':''),[sha(t)]);
  const a=r.rows[0];if(!a)fail(401,'Phiên đăng nhập đã hết hạn.');
  return a;
}
async function setupNeeded(c){return !(await c.query('select id from vovinam.accounts where role=\'admin\' limit 1')).rows.length;}
function requireRole(a,role){if(a.role!==role)fail(403,'Bạn không có quyền thao tác.');}
async function snapshot(c,a){
  const state=await findState(c);
  const accounts=a.role==='admin'?(await c.query('select id,login,display_name,role,student_id,clubs,active,parent_student_ids from vovinam.accounts where active=true or role=\'parent\' order by role,login')).rows:[];
  const st=state.data.students.find(s=>s.id===a.student_id);
  if(a.role==='student'&&!st)fail(403,'Hồ sơ môn sinh chưa được liên kết.');
  return {session:publicAccount(a,st),revision:state.revision,data:a.must_change?null:scopedState(state.data,a,accounts),...(V8.enabled(state)&&!a.must_change?{v8:await V8.stateMeta(c,state,a.role)}:{})};
}
async function createSession(c,account){
  const t=token();await c.query('insert into vovinam.sessions(token_hash,account_id,expires_at) values($1,$2,now()+interval \'8 hours\')',[sha(t),account.id]);return t;
}
async function audit(c,a,event,revision=null){await c.query('insert into vovinam.audit_log(actor_id,event,revision) values($1,$2,$3)',[a?.id??null,event,revision]);}
async function throttle(key,max){
  const pool=getPool();const {rows}=await pool.query(`insert into vovinam.rate_limits(key,window_at,count) values($1,now(),1)
    on conflict(key) do update set window_at=case when vovinam.rate_limits.window_at<now()-interval '15 minutes' then now() else vovinam.rate_limits.window_at end,
    count=case when vovinam.rate_limits.window_at<now()-interval '15 minutes' then 1 else vovinam.rate_limits.count+1 end returning count`,[sha(key)]);
  if(rows[0].count>max)fail(429,'Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.');
}
function sameOrigin(req){
  const origin=req.headers.get('origin');const url=new URL(req.url);
  if(!origin||origin==='null')fail(403,'Yêu cầu không cùng nguồn.');
  let a;try{a=new URL(origin);}catch{fail(403,'Nguồn không hợp lệ.');}
  const target=process.env.APP_ORIGIN?new URL(process.env.APP_ORIGIN):url;
  if(a.origin!==target.origin)fail(403,'Yêu cầu không cùng nguồn.');
}
const readBody=async(req)=>{
  if(!String(req.headers.get('content-type')||'').startsWith('application/json'))fail(415,'Yêu cầu phải dùng JSON.');
  if(Number(req.headers.get('content-length')||0)>3_500_000)fail(413,'Dữ liệu quá lớn. Vui lòng giảm kích thước ảnh hoặc chia dữ liệu.');
  const raw=await req.text();if(Buffer.byteLength(raw)>3_500_000)fail(413,'Dữ liệu quá lớn.');
  try{const data=JSON.parse(raw);if(!data||typeof data!=='object'||Array.isArray(data))throw Error();return data;}catch{fail(400,'JSON không hợp lệ.');}
};
const cleanName=(s)=>{s=String(s||'').trim();if(!s||s.length>160)fail(400,'Tên không hợp lệ.');return s;};
const roleOf=(v)=>{if(!['admin','coach','student','parent'].includes(v))fail(400,'Vai trò không hợp lệ.');return v;};
const parentPhone=v=>{const phone=normalizePhone(v);if(!phone)fail(400,'Số điện thoại di động không hợp lệ.');return phone;};
function validateParentLinks(data,phone,ids){
  if(!Array.isArray(ids)||!ids.length||ids.length>30||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!data.students.some(s=>s.id===id&&normalizePhone(s.phone)===phone)))
    fail(400,'Chọn môn sinh có đúng số điện thoại phụ huynh đã xác minh (tối đa 30).');
  return ids;
}
// If a phone changes or a profile is deleted, remove stale links permanently.
async function reconcileParentLinks(c,data){
  const people=(await c.query("select * from vovinam.accounts where role='parent' for update")).rows;
  const students=new Map(data.students.map(s=>[s.id,s]));
  for(const a of people){
    const old=a.parent_student_ids||[],next=old.filter(id=>students.has(id)&&parentCanView(a,students.get(id)));
    if(next.length!==old.length){
      await c.query('update vovinam.accounts set parent_student_ids=$1::jsonb where id=$2',[JSON.stringify(next),a.id]);
      await c.query('delete from vovinam.sessions where account_id=$1',[a.id]);
    }
  }
}
const ipKey=req=>(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'local').split(',')[0].trim().slice(0,100);
const DUMMY_HASH='scrypt-v1$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000';
export async function handle(req){
  try{
    if(req.method!=='POST')return json(405,{error:'Chỉ hỗ trợ POST.'});
    sameOrigin(req);const b=await readBody(req),action=b.action,pool=getPool();
    if(action==='status')return json(200,{configured:await setupNeeded(pool)===false,setupEnabled:!!process.env.ADMIN_SETUP_TOKEN});
    if(action==='setup'){
      await throttle('setup:'+ipKey(req),5);
      const secret=process.env.ADMIN_SETUP_TOKEN;
      if(!secret||secret.length<32||!equalSecret(b.setupToken,secret))fail(403,'Mã thiết lập không hợp lệ.');
      const username=loginName(b.username),name=cleanName(b.name),hash=await hashPassword(b.password);
      const result=await transaction(async c=>{
        await findState(c,true);
        if(!await setupNeeded(c))fail(409,'Hệ thống đã có quản trị viên. Không thể thiết lập lại.');
        const {rows}=await c.query('insert into vovinam.accounts(id,login,display_name,role,password_hash,must_change) values($1,$2,$3,\'admin\',$4,false) returning *',[randomUUID(),username,name,hash]);
        await audit(c,rows[0],'setup');
        return {t:await createSession(c,rows[0]),v:await snapshot(c,rows[0])};
      });return json(200,result.v,sessionCookie(result.t,req));
    }
    if(action==='login'){
      // 'family' is accepted only as a login routing choice, never a stored role.
      const requested=b.role==='family'?'family':roleOf(b.role);
      await throttle('login-ip:'+ipKey(req),40);
      const raw=typeof b.username==='string'?b.username.trim():'';
      const phone=['student','parent','family'].includes(requested)?normalizePhone(raw):'';
      const roles=requested==='family'?(phone?['student','parent']:['student']):[requested];
      const state=roles.includes('student')?await findState(pool):null;
      const stByCode=state?.data.students.find(s=>s.studentCode.toLowerCase()===raw.toLowerCase());
      const matches=phone&&state?state.data.students.filter(s=>normalizePhone(s.personalPhone)===phone):[];
      const st=stByCode||(matches.length===1?matches[0]:null);
      const authenticated=[];
      // The automatic and explicit login paths use the same role/user/account limits.
      // Always check the dummy hash when a candidate is absent, and do not return the first match.
      for(const role of roles){
        const username=role==='parent'?(phone||'invalid-phone'):role==='student'?(phone||loginName(raw)):loginName(raw);
        await throttle('login-user:'+role+':'+username,8);
        const {rows}=role==='student'?(st?await pool.query("select * from vovinam.accounts where student_id=$1 and role='student' and active=true",[st.id]):{rows:[]}):await pool.query('select * from vovinam.accounts where login=$1 and role=$2 and active=true',[username,role]);
        const a=rows[0];if(a)await throttle('login-account:'+a.id,8);
        const passwordMatch=await verifyPassword(b.password,a?.password_hash||DUMMY_HASH);
        if(a&&passwordMatch)authenticated.push({a,role,username});
      }
      if(!authenticated.length)fail(401,'Tài khoản hoặc mật khẩu không chính xác.');
      if(authenticated.length>1)fail(409,'Thông tin đăng nhập trùng khớp cả hai loại tài khoản. Hãy chọn Môn sinh hoặc Phụ huynh tại mục Loại tài khoản và đăng nhập lại.');
      const {a,role,username}=authenticated[0];
      const result=await transaction(async c=>{
        const v=(await c.query('select * from vovinam.accounts where id=$1 and active=true for update',[a.id])).rows[0];
        if(!v||v.role!==role||v.password_hash!==a.password_hash)fail(401,'Vui lòng đăng nhập lại.');
        if(role==='student'){
          const current=await findState(c);
          const exact=current.data.students.find(s=>s.studentCode.toLowerCase()===raw.toLowerCase());
          const alias=phone?current.data.students.filter(s=>normalizePhone(s.personalPhone)===phone):[];
          if((exact||(alias.length===1?alias[0]:null))?.id!==v.student_id)fail(401,'Vui lòng đăng nhập lại.');
        }else if(v.login!==username)fail(401,'Vui lòng đăng nhập lại.');
        await c.query('delete from vovinam.sessions where expires_at<=now()');
        await c.query("delete from vovinam.rate_limits where window_at<now()-interval '1 day'");
        await audit(c,v,'login');return {t:await createSession(c,v),v:await snapshot(c,v)};
      });return json(200,result.v,sessionCookie(result.t,req));
    }
    if(action==='logout'){
      const t=cookieValue(req);if(t)await pool.query('delete from vovinam.sessions where token_hash=$1',[sha(t)]);
      return json(200,{ok:true},sessionCookie('',req,true));
    }
    if(action==='me'){const a=await lookup(req,pool);return json(200,await snapshot(pool,a));}
    const actor=await lookup(req,pool);
    if(action==='password'){
      await throttle('password:'+actor.id,8);
      if(!passwordOK(b.newPassword))fail(400,'Mật khẩu mới phải có ít nhất 8 ký tự.');
      if(!await verifyPassword(b.oldPassword,actor.password_hash))fail(400,'Mật khẩu hiện tại không đúng.');
      if(b.newPassword===b.oldPassword)fail(400,'Mật khẩu mới phải khác mật khẩu hiện tại.');
      const hash=await hashPassword(b.newPassword);
      const result=await transaction(async c=>{
        const a=await lookup(req,c,true);if(a.password_hash!==actor.password_hash)fail(409,'Mật khẩu đã đổi ở thiết bị khác.');
        if(a.role==='student'){
          const state=await findState(c);
          const dob=birthDatePassword(state.data.students.find(s=>s.id===a.student_id)?.dob);
          if(dob&&b.newPassword===dob)fail(400,'Mật khẩu mới không được trùng ngày sinh.');
        }
        const v=(await c.query('update vovinam.accounts set password_hash=$1,must_change=false where id=$2 returning *',[hash,a.id])).rows[0];
        await c.query('delete from vovinam.sessions where account_id=$1',[a.id]);await audit(c,a,'password_changed');return {t:await createSession(c,v),v:await snapshot(c,v)};
      });return json(200,result.v,sessionCookie(result.t,req));
    }
    if(actor.must_change)fail(403,'Hãy đổi mật khẩu tạm trước khi sử dụng.');
    // Preview the actual role-scoped data without issuing a target session or
    // changing the administrator's cookie. Only these read operations exist.
    if(action==='admin_preview'){
      requireRole(actor,'admin');
      const {role,target,operation}=b;
      if(!['coach','student','parent'].includes(role)||typeof target!=='string'||!target||target.length>150||
         !['open','refresh','theory_list','theory_download','v9_status','v9_list'].includes(operation))fail(400,'Yêu cầu xem giao diện không hợp lệ.');
      if(operation.startsWith('theory_')&&role==='coach')fail(403,'HLV không có quyền xem kho tài liệu.');
      const response=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');if(a.must_change)fail(403,'Hãy đổi mật khẩu trước khi tiếp tục.');
        const state=await findState(c);
        let targetAccount,st;
        if(role==='student'){
          st=state.data.students.find(s=>s.id===target);
          if(!st)fail(404,'Môn sinh không còn tồn tại.');
          // A pupil need not already have a login. Only the read scope is simulated.
          targetAccount=(await c.query("select id,login,display_name,role,student_id,clubs,active,must_change from vovinam.accounts where role='student' and student_id=$1",[st.id])).rows[0];
          if(!targetAccount)targetAccount={id:'preview-student-'+st.id,role:'student',student_id:st.id,login:st.studentCode,display_name:st.name,clubs:[],active:false,must_change:false};
        }else{
          targetAccount=(await c.query("select id,login,display_name,role,student_id,clubs,active,must_change,parent_student_ids from vovinam.accounts where role=$1 and login=$2 and active=true",[role,role==='parent'?parentPhone(target):loginName(target)])).rows[0];
          if(!targetAccount)fail(404,'Tài khoản đã bị khóa hoặc không tồn tại.');
        }
        const targetRole={...targetAccount,must_change:false};
        if(operation==='theory_list'||operation==='theory_download'){
          // Use the same belt/parent authorization as real users, not admin access.
          return theoryAction(c,targetRole,{action:operation,studentId:b.studentId,fileId:b.fileId,index:b.index},{findState:async()=>state,audit});
        }
        if(operation.startsWith('v9_'))return v9Action(c,targetRole,{...b,action:operation},{findState:async()=>state,audit});
        if(operation==='open')await audit(c,a,'role_preview:'+role+':'+(st?.id||targetAccount.id),state.revision);
        return {session:publicAccount(targetRole,st),revision:state.revision,data:scopedState(state.data,targetRole),preview:{
          role,target,accountActive:targetAccount.active===true,mustChange:targetAccount.must_change===true
        }};
      });
      return json(200,response);
    }

    if(typeof action==='string'&&action.startsWith('theory_')){
      const result=await transaction(async c=>{
        const a=await lookup(req,c,true);
        return theoryAction(c,a,b,{findState,audit});
      });
      return json(200,result);
    }
    if(typeof action==='string'&&action.startsWith('v9_')){
      return json(200,await transaction(async c=>{const a=await lookup(req,c,true);if(a.must_change)fail(403,'Hãy đổi mật khẩu.');return v9Action(c,a,b,{findState,audit});}));
    }
    // V8 operations use the same state-row lock as the existing mutations.
    if(action==='attendance_patch'){
      if(!['admin','coach'].includes(actor.role))fail(403,'Không có quyền điểm danh.');
      return json(200,await transaction(async c=>{
        const a=await lookup(req,c,true);if(a.must_change||!['admin','coach'].includes(a.role))fail(403,'Không có quyền điểm danh.');
        const old=await findState(c,true);
        if(!V8.enabled(old))fail(409,'Cần chạy SQL nâng cấp V8 trước.');
        if(b.revision!==old.revision)fail(409,'Dữ liệu đã thay đổi trên thiết bị khác.');
        const data=V8.applyAttendancePatch(old,a,b.edits);
        const r=await V8.persistState(c,old,data,{light:true});
        await audit(c,a,'attendance_patch:'+b.edits.length,r.rows[0].revision);
        return {revision:r.rows[0].revision};
      }));
    }
    if(action==='sessions_revoke_others'){
      return json(200,await transaction(async c=>{
        const a=await lookup(req,c,true);if(a.must_change)fail(403,'Hãy đổi mật khẩu.');
        const r=await c.query('delete from vovinam.sessions where account_id=$1 and token_hash<>$2',[a.id,sha(cookieValue(req))]);
        await audit(c,a,'sessions_revoked_others');return {revoked:count(r)};
      }));
    }
    if(['v8_list','v8_checkpoint','v8_restore','v8_restore_file','v8_trash_restore','v8_month_lock'].includes(action)){
      requireRole(actor,'admin');
      const sensitive=['v8_restore','v8_restore_file'].includes(action)||action==='v8_month_lock'&&b.locked===false;
      if(sensitive){await throttle('v8-sensitive:'+actor.id,8);if(!await verifyPassword(b.password,actor.password_hash))fail(403,'Mật khẩu Admin không đúng.');}
      return json(200,await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');
        if(a.must_change||sensitive&&a.password_hash!==actor.password_hash)fail(403,'Hãy đăng nhập lại.');
        const old=await findState(c,true);if(!V8.enabled(old))fail(409,'Chưa chạy SQL nâng cấp V8.');
        if(action==='v8_list')return {backups:await V8.backupList(c),trash:await V8.trashList(c),revision:old.revision};
        if(b.revision!==old.revision)fail(409,'Dữ liệu đã thay đổi. Tải lại trước khi tiếp tục.');
        if(action==='v8_checkpoint'){
          await V8.checkpoint(c,old,'Sao lưu thủ công');await audit(c,a,'checkpoint_created',old.revision);
          return {backups:await V8.backupList(c),trash:await V8.trashList(c),revision:old.revision};
        }
        if(action==='v8_month_lock'){
          if(typeof b.month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(b.month)||b.month>dateVN().slice(0,7)||typeof b.locked!=='boolean'||b.confirmed!==true)fail(400,'Tháng hoặc xác nhận khóa sổ không hợp lệ.');
          const list=new Set(V8.locks(old));if(b.locked)list.add(b.month);else list.delete(b.month);
          const r=await V8.persistState(c,old,old.data,{lockList:[...list].sort(),light:true});
          await audit(c,a,(b.locked?'month_locked:':'month_unlocked:')+b.month,r.rows[0].revision);return snapshot(c,a);
        }
        let data;
        if(['v8_restore','v8_restore_file'].includes(action)){
          if(b.confirmation!=='KHOI PHUC')fail(400,'Nhập KHOI PHUC để xác nhận.');
          data=action==='v8_restore'?await V8.backupData(c,b.backupId):normalizeState(b.data);
        }else{
          if(b.confirmed!==true)fail(400,'Cần xác nhận khôi phục hồ sơ.');
          data=await V8.restoreStudent(c,old,b.studentId);
        }
        const r=await V8.persistState(c,old,data,{backup:action.startsWith('v8_restore')?'Trước khôi phục Sao lưu':'Trước khôi phục hồ sơ'});
        const ids=new Set(data.students.map(s=>s.id)),removed=old.data.students.filter(s=>!ids.has(s.id)).map(s=>s.id);
        if(removed.length){await c.query("update vovinam.accounts set active=false where role='student' and student_id=any($1::text[])",[removed]);await c.query("delete from vovinam.sessions where account_id in (select id from vovinam.accounts where role='student' and student_id=any($1::text[]))",[removed]);}
        await reconcileParentLinks(c,data);
        await audit(c,a,action,r.rows[0].revision);return snapshot(c,a);
      }));
    }
    if(action==='save'){
      const result=await transaction(async c=>{
        const a=await lookup(req,c,true);if(a.must_change||!['admin','coach'].includes(a.role))fail(403,'Không có quyền lưu dữ liệu.');
        const old=await findState(c,true);if(!old||b.revision!==old.revision)fail(409,'Dữ liệu đã thay đổi trên thiết bị khác. Tải lại trước khi lưu.');
        const data=a.role==='admin'?applyAdmin(old.data,b.data):mergeCoach(old.data,a,b.data);
        if(Buffer.byteLength(JSON.stringify(data))>2_700_000)fail(413,'Kho dữ liệu đã vượt giới hạn phiên bản này. Cần nâng cấp lưu theo bảng phân trang.');
        const result=await V8.persistState(c,old,data);
        if(count(result)!==1)fail(409,'Dữ liệu đã thay đổi.');
        if(a.role==='admin')await reconcileParentLinks(c,data);
        await audit(c,a,a.role==='coach'?'attendance_saved':'data_saved',result.rows[0].revision);
        return await snapshot(c,a);
      });return json(200,result);
    }
    if(action==='students_upsert_preview'||action==='students_upsert_commit'){
      requireRole(actor,'admin');
      const preview=action==='students_upsert_preview';
      if(!Number.isInteger(b.revision))fail(400,'Thiếu phiên bản dữ liệu.');
      const result=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');if(a.must_change)fail(403,'Hãy đổi mật khẩu trước khi tiếp tục.');
        const old=await findState(c,true);
        if(!old||b.revision!==old.revision)fail(409,'Dữ liệu đã thay đổi. Tải lại và xem trước Excel lại.');
        const {data,summary}=mergeStudentWorkbook(old.data,b.profiles,b.fees,randomUUID);
        if(b.existingOnly===true&&summary.newStudents)fail(400,'File có '+summary.newStudents+' mã số chưa tồn tại. Kiểm tra mã đã cấp hoặc chọn chế độ Thêm mới và cập nhật theo mã số.');
        if(Buffer.byteLength(JSON.stringify(data))>2_700_000)fail(413,'Dữ liệu vượt giới hạn phiên bản này. Chưa cập nhật.');
        await V8.checkWrite(c,old,data);
        if(preview)return {revision:old.revision,summary};
        if(b.confirmed!==true||b.backupConfirmed!==true||b.backupRevision!==old.revision)fail(400,'Cần sao lưu và xác nhận bản xem trước.');
        if(summary.changedPaid&&b.confirmPaidChanges!==true)fail(400,'Cần xác nhận rõ thay đổi các khoản đã thu.');
        const changes=summary.newStudents+summary.updatedStudents+summary.newFees+summary.updatedFees;
        if(!changes)return {...await snapshot(c,a),importSummary:summary};
        const r=await V8.persistState(c,old,data, {backup:'Trước cập nhật Excel'});
        if(count(r)!==1)fail(409,'Dữ liệu đã thay đổi.');
        await reconcileParentLinks(c,data);
        await audit(c,a,'students_upsert:'+summary.newStudents+':'+summary.updatedStudents+':'+summary.newFees+':'+summary.updatedFees,r.rows[0].revision);
        return {...await snapshot(c,a),importSummary:summary};
      });return json(200,result);
    }
    if(action==='student_reset_one'){
      requireRole(actor,'admin');
      if(b.backupConfirmed!==true||b.backupRevision!==b.revision||!Number.isInteger(b.revision))fail(400,'Cần sao lưu dữ liệu trước khi reset.');
      await throttle('student-reset-one:'+actor.id,8);
      if(!await verifyPassword(b.password,actor.password_hash))fail(403,'Mật khẩu Admin không đúng.');
      const response=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');if(a.must_change||a.password_hash!==actor.password_hash)fail(403,'Hãy đăng nhập lại.');
        const old=await findState(c,true);if(!old||b.revision!==old.revision)fail(409,'Dữ liệu đã thay đổi. Hãy tải lại và sao lưu lại.');
        const st=old.data.students.find(x=>x.id===b.studentId);
        if(!st)fail(404,'Không tìm thấy môn sinh.');
        if(b.confirmation!==st.studentCode)fail(400,'Gõ chính xác mã môn sinh cần reset.');
        const {data,summary}=resetStudentRecords(old.data,b.studentId,b.scope,b.kinds);
        if(!summary.attendanceCells&&!summary.tuitionMonths)return {...await snapshot(c,a),resetSummary:summary};
        const r=await V8.persistState(c,old,data, {backup:'Trước reset cá nhân'});
        if(count(r)!==1)fail(409,'Dữ liệu đã thay đổi.');
        await audit(c,a,'student_reset_one:'+st.id+':'+b.scope+':'+summary.attendanceCells+':'+summary.tuitionMonths,r.rows[0].revision);
        return {...await snapshot(c,a),resetSummary:summary};
      });return json(200,response);
    }
    // A separate high-impact admin operation. Backup acknowledgement, typed
    // confirmation, re-authentication and the same locked revision are required.
    if(action==='students_reset'){
      requireRole(actor,'admin');
      if(b.confirmation!=='RESET MON SINH'||b.backupConfirmed!==true||b.backupRevision!==b.revision||!Number.isInteger(b.revision))
        fail(400,'Cần sao lưu, xác nhận đúng nội dung và đúng phiên bản dữ liệu.');
      await throttle('students-reset:'+actor.id,8);
      if(!await verifyPassword(b.password,actor.password_hash))fail(403,'Mật khẩu Admin không đúng.');
      const response=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');
        if(a.must_change||a.password_hash!==actor.password_hash)fail(403,'Hãy đăng nhập lại trước khi reset.');
        const old=await findState(c,true);
        if(!old||b.revision!==old.revision)fail(409,'Dữ liệu đã thay đổi. Hãy tải lại, kiểm tra file và sao lưu lại trước khi reset.');
        const data=V8.preserveResetIds(old,replaceStudentDataset(old.data,b.mode,b.students,b.fees,randomUUID));
        if(Buffer.byteLength(JSON.stringify(data))>2_700_000)fail(413,'Dữ liệu mới vượt giới hạn phiên bản này. Chưa reset dữ liệu.');
        // Keep account rows for audit references; revoke old family logins.
        // Old student IDs are never reused. Parents need new verified links.
        await c.query("update vovinam.accounts set active=false,parent_student_ids='[]'::jsonb where role in ('student','parent')");
        await c.query("delete from vovinam.sessions where account_id in (select id from vovinam.accounts where role in ('student','parent'))");
        const result=await V8.persistState(c,old,data, {backup:'Trước reset toàn bộ'});
        if(count(result)!==1)fail(409,'Dữ liệu đã thay đổi.');
        const fees=Object.values(data.tuition).flatMap(Object.values);
        const paid=fees.filter(f=>f.paid);
        await audit(c,a,'students_reset:'+old.data.students.length+':'+data.students.length+':'+paid.length,result.rows[0].revision);
        return {...await snapshot(c,a),resetSummary:{removed:old.data.students.length,imported:data.students.length,paid:paid.length,paidTotal:paid.reduce((n,f)=>n+f.amount,0)}};
      });return json(200,response);
    }
    // Explicit admin-only deletion, with one locked revision for all selected IDs.
    // A retired pupil may be deleted after all attendance/tuition records are cleared.
    // Historical status changes alone do not block retired pupils; protect future schedules.
    if(action==='student_delete'||action==='students_delete'){
      requireRole(actor,'admin');
      const bulk=action==='students_delete';
      const ids=bulk?b.studentIds:[b.studentId];
      if(!Array.isArray(ids)||!ids.length||ids.length>10000||ids.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id))||new Set(ids).size!==ids.length)fail(400,'Danh sách mã hồ sơ cần xóa không hợp lệ.');
      const targets=new Set(ids);
      const response=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');if(a.must_change)fail(403,'Hãy đổi mật khẩu.');
        const old=await findState(c,true);
        if(!old||b.revision!==old.revision)fail(409,'Dữ liệu đã thay đổi trên thiết bị khác. Tải lại trước khi xóa.');
        const selected=old.data.students.filter(s=>targets.has(s.id));
        if(selected.length!==ids.length)fail(404,'Không tìm thấy một hoặc nhiều môn sinh.');
        const protectedRecords=new Set();
        for(const rows of Object.values(old.data.attendance||{}))
          for(const [id,days] of Object.entries(rows||{}))
            if(targets.has(id)&&Object.values(days||{}).some(Boolean))protectedRecords.add(id);
        for(const rows of Object.values(old.data.tuition||{}))
          for(const id of Object.keys(rows||{}))
            if(targets.has(id))protectedRecords.add(id);
        if(!V8.enabled(old)&&protectedRecords.size)fail(409,'Còn dữ liệu điểm danh hoặc học phí ở một hoặc nhiều tháng. Chưa xóa hồ sơ nào. Nếu chắc chắn cần xóa, hãy sao lưu và Reset cá nhân > Toàn bộ thời gian, chọn Điểm danh và Học phí.');
        const today=dateVN();
        // Preserve the existing ability to delete a new/unused profile. Once a
        // profile has status history, require effective retirement and no
        // scheduled future transition, but allow deletion of that history.
        if(!V8.enabled(old)&&selected.some(s=>s.statusHistory?.length&&(studentStatusOn(s,today)!=='Nghỉ học'||s.statusHistory.some(e=>e.date>today))))
          fail(409,'Có môn sinh có lịch sử trạng thái nhưng chưa Nghỉ học có hiệu lực hoặc còn lịch thay đổi trong tương lai. Chưa xóa hồ sơ nào. Hãy cập nhật trạng thái Nghỉ học trước.');
        const data=structuredClone(old.data);
        data.students=data.students.filter(s=>!targets.has(s.id));
        // Remove only empty attendance placeholders; retain audit-referenced accounts.
        for(const rows of Object.values(data.attendance||{}))for(const id of ids)delete rows[id];
        if(V8.enabled(old)){if(b.confirmed!==true)fail(400,'Cần xác nhận chuyển hồ sơ và dữ liệu vào thùng rác.');for(const rows of Object.values(data.tuition||{}))for(const id of ids)delete rows[id];}
        await reconcileParentLinks(c,data);
        await c.query("update vovinam.accounts set active=false where role='student' and student_id=any($1::text[])",[ids]);
        await c.query("delete from vovinam.sessions where account_id in (select id from vovinam.accounts where role='student' and student_id=any($1::text[]))",[ids]);
        const result=await V8.persistState(c,old,data, {backup:'Trước chuyển vào thùng rác'});
        if(count(result)!==1)fail(409,'Dữ liệu đã thay đổi.');
        await c.query("insert into vovinam.audit_log(actor_id,event,revision) select $1,'student_deleted:'||target_id,$3 from unnest($2::text[]) as t(target_id)",[a.id,ids,result.rows[0].revision]);
        return {...await snapshot(c,a),deletedCount:ids.length};
      });return json(200,response);
    }
    if(action==='parent_create'||action==='parent_links'){
      requireRole(actor,'admin');const phone=parentPhone(b.username),name=cleanName(b.name);
      const hash=action==='parent_create'?await hashPassword(b.password):null;
      const response=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');if(a.must_change)fail(403,'Hãy đổi mật khẩu.');
        const state=await findState(c,true),ids=validateParentLinks(state.data,phone,b.studentIds);
        const target=(await c.query("select * from vovinam.accounts where role='parent' and login=$1 for update",[phone])).rows[0];
        if(action==='parent_create'){
          if(target)fail(409,'Số điện thoại này đã có tài khoản phụ huynh. Hãy cập nhật liên kết hoặc cấp lại mật khẩu.');
          await c.query("insert into vovinam.accounts(id,login,display_name,role,parent_student_ids,password_hash,must_change) values($1,$2,$3,'parent',$4::jsonb,$5,true)",[randomUUID(),phone,name,JSON.stringify(ids),hash]);
        }else{
          if(!target)fail(404,'Không tìm thấy tài khoản phụ huynh.');
          await c.query('update vovinam.accounts set parent_student_ids=$1::jsonb,display_name=$2 where id=$3',[JSON.stringify(ids),name,target.id]);
          await c.query('delete from vovinam.sessions where account_id=$1',[target.id]);
        }
        await audit(c,a,action,state.revision);return snapshot(c,a);
      });return json(200,response);
    }
    if(action==='account_create'||action==='student_password'){
      requireRole(actor,'admin');
      const useBirthDate=action==='student_password'&&b.mode==='dob';
      if(action==='student_password'&&b.mode!==undefined&&b.mode!=='dob')fail(400,'Cách cấp mật khẩu không hợp lệ.');
      const hash=useBirthDate?null:await hashPassword(b.password);
      const response=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');if(a.must_change)fail(403,'Hãy đổi mật khẩu.');
        const state=await findState(c,true);
        if(action==='student_password'){
          const st=state.data.students.find(s=>s.id===b.studentId);if(!st)fail(404,'Không tìm thấy môn sinh.');
          const prior=(await c.query('select * from vovinam.accounts where student_id=$1 for update',[st.id])).rows[0];
          const dob=birthDatePassword(st.dob);
          if(useBirthDate&&prior)fail(409,'Môn sinh đã có tài khoản. Không cấp lại mật khẩu theo ngày sinh.');
          if(useBirthDate&&!dob)fail(400,'Cần nhập đầy đủ ngày, tháng, năm sinh hợp lệ trước khi cấp mật khẩu.');
          if(!useBirthDate&&dob&&b.password===dob)fail(400,'Nếu cấp lần đầu bằng ngày sinh, hãy dùng tùy chọn cấp mật khẩu theo ngày sinh. Không dùng ngày sinh khi cấp lại.');
          const studentHash=useBirthDate?await hashPassword(dob):hash;
          if(prior){await c.query('update vovinam.accounts set password_hash=$1,active=true,must_change=true where id=$2',[studentHash,prior.id]);await c.query('delete from vovinam.sessions where account_id=$1',[prior.id]);}
          else await c.query('insert into vovinam.accounts(id,login,display_name,role,student_id,password_hash,must_change) values($1,$2,$3,\'student\',$4,$5,true)',[randomUUID(),'student:'+st.id,st.name,st.id,studentHash]);
          await audit(c,a,'student_password_updated',state.revision);
        }else{
          const role=roleOf(b.role);if(role==='student'||role==='parent')fail(400,'Cấp tài khoản môn sinh hoặc phụ huynh trong mục tương ứng.');
          const username=loginName(b.username),name=cleanName(b.name||username);
          const clubs=role==='coach'?b.clubs:[];
          if(!Array.isArray(clubs)||clubs.length>30||role==='coach'&&(!clubs.length||clubs.some(v=>typeof v!=='string'||!state.data.students.some(s=>s.clb===v))))fail(400,'CLB không hợp lệ.');
          if((await c.query('select id from vovinam.accounts where role=$1 and login=$2',[role,username])).rows.length)fail(409,'Tài khoản đã tồn tại. Có thể cấp lại mật khẩu từ cấu hình.');
          await c.query('insert into vovinam.accounts(id,login,display_name,role,clubs,password_hash,must_change) values($1,$2,$3,$4,$5::jsonb,$6,true)',[randomUUID(),username,name,role,JSON.stringify(clubs),hash]);
          await audit(c,a,'account_created',state.revision);
        }
        return snapshot(c,a);
      });return json(200,response);
    }
    if(action==='account_disable'||action==='account_reset'){
      requireRole(actor,'admin');const role=roleOf(b.role),username=role==='parent'?parentPhone(b.username):loginName(b.username),hash=action==='account_reset'?await hashPassword(b.password):null;
      const response=await transaction(async c=>{
        const a=await lookup(req,c,true);requireRole(a,'admin');if(a.must_change)fail(403,'Hãy đổi mật khẩu.');
        await findState(c,true);
        if(role==='student')fail(400,'Quản lý tài khoản môn sinh trong hồ sơ.');
        const target=(await c.query('select * from vovinam.accounts where role=$1 and login=$2 for update',[role,username])).rows[0];
        if(!target)fail(404,'Tài khoản không tồn tại.');
        if(target.id===a.id)fail(400,'Không được vô hiệu hóa hoặc đặt lại tài khoản đang dùng.');
        if(action==='account_disable')await c.query('update vovinam.accounts set active=false where id=$1',[target.id]);
        else await c.query('update vovinam.accounts set password_hash=$1,active=true,must_change=true where id=$2',[hash,target.id]);
        await c.query('delete from vovinam.sessions where account_id=$1',[target.id]);await audit(c,a,action);return snapshot(c,a);
      });return json(200,response);
    }
    if(action==='audit'){
      requireRole(actor,'admin');
      const {rows}=await pool.query('select l.created_at,l.event,l.revision,a.display_name from vovinam.audit_log l left join vovinam.accounts a on a.id=l.actor_id order by l.id desc limit 1000');return json(200,{rows});
    }
    fail(404,'Chức năng không tồn tại.');
  }catch(e){
    if(e instanceof AppError)return json(e.status,{error:e.message});
    // Do not expose connection strings, SQL parameters, internal details or personal records.
    console.error('Vovinam API error code:',typeof e?.code==='string'?e.code:'internal');
    return json(503,{error:'Máy chủ hoặc cơ sở dữ liệu chưa sẵn sàng. Kiểm tra cấu hình Vercel/Supabase.'});
  }
}
export const POST=handle;
