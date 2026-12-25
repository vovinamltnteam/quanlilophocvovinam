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
const safeKey=v=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(v)||['__proto__','constructor','prototype'].includes(v))fail('Mã định danh không hợp lệ.');return v;};
const monthValid=v=>typeof v==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(v);
const dateValid=v=>{if(typeof v!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
const optionalDate=v=>{if(v==null||v==='')return '';if(!dateValid(v)&&!(typeof v==='string'&&/^19\d{2}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v))fail('Ngày không hợp lệ.');return v;};
const num=(v,max=1e9)=>{if(v==null||v==='')return 0;if(typeof v!=='number'&&!/^\d+$/.test(String(v)))fail('Số không hợp lệ.');v=Number(v);if(!Number.isSafeInteger(v)||v<0||v>max)fail('Số tiền hoặc số lượng không hợp lệ.');return v;};
const image=v=>{v=clean(v,650000);if(v&&!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v))fail('Ảnh không hợp lệ.');return v;};
export const emptyState=()=>({students:[],attendance:{},tuition:{},ledger:[],logo:'',logoScale:100,bankInfo:{bankName:'',accountNo:'',accountHolder:'',qrImage:'',qrScale:100,qrFit:'contain',showQr:false}});
function unique(list,field){if(new Set(list.map(v=>String(v[field]).toLowerCase())).size!==list.length)fail('Dữ liệu trùng mã hoặc định danh.');}
export function dateVN(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function normalizeState(raw) {
  raw=obj(raw);
  const students=arr(raw.students,10000).map(s=>{
    obj(s);
    const st={id:safeKey(s.id),studentCode:clean(s.studentCode,80,true),name:clean(s.name,160,true),dob:optionalDate(s.dob),birthYear:clean(s.birthYear,4),gender:clean(s.gender,30),phone:clean(s.phone,30),personalPhone:clean(s.personalPhone,30),cccd:clean(s.cccd,30),zaloPhone:clean(s.zaloPhone,200),address:clean(s.address,500),clb:clean(s.clb,150,true),belt:clean(s.belt,80,true),baseFee:num(s.baseFee),discount:num(s.discount),examBatch:clean(s.examBatch,120),beltDate:optionalDate(s.beltDate),status:clean(s.status,30,true)};
    loginName(st.studentCode);if(st.birthYear&&(!/^(19|20)\d{2}$/.test(st.birthYear)||st.birthYear>dateVN().slice(0,4)||st.dob))fail('Năm sinh không hợp lệ.');if(!['Đang học','Nghỉ học'].includes(st.status)||st.discount>st.baseFee||st.dob&&st.dob>dateVN()||st.beltDate&&st.beltDate>dateVN())fail('Hồ sơ môn sinh hoặc mức phí không hợp lệ.');return st;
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
            if(!dateValid(day)||day.slice(0,7)!==m||day>dateVN()||!['C','V','T','L',''].includes(val))fail('Buổi điểm danh không hợp lệ.');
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
  const ledger=arr(raw.ledger,25000).map(l=>{
    obj(l);const qty=num(l.qty,1e5),price=num(l.price),amount=qty*price;
    if(!dateValid(l.date)||qty<1||price<1||!Number.isSafeInteger(amount)||amount>1e12||!['gear_sale','gear_buy','gear_cost','other_in','other_out'].includes(l.category))fail('Giao dịch sổ quỹ không hợp lệ.');
    return {id:safeKey(l.id),date:l.date,category:l.category,note:clean(l.note,500,true),qty,price,amount};
  });unique(ledger,'id');
  const b=obj(raw.bankInfo??{}),scale=v=>Math.min(200,Math.max(50,num(v??100,200)));
  return {students,attendance,tuition,ledger,logo:image(raw.logo),logoScale:scale(raw.logoScale),bankInfo:{bankName:clean(b.bankName,100),accountNo:clean(b.accountNo,50),accountHolder:clean(b.accountHolder,150),qrImage:image(b.qrImage),qrScale:scale(b.qrScale),qrFit:b.qrFit==='cover'?'cover':'contain',showQr:b.showQr===true}};
}
export function publicAccount(a,st){return {id:a.id,role:a.role,email:a.login,name:st?.name||a.display_name,clubs:a.clubs||[],studentId:a.student_id||null,mustChange:a.must_change};}
export function scopedState(data,actor,accounts=[]){
  if(actor.role==='admin'){
    const safe=(role)=>accounts.filter(a=>a.active&&a.role===role).map(a=>({email:a.login,name:a.display_name,clubs:a.clubs||[],studentId:a.student_id}));
    return {...data,adminAccounts:safe('admin'),coachAccounts:safe('coach'),studentAccounts:safe('student').map(a=>({studentId:a.studentId}))};
  }
  const isCoach=actor.role==='coach';
  const selected=data.students.filter(s=>isCoach?(actor.clubs||[]).includes(s.clb):s.id===actor.student_id);
  const ids=new Set(selected.map(s=>s.id));
  const only=(source)=>Object.fromEntries(Object.entries(source||{}).map(([m,rows])=>[m,Object.fromEntries(Object.entries(rows).filter(([id])=>ids.has(id)))]));
  const students=selected.map(s=>isCoach?{id:s.id,studentCode:s.studentCode,name:s.name,clb:s.clb,belt:s.belt,status:s.status}:{id:s.id,studentCode:s.studentCode,name:s.name,clb:s.clb,belt:s.belt,status:s.status,baseFee:s.baseFee,discount:s.discount});
  return {...emptyState(),students,attendance:only(data.attendance),tuition:isCoach?{}:only(data.tuition),bankInfo:isCoach?emptyState().bankInfo:data.bankInfo,logo:data.logo,logoScale:data.logoScale};
}
export function mergeCoach(data,actor,submitted){
  if(actor.role!=='coach')throw new AppError(403,'Không có quyền.');
  const ids=new Set(data.students.filter(s=>s.status==='Đang học'&&(actor.clubs||[]).includes(s.clb)).map(s=>s.id));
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
        if(!dateValid(day)||day.slice(0,7)!==m||day>dateVN()||!['C','V','T','L',''].includes(value))fail('Buổi điểm danh không hợp lệ.');
        if(value)next[day]=value;
      }
      out.attendance[m][id]=next;
    }
  }
  return normalizeState(out);
}
export function applyAdmin(old,raw){
  const data=normalizeState(raw);
  // Preserve historical student IDs. Archiving a pupil is done via status, not destructive deletion.
  const ids=new Set(data.students.map(s=>s.id));if(old.students.some(s=>!ids.has(s.id)))fail('Không được xóa hồ sơ. Hãy chuyển trạng thái Nghỉ học.');
  return data;
}
