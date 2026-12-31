export class AppError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(message)=>{throw new AppError(400,message);};
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const obj=v=>{if(!record(v))fail('Dữ liệu không hợp lệ.');return v;};
const arr=(v,max)=>{if(!Array.isArray(v)||v.length>max)fail('Danh sách không hợp lệ hoặc quá lớn.');return v;};
const clean=(v,max=200,required=false)=>{
  if(v==null)v='';if(typeof v!=='string')fail('Giá trị văn bản không hợp lệ.');
  v=v.trim();if(v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)||required&&!v)fail('Văn bản thiếu hoặc vượt quá giới hạn.');return v;
};
export const loginName=v=>{v=clean(v,150,true).toLowerCase();if(!/^[a-z0-9@._+-]+$/.test(v))fail('Tài khoản chỉ dùng chữ Latin, số và ký tự . _ + - @.');return v;};
// Normalize Vietnamese mobile numbers; also handle Excel's dropped leading zero.
export function normalizePhone(value){
  if(typeof value!=='string'||value.length>40)return '';
  let s=value.trim().replace(/[\s.()-]/g,'');
  if(/^(?:\+?84)[35789]\d{8}$/.test(s))s='0'+s.replace(/^\+?84/,'');
  else if(/^[35789]\d{8}$/.test(s))s='0'+s;
  return /^0[35789]\d{8}$/.test(s)?s:'';
}
export function parentCanView(actor,st){
  return actor.role==='parent'&&Array.isArray(actor.parent_student_ids)&&actor.parent_student_ids.includes(st.id)&&!!normalizePhone(st.phone)&&normalizePhone(st.phone)===normalizePhone(actor.login);
}
const safeKey=v=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(v)||['__proto__','constructor','prototype'].includes(v))fail('Mã định danh không hợp lệ.');return v;};
const monthValid=v=>typeof v==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(v);
const dateValid=v=>{if(typeof v!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
const optionalDate=v=>{if(v==null||v==='')return '';if(!dateValid(v)&&!(typeof v==='string'&&/^19\d{2}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v))fail('Ngày không hợp lệ.');return v;};
const num=(v,max=1e9)=>{if(v==null||v==='')return 0;if(typeof v!=='number'&&!/^\d+$/.test(String(v)))fail('Số không hợp lệ.');v=Number(v);if(!Number.isSafeInteger(v)||v<0||v>max)fail('Số tiền hoặc số lượng không hợp lệ.');return v;};
const image=v=>{v=clean(v,650000);if(v&&!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v))fail('Ảnh không hợp lệ.');return v;};
export const emptyState=()=>({students:[],attendance:{},tuition:{},coachPayroll:{},ledger:[],logo:'',logoScale:100,bankInfo:{bankName:'',accountNo:'',accountHolder:'',qrImage:'',qrScale:100,qrFit:'contain',showQr:false}});
function unique(list,field){if(new Set(list.map(v=>String(v[field]).toLowerCase())).size!==list.length)fail('Dữ liệu trùng mã hoặc định danh.');}
export function dateVN(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
// Complete valid birth dates only: never infer a day/month from a birth year.
export function birthDatePassword(dob){
  if(typeof dob!=='string'||!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(dob)||dob>dateVN())return '';
  const d=new Date(dob+'T00:00:00Z');
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==dob)return '';
  return dob.slice(8,10)+dob.slice(5,7)+dob.slice(0,4);
}
// The original status is the baseline; dated transitions never change past months.
export function studentStatusOn(st,day=dateVN()){
  let status=st.status;
  for(const e of st.statusHistory||[]){if(e.date>day)break;status=e.status;}
  return status;
}
function normalizeStatusHistory(value){
  const list=arr(value??[],240).map(e=>{
    obj(e);if(!dateValid(e.date)||!['Đang học','Tạm nghỉ','Nghỉ học'].includes(e.status))fail('Lịch sử trạng thái không hợp lệ.');
    return {date:e.date,status:e.status,reason:clean(e.reason,250)};
  });
  for(let i=0;i<list.length;i++){
    if(i&&list[i-1].date>=list[i].date)fail('Các mốc trạng thái phải theo thứ tự ngày, không trùng.');
    if(list[i].status==='Tạm nghỉ'&&!list[i+1])fail('Tạm nghỉ phải có ngày học lại hoặc mốc kết thúc.');
  }
  return list;
}
function checkInactiveAttendance(before,after,st,month){
  for(const day of new Set([...Object.keys(before||{}),...Object.keys(after||{})])){
    if((before?.[day]||'')===(after?.[day]||''))continue;
    // Existing contradictory records remain available for reconciliation/reset.
    // Never create or change a nonempty mark before the enrollment date.
    if(st.enrollmentDate&&day<st.enrollmentDate&&after?.[day])
      throw new AppError(403,'Không được điểm danh trước ngày vào học.');
    if(studentStatusOn(st,day)!=='Đang học')
      throw new AppError(403,'Không được thay đổi điểm danh trong ngày môn sinh nghỉ.');
  }
}
// Coach payroll is independent of pupil attendance. Only admins can write it.
// A confirmed payroll row generates one immutable, linked expense in the ledger.
export function coachPayTotals(row){
  const sessions=Object.values(row.days||{}).reduce((n,count)=>n+count,0);
  const workPay=sessions*row.rate,total=workPay+row.bonus;
  return {sessions,workPay,total};
}
function normalizeCoachPayroll(raw){
  const input=obj(raw??{}),out=Object.create(null),ids=new Set(),today=dateVN();
  if(Object.keys(input).length>240)fail('Quá nhiều tháng chấm công HLV.');
  let totalRows=0;
  for(const [month,rows] of Object.entries(input)){
    if(!monthValid(month))fail('Tháng chấm công HLV không hợp lệ.');
    const names=new Set();
    out[month]=arr(rows,500).map(rawRow=>{
      obj(rawRow);if(++totalRows>10000)fail('Quá nhiều bảng chấm công HLV.');
      const id=safeKey(rawRow.id);
      if(id.length>80||ids.has(id.toLowerCase()))fail('Mã chấm công HLV bị trùng hoặc không hợp lệ.');
      ids.add(id.toLowerCase());
      const name=clean(rawRow.name,160,true),club=clean(rawRow.club,150);
      const key=JSON.stringify([name,club].map(v=>v.normalize('NFC').toLocaleLowerCase('vi-VN')));
      if(names.has(key))fail('Trùng HLV và CLB trong tháng chấm công.');names.add(key);
      const days=Object.create(null),submitted=obj(rawRow.days??{});
      for(const day of Object.keys(submitted).sort()){
        if(!dateValid(day)||day.slice(0,7)!==month||day>today)fail('Ngày chấm công HLV không hợp lệ hoặc ở tương lai.');
        const n=num(submitted[day],20);if(n)days[day]=n;
      }
      const rate=num(rawRow.rate),bonus=num(rawRow.bonus),paidDate=optionalDate(rawRow.paidDate);
      const row={id,name,club,days,rate,bonus,paidDate};
      const {total}=coachPayTotals(row);
      if(!Number.isSafeInteger(total)||total>1e12)fail('Tổng chi HLV vượt giới hạn.');
      if(paidDate&&(!dateValid(paidDate)||paidDate>today||total<=0||Object.keys(days).some(day=>day>paidDate)))
        fail('Ngày chi HLV không hợp lệ; phải từ ngày dạy cuối cùng đến hôm nay, có số tiền dương.');
      return row;
    });
  }
  return out;
}
function coachLedgerItems(payroll){
  const result=[];
  for(const [month,rows] of Object.entries(payroll)){
    for(const row of rows){
      if(!row.paidDate)continue;
      const {sessions,total}=coachPayTotals(row);
      const note='Thù lao HLV '+row.name+(row.club?' · '+row.club:'')+' · Tháng '+month+' · '+sessions+' buổi × '+row.rate+' đ + chuyên cần '+row.bonus+' đ';
      result.push({id:'coach_pay_'+row.id,date:row.paidDate,category:'coach_pay',note,qty:1,price:total,amount:total});
    }
  }
  return result;
}
function protectConfirmedCoachPay(oldPayroll,newPayroll){
  const old=normalizeCoachPayroll(oldPayroll);
  for(const [month,rows] of Object.entries(old)){
    for(const oldRow of rows){
      const next=newPayroll[month]?.find(row=>row.id===oldRow.id);
      if(!oldRow.paidDate){if(!next&&coachPayTotals(oldRow).sessions)fail('Không được xóa dòng HLV có chấm công. Xóa các buổi trước.');continue;}
      if(!next)fail('Không được xóa khoản HLV đã xác nhận chi. Hủy xác nhận trước.');
      const {paidDate:oldDate,...previous}=oldRow,{paidDate:newDate,...current}=next;
      if(JSON.stringify(previous)!==JSON.stringify(current)||newDate&&newDate!==oldDate)
        fail('Khoản HLV đã chi bị khóa. Hủy xác nhận chi trước khi điều chỉnh.');
    }
  }
}

export function normalizeState(raw) {
  raw=obj(raw);
  const students=arr(raw.students,10000).map(s=>{
    obj(s);
    const st={id:safeKey(s.id),studentCode:clean(s.studentCode,80,true),name:clean(s.name,160,true),dob:optionalDate(s.dob),enrollmentDate:optionalDate(s.enrollmentDate),birthYear:clean(s.birthYear,4),gender:clean(s.gender,30),phone:clean(s.phone,30),personalPhone:clean(s.personalPhone,30),zaloPhone:clean(s.zaloPhone,200),address:clean(s.address,500),clb:clean(s.clb,150,true),belt:clean(s.belt,80,true),baseFee:num(s.baseFee),discount:num(s.discount),examBatch:clean(s.examBatch,120),beltDate:optionalDate(s.beltDate),status:clean(s.status,30,true),statusHistory:normalizeStatusHistory(s.statusHistory)};
    loginName(st.studentCode);if(st.enrollmentDate&&st.enrollmentDate>dateVN())fail('Ngày vào học không được sau ngày hiện tại.');if(st.birthYear&&(!/^(19|20)\d{2}$/.test(st.birthYear)||st.birthYear>dateVN().slice(0,4)||st.dob))fail('Năm sinh không hợp lệ.');if(!['Đang học','Nghỉ học'].includes(st.status)||st.discount>st.baseFee||st.dob&&st.dob>dateVN()||st.beltDate&&st.beltDate>dateVN())fail('Hồ sơ môn sinh hoặc mức phí không hợp lệ.');return st;
  });
  unique(students,'id');unique(students,'studentCode');const ids=new Set(students.map(s=>s.id));
  const attendance=Object.create(null),tuition=Object.create(null);
  const normalizeMonths=(kind,src,dest)=>{
    obj(src);if(Object.keys(src).length>240)fail('Quá nhiều tháng dữ liệu.');
    for(const [m,byStudent] of Object.entries(src)){
      if(!monthValid(m))fail('Tháng không hợp lệ.');dest[m]=Object.create(null);
      for(const [id,value] of Object.entries(obj(byStudent))){
        if(!ids.has(id))fail('Điểm danh/học phí tham chiếu môn sinh không tồn tại.');
        if(kind==='attendance'){
          const dates=Object.create(null);
          for(const [day,val] of Object.entries(obj(value))){
            if(!dateValid(day)||day.slice(0,7)!==m||day>dateVN()||!['C','V','T','P','L',''].includes(val))fail('Buổi điểm danh không hợp lệ.');
            if(val)dates[day]=val;
          }
          dest[m][id]=dates;
        }else{
          obj(value);
          if(typeof value.paid!=='boolean')fail('Trạng thái học phí không hợp lệ.');
          const st=students.find(x=>x.id===id);
          const baseFee=num(value.baseFee??st.baseFee),discount=num(value.discount??st.discount);
          if(discount>baseFee)fail('Giảm phí vượt mức phí.');
          const amount=num(value.amount??baseFee-discount);
          if(amount!==baseFee-discount)fail('Số tiền học phí không khớp.');
          dest[m][id]={paid:value.paid,paidAt:value.paid?clean(value.paidAt,100,true):'',amount,baseFee,discount};
        }
      }
    }
  };
  normalizeMonths('attendance',raw.attendance,attendance);normalizeMonths('tuition',raw.tuition,tuition);
  const coachPayroll=normalizeCoachPayroll(raw.coachPayroll);
  // Never trust a client-supplied expense from payroll; rebuild from confirmed rows.
  const ledger=arr(raw.ledger,25000).filter(l=>{
    obj(l);if(l.category==='coach_pay')return false;
    if(typeof l.id==='string'&&l.id.startsWith('coach_pay_'))fail('Mã giao dịch dành riêng cho chi HLV.');
    return true;
  }).map(l=>{
    obj(l);const qty=num(l.qty,1e5),price=num(l.price),amount=qty*price;
    if(!dateValid(l.date)||qty<1||price<1||!Number.isSafeInteger(amount)||amount>1e12||!['gear_sale','gear_buy','gear_cost','other_in','other_out'].includes(l.category))fail('Giao dịch sổ quỹ không hợp lệ.');
    return {id:safeKey(l.id),date:l.date,category:l.category,note:clean(l.note,500,true),qty,price,amount};
  });ledger.push(...coachLedgerItems(coachPayroll));if(ledger.length>25000)fail('Sổ quỹ vượt giới hạn giao dịch.');unique(ledger,'id');
  const b=obj(raw.bankInfo??{}),scale=v=>Math.min(200,Math.max(50,num(v??100,200)));
  return {students,attendance,tuition,coachPayroll,ledger,logo:image(raw.logo),logoScale:scale(raw.logoScale),bankInfo:{bankName:clean(b.bankName,100),accountNo:clean(b.accountNo,50),accountHolder:clean(b.accountHolder,150),qrImage:image(b.qrImage),qrScale:scale(b.qrScale),qrFit:b.qrFit==='cover'?'cover':'contain',showQr:b.showQr===true}};
}
export function publicAccount(a,st){return {id:a.id,role:a.role,email:a.login,name:st?.name||a.display_name,clubs:a.clubs||[],studentId:a.student_id||null,mustChange:a.must_change};}
// Return only counts to HLV, never another HLV's name, pay rate, bonus or payment.
export function coachAttendanceSummary(payroll,clubs){
  const allowedClubs=new Set(clubs||[]),result=Object.create(null);
  for(const [month,rows] of Object.entries(payroll||{})){
    const days=new Map();
    for(const row of rows){
      if(!allowedClubs.has(row.club))continue;
      const name=row.name.trim().normalize('NFC').toLocaleLowerCase('vi-VN');
      for(const [day,n] of Object.entries(row.days||{})){
        if(n<=0)continue;
        if(!days.has(day))days.set(day,{names:new Set(),clubs:new Map()});
        const rec=days.get(day);
        rec.names.add(name);
        if(!rec.clubs.has(row.club))rec.clubs.set(row.club,new Set());
        rec.clubs.get(row.club).add(name);
      }
    }
    if(days.size)result[month]=Object.fromEntries([...days].map(([day,rec])=>[day,{total:rec.names.size,clubs:[...rec.clubs].map(([club,names])=>[club,names.size])}]));
  }
  return result;
}
// Never return or persist the retired identity-number field.
export function withoutCccd(data){
  return {...data,students:data.students.map(({cccd,...student})=>student)};
}
export function scopedState(data,actor,accounts=[]){
  if(actor.role==='admin'){
    const safe=(role)=>accounts.filter(a=>a.active&&a.role===role).map(a=>({email:a.login,name:a.display_name,clubs:a.clubs||[],studentId:a.student_id}));
    return {...withoutCccd(data),adminAccounts:safe('admin'),coachAccounts:safe('coach'),studentAccounts:safe('student').map(a=>({studentId:a.studentId})),parentAccounts:accounts.filter(a=>a.role==='parent').map(a=>({email:a.login,name:a.display_name,active:a.active,studentIds:a.parent_student_ids||[]}))};
  }
  const isCoach=actor.role==='coach';
  const selected=data.students.filter(s=>isCoach?(actor.clubs||[]).includes(s.clb):actor.role==='parent'?parentCanView(actor,s):actor.role==='student'&&s.id===actor.student_id);
  const ids=new Set(selected.map(s=>s.id));
  const only=(source)=>Object.fromEntries(Object.entries(source||{}).map(([m,rows])=>[m,Object.fromEntries(Object.entries(rows).filter(([id])=>ids.has(id)))]));
  const students=selected.map(s=>isCoach?{id:s.id,studentCode:s.studentCode,name:s.name,clb:s.clb,belt:s.belt,enrollmentDate:s.enrollmentDate||'',status:s.status,statusHistory:(s.statusHistory||[]).map(({date,status})=>({date,status}))}:{id:s.id,studentCode:s.studentCode,name:s.name,clb:s.clb,belt:s.belt,enrollmentDate:s.enrollmentDate||'',status:s.status,statusHistory:(s.statusHistory||[]).map(({date,status})=>({date,status})),baseFee:s.baseFee,discount:s.discount});
  return {...emptyState(),...(isCoach?{coachAttendanceStats:coachAttendanceSummary(data.coachPayroll,actor.clubs)}:{}),students,attendance:only(data.attendance),tuition:isCoach?{}:only(data.tuition),bankInfo:isCoach?emptyState().bankInfo:data.bankInfo,logo:data.logo,logoScale:data.logoScale};
}
export function mergeCoach(data,actor,submitted){
  if(actor.role!=='coach')throw new AppError(403,'Không có quyền.');
  const ids=new Set(data.students.filter(s=>(actor.clubs||[]).includes(s.clb)).map(s=>s.id));
  const out=structuredClone(data);const incoming=obj(submitted.attendance);
  // Save only the attendance cells authorized for the coach; ignore all other client fields.
  for(const [m,rows] of Object.entries(incoming)){
    if(!monthValid(m))fail('Tháng không hợp lệ.');out.attendance[m]??={};
    for(const [id,cells] of Object.entries(obj(rows))){
      if(!ids.has(id)){
        // Historical read-only rows from inactive pupils are allowed to appear unchanged.
        if(JSON.stringify(cells)===JSON.stringify(data.attendance[m]?.[id]||{}))continue;
        throw new AppError(403,'Không được điểm danh ngoài CLB phân công.');
      }
      const next={};
      for(const [day,value] of Object.entries(obj(cells))){
        if(!dateValid(day)||day.slice(0,7)!==m||day>dateVN()||!['C','V','T','P','L',''].includes(value))fail('Buổi điểm danh không hợp lệ.');
        if(value)next[day]=value;
      }
      checkInactiveAttendance(data.attendance[m]?.[id],next,data.students.find(s=>s.id===id),m);
      out.attendance[m][id]=next;
    }
  }
  return normalizeState(out);
}
export function applyAdmin(old,raw){
  obj(raw);
  if(!Object.hasOwn(raw,'coachPayroll'))raw={...raw,coachPayroll:old.coachPayroll??{}};
  const data=normalizeState(raw);
  protectConfirmedCoachPay(old.coachPayroll,data.coachPayroll);
  // Preserve historical student IDs. Archiving a pupil is done via status, not destructive deletion.
  const ids=new Set(data.students.map(s=>s.id));if(old.students.some(s=>!ids.has(s.id)))fail('Không được xóa hồ sơ. Hãy chuyển trạng thái Nghỉ học.');
  const today=dateVN(), prior=new Map(old.students.map(s=>[s.id,s])),provided=new Map(raw.students.map(s=>[s.id,s]));
  for(const st of data.students){
    const was=prior.get(st.id);if(!was){
      for(const m of Object.keys(data.attendance))checkInactiveAttendance({},data.attendance[m]?.[st.id],st,m);
      continue;
    }
    if(was.status!==st.status)fail('Hãy cập nhật trạng thái theo ngày trong mục Tạm nghỉ / Học lại.');
    const next=new Map(st.statusHistory.map(e=>[e.date,e]));
    for(const e of was.statusHistory||[]){
      if(e.date<today&&(next.get(e.date)?.status!==e.status||next.get(e.date)?.reason!==e.reason))
        fail('Không được xóa hoặc sửa mốc trạng thái đã qua.');
    }
    for(const e of st.statusHistory){
      if(e.date<today.slice(0,7)+'-01'&&!(was.statusHistory||[]).some(x=>x.date===e.date))
        fail('Chỉ bổ sung mốc trạng thái từ đầu tháng hiện tại.');
    }
    // Old clients must not silently drop an existing schedule.
    const supplied=provided.get(st.id);
    if(!Object.hasOwn(supplied,'enrollmentDate'))st.enrollmentDate=was.enrollmentDate||'';
    if((was.statusHistory||[]).length&&!Array.isArray(supplied.statusHistory))
      fail('Vui lòng tải lại trang để cập nhật lịch sử trạng thái.');
    for(const m of new Set([...Object.keys(old.attendance),...Object.keys(data.attendance)]))
      checkInactiveAttendance(old.attendance[m]?.[st.id],data.attendance[m]?.[st.id],st,m);
  }
  // Enrollment is a monthly eligibility boundary. Do not erase legacy receipts
  // when an admin corrects an enrollment date, but forbid new charges/payments.
  const studentsById=new Map(data.students.map(s=>[s.id,s]));
  for(const month of new Set([...Object.keys(old.tuition||{}),...Object.keys(data.tuition)])){
    const before=old.tuition?.[month]||{},after=data.tuition[month]||{};
    for(const id of new Set([...Object.keys(before),...Object.keys(after)])){
      const st=studentsById.get(id);
      if(!st?.enrollmentDate||month>=st.enrollmentDate.slice(0,7))continue;
      const prev=before[id],next=after[id];
      if(!next){if(prev?.paid)fail('Khoản đã thu trước tháng vào học phải được đối chiếu và hủy xác nhận trước khi xóa.');continue;}
      if(!prev)fail('Không được lập học phí cho tháng trước ngày vào học.');
      const oldStudent=prior.get(id)||st;
      const baseFee=num(prev.baseFee??oldStudent.baseFee),discount=num(prev.discount??oldStudent.discount),amount=num(prev.amount??baseFee-discount);
      if(next.baseFee!==baseFee||next.discount!==discount||next.amount!==amount||(!prev.paid&&next.paid))
        fail('Không được lập hoặc thay đổi học phí cho tháng trước ngày vào học. Khoản cũ được giữ để đối chiếu.');
    }
  }
  return data;
}

// Explicit replacement is separate from the ordinary save/delete paths: every
// imported student gets a new internal identity, even when their public code is reused.
export function replaceStudentDataset(old, mode, submittedStudents, submittedFees, newId) {
  if(!['empty','replace'].includes(mode))fail('Chế độ reset không hợp lệ.');
  const list=arr(submittedStudents,10000),fees=arr(submittedFees,10000);
  if(mode==='empty'&&(list.length||fees.length)||mode==='replace'&&!list.length)
    fail('Reset trống không nhận dữ liệu; nhập lại phải có ít nhất một môn sinh.');
  const pupils=list.map(s=>{
    obj(s);
    return {...s,id:newId(),statusHistory:[]};
  });
  const normalized=normalizeState({...emptyState(),students:pupils});
  const byCode=new Map(normalized.students.map(s=>[s.studentCode.toLowerCase(),s]));
  const tuition=Object.create(null),seen=new Set();
  for(const f of fees){
    obj(f);
    const code=clean(f.studentCode,80,true),st=byCode.get(code.toLowerCase());
    if(!st)fail('Học phí có mã môn sinh không có trong file hồ sơ.');
    if(!monthValid(f.month)||st.enrollmentDate&&f.month<st.enrollmentDate.slice(0,7))
      fail('Tháng học phí không hợp lệ hoặc trước tháng vào học.');
    const key=st.id+'|'+f.month;if(seen.has(key))fail('Trùng mã môn sinh và tháng học phí.');seen.add(key);
    if(typeof f.paid!=='boolean')fail('Trạng thái học phí không hợp lệ.');
    if(f.baseFee==null||f.discount==null||f.amount==null)fail('Thiếu số tiền học phí.');
    const baseFee=num(f.baseFee),discount=num(f.discount),amount=num(f.amount);
    if(discount>baseFee||amount!==baseFee-discount)fail('Số tiền học phí không khớp với học phí gốc trừ miễn giảm.');
    const paidAt=f.paid?f.paidAt:'';
    if(f.paid&&(!dateValid(paidAt)||paidAt>dateVN()||amount<=0)||!f.paid&&f.paidAt)
      fail('Ngày đóng hoặc số tiền đã thu không hợp lệ.');
    tuition[f.month]??=Object.create(null);
    tuition[f.month][st.id]={paid:f.paid,paidAt,baseFee,discount,amount};
  }
  const checked=normalizeState({...emptyState(),students:normalized.students,tuition});
  // Never take the ledger, settings, coach payroll, or other non-student fields
  // from the client. Preserve their original records exactly.
  return {...structuredClone(old),students:checked.students,attendance:{},tuition:checked.tuition};
}

// Targeted reset deliberately preserves the roster, codes, credentials, status
// history and every record belonging to another pupil.
export function resetStudentRecords(old,studentId,scope,kinds){
  const id=safeKey(studentId),st=old.students.find(s=>s.id===id);
  if(!st)throw new AppError(404,'Không tìm thấy môn sinh.');
  if(scope!=='all'&&!monthValid(scope))fail('Tháng reset không hợp lệ.');
  if(!Array.isArray(kinds)||!kinds.length||kinds.length>2||new Set(kinds).size!==kinds.length||kinds.some(k=>!['attendance','tuition'].includes(k)))fail('Chọn ít nhất một loại dữ liệu cần reset.');
  const data=structuredClone(old),summary={studentCode:st.studentCode,attendanceCells:0,tuitionMonths:0,paidMonths:0,paidTotal:0};
  if(kinds.includes('attendance'))for(const [m,rows] of Object.entries(data.attendance||{})){
    if(scope!=='all'&&m!==scope||!Object.hasOwn(rows,id))continue;
    summary.attendanceCells+=Object.values(rows[id]||{}).filter(Boolean).length;delete rows[id];
    if(!Object.keys(rows).length)delete data.attendance[m];
  }
  if(kinds.includes('tuition'))for(const [m,rows] of Object.entries(data.tuition||{})){
    if(scope!=='all'&&m!==scope||!Object.hasOwn(rows,id))continue;
    const fee=rows[id];summary.tuitionMonths++;if(fee.paid){summary.paidMonths++;summary.paidTotal+=num(fee.amount);}
    delete rows[id];if(!Object.keys(rows).length)delete data.tuition[m];
  }
  return {data,summary};
}

// A sparse import keyed only by the issued public code (case-insensitive).
// Never accept an internal ID, credentials, or arbitrary state from the file.
const IMPORT_PROFILE_FIELDS=new Set(['name','dob','birthYear','enrollmentDate','gender','phone','personalPhone','zaloPhone','address','clb','belt','baseFee','discount','examBatch','beltDate','status']);
const IMPORT_FEE_FIELDS=new Set(['studentCode','month','baseFee','discount','received','paidAt','paid']);
const importSame=(a,b,keys)=>keys.every(k=>(a?.[k]??'')===(b?.[k]??''));
export function mergeStudentWorkbook(old,profileRows,feeRows,newId){
  const profiles=arr(profileRows,10000),fees=arr(feeRows,10000);
  if(!profiles.length&&!fees.length)fail('File không có dữ liệu cần nhập.');
  const next=structuredClone(old),existing=new Map(old.students.map(s=>[s.studentCode.toLowerCase(),s]));
  const byCode=new Map(next.students.map(s=>[s.studentCode.toLowerCase(),s])),seen=new Set(),feeSeen=new Set();
  const summary={newStudents:0,updatedStudents:0,unchangedStudents:0,newFees:0,updatedFees:0,unchangedFees:0,changedPaid:0,reversedPaid:0,phoneChanges:0,paidTotal:0,profileExamples:[],feeExamples:[],paidExamples:[]};
  for(let i=0;i<profiles.length;i++){
    try{
      const row=obj(profiles[i]);if(Object.keys(row).some(k=>!['studentCode','fields'].includes(k)))fail('Cột hồ sơ không hợp lệ.');
      const code=clean(row.studentCode,80,true),key=loginName(code);
      if(seen.has(key))fail('Trùng mã môn sinh.');seen.add(key);
      const patch=obj(row.fields);
      if(Object.keys(patch).some(k=>!IMPORT_PROFILE_FIELDS.has(k)))fail('Thông tin cập nhật không hợp lệ.');
      // Blank text cells are omissions, even for a direct API call. Birth
      // representations are handled together when a new date/year is provided.
      const fields=Object.fromEntries(Object.entries(patch).filter(([k,v])=>v!==''&&v!=null));
      let st=byCode.get(key);const was=existing.get(key);
      if(st&&Object.hasOwn(fields,'status')){
        if(fields.status!==studentStatusOn(st))fail('Thay đổi trạng thái đang học/nghỉ học tại chức năng Tạm nghỉ / Học lại để giữ lịch sử.');
        delete fields.status;
      }
      if(!st){
        if(!fields.name)fail('Mã mới cần Họ tên.');
        st={id:newId(),studentCode:code,name:fields.name,clb:'Chưa phân CLB',belt:'Lam đai',status:'Đang học',statusHistory:[],baseFee:300000,discount:0};
        next.students.push(st);byCode.set(key,st);
      }
      if(Object.hasOwn(fields,'dob')&&Object.hasOwn(fields,'birthYear'))fail('Chỉ nhập ngày sinh đầy đủ hoặc năm sinh.');
      if(Object.hasOwn(fields,'dob'))st.birthYear='';
      if(Object.hasOwn(fields,'birthYear'))st.dob='';
      Object.assign(st,fields);
      // Per-row normalization makes errors traceable. Keep server-owned ID,
      // history, and code spelling untouched on existing pupils.
      const validated=normalizeState({...emptyState(),students:[st]}).students[0];
      Object.assign(st,validated);
      if(!was)summary.newStudents++;
      else if(!importSame(st,was,[...IMPORT_PROFILE_FIELDS]))summary.updatedStudents++;
      else summary.unchangedStudents++;
      if(was&&normalizePhone(was.phone)!==normalizePhone(st.phone))summary.phoneChanges++;
      if(summary.profileExamples.length<8)summary.profileExamples.push({code:st.studentCode,name:st.name,oldName:was?.name||'',kind:was?'Cập nhật':'Thêm mới'});
    }catch(e){throw new AppError(400,'Môn sinh · dòng dữ liệu '+(i+1)+': '+e.message);}
  }
  for(let i=0;i<fees.length;i++){
    try{
      const f=obj(fees[i]);if(Object.keys(f).some(k=>!IMPORT_FEE_FIELDS.has(k)))fail('Cột học phí không hợp lệ.');
      const key=loginName(clean(f.studentCode,80,true)),st=byCode.get(key);
      if(!st)fail('Mã môn sinh không tồn tại. Hãy bổ sung hồ sơ trước.');
      if(!monthValid(f.month))fail('Tháng học phí không hợp lệ.');
      if(st.enrollmentDate&&f.month<st.enrollmentDate.slice(0,7))fail('Tháng học phí trước tháng vào học.');
      const pair=st.id+'|'+f.month;if(feeSeen.has(pair))fail('Trùng mã môn sinh và tháng học phí.');feeSeen.add(pair);
      const prev=old.tuition?.[f.month]?.[st.id];
      const baseFee=num(f.baseFee??prev?.baseFee??st.baseFee),discount=num(f.discount??prev?.discount??st.discount),amount=baseFee-discount;
      if(amount<0)fail('Miễn giảm vượt học phí gốc.');
      const paid=f.paid??prev?.paid;
      if(typeof paid!=='boolean')fail('Khoản mới cần trạng thái Đã thu hoặc Chưa thu.');
      let paidAt='';
      if(paid){
        paidAt=f.paidAt??(prev?.paid?prev.paidAt:undefined);
        if(!paidAt|| (f.paidAt!=null&&(!dateValid(paidAt)||paidAt>dateVN())))fail('Đã thu cần ngày đóng hợp lệ, không ở tương lai.');
        const received=f.received??(prev?.paid?prev.amount:undefined);
        if(received==null||num(received)!==amount||amount<=0)fail('Số tiền đã thu phải dương và khớp học phí gốc trừ miễn giảm.');
      }else{
        if(f.paidAt||f.received!=null&&num(f.received)!==0)fail('Chưa thu không được có ngày đóng hoặc số tiền đã thu.');
      }
      const curr={paid,paidAt,baseFee,discount,amount};
      const same=prev&&importSame(prev,curr,['paid','paidAt','baseFee','discount','amount']);
      if(same)summary.unchangedFees++;
      else{
        if(prev){summary.updatedFees++;if(prev.paid){summary.changedPaid++;if(!paid)summary.reversedPaid++;if(summary.paidExamples.length<12)summary.paidExamples.push({code:st.studentCode,month:f.month,oldAmount:prev.amount,newAmount:paid?amount:0,oldDate:prev.paidAt,newDate:paidAt});}}
        else summary.newFees++;
        next.tuition[f.month]??=Object.create(null);next.tuition[f.month][st.id]=curr;
      }
      if(paid)summary.paidTotal+=amount;
      if(summary.feeExamples.length<8)summary.feeExamples.push({code:st.studentCode,month:f.month,paid,paidAt,amount,kind:prev?(same?'Giữ nguyên':'Cập nhật'):'Thêm mới'});
    }catch(e){throw new AppError(400,'Học phí · dòng dữ liệu '+(i+1)+': '+e.message);}
  }
  // Reuse enrollment/status/history constraints, but preserve unrelated
  // records exactly (including historical, manually entered ledger entries).
  applyAdmin(old,next);
  return {data:next,summary};
}
