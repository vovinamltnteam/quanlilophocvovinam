const THEME_KEY='vvn_theme_v6';
    const REMEMBER_LOGIN_KEY='vvn_saved_username_v6';
    let portalChildId='',loginInFlight=false,parentEditingPhone='',candidatePhone='',logoReadVersion=0;
    let rolePreview=null;
    let v8={enabled:false,lockedMonths:[],reservedCodes:[]};
    function normalizeMobile(value){
      if(typeof value!=='string'||value.length>40)return '';
      let s=value.trim().replace(/[\s.()-]/g,'');
      if(/^(?:\+?84)[35789]\d{8}$/.test(s))s='0'+s.replace(/^\+?84/,'');
      else if(/^[35789]\d{8}$/.test(s))s='0'+s;
      return /^0[35789]\d{8}$/.test(s)?s:'';const THEME_KEY='vvn_theme_v6';
    const REMEMBER_LOGIN_KEY='vvn_saved_username_v6';
    let portalChildId='',loginInFlight=false,parentEditingPhone='',candidatePhone='',logoReadVersion=0;
    let rolePreview=null;
    let v8={enabled:false,lockedMonths:[],reservedCodes:[]};
    function normalizeMobile(value){
      if(typeof value!=='string'||value.length>40)return '';
      let s=value.trim().replace(/[\s.()-]/g,'');
      if(/^(?:\+?84)[35789]\d{8}$/.test(s))s='0'+s.replace(/^\+?84/,'');
      else if(/^[35789]\d{8}$/.test(s))s='0'+s;
      return /^0[35789]\d{8}$/.test(s)?s:'';
    }
    function isFamilyPortal(){return ['student','parent'].includes(currentSession?.role);}
    function getPortalStudent(){
      if(currentSession?.role==='student')return appData.students.find(x=>x.id===currentSession.studentId);
      if(currentSession?.role==='parent'){
        const st=appData.students.find(x=>x.id===portalChildId)||appData.students[0];
        portalChildId=st?.id||'';return st;
      }
      return undefined;
    }
    function readRememberedLogin(){
      try{const x=JSON.parse(localStorage.getItem(REMEMBER_LOGIN_KEY)||'null');return x&&['admin','coach','student','parent'].includes(x.role)&&typeof x.username==='string'&&x.username.length<=150?x:null;}catch{return null;}
    }
    function rememberLogin(role,username,enabled){
      try{if(enabled)localStorage.setItem(REMEMBER_LOGIN_KEY,JSON.stringify({role,username}));else localStorage.removeItem(REMEMBER_LOGIN_KEY);}catch{}
    }
    const DEFAULT_DATA={logo:'',logoScale:100,bankInfo:{bankName:'',accountNo:'',accountHolder:'',qrImage:'',qrScale:100,qrFit:'contain',showQr:false},adminAccounts:[],coachAccounts:[],studentAccounts:[],parentAccounts:[],students:[],attendance:{},tuition:{},coachPayroll:{},coachAttendanceStats:null,ledger:[]};
    let revision=0, lastConfirmed=structuredClone(DEFAULT_DATA), busy=false;
    let appData=structuredClone(DEFAULT_DATA),currentSession=null,loginMode='admin',studentViewMode='table',attendanceSchedule='246',tuitionPillFilter='all',beltChartInstance=null,clbChartInstance=null,currentReceiptCtx=null;
    const selectedStudentIds=new Set();
    let visibleStudentIds=[];
    const dateVN = () => {const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const d=Object.fromEntries(parts.map(p=>[p.type,p.value]));return d.year+'-'+d.month+'-'+d.day;};
    const currentMonthVN = () => dateVN().slice(0,7);
    function emptyData() {return structuredClone(DEFAULT_DATA);}

    function esc(value) { return String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
    function safeImage(value) { return /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(value||'')) ? value : ''; }
    function safeId(value) { return /^[A-Za-z0-9_-]{1,100}$/.test(String(value||'')); }
    function safeUser(value) { return /^[A-Za-z0-9@._+-]{1,150}$/.test(String(value||'')); }
    function money(value, fallback=0) { const n=Number(value); return value!=='' && value!=null && Number.isFinite(n) && n>=0 ? Math.round(n) : fallback; }
    function allowed(role) { return currentSession?.role===role; }
    function guard(role) { if (!allowed(role)) { showToast('Bạn không có quyền thực hiện thao tác này.', 'error'); return false; } return true; }
    function statusOn(st,day=dateVN()){
      let status=st?.status;for(const e of st?.statusHistory||[]){if(e.date>day)break;status=e.status;}return status;
    }
    function activeInMonth(st,m){
      const [y,mo]=m.split('-').map(Number),n=new Date(Date.UTC(y,mo,0)).getUTCDate();
      for(let i=1;i<=n;i++){const day=m+'-'+String(i).padStart(2,'0');if((!st.enrollmentDate||day>=st.enrollmentDate)&&statusOn(st,day)==='Đang học')return true;}
      return false;
    }
    function attendanceClubAllowed(st){return !!st&&(allowed('admin')||(allowed('coach')&&currentSession.clubs?.includes(st.clb)));}
    function canAttend(st,day=dateVN()){return attendanceClubAllowed(st)&&(!st.enrollmentDate||st.enrollmentDate<=day)&&statusOn(st,day)==='Đang học';}
    function attendanceMonthStudent(st,m){return attendanceClubAllowed(st)&&(activeInMonth(st,m)||!!Object.keys(appData.attendance[m]?.[st.id]||{}).length);}
    function statusColor(st){const status=statusOn(st);return status==='Đang học'?'bg-emerald-100 text-emerald-700':status==='Tạm nghỉ'?'bg-amber-100 text-amber-800':'bg-rose-100 text-rose-700';}
    function statusNote(st){
      const event=(st.statusHistory||[]).find(e=>e.date>dateVN());
      return event?'<span class="block text-[10px] text-slate-500 mt-1">'+esc(event.status)+' từ '+esc(event.date.split('-').reverse().join('/'))+'</span>':'';
    }
    // The tuition period is a month: include the entire enrollment month,
    // exclude earlier months, and retain legacy pupils with no known start date.
    function tuitionEnrolled(st,m){return !!st&&(!st.enrollmentDate||st.enrollmentDate.slice(0,7)<=m);}
    function tuitionActiveInMonth(st,m){
      if(!tuitionEnrolled(st,m))return false;
      const [y,mo]=m.split('-').map(Number),n=new Date(Date.UTC(y,mo,0)).getUTCDate();
      const first=st.enrollmentDate?.slice(0,7)===m?Number(st.enrollmentDate.slice(8,10)):1;
      for(let i=first;i<=n;i++)if(statusOn(st,m+'-'+String(i).padStart(2,'0'))==='Đang học')return true;
      return false;
    }
    function priorEnrollmentPayments(m,club='all'){
      return appData.students.filter(s=>!tuitionEnrolled(s,m)&&(club==='all'||(s.clb||'').trim()===club)&&appData.tuition[m]?.[s.id]?.paid).map(s=>({s,rec:appData.tuition[m][s.id]}));
    }
    function feeInfo(st,m) {
      const rec=appData.tuition[m]?.[st.id] || {};
      const baseFee=money(rec.baseFee, money(st.baseFee,300000)), discount=Math.min(baseFee,money(rec.discount,money(st.discount)));
      const absRate=getStudentAbsenceRate(st.id,m);
      const notEnrolled=!tuitionEnrolled(st,m);
      const isExempt=notEnrolled||!rec.paid&&(!tuitionActiveInMonth(st,m)||absRate>=80&&(!v8.enabled||m<currentMonthVN())||baseFee-discount===0);
      return {rec,baseFee,discount,absRate,isExempt,notEnrolled,mustPay:isExempt?0:money(rec.paid?rec.amount:null,baseFee-discount)};
    }
    function csvCell(v) { let x=String(v??''); if (/^\s*[=+@-]/.test(x)||/^[\t\r\n]/.test(x)) x="'"+x; return '"'+x.replace(/"/g,'""')+'"'; }
    // Native XLSX writer for all tabular exports. Valid Office Open XML with a
    // ZIP container; no external CDN or Vercel file route is required.
    const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    function xlsxText(value){
      return String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uFFFE\uFFFF]/g,'')
        .replace(/_x[0-9a-fA-F]{4}_/g,m=>'_x005F_'+m.slice(1))
        .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;').replace(/\r/g,'&#13;');
    }
    function xlsxColumn(n){
      let s='';for(n++;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;
    }
    function xlsxDateSerial(value){
      if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
      const ts=Date.parse(value+'T00:00:00Z');if(!Number.isFinite(ts)||new Date(ts).toISOString().slice(0,10)!==value||value<'1900-03-01')return null;
      return (ts-Date.UTC(1899,11,30))/86400000;
    }
    function xlsxZip(parts){
      // ZIP method 0 (stored). Keep the download synchronous for Safari.
      const enc=new TextEncoder(),table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):c>>>1;return c>>>0;});
      const crc=bytes=>{let c=0xffffffff;for(const b of bytes)c=(c>>>8)^table[(c^b)&255];return (c^0xffffffff)>>>0;};
      const locals=[],centrals=[];let offset=0,centralSize=0;
      const mk=(n)=>{const b=new Uint8Array(n),v=new DataView(b.buffer);return {b,u16:(p,x)=>v.setUint16(p,x,true),u32:(p,x)=>v.setUint32(p,x,true)};};
      for(const [path,xml] of Object.entries(parts)){
        const name=enc.encode(path),data=enc.encode(xml),size=data.length,checksum=crc(data);
        const a=mk(30);a.u32(0,0x04034b50);a.u16(4,20);a.u16(6,0x800);a.u16(12,33);a.u32(14,checksum);a.u32(18,size);a.u32(22,size);a.u16(26,name.length);
        locals.push(a.b,name,data);
        const b=mk(46);b.u32(0,0x02014b50);b.u16(4,20);b.u16(6,20);b.u16(8,0x800);b.u16(14,33);b.u32(16,checksum);b.u32(20,size);b.u32(24,size);b.u16(28,name.length);b.u32(42,offset);
        centrals.push(b.b,name);centralSize+=46+name.length;offset+=30+name.length+size;
      }
      if(offset+centralSize>128*1024*1024)throw Error('Bảng quá lớn. Hãy thu hẹp phạm vi dữ liệu trước khi xuất.');
      const e=mk(22),count=Object.keys(parts).length;e.u32(0,0x06054b50);e.u16(8,count);e.u16(10,count);e.u32(12,centralSize);e.u32(16,offset);
      return new Blob([...locals,...centrals,e.b],{type:XLSX_MIME});
    }
    function makeTableXlsx(rows,{sheetName='Dữ liệu',widths=[],dateCols=[],moneyCols=[],percentCols=[],centerCols=[],textCols=[],freezeCols=0,returnParts=false,templateMode=false}={}){
      if(!Array.isArray(rows)||!rows.length||!Array.isArray(rows[0])||!rows[0].length)throw Error('Không có tiêu đề để xuất.');
      const count=rows[0].length;if(count>256||rows.length>100001)throw Error('Bảng quá lớn. Hãy thu hẹp phạm vi dữ liệu.');
      const sets=[dateCols,moneyCols,percentCols,centerCols,textCols].map(a=>new Set(a));
      const [dates,moneyValues,percents,centered,forcedText]=sets;
      const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pack='http://schemas.openxmlformats.org/package/2006/relationships',ct='http://schemas.openxmlformats.org/package/2006/content-types';
      const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
      const last=xlsxColumn(count-1),end=last+rows.length,cols=Array.from({length:count},(_,i)=>{
        const width=widths[i]||Math.max(12,Math.min(38,String(rows[0][i]??'').length+4));
        return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+width+'" customWidth="1"/>';
      }).join('');
      // 0 default, 1 navy header, 2 text, 3 money/integer, 4 percent,
      // 5 true Excel date, 6 centered text. Inline strings never execute formulas.
      const sheetRows=rows.map((row,ri)=>{
        if(!Array.isArray(row)||row.length!==count)throw Error('Dòng '+(ri+1)+' không khớp số cột.');
        const cells=row.map((value,ci)=>{
          const addr=xlsxColumn(ci)+(ri+1);
          const inline=(v,style)=>'<c r="'+addr+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xlsxText(v)+'</t></is></c>';
          const number=(v,style)=>'<c r="'+addr+'" s="'+style+'"><v>'+v+'</v></c>';
          if(ri===0)return inline(value,1);
          if(value===undefined||value===null||value==='')return templateMode?'<c r="'+addr+'" s="'+(forcedText.has(ci)?2:dates.has(ci)?5:moneyValues.has(ci)?3:0)+'"/>':'';
          if(forcedText.has(ci))return inline(value,2);
          if(dates.has(ci)){const serial=xlsxDateSerial(value);return serial===null?inline(value,2):number(serial,5);}
          if(typeof value==='number'&&Number.isFinite(value)){
            if(percents.has(ci))return number(value/100,4);
            return number(value,moneyValues.has(ci)?3:0);
          }
          return inline(value,centered.has(ci)?6:2);
        }).join('');
        return '<row r="'+(ri+1)+'"'+(ri===0?' ht="29" customHeight="1"':'')+'>'+cells+'</row>';
      }).join('');
      const frozen=Math.min(Math.max(0,freezeCols|0),count-1),pane=frozen?' xSplit="'+frozen+'"':'',top=xlsxColumn(frozen)+'2',active=frozen?'bottomRight':'bottomLeft';
      const sheet=decl+'<worksheet xmlns="'+ns+'" xmlns:r="'+rel+'"><dimension ref="A1:'+end+'"/><sheetViews><sheetView workbookViewId="0" showGridLines="1"><pane'+pane+' ySplit="1" topLeftCell="'+top+'" activePane="'+active+'" state="frozen"/><selection pane="'+active+'" activeCell="'+top+'" sqref="'+top+'"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>'+cols+'</cols><sheetData>'+sheetRows+'</sheetData><autoFilter ref="A1:'+end+'"/></worksheet>';
      const styles=decl+'<styleSheet xmlns="'+ns+'"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><color rgb="FF172B4D"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C2E52"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFFFFFFF"/></left><right style="thin"><color rgb="FFFFFFFF"/></right><top style="thin"><color rgb="FFFFFFFF"/></top><bottom style="thin"><color rgb="FFFFFFFF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
      const safeName=String(sheetName).replace(/[\\/?*\[\]:]/g,' ').slice(0,31)||'Dữ liệu';
      const parts={
        '[Content_Types].xml':decl+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
        '_rels/.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml':decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><workbookPr date1904="0"/><bookViews><workbookView/></bookViews><sheets><sheet name="'+xlsxText(safeName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
        'xl/styles.xml':styles,'xl/worksheets/sheet1.xml':sheet
      };
      return returnParts?parts:xlsxZip(parts);
    }
    function downloadExcelTable(name,rows,options){
      let url,anchor;
      try {
        const blob=makeTableXlsx(rows,options);
        url=URL.createObjectURL(blob);anchor=document.createElement('a');anchor.href=url;anchor.download=name.endsWith('.xlsx')?name:name+'.xlsx';anchor.style.display='none';
        document.body.appendChild(anchor);anchor.click();showToast('Đã tạo file Excel. Kiểm tra thư mục Tải về.');
      }catch(err){showToast('Không xuất được Excel: '+err.message,'error');}
      finally{if(anchor)anchor.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);}
    }
    function parseCSV(str) {
      const rows=[];let row=[],cell='',quoted=false;str=String(str).replace(/^\uFEFF/,'');
      for(let i=0;i<str.length;i++){const c=str[i];if(quoted){if(c==='"'&&str[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"'&&cell==='')quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\r'||c==='\n'){if(c==='\r'&&str[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
      if(quoted)throw Error('Dấu ngoặc kép CSV chưa đóng.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
    }
    function validBackup(d) {return !!d&&Array.isArray(d.students)&&Array.isArray(d.ledger)&&d.attendance&&d.tuition&&d.bankInfo;}

    async function api(action,params={}) {
      if(rolePreview){
        const operation=action==='me'?'refresh':action;
        if(!['refresh','theory_list','theory_download','v9_status','v9_list'].includes(operation))throw Error('Đang xem trước giao diện. Không thể thay đổi dữ liệu.');
        return requestApi('admin_preview',{...params,role:rolePreview.role,target:rolePreview.target,operation});
      }
      return requestApi(action,params);
    }
    async function requestApi(action,params={}) {
      const res=await fetch('/api/vovinam',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...params,action}),cache:'no-store'});
      const body=await res.json().catch(()=>({error:'API không phản hồi đúng. Kiểm tra triển khai máy chủ Vercel.'}));
      if(!res.ok){const e=new Error((body.error||'Không thực hiện được.').replace(/học sinh/gi,m=>m[0]===m[0].toUpperCase()?'Môn sinh':'môn sinh'));e.status=res.status;throw e;}return body;
    }
    function acceptSnapshot(result){
      currentSession=result.session;
      v8=result.v8||{enabled:false,lockedMonths:[],reservedCodes:[]};
      if(rolePreview&&result.preview)rolePreview=result.preview;
      revision=result.revision;appData={...emptyData(),...(result.data||{})};lastConfirmed=structuredClone(appData);
      document.getElementById('saveState').textContent='Đã đồng bộ';
    }
    function setBusy(on){
      busy=on;['mainApp','studentModal','receiptModal'].forEach(id=>{document.getElementById(id).inert=on;});
      document.getElementById('saveState').textContent=on?'Đang xử lý…':rolePreview?'Chỉ xem':'Đã đồng bộ';
    }
    function refreshVisible(){
      if(!currentSession)return;
      if(isFamilyPortal()){renderStudentPortalCard();return;}
      const active=document.querySelector('.nav-tab-btn[aria-current="page"]')?.dataset.tab|| (currentSession.role==='coach'?'attendance':'dashboard');switchMainTab(active);
    }
    async function refreshData(){
      if(busy)return;setBusy(true);
      try{acceptSnapshot(await api('me'));refreshVisible();syncRolePreviewUI();showToast('Đã tải dữ liệu mới nhất.');}catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{setBusy(false);}
    }
    function lockPasswordScreen(){
      document.getElementById('loginScreen').classList.add('hidden');document.getElementById('mainApp').classList.add('hidden');
      openChangeStudentPwdModal();document.getElementById('studentPwdError').textContent='Bạn cần đặt mật khẩu mới trước khi sử dụng.';document.getElementById('studentPwdError').classList.remove('hidden');
    }
    function showSession(result){acceptSnapshot(result);renderLogos();if(currentSession.mustChange)lockPasswordScreen();else enterApp();}
    function clearLocalSession(){
      v9Clear();
      rolePreview=null;document.getElementById('adminPreviewDialog')?.close?.();syncRolePreviewUI();
      clearStudentResetDialog();clearStudentUpdateDialog();
      resetAttendanceQueue();setBulkDays('student',[]);attendanceStatsMonth='';document.getElementById('priorEnrollmentPayments')?.remove?.();
      document.getElementById('leaveDialog')?.close();
      const dateDialog=document.getElementById('tuitionDateDialog');if(dateDialog?.open)dateDialog.close();tuitionDateEdit=null;
      const coachDialog=document.getElementById('coachPayDialog');if(coachDialog?.open)coachDialog.close();coachPayDraft=null;resetCoachPayBulk();document.getElementById('coachPayrollSection')?.remove?.();
      theoryRequest++;theoryAdminFiles=[];theoryUploadBelts=[];theoryEditBelts=[];theoryEditingFile=null;document.getElementById('theoryEditForm')?.reset();if(document.getElementById('theoryEditDialog')?.open)document.getElementById('theoryEditDialog').close();document.getElementById('theoryUploadForm')?.reset();syncTheoryFileSelection();for(const id of ['theoryAdminList','theorySpace','theoryUploadProgress','theoryBeltOptions','theoryBeltChoices','theoryEditBeltChoices','theoryBeltCount','theoryEditBeltCount']){const el=document.getElementById(id);if(el)el.textContent='';}
      logoReadVersion++;v8={enabled:false,lockedMonths:[],reservedCodes:[]};document.getElementById('v8Dialog')?.remove?.();currentSession=null;appData=emptyData();lastConfirmed=emptyData();revision=0;portalChildId='';parentEditingPhone='';candidatePhone='';
      selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();
      currentReceiptCtx=null;
      v7CloseMenu();v7AttendanceMode='';v7AttendanceDay='';
      ['v7TodayCards','v7TodayDate','studentsTableBody','studentsGridWrap','attendanceTableBody','attendanceHeadRow','tuitionTableBody','ledgerTableBody','kpiCards','dashboardClubs','tuitionKpiCards','clbProgressWrap','gearProfitCards','studentPortalCard','receiptContent','coachListWrap','adminListWrap','parentListWrap','parentCandidates','parentChildPicker'].forEach(id=>{const el=document.getElementById(id);if(el)el.replaceChildren();});
      document.querySelectorAll('#studentModal input,#tab-settings input:not([type=file]),#tab-tuition input[type=text],#tab-ledger input[type=text]').forEach(el=>{if(['text','password','email','tel','date','hidden'].includes(el.type))el.value='';});
      resetParentForm();
      if(beltChartInstance){beltChartInstance.destroy();beltChartInstance=null;}if(clbChartInstance){clbChartInstance.destroy();clbChartInstance=null;}
      renderLogos();
      ['mainApp','studentModal','receiptModal','studentPwdModal','staffResetModal'].forEach(id=>document.getElementById(id).classList.add('hidden'));
      document.getElementById('loginScreen').classList.remove('hidden');switchLoginTab(readRememberedLogin()?.role||loginMode);['loginPassInput','stuPasswordInput','adminPassInput','coachPassInput','staffResetPwd','oldStuPwd','newStuPwd','confirmStuPwd'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    }

    async function saveAppData() {
      if(!currentSession||busy||rolePreview)return false;
      let failed=false;setBusy(true);
      try{
        const result=await api('save',{revision,data:appData});acceptSnapshot(result);return true;
      }catch(e){
        failed=true;appData=structuredClone(lastConfirmed);
        if(e.status===409){try{acceptSnapshot(await api('me'));}catch{}}
        if(e.status===401)clearLocalSession();else refreshVisible();
        showToast(e.message+' Thay đổi chưa được lưu.','error');
        return false;
      }finally{setBusy(false);if(failed)document.getElementById('saveState').textContent='Thao tác chưa được lưu';}
    }

    function normalizeVN(str) {
      return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();
    }

    function validPassword(p){return typeof p==="string"&&p.length>=8&&p.length<=128;}

    function studentHasAccount(id){return appData.studentAccounts.some(x=>x.studentId===id);}

    function formatVND(num) {
      return `${Number(num || 0).toLocaleString('vi-VN')} đ`;
    }

    function getCurrentMonth() {
      const picker = document.getElementById('globalMonthPicker');
      if (picker && picker.value) return picker.value;
      return currentMonthVN();
    }

    function formatMonthDisplay(monthStr) {
      const parts = String(monthStr || '').split('-');
      if (parts.length !== 2) return String(monthStr || '');
      return `${parts[1]}-${parts[0]}`;
    }

    function getZaloUrl(val) {
      const x=String(val||'').trim();
      if(/^\d{9,12}$/.test(x)) return 'https://zalo.me/'+x;
      try {const u=new URL(x.startsWith('zalo.me/')?'https://'+x:x);return u.protocol==='https:'&&['zalo.me','www.zalo.me'].includes(u.hostname)&&!u.username&&!u.password ? u.href:'';}catch{return '';}
    }

    function getZaloLabel(val) {
      const raw = String(val || '').trim();
      if (!raw) return '';
      if (/^https?:\/\//i.test(raw) || /^zalo\.me\//i.test(raw)) return raw.replace(/^https?:\/\//i, '');
      return raw;
    }

    function showToast(msg, type = 'success') {
      const c = document.getElementById('toastContainer');
      const el = document.createElement('div');
      const cls = type === 'error' ? 'bg-red-600 text-white' : type === 'warning' ? 'bg-amber-500 text-vvnBlue' : 'bg-vvnBlue text-vvnYellow border border-vvnYellow';
      el.className = `px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold ${cls}`;
      el.textContent = msg;
      c.appendChild(el);
      setTimeout(() => el.remove(), 3200);
    }

    function copyText(text, label = 'Nội dung') {
      if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(()=>showToast('Đã sao chép '+label+'!')).catch(()=>fallbackCopy(text,label));return;}
      fallbackCopy(text,label);
    }
    function fallbackCopy(text,label){
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        if(!document.execCommand('copy'))throw Error('copy');
        showToast(`Đã sao chép ${label}!`, 'success');
      } catch {
        showToast('Không thể sao chép tự động.', 'warning');
      }
      ta.remove();
    }

    function applyTheme(dark) {
      document.documentElement.classList.toggle('dark', dark);
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    }

    function toggleDarkMode() {
      applyTheme(!document.documentElement.classList.contains('dark'));
      if(allowed('admin')&&!document.getElementById('tab-dashboard').classList.contains('hidden'))renderDashboard();
    }

    function renderLogos() {
      const scale = Math.min(200,Math.max(50,money(appData.logoScale,100)))/100;
      const html = appData.logo
        ? `<img src="${safeImage(appData.logo)}" alt="Logo Vovinam" class="w-full h-full object-cover" style="transform:scale(${scale})" />`
        : `<span class="text-vvnBlue font-black text-xs">VVN</span>`;
      ['loginLogoWrap', 'headerLogoWrap', 'settingsLogoPreview'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
      });
      const remove=document.getElementById('removeClubLogoBtn');if(remove){remove.disabled=!appData.logo;remove.style.opacity=appData.logo?'1':'0.45';}
    
    }

    // ==========================================
    // AUTHENTICATION & NAVIGATION
    // ==========================================
    function configurePasswordMinimumUI(){
      // Adjust existing HTML controls without replacing customized HTML, logo or metadata.
      for(const id of ['setupPassword','adminPassInput','coachPassInput','stuPasswordInput','staffResetPwd','newStuPwd','confirmStuPwd','parentPasswordInput']){
        const field=document.getElementById(id);if(!field)continue;
        field.minLength=8;field.maxLength=128;
        if(field.placeholder)field.placeholder=field.placeholder.replace(/12\s+ký tự/gi,'8 ký tự');
        const label=field.parentElement?.querySelector('label');
        if(label)for(const node of label.childNodes)if(node.nodeType===3)node.textContent=node.textContent.replace(/12\s+ký tự/gi,'8 ký tự');
      }
    }
    function configureLoginFamilyUI(){
      const studentTab=document.getElementById('loginTabStudent'),group=studentTab?.parentElement;
      if(group){
        group.classList.remove('grid-cols-2','sm:grid-cols-4');group.classList.add('grid-cols-3');
        document.getElementById('loginTabParent')?.remove();
        studentTab.textContent='Môn sinh / Phụ huynh';studentTab.onclick=()=>switchLoginTab('family');
        const coach=document.getElementById('loginTabCoach');if(coach){coach.textContent='HLV';coach.title='Huấn luyện viên';}
      }
      const userInput=document.getElementById('loginUserInput');
      if(userInput&&!document.getElementById('familyLoginTypeWrap')){
        const chooser=document.createElement('div');chooser.id='familyLoginTypeWrap';chooser.className='hidden';
        chooser.innerHTML='<label for="familyLoginType" class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Loại tài khoản</label><select id="familyLoginType" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"><option value="family">Tự nhận diện</option><option value="student">Môn sinh</option><option value="parent">Phụ huynh</option></select>';
        userInput.parentElement.after(chooser);
      }
      const password=document.getElementById('loginPassInput');
      if(password&&!document.getElementById('loginShowPass')){
        const toggles=document.createElement('div');toggles.className='flex flex-wrap justify-between gap-2 text-xs text-slate-600 dark:text-slate-300';
        toggles.innerHTML='<label class="flex items-center gap-1.5"><input type="checkbox" id="loginShowPass" class="w-4 h-4"> Hiện mật khẩu</label><label class="flex items-center gap-1.5"><input type="checkbox" id="loginRememberUser" class="w-4 h-4"> Ghi nhớ tài khoản</label>';
        password.parentElement.after(toggles);
        const show=document.getElementById('loginShowPass'),remember=document.getElementById('loginRememberUser');
        show.onchange=()=>{password.type=show.checked?'text':'password';};
        remember.onchange=()=>{if(!remember.checked)rememberLogin('','',false);};
      }
      const portal=document.getElementById('studentPortalSection');
      if(portal&&!document.getElementById('parentChildSelector')){
        const selector=document.createElement('div');selector.id='parentChildSelector';selector.className='hidden bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 mb-4';
        selector.innerHTML='<label for="parentChildPicker" class="block text-sm font-bold mb-2">Chọn môn sinh cần theo dõi</label><select id="parentChildPicker" class="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></select>';
        portal.prepend(selector);
        document.getElementById('parentChildPicker').onchange=e=>{portalChildId=e.target.value;renderStudentPortalCard();};
      }
      for(const [id,ac] of [['oldStuPwd','current-password'],['newStuPwd','new-password'],['confirmStuPwd','new-password']]){
        const el=document.getElementById(id);if(el)el.autocomplete=ac;
      }
      configureParentSettingsUI();
    }
    function switchLoginTab(mode) {
      if(['student','parent'].includes(mode))mode='family';
      if(loginInFlight||!['admin','coach','family'].includes(mode))return;
      loginMode = mode;
      const family=mode==='family',familyWrap=document.getElementById('familyLoginTypeWrap'),familyChoice=document.getElementById('familyLoginType');
      if(familyWrap)familyWrap.classList.toggle('hidden',!family);
      if(familyChoice)familyChoice.value='family';
      const tabs = {
        admin: document.getElementById('loginTabAdmin'),
        coach: document.getElementById('loginTabCoach'),
        family: document.getElementById('loginTabStudent')
      };
      Object.entries(tabs).forEach(([k, el]) => {
        if (!el) return;
        el.setAttribute('aria-pressed',String(k===mode));
        el.className = k === mode
          ? 'py-2 rounded-lg text-xs font-bold bg-vvnBlueLight text-white shadow'
          : 'py-2 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200';
      });
      const userLabel = document.getElementById('loginUserLabel');
      const userInput = document.getElementById('loginUserInput');
      const passLabel = document.getElementById('loginPassLabel');
      const hintBox = document.getElementById('loginHintBox');
      document.getElementById('loginError')?.classList.add('hidden');

      userLabel.textContent=family?'Mã môn sinh hoặc số điện thoại':mode==='coach'?'Email / tài khoản HLV':'Tài khoản quản trị';
      userInput.placeholder=family?'Nhập mã môn sinh hoặc SĐT':mode==='coach'?'Nhập email / tài khoản':'Nhập tài khoản';
      userInput.inputMode='text';
      const remembered=readRememberedLogin(),rememberMatches=family?['student','parent'].includes(remembered?.role):remembered?.role===mode;
      userInput.value=rememberMatches?remembered.username:'';
      const remember=document.getElementById('loginRememberUser'),show=document.getElementById('loginShowPass'),pw=document.getElementById('loginPassInput');
      if(remember)remember.checked=rememberMatches;
      if(show)show.checked=false;
      if(pw){pw.type='password';pw.value='';}
      passLabel.textContent='Mật khẩu';
      hintBox.textContent=family?'Môn sinh: mã hoặc SĐT cá nhân. Phụ huynh: SĐT đã được cấp tài khoản. Nếu dùng chung SĐT, có thể chọn loại tài khoản.':'Đăng nhập bằng tài khoản do quản trị viên cấp. Dữ liệu được lưu trên máy chủ.';
    }

    async function handleLogin(e) {
      e.preventDefault();if(loginInFlight)return;loginInFlight=true;const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;
      try{
        const username=document.getElementById('loginUserInput').value.trim(),password=document.getElementById('loginPassInput').value,choice=document.getElementById('familyLoginType')?.value,role=loginMode==='family'&&['student','parent'].includes(choice)?choice:loginMode,remember=!!document.getElementById('loginRememberUser')?.checked;
        const result=await api('login',{username,password,role});
        rememberLogin(result.session.role,username,remember);
        portalChildId='';showSession(result);
        document.getElementById('loginPassInput').value='';
      }catch(err){const el=document.getElementById('loginError');el.textContent=err.message;el.classList.remove('hidden');}
      finally{btn.disabled=false;loginInFlight=false;}
    }

    function enterApp() {
      if (!currentSession) return;
      v9Clear();
      document.getElementById('loginScreen')?.classList.add('hidden');
      document.getElementById('mainApp')?.classList.remove('hidden');
      document.getElementById('headerUserName').textContent = currentSession.name || '';
      const roleLabels = { admin: 'Admin', coach: 'HLV', student: 'Môn sinh',parent:'Phụ huynh' };
      document.getElementById('headerRoleBadge').textContent = roleLabels[currentSession.role] || '';

      const nav = document.getElementById('mainNav');
      const portal = document.getElementById('studentPortalSection');
      // Reuse existing responsive read-only portal styling; authorization always uses currentSession.role.
      document.getElementById('mainApp').dataset.role=isFamilyPortal()?'student':currentSession.role;
      if (isFamilyPortal()) {
        document.getElementById('pageTitle').textContent=allowed('parent')?'Theo dõi môn sinh':'Hồ sơ môn sinh';
        nav?.classList.add('hidden');
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
        portal?.classList.remove('hidden');
        renderStudentPortalCard();
      } else if (currentSession.role === 'coach') {
        portal?.classList.add('hidden');
        nav?.classList.remove('hidden');
        document.querySelectorAll('.nav-tab-btn').forEach(btn => {
          btn.classList.toggle('hidden', btn.dataset.tab !== 'attendance');
        });
        switchMainTab('attendance');
      } else {
        portal?.classList.add('hidden');
        nav?.classList.remove('hidden');
        document.querySelectorAll('.nav-tab-btn').forEach(btn => btn.classList.remove('hidden'));
        switchMainTab('dashboard');
      }
      v7CloseMenu();syncRolePreviewUI();try{v9InstallUI();}catch(e){console.error('Vovinam: không thể khởi tạo V9.',e);}
      if (window.lucide) lucide.createIcons();
    }

    async function logout() {
      if(busy)return;
      if(rolePreview){await exitRolePreview();return;}
      try{await api('logout');clearLocalSession();}catch(err){showToast('Chưa thể đăng xuất khỏi máy chủ. '+err.message,'error');}
    }

    // Private study material library. The server checks current belt at every download.
    const THEORY_CHUNK_SIZE=1048576,THEORY_MAX_SIZE=10*THEORY_CHUNK_SIZE;
    let theoryAdminFiles=[],theoryRequest=0,theoryUploadTask=null,theoryUploadBelts=[],theoryEditBelts=[],theoryEditingFile=null;
    function theoryUIKey(v){return String(v||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');}
    function theorySize(n){return n===0?'0 KB':n>=1048576?(n/1048576).toLocaleString('vi-VN',{maximumFractionDigits:1})+' MB':Math.max(1,Math.ceil(n/1024))+' KB';}
    function configureTheoryUI(){
      if(document.getElementById('tab-theory'))return;
      const settings=document.querySelector('.nav-tab-btn[data-tab="settings"]'),panel=document.getElementById('tab-settings');
      if(!settings||!panel)return;
      const btn=document.createElement('button');btn.type='button';btn.dataset.tab='theory';
      btn.className='nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-blue-100 hover:text-white';
      btn.innerHTML='<i data-lucide="book-open" class="w-4 h-4"></i> Lý thuyết';btn.onclick=()=>switchMainTab('theory');settings.before(btn);
      const section=document.createElement('section');section.id='tab-theory';section.className='tab-panel hidden space-y-5 tab-animate';
      section.innerHTML=`
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <h3 class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow mb-4">Đăng tài liệu lý thuyết</h3>
          <form id="theoryUploadForm" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label for="theoryTitle" class="block text-sm font-bold mb-1">Tên tài liệu</label><input id="theoryTitle" required maxlength="160" placeholder="VD: Lý thuyết ôn thi Lam đai" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></div>
              <div>${theoryBeltChoicesMarkup('theory')}<datalist id="theoryBeltOptions"></datalist></div>
            </div>
            <div><label for="theoryFile" class="block text-sm font-bold mb-1">Chọn tệp</label><div class="flex flex-col sm:flex-row sm:items-center gap-2"><input type="file" required id="theoryFile" accept=".pdf,.docx,.pptx,.xlsx" class="w-full min-w-0 flex-1 text-sm"><button type="button" id="theoryRemoveSelected" class="hidden self-start shrink-0 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 px-3 py-2 font-bold text-xs hover:bg-rose-100" disabled>Xóa tệp đã chọn</button></div><p class="text-xs text-slate-500 mt-1">PDF, DOCX, PPTX, XLSX · tối đa 10 MB/tệp</p></div>
            <div class="flex flex-wrap items-center gap-3"><button id="theoryUploadBtn" type="submit" class="px-4 py-2.5 rounded-xl bg-vvnBlue text-vvnYellow font-extrabold text-sm">Đăng tài liệu</button><p id="theoryUploadProgress" role="status" aria-live="polite" class="text-xs text-slate-500"></p></div>
          </form>
        </div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div class="flex flex-wrap gap-3 justify-between items-center mb-4"><h3 class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Kho tài liệu</h3><div class="flex flex-wrap items-center gap-2"><select id="theoryFilterBelt" aria-label="Lọc cấp đai" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"><option value="">Tất cả cấp đai</option></select><button type="button" id="theoryRefresh" class="rounded-xl bg-slate-100 dark:bg-slate-700 px-3 py-2 font-bold text-sm">Tải lại</button></div></div>
          <div id="theorySpace" class="text-xs text-slate-500 mb-3"></div><div id="theoryAdminList" class="space-y-2" aria-live="polite"></div>
        </div>`;
      panel.before(section);
      section.querySelector('#theoryUploadForm').onsubmit=uploadTheoryFile;
      section.querySelector('#theoryFile').onchange=()=>{syncTheoryFileSelection();document.getElementById('theoryUploadProgress').textContent='';};
      section.querySelector('#theoryRemoveSelected').onclick=removeSelectedTheoryFile;
      configureTheoryUploadDialog();configureTheoryEditDialog();bindTheoryBeltChoices('theory');syncTheoryFileSelection();
      section.querySelector('#theoryFilterBelt').onchange=renderTheoryAdminList;
      section.querySelector('#theoryRefresh').onclick=loadTheoryAdmin;
      section.querySelector('#theoryAdminList').addEventListener('click',event=>{
        const button=event.target.closest('button[data-theory-action]');if(!button)return;
        const file=theoryAdminFiles.find(x=>x.id===button.dataset.theoryId);if(!file)return;
        if(button.dataset.theoryAction==='download')downloadTheoryFile(file,'',button);
        if(button.dataset.theoryAction==='delete')deleteTheoryFile(file);
        if(button.dataset.theoryAction==='edit')editTheoryFile(file);
      });
    }
    function syncTheoryFileSelection(){
      const input=document.getElementById('theoryFile'),button=document.getElementById('theoryRemoveSelected');if(!input||!button)return;
      const hasFile=!!input.files?.length;button.classList.toggle('hidden',!hasFile);button.disabled=!hasFile||!!theoryUploadTask;
    }
    function clearSelectedTheoryFile(){
      const input=document.getElementById('theoryFile');if(input)input.value='';syncTheoryFileSelection();
    }
    function removeSelectedTheoryFile(){
      if(!guard('admin')||busy||theoryUploadTask)return;
      if(!document.getElementById('theoryFile')?.files?.length)return;
      clearSelectedTheoryFile();
      document.getElementById('theoryUploadProgress').textContent='Đã bỏ tệp đã chọn. Bạn có thể chọn tệp khác.';
    }
    function configureTheoryUploadDialog(){
      if(document.getElementById('theoryUploadDialog'))return;
      // Keep the dialog outside mainApp so setBusy cannot make its cancel button inert.
      const dialog=document.createElement('dialog');dialog.id='theoryUploadDialog';
      dialog.className='rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xl p-5';
      dialog.style.cssText='width:min(92vw,28rem);max-height:90vh;margin:auto;';
      dialog.setAttribute('aria-labelledby','theoryUploadDialogTitle');
      dialog.innerHTML=`<h3 id="theoryUploadDialogTitle" class="font-extrabold text-vvnBlue dark:text-vvnYellow text-lg mb-2">Đăng tài liệu lý thuyết</h3>
        <p id="theoryUploadDialogFile" class="text-sm font-bold break-all mb-3"></p>
        <progress id="theoryUploadMeter" max="100" value="0" class="w-full h-3 mb-2" aria-label="Tiến độ tải tài liệu"></progress>
        <p id="theoryUploadDialogStatus" role="status" aria-live="polite" class="text-sm text-slate-600 dark:text-slate-300 mb-4"></p>
        <div class="flex justify-end"><button type="button" id="theoryCancelUpload" class="rounded-xl border border-rose-200 bg-rose-50 text-rose-700 px-4 py-2 font-bold text-sm disabled:opacity-50">Hủy tải lên</button></div>`;
      document.body.appendChild(dialog);
      document.getElementById('theoryCancelUpload').onclick=requestTheoryUploadCancel;
      dialog.addEventListener('cancel',e=>{e.preventDefault();requestTheoryUploadCancel();});
    }
    function theoryUploadStatus(message,percent){
      for(const id of ['theoryUploadProgress','theoryUploadDialogStatus']){const el=document.getElementById(id);if(el)el.textContent=message;}
      const meter=document.getElementById('theoryUploadMeter');if(meter&&percent!==undefined)meter.value=percent;
    }
    function requestTheoryUploadCancel(){
      const task=theoryUploadTask;
      if(!task||task.phase!=='upload'||task.cancelRequested)return;
      task.cancelRequested=true;
      const button=document.getElementById('theoryCancelUpload');if(button)button.disabled=true;
      theoryUploadStatus('Đang hủy và xóa phần tệp đã tải lên…');
    }
    function checkTheoryUpload(task){
      if(task.cancelRequested)throw Error('Đã yêu cầu hủy lượt tải lên.');
      if(theoryUploadTask!==task||currentSession?.id!==task.session||!allowed('admin'))throw Error('Phiên đăng nhập đã thay đổi.');
    }
    function theoryFileBelts(file){return Array.isArray(file.belts)&&file.belts.length?file.belts:[file.belt].filter(Boolean);}
    function distinctTheoryBelts(values){
      const result=new Map();
      for(const value of values){const label=String(value||'').normalize('NFC').trim(),key=theoryUIKey(label);if(key&&!result.has(key))result.set(key,label);}
      return [...result.values()];
    }
    function availableTheoryBelts(){return distinctTheoryBelts([...appData.students.map(s=>s.belt),...theoryAdminFiles.flatMap(theoryFileBelts)]);}
    function selectedTheoryBelts(prefix){return prefix==='theoryEdit'?theoryEditBelts:theoryUploadBelts;}
    function setTheoryBelts(prefix,values){
      const unique=distinctTheoryBelts(values);
      if(unique.length>30||unique.some(v=>v.length>80||/[\x00-\x1f\x7f]/.test(v))){showToast('Chọn tối đa 30 cấp đai, mỗi tên không quá 80 ký tự.','warning');return false;}
      if(prefix==='theoryEdit')theoryEditBelts=unique;else theoryUploadBelts=unique;
      return true;
    }
    function theoryBeltChoicesMarkup(prefix){
      return '<fieldset class="space-y-2"><legend class="font-bold text-sm">Cấp đai áp dụng</legend><p class="text-xs text-slate-500">Tích chọn một hoặc nhiều cấp đai trong hồ sơ môn sinh.</p><div id="'+prefix+'BeltChoices" class="flex flex-wrap gap-2 max-h-44 overflow-auto"></div><p id="'+prefix+'BeltCount" aria-live="polite" class="text-xs font-bold text-vvnBlue dark:text-vvnYellow"></p><div class="flex gap-2"><input id="'+prefix+'Belt" maxlength="80" list="theoryBeltOptions" aria-label="Thêm cấp đai" placeholder="Thêm cấp đai khác" class="min-w-0 flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"><button type="button" id="'+prefix+'AddBelt" class="shrink-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold text-sm">Thêm</button></div></fieldset>';
    }
    function renderTheoryBeltChoices(prefix){
      const choices=document.getElementById(prefix+'BeltChoices'),count=document.getElementById(prefix+'BeltCount');
      if(!choices)return;
      const selected=selectedTheoryBelts(prefix),keys=new Set(selected.map(theoryUIKey));
      const values=distinctTheoryBelts([...availableTheoryBelts(),...selected]).sort((a,b)=>a.localeCompare(b,'vi'));
      choices.innerHTML=values.length?values.map(value=>'<label class="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm cursor-pointer"><input type="checkbox" data-theory-belt value="'+esc(value)+'" '+(keys.has(theoryUIKey(value))?'checked':'')+' class="accent-vvnBlue"> <span>'+esc(value)+'</span></label>').join(''):'<span class="text-xs text-slate-500">Chưa có cấp đai. Nhập tên cấp đai bên dưới.</span>';
      if(count)count.textContent='Đã chọn '+selected.length+' cấp đai';
    }
    function addTheoryBelt(prefix){
      const input=document.getElementById(prefix+'Belt'),value=input?.value.trim();
      if(!value)return true;
      if(!setTheoryBelts(prefix,[...selectedTheoryBelts(prefix),value]))return false;
      input.value='';renderTheoryBeltChoices(prefix);return true;
    }
    function bindTheoryBeltChoices(prefix){
      const choices=document.getElementById(prefix+'BeltChoices'),input=document.getElementById(prefix+'Belt');
      choices.onchange=e=>{
        const checkbox=e.target;if(!checkbox.matches('input[data-theory-belt]'))return;
        const current=selectedTheoryBelts(prefix);
        const next=checkbox.checked?[...current,checkbox.value]:current.filter(v=>theoryUIKey(v)!==theoryUIKey(checkbox.value));
        if(!setTheoryBelts(prefix,next))checkbox.checked=false;
        document.getElementById(prefix+'BeltCount').textContent='Đã chọn '+selectedTheoryBelts(prefix).length+' cấp đai';
      };
      document.getElementById(prefix+'AddBelt').onclick=()=>addTheoryBelt(prefix);
      input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTheoryBelt(prefix);}});
      renderTheoryBeltChoices(prefix);
    }
    function gatherTheoryBelts(prefix){
      const pending=document.getElementById(prefix+'Belt')?.value.trim();
      const values=distinctTheoryBelts([...selectedTheoryBelts(prefix),pending]);
      if(values.length<1||values.length>30||values.some(v=>v.length>80||/[\x00-\x1f\x7f]/.test(v))){showToast('Chọn từ 1 đến 30 cấp đai hợp lệ.','warning');return null;}
      return values;
    }
    function updateTheoryOptions(){
      const values=availableTheoryBelts().sort((a,b)=>a.localeCompare(b,'vi')).map(v=>[theoryUIKey(v),v]);
      const data=document.getElementById('theoryBeltOptions'),sel=document.getElementById('theoryFilterBelt');
      if(data)data.innerHTML=values.map(([,value])=>'<option value="'+esc(value)+'"></option>').join('');
      if(sel){const prev=sel.value;sel.innerHTML='<option value="">Tất cả cấp đai</option>'+values.map(([key,value])=>'<option value="'+esc(key)+'">'+esc(value)+'</option>').join('');if(values.some(([key])=>key===prev))sel.value=prev;}
      renderTheoryBeltChoices('theory');renderTheoryBeltChoices('theoryEdit');
    }
    function theoryRow(file,isAdmin){
      return '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap gap-3 items-center justify-between"><div class="min-w-0 flex-1 break-words"><p class="font-bold text-sm">'+esc(file.title)+'</p><p class="text-xs text-slate-500 mt-1">'+esc(theoryFileBelts(file).join(' · '))+' · '+esc(file.fileType.toUpperCase())+' · '+theorySize(file.size)+'</p><p class="text-xs text-slate-500 break-all">'+esc(file.filename)+'</p></div><div class="flex flex-wrap gap-2"><button type="button" data-theory-action="download" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-blue-50 text-blue-700 px-3 py-2 font-bold text-xs">Tải xuống</button>'+(isAdmin?'<button type="button" data-theory-action="edit" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-slate-100 dark:bg-slate-700 px-3 py-2 font-bold text-xs">Sửa</button><button type="button" data-theory-action="delete" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-rose-50 text-rose-700 px-3 py-2 font-bold text-xs">Xóa tệp</button>':'')+'</div></div>';
    }
    function renderTheoryAdminList(){
      if(!allowed('admin'))return;
      const list=document.getElementById('theoryAdminList'),key=document.getElementById('theoryFilterBelt')?.value||'';
      if(!list)return;
      const files=theoryAdminFiles.filter(f=>!key||theoryFileBelts(f).some(b=>theoryUIKey(b)===key));
      list.innerHTML=files.length?files.map(f=>theoryRow(f,true)).join(''):'<p class="text-sm text-slate-500">Chưa có tài liệu ở cấp đai này.</p>';
      document.getElementById('theorySpace').textContent=theoryAdminFiles.length+' / 200 tài liệu · '+theorySize(theoryAdminFiles.reduce((sum,f)=>sum+f.size,0))+' / 100 MB';
    }
    async function loadTheoryAdmin(){
      if(!allowed('admin'))return;
      const ticket=++theoryRequest,session=currentSession.id,list=document.getElementById('theoryAdminList');
      if(!list)return;
      updateTheoryOptions();list.textContent='Đang tải tài liệu…';
      try{
        const result=await api('theory_list');
        if(ticket!==theoryRequest||currentSession?.id!==session||!allowed('admin'))return;
        theoryAdminFiles=result.files;updateTheoryOptions();renderTheoryAdminList();
      }catch(e){if(ticket===theoryRequest&&currentSession?.id===session){list.textContent=e.message;if(e.status===401)clearLocalSession();}}
    }
    async function loadTheoryPortal(st,box){
      if(!box)return;
      const session=currentSession?.id;
      box.textContent='Đang tải tài liệu…';
      try{
        const {files}=await api('theory_list',{studentId:st.id});
        if(!box.isConnected||currentSession?.id!==session||getPortalStudent()?.id!==st.id)return;
        box.innerHTML=files.length?files.map(f=>theoryRow(f,false)).join(''):'<p class="text-sm text-slate-500">Chưa có tài liệu cho cấp đai này.</p>';
        box.onclick=e=>{const button=e.target.closest('button[data-theory-action="download"]');if(!button)return;const file=files.find(x=>x.id===button.dataset.theoryId);if(file)downloadTheoryFile(file,st.id,button);};
      }catch(e){if(box.isConnected&&currentSession?.id===session){box.textContent=e.message;if(e.status===401)clearLocalSession();}}
    }
    function arrayToTheoryBase64(buffer){
      const bytes=new Uint8Array(buffer),parts=[];for(let i=0;i<bytes.length;i+=16384)parts.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(parts.join(''));
    }
    async function uploadTheoryFile(e){
      e.preventDefault();if(!guard('admin')||busy||theoryUploadTask)return;
      const form=e.currentTarget,file=document.getElementById('theoryFile').files[0];
      const title=document.getElementById('theoryTitle').value.trim(),belts=gatherTheoryBelts('theory');
      if(!belts)return;
      if(!file||!title)return showToast('Nhập tên và chọn tài liệu.','warning');
      if(!/\.(pdf|docx|pptx|xlsx)$/i.test(file.name)||file.size<1||file.size>THEORY_MAX_SIZE)return showToast('Chỉ nhận PDF, DOCX, PPTX, XLSX tối đa 10 MB/tệp.','error');
      if(!confirm('Đăng tài liệu cho môn sinh thuộc '+belts.length+' cấp đai: '+belts.join(', ')+' và phụ huynh đã liên kết?'))return;
      let fileId='',published=false,beginAttempted=false;
      const task={session:currentSession.id,phase:'upload',cancelRequested:false};theoryUploadTask=task;
      const dialog=document.getElementById('theoryUploadDialog'),cancelButton=document.getElementById('theoryCancelUpload');
      setBusy(true);syncTheoryFileSelection();
      try{
        document.getElementById('theoryUploadDialogFile').textContent=file.name;
        cancelButton.disabled=false;theoryUploadStatus('Đang chuẩn bị tải lên…',0);dialog.showModal();
        checkTheoryUpload(task);beginAttempted=true;
        const start=await api('theory_begin',{title,belts,filename:file.name,size:file.size});fileId=start.fileId;
        checkTheoryUpload(task);
        for(let i=0;i<start.parts;i++){
          checkTheoryUpload(task);
          const bytes=await file.slice(i*THEORY_CHUNK_SIZE,(i+1)*THEORY_CHUNK_SIZE).arrayBuffer();
          checkTheoryUpload(task);
          const content=arrayToTheoryBase64(bytes);
          await api('theory_chunk',{fileId,index:i,content});
          checkTheoryUpload(task);
          const percent=Math.round((i+1)/start.parts*100);theoryUploadStatus('Đang tải lên '+percent+'%',percent);
        }
        // Once finish starts, never cancel/delete a possibly published document.
        checkTheoryUpload(task);task.phase='finish';cancelButton.disabled=true;
        theoryUploadStatus('Đang hoàn tất đăng tài liệu…',100);
        await api('theory_finish',{fileId});published=true;form.reset();theoryUploadBelts=[];renderTheoryBeltChoices('theory');syncTheoryFileSelection();
        theoryUploadStatus('Đã đăng tài liệu.',100);showToast('Đã đăng tài liệu theo cấp đai.');
        await loadTheoryAdmin();
      }catch(err){
        task.phase='cleanup';cancelButton.disabled=true;
        let removed=!beginAttempted;
        // A lost finish response may mean publication succeeded: theory_cancel refuses published files.
        if(fileId&&!published&&currentSession?.id===task.session){
          try{await api('theory_cancel',{fileId});removed=true;}catch(cleanupError){if(cleanupError.status===404)removed=true;}
        }
        if(task.cancelRequested){
          clearSelectedTheoryFile();
          if(removed){theoryUploadStatus('Đã hủy tải lên và xóa tệp.',0);showToast('Đã hủy tải lên.');}
          else{theoryUploadStatus('Đã dừng tải lên nhưng chưa xác nhận xóa phần tệp trên máy chủ. Tệp tải dở không hiện cho môn sinh.',0);showToast('Chưa xác nhận xóa trên máy chủ. Vui lòng kiểm tra kết nối.','warning');}
        }else{
          theoryUploadStatus('Không xác nhận được lượt đăng. Tải lại danh sách để kiểm tra.',0);showToast(err.message,'error');
        }
        if(err.status===401)clearLocalSession();
      }finally{
        theoryUploadTask=null;if(dialog.open)dialog.close();setBusy(false);syncTheoryFileSelection();
      }
    }
    async function downloadTheoryFile(file,studentId,button){
      if(busy||!currentSession)return;
      const session=currentSession.id;const valid=()=>currentSession?.id===session&&(allowed('admin')||getPortalStudent()?.id===studentId);
      const original=button?.textContent;let url,anchor;setBusy(true);
      try{
        const chunks=[];
        for(let i=0;i<file.parts;i++){
          if(!valid())throw Error('Đã đổi hồ sơ hoặc phiên đăng nhập.');
          if(button)button.textContent='Tải '+(i+1)+'/'+file.parts;
          const {content}=await api('theory_download',{fileId:file.id,studentId,index:i});
          const raw=atob(content),bytes=new Uint8Array(raw.length);for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j);
          chunks.push(bytes);
        }
        if(!valid()||chunks.reduce((sum,c)=>sum+c.length,0)!==file.size)throw Error('Tài liệu không còn khả dụng hoặc tải chưa đủ.');
        // Download only; never render uploaded active content in the application origin.
        url=URL.createObjectURL(new Blob(chunks,{type:'application/octet-stream'}));anchor=document.createElement('a');anchor.href=url;anchor.download=file.filename;document.body.appendChild(anchor);anchor.click();showToast('Đã tải tài liệu.');
      }catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{anchor?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);if(button)button.textContent=original;setBusy(false);}
    }
    async function deleteTheoryFile(file){
      if(!guard('admin')||busy||!confirm('Xóa vĩnh viễn tệp “'+file.title+'” khỏi kho tài liệu? Môn sinh sẽ không còn tải được. Thao tác không thể hoàn tác.'))return;
      setBusy(true);
      try{
        await api('theory_delete',{fileId:file.id});
        theoryAdminFiles=theoryAdminFiles.filter(item=>item.id!==file.id);
        updateTheoryOptions();renderTheoryAdminList();showToast('Đã xóa tệp khỏi kho tài liệu.');
        await loadTheoryAdmin();
      }catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();else if(e.status===404)await loadTheoryAdmin();}
      finally{setBusy(false);}
    }
    function configureTheoryEditDialog(){
      if(document.getElementById('theoryEditDialog'))return;
      const dialog=document.createElement('dialog');dialog.id='theoryEditDialog';
      dialog.className='rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xl p-5';
      dialog.style.cssText='width:min(94vw,38rem);max-height:90vh;margin:auto;overflow:auto;';
      dialog.setAttribute('aria-labelledby','theoryEditDialogTitle');
      dialog.innerHTML=`<h3 id="theoryEditDialogTitle" class="font-extrabold text-vvnBlue dark:text-vvnYellow text-lg mb-4">Sửa tài liệu lý thuyết</h3>
        <form id="theoryEditForm" class="space-y-4">
          <fieldset id="theoryEditFields" class="space-y-4">
            <div><label for="theoryEditTitle" class="block font-bold text-sm mb-1">Tên tài liệu</label><input id="theoryEditTitle" required maxlength="160" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></div>
            ${theoryBeltChoicesMarkup('theoryEdit')}
            <div class="flex justify-end gap-2"><button type="button" id="theoryEditCancel" class="rounded-xl bg-slate-100 dark:bg-slate-700 px-4 py-2 font-bold text-sm">Hủy</button><button type="submit" class="rounded-xl bg-vvnBlue text-vvnYellow px-4 py-2 font-bold text-sm">Lưu thay đổi</button></div>
          </fieldset>
        </form>`;
      document.body.appendChild(dialog);
      bindTheoryBeltChoices('theoryEdit');
      document.getElementById('theoryEditCancel').onclick=()=>{if(!busy)dialog.close();};
      document.getElementById('theoryEditForm').onsubmit=saveTheoryEdit;
      dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    }
    function editTheoryFile(file){
      if(!guard('admin')||busy)return;
      const dialog=document.getElementById('theoryEditDialog');if(!dialog)return;
      theoryEditingFile=file;theoryEditBelts=distinctTheoryBelts(theoryFileBelts(file));
      document.getElementById('theoryEditTitle').value=file.title;
      document.getElementById('theoryEditBelt').value='';
      renderTheoryBeltChoices('theoryEdit');dialog.showModal();
    }
    async function saveTheoryEdit(e){
      e.preventDefault();if(!guard('admin')||busy||!theoryEditingFile)return;
      const file=theoryEditingFile,title=document.getElementById('theoryEditTitle').value.trim(),belts=gatherTheoryBelts('theoryEdit');
      if(!belts)return;
      if(!title)return showToast('Tên tài liệu không được bỏ trống.','warning');
      const oldKeys=theoryFileBelts(file).map(theoryUIKey).sort(),newKeys=belts.map(theoryUIKey).sort();
      if(JSON.stringify(oldKeys)!==JSON.stringify(newKeys)&&!confirm('Cập nhật quyền xem tài liệu cho '+belts.length+' cấp đai: '+belts.join(', ')+'?'))return;
      const fields=document.getElementById('theoryEditFields'),dialog=document.getElementById('theoryEditDialog');
      fields.disabled=true;setBusy(true);
      try{
        await api('theory_edit',{fileId:file.id,title,belts});
        dialog.close();theoryEditingFile=null;theoryEditBelts=[];showToast('Đã cập nhật tài liệu.');await loadTheoryAdmin();
      }catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{fields.disabled=false;setBusy(false);}
    }

    function switchMainTab(tabId) {
      if(attendanceOwnsBusy&&tabId!=='attendance'){showToast('Hãy lưu điểm danh trước khi chuyển mục.','warning');return;}
      if(tabId!=='students'){selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();}
      if (!currentSession || isFamilyPortal() || (currentSession.role==='coach' && tabId!=='attendance') || !document.getElementById('tab-'+tabId)) return;
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`tab-${tabId}`)?.classList.remove('hidden');
      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        btn.className = active
          ? 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-vvnYellow text-vvnYellow'
          : 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-blue-100 hover:text-white';
      });
      document.querySelectorAll('.nav-tab-btn').forEach(b=>{b.classList.toggle('hidden',currentSession.role==='coach'&&b.dataset.tab!=='attendance');b.setAttribute('aria-current',b.dataset.tab===tabId?'page':'false');});
      document.getElementById('pageTitle').textContent=({dashboard:'Tổng quan',students:'Quản lý môn sinh',attendance:'Điểm danh',tuition:'Học phí',payroll:'HLV & chấm công',ledger:'Thu chi',settings:'Cấu hình hệ thống',theory:'Tài liệu lý thuyết'})[tabId];
      if (tabId === 'dashboard') renderDashboard();
      if (tabId === 'students') renderStudents();
      if (tabId === 'attendance') renderAttendanceTable();
      if (tabId === 'tuition') { renderTuitionTable(); if(!document.getElementById('tab-ledger'))renderLedger(); }
      if (tabId === 'payroll') renderCoachPayroll();
      if (tabId === 'ledger') renderLedger();
      if (tabId === 'settings') renderSettings();
      if (tabId === 'theory') loadTheoryAdmin();
      renderV8Panel(tabId);v7TagScrollTables();v7CloseMenu();
      if (window.lucide) lucide.createIcons();
    }

    function onGlobalMonthChange() {
      if(attendanceOwnsBusy){const picker=document.getElementById('globalMonthPicker');if(picker&&attendanceLockedMonth)picker.value=attendanceLockedMonth;return;}
      if (isFamilyPortal()) {
        renderStudentPortalCard();
        return;
      }
      const activePanel = Array.from(document.querySelectorAll('.tab-panel')).find(p => !p.classList.contains('hidden'));
      if (!activePanel) return;
      const tabId = activePanel.id.replace('tab-', '');
      switchMainTab(tabId);
    }

    // ==========================================
    // STUDENT PORTAL & SELF CHANGE PASSWORD
    // ==========================================
    function studentTransferNote(student,month){
      // Use the actual student's name (not the parent's login or student code).
      // Keep a bank-transfer-friendly uppercase, unaccented memo; preserve the existing month suffix.
      const name=normalizeVN(student?.name).toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
      const identifier=name||String(student?.name||student?.studentCode||'').trim().replace(/\s+/g,' ');
      return identifier+' HP '+formatMonthDisplay(month);
    }
    function renderStudentPortalCard() {
      const card = document.getElementById('studentPortalCard');
      if(!card||!isFamilyPortal())return;
      const s=getPortalStudent(),selector=document.getElementById('parentChildSelector'),picker=document.getElementById('parentChildPicker');
      if(selector)selector.classList.toggle('hidden',!allowed('parent')||appData.students.length<=1);
      if(picker&&allowed('parent')){
        picker.innerHTML=appData.students.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' · '+esc(x.studentCode)+'</option>').join('');
        picker.value=portalChildId;
      }
      if(!s){card.innerHTML='<div class="p-6 text-center text-slate-500">Chưa có môn sinh được liên kết. Vui lòng liên hệ Admin.</div>';return;}
      const m = getCurrentMonth();
      const mDisp = formatMonthDisplay(m);
      const f=feeInfo(s,m);const tInfo={...f.rec,amount:f.mustPay,exempt:f.isExempt,notEnrolled:f.notEnrolled};
      const fee = money(tInfo.amount);
      const b = appData.bankInfo || {};
      const transferNote = studentTransferNote(s,m);
      const showQr = b.showQr !== false && !!safeImage(b.qrImage) && !tInfo.paid && !tInfo.exempt;
      const stats={C:0,V:0,T:0,P:0,L:0}; Object.entries(appData.attendance[m]?.[s.id]||{}).forEach(([day,val])=>{if(day<=dateVN()&&(!s.enrollmentDate||day>=s.enrollmentDate)&&Object.hasOwn(stats,val))stats[val]++;});

      card.innerHTML = `
        <div class="bg-vvnBlue text-white p-5 flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-vvnYellow">${esc(s.name)}</h2>
            <p class="text-xs text-blue-200">${esc(s.studentCode || '')} • ${esc(s.clb)} • ${esc(s.belt)}</p>
            <p class="text-xs text-blue-100 mt-1">Ngày vào học: ${esc(displayEnrollmentDate(s))}</p>
            <p class="text-xs text-blue-100 mt-1">${esc(statusOn(s))}${(s.statusHistory||[]).find(e=>e.date>dateVN())?' · '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).status)+' từ '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).date.split('-').reverse().join('/')):''}</p>
          </div>
          <button type="button" onclick="openChangeStudentPwdModal()" ${rolePreview?'disabled title="Chỉ xem trước"':''} class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap">Đổi mật khẩu</button>
        </div>
        <div class="p-5 space-y-4">
          <div class="v7-portal-fee p-4 rounded-2xl border text-center ${tInfo.exempt||tInfo.notEnrolled?'v7-portal-fee-exempt':tInfo.paid ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
            <div class="text-xs font-bold uppercase ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">THÁNG ${mDisp}</div>
            <div class="text-xl font-extrabold mt-1 ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">${tInfo.notEnrolled?'CHƯA VÀO HỌC':tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}</div>
            <div class="text-sm font-bold text-slate-700 mt-1">${tInfo.notEnrolled?'Không phát sinh học phí trong tháng này':'Số tiền: '+formatVND(fee)}</div>
            ${tInfo.notEnrolled&&tInfo.paid?'<p class="text-xs text-amber-700 mt-1">Có khoản đã thu trước ngày vào học: '+formatVND(tInfo.amount===0?f.rec.amount:tInfo.amount)+'. Vui lòng liên hệ Admin để đối chiếu.</p>':''}
            ${tInfo.paid ? `<div class="text-xs font-semibold text-emerald-700 mt-1">Ngày thu: ${esc(displayTuitionPaidDate(tInfo))}</div>` : ''}
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700"><h3 class="font-bold mb-3">Điểm danh tháng ${mDisp}</h3><div class="grid grid-cols-2 gap-2 text-center"><div class="bg-emerald-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-emerald-600">${stats.C}</strong><p class="text-xs">Có mặt</p></div><div class="bg-rose-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-rose-600">${stats.V}</strong><p class="text-xs">Vắng</p></div><div class="bg-amber-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-amber-600">${stats.T}</strong><p class="text-xs">Đi trễ</p></div><div class="bg-blue-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-blue-600">${stats.P}</strong><p class="text-xs">Nghỉ có phép</p></div></div></div>
          ${tInfo.notEnrolled?'':!b.accountNo ? '<p class="text-sm text-slate-500">Thông tin thanh toán chưa được cấu hình. Liên hệ quản trị viên để được hướng dẫn thanh toán.</p>' : `<div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2.5 text-sm">
            <div class="flex justify-between"><span class="text-slate-500">Ngân hàng</span><strong>${esc(b.bankName || '---')}</strong></div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Số tài khoản</span>
              <div class="flex items-center gap-2"><strong class="text-vvnBlue dark:text-vvnYellow font-mono">${esc(b.accountNo || '---')}</strong><button type="button" onclick="copyText(appData.bankInfo.accountNo || '', 'số tài khoản')" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold">Sao chép</button></div>
            </div>
            <div class="flex justify-between"><span class="text-slate-500">Chủ tài khoản</span><strong>${esc(b.accountHolder || '---')}</strong></div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500 shrink-0">Nội dung CK</span>
              <div class="flex items-center gap-2 min-w-0"><strong class="text-emerald-700 dark:text-emerald-400 font-mono text-xs min-w-0 break-words">${esc(transferNote)}</strong><button type="button" onclick="copyStudentTransferNote()" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold shrink-0">Sao chép</button></div>
            </div>
            ${showQr ? `<div id="studentQrContainer" class="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col items-center">
              <div class="w-48 h-48 rounded-2xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
                <img src="${safeImage(b.qrImage)}" alt="QR thanh toán" class="w-full h-full" style="object-fit:${b.qrFit==='cover'?'cover':'contain'};transform:scale(${Math.min(200,Math.max(50,money(b.qrScale,100)))/100})" />
              </div>
              <p class="text-[11px] text-slate-500 mt-2">Quét mã QR bằng ứng dụng ngân hàng để thanh toán</p>
            </div>` : ''}
          </div>`}
        </div>
        <section class="px-5 pb-5">
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div class="flex items-center justify-between gap-2 mb-3"><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow">Tài liệu lý thuyết</h3><span class="text-xs font-bold text-slate-500">${esc(s.belt)}</span></div>
            <div id="theoryPortalList" class="space-y-2" aria-live="polite"></div>
          </div>
        </section>`;
      loadTheoryPortal(s,card.querySelector('#theoryPortalList'));
    }

    function openChangeStudentPwdModal() {
      if(rolePreview)return;
      document.getElementById('oldStuPwd').value = '';
      document.getElementById('newStuPwd').value = '';
      document.getElementById('confirmStuPwd').value = '';
      document.getElementById('studentPwdError')?.classList.add('hidden');
      document.getElementById('studentPwdModal')?.classList.remove('hidden');
    }

    function closeChangeStudentPwdModal() { if(currentSession?.mustChange){logout();return;}document.getElementById('studentPwdModal').classList.add('hidden'); }

    async function saveStudentOwnPassword(){
      if(rolePreview)return;
      const err=document.getElementById('studentPwdError'),oldPassword=document.getElementById('oldStuPwd').value,newPassword=document.getElementById('newStuPwd').value,confirm=document.getElementById('confirmStuPwd').value;
      if(!validPassword(newPassword)||newPassword!==confirm){err.textContent='Mật khẩu mới từ 8 ký tự và xác nhận phải khớp.';err.classList.remove('hidden');return;}
      const btn=document.querySelector('#studentPwdModal button[onclick="saveStudentOwnPassword()"]');btn.disabled=true;
      try{const result=await api('password',{oldPassword,newPassword});document.getElementById('studentPwdModal').classList.add('hidden');['oldStuPwd','newStuPwd','confirmStuPwd'].forEach(x=>document.getElementById(x).value='');showSession(result);showToast('Đã đổi mật khẩu.');}catch(e){err.textContent=e.message;err.classList.remove('hidden');}finally{btn.disabled=false;}
    }

    // ==========================================
    // DASHBOARD & CHARTS
    // ==========================================
    function renderDashboard() {
      const m = getCurrentMonth();
      const active = appData.students.filter(s => tuitionActiveInMonth(s,m));
      let paidCount = 0, paidAmt = 0, dueAmt = 0;
      const beltMap=Object.create(null), clbMap=Object.create(null);
      active.forEach(s=>beltMap[s.belt]=(beltMap[s.belt]||0)+1);
      appData.students.filter(s=>tuitionEnrolled(s,m)).forEach(s=>{
        const f=feeInfo(s,m);clbMap[s.clb] ||= {paid:0,due:0};
        if(f.rec.paid){paidCount++;paidAmt+=f.mustPay;clbMap[s.clb].paid+=f.mustPay;}
        else {dueAmt+=f.mustPay;clbMap[s.clb].due+=f.mustPay;}
      });
      const prior=priorEnrollmentPayments(m),priorAmt=prior.reduce((n,x)=>n+money(x.rec.amount),0);
      document.getElementById('dashSubtitle').textContent='Tháng '+formatMonthDisplay(m)+' · '+Object.keys(clbMap).length+' CLB / võ đường'+(prior.length?' · '+formatVND(priorAmt)+' đã thu trước tháng vào học (cần đối chiếu tại Học phí)':'');
      document.getElementById('dashboardClubs').innerHTML=Object.entries(clbMap).map(([clb,x])=>{const total=x.paid+x.due,pct=total?Math.round(x.paid/total*100):0;return `<div><div class="flex justify-between gap-2 text-sm mb-2"><strong>${esc(clb)}</strong><span class="text-slate-500">${formatVND(x.paid)} / ${formatVND(total)} · ${pct}%</span></div><div class="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${pct}%"></div></div></div>`;}).join('')||'<p class="text-slate-500">Chưa có dữ liệu.</p>';
      document.getElementById('kpiCards').innerHTML = `
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Tổng môn sinh</div><div class="text-2xl font-extrabold text-vvnBlue dark:text-vvnYellow mt-1">${appData.students.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đang học</div><div class="text-2xl font-extrabold text-emerald-600 mt-1">${active.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đã thu (${formatMonthDisplay(m)})</div><div class="text-xl font-extrabold text-vvnBlueLight dark:text-emerald-400 mt-1">${formatVND(paidAmt)}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Còn thiếu</div><div class="text-xl font-extrabold text-rose-600 mt-1">${formatVND(dueAmt)}</div></div>`;

      v7RenderDashboard();
      if(v8.enabled)renderV8Cash(m);
      if (window.Chart) {
        if (beltChartInstance) beltChartInstance.destroy();
        beltChartInstance = new Chart(document.getElementById('beltChart'), {
          type: 'doughnut',
          data: { labels: Object.keys(beltMap), datasets: [{ data: Object.values(beltMap), backgroundColor: ['#153d67','#357fbe','#f6c844','#149879','#7c67b9','#e27a58','#83b8e5'],borderWidth:2,borderColor:document.documentElement.classList.contains('dark')?'#152841':'#ffffff',hoverOffset:5 }] },
          options: { responsive:true,maintainAspectRatio:false,cutout:'67%',plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:12,color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f'}}}}
        });
        if (clbChartInstance) clbChartInstance.destroy();
        clbChartInstance = new Chart(document.getElementById('clbChart'), {
          type: 'bar',
          data: {
            labels: Object.keys(clbMap),
            datasets: [
              { label: 'Đã thu', data: Object.values(clbMap).map(x => x.paid), backgroundColor: '#159b79',borderRadius:6,maxBarThickness:38 },
              { label: 'Còn thiếu', data: Object.values(clbMap).map(x => x.due), backgroundColor: '#e47782',borderRadius:6,maxBarThickness:38 }
            ]
          },
          options: { responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{usePointStyle:true,color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f'}},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+formatVND(ctx.raw)}}},scales:{y:{beginAtZero:true,ticks:{callback:v=>Number(v).toLocaleString('vi-VN'),color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f'},grid:{color:document.documentElement.classList.contains('dark')?'#2b405b':'#e3eaf3'}},x:{ticks:{color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f',callback:function(v){const label=this.getLabelForValue(v);return label.length>22?label.slice(0,21)+'…':label;}},grid:{display:false}}}}
        });
      }
    }

    // ==========================================
    // STUDENTS VIEW MODE & FILTER
    // ==========================================
    function setStudentViewMode(mode) {
      studentViewMode = mode === 'grid' ? 'grid' : 'table';
      const tableWrap = document.getElementById('studentsTableWrap');
      const gridWrap = document.getElementById('studentsGridWrap');
      const btnTable = document.getElementById('btnViewTable');
      const btnGrid = document.getElementById('btnViewGrid');

      if (studentViewMode === 'grid') {
        tableWrap?.classList.add('hidden');
        gridWrap?.classList.remove('hidden');
        if (btnGrid) btnGrid.className = 'px-3 py-2 rounded-xl bg-vvnBlueLight text-white text-xs font-bold';
        if (btnTable) btnTable.className = 'px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold';
      } else {
        tableWrap?.classList.remove('hidden');
        gridWrap?.classList.add('hidden');
        if (btnTable) btnTable.className = 'px-3 py-2 rounded-xl bg-vvnBlueLight text-white text-xs font-bold';
        if (btnGrid) btnGrid.className = 'px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold';
      }
    }

    function populateStudentClubFilter() {
      const selClb = document.getElementById('stuClbFilter');
      if (selClb) {
        const prevClb = selClb.value || 'all';
        const clubs = Array.from(new Set(appData.students.map(s => (s.clb || '').trim()).filter(Boolean))).sort();
        selClb.innerHTML = `<option value="all">Tất cả CLB / Đơn vị</option>` +
          clubs.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        selClb.value = clubs.includes(prevClb) ? prevClb : 'all';
      }

      const selBelt = document.getElementById('stuBeltFilter');
      if (selBelt) {
        const prevBelt = selBelt.value || 'all';
        const belts = Array.from(new Set(appData.students.map(s => (s.belt || '').trim()).filter(Boolean))).sort();
        selBelt.innerHTML = `<option value="all">Tất cả cấp đai</option>` +
          belts.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
        selBelt.value = belts.includes(prevBelt) ? prevBelt : 'all';
      }
    }


    function statusBlocksStudentDeletion(st,today=dateVN()){
      return !!(st.statusHistory?.length&&(statusOn(st,today)!=='Nghỉ học'||st.statusHistory.some(e=>e.date>today)));
    }
    function studentDeletionBlockReason(st){
      const hasAttendance=Object.values(appData.attendance||{}).some(rows=>Object.values(rows[st.id]||{}).some(Boolean));
      const hasTuition=Object.values(appData.tuition||{}).some(rows=>Object.hasOwn(rows,st.id));
      if(hasAttendance||hasTuition)return 'Còn dữ liệu '+(hasAttendance&&hasTuition?'điểm danh và học phí':hasAttendance?'điểm danh':'học phí')+' ở một hoặc nhiều tháng. Nếu cần xóa, hãy sao lưu và Reset cá nhân > Toàn bộ thời gian, chọn Điểm danh và Học phí.';
      if(statusBlocksStudentDeletion(st))return 'Lịch sử trạng thái chưa kết thúc ở Nghỉ học hoặc còn lịch thay đổi trong tương lai. Hãy cập nhật Nghỉ học có hiệu lực trước.';
      return '';
    }
    function historyProtectedStudents(){
      const today=dateVN();
      const protectedIds=new Set(appData.students.filter(s=>statusBlocksStudentDeletion(s,today)).map(s=>s.id));
      for(const rows of Object.values(appData.attendance||{}))
        for(const [id,days] of Object.entries(rows||{}))
          if(Object.values(days||{}).some(Boolean))protectedIds.add(id);
      for(const rows of Object.values(appData.tuition||{}))
        for(const id of Object.keys(rows||{}))protectedIds.add(id);
      return protectedIds;
    }
    function studentSelectionCheckbox(st){
      if(!allowed('admin')||!safeId(st.id))return '';
      return `<input type="checkbox" class="w-4 h-4 cursor-pointer" style="accent-color:#0C2E52" data-student-select="${esc(st.id)}" aria-label="Chọn ${esc(st.name)} (${esc(st.studentCode)})" onchange="toggleStudentSelection(this.dataset.studentSelect,this.checked)" ${selectedStudentIds.has(st.id)?'checked':''}>`;
    }
    function setVisibleStudentSelection(list){
      visibleStudentIds=allowed('admin')?list.filter(s=>safeId(s.id)).map(s=>s.id):[];
      const visible=new Set(visibleStudentIds);
      for(const id of selectedStudentIds)if(!visible.has(id))selectedStudentIds.delete(id);
    }
    function updateStudentSelectionUI(){
      const isAdmin=allowed('admin'),count=isAdmin?selectedStudentIds.size:0;
      const toolbar=document.getElementById('studentSelectionToolbar');
      if(toolbar)toolbar.classList.toggle('hidden',!isAdmin);
      const head=document.getElementById('studentSelectionHeader');
      if(head)head.classList.toggle('hidden',!isAdmin);
      document.querySelectorAll('[data-select-visible-students]').forEach(el=>{
        el.checked=visibleStudentIds.length>0&&count===visibleStudentIds.length;
        el.indeterminate=count>0&&count<visibleStudentIds.length;
        el.disabled=!isAdmin||busy||!visibleStudentIds.length;
      });
      document.querySelectorAll('[data-student-select]').forEach(el=>{el.checked=selectedStudentIds.has(el.dataset.studentSelect);el.disabled=!isAdmin||busy;});
      document.querySelectorAll('[data-student-selection-row]').forEach(el=>{el.classList.toggle('bg-blue-50',selectedStudentIds.has(el.dataset.studentSelectionRow));el.classList.toggle('dark:bg-blue-900/40',selectedStudentIds.has(el.dataset.studentSelectionRow));});
      const countEl=document.getElementById('selectedStudentCount');if(countEl)countEl.textContent='Đã chọn: '+count+' môn sinh';
      const deleteBtn=document.getElementById('deleteSelectedStudentsBtn');if(deleteBtn){deleteBtn.disabled=!isAdmin||busy||count===0;deleteBtn.textContent=(v8.enabled?'Chuyển vào thùng rác (':'Xóa đã chọn (')+count+')';}
      const clearBtn=document.getElementById('clearStudentSelectionBtn');if(clearBtn)clearBtn.disabled=!isAdmin||busy||count===0;
    }
    function toggleStudentSelection(id,checked){
      if(!allowed('admin')||busy||!visibleStudentIds.includes(id))return;
      if(checked)selectedStudentIds.add(id);else selectedStudentIds.delete(id);
      updateStudentSelectionUI();
    }
    function toggleAllVisibleStudents(checked){
      if(!allowed('admin')||busy)return;
      selectedStudentIds.clear();
      if(checked)for(const id of visibleStudentIds)selectedStudentIds.add(id);
      updateStudentSelectionUI();
    }
    function clearStudentSelection(){
      if(busy)return;
      selectedStudentIds.clear();updateStudentSelectionUI();
    }
    function configureStudentSelectionUI(){
      const wrap=document.getElementById('studentsTableWrap');if(!wrap)return;
      const headRow=wrap.querySelector('thead tr');
      if(headRow&&!document.getElementById('studentSelectionHeader')){
        const th=document.createElement('th');th.id='studentSelectionHeader';
        th.className='px-3 py-3.5 text-center w-12 hidden';th.scope='col';
        th.innerHTML='<input type="checkbox" data-select-visible-students aria-label="Chọn tất cả môn sinh đang hiển thị" class="w-4 h-4 cursor-pointer" style="accent-color:#F5C518" onchange="toggleAllVisibleStudents(this.checked)">';
        headRow.prepend(th);
      }
      if(!document.getElementById('studentSelectionToolbar')){
        const bar=document.createElement('div');bar.id='studentSelectionToolbar';
        bar.className='hidden bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3';
        bar.innerHTML=`<div class="flex items-center flex-wrap gap-3"><label class="flex items-center gap-2 text-xs font-bold cursor-pointer"><input type="checkbox" data-select-visible-students aria-label="Chọn tất cả môn sinh đang hiển thị" class="w-4 h-4" style="accent-color:#0C2E52" onchange="toggleAllVisibleStudents(this.checked)"> Chọn tất cả đang hiển thị</label><span id="selectedStudentCount" class="text-sm font-extrabold text-vvnBlue dark:text-vvnYellow" aria-live="polite">Đã chọn: 0 môn sinh</span></div><div class="flex items-center gap-2"><button type="button" id="clearStudentSelectionBtn" onclick="clearStudentSelection()" disabled class="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-100">Bỏ chọn</button><button type="button" id="deleteSelectedStudentsBtn" onclick="permanentlyDeleteSelectedStudents()" disabled class="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm">Xóa đã chọn (0)</button></div>`;
        wrap.before(bar);
      }
      updateStudentSelectionUI();
    }
    // One request and one transaction for the selected eligible profiles.
    async function permanentlyDeleteSelectedStudents(){
      if(!guard('admin')||busy)return;
      const visible=new Set(visibleStudentIds);
      const selected=appData.students.filter(s=>selectedStudentIds.has(s.id)&&visible.has(s.id)&&safeId(s.id));
      if(!selected.length)return showToast('Hãy chọn môn sinh cần xóa.','warning');
      const protectedIds=v8.enabled?new Set():historyProtectedStudents();
      const eligible=selected.filter(s=>!protectedIds.has(s.id));
      const skipped=selected.length-eligible.length;
      if(!eligible.length)return showToast('Chưa có môn sinh đủ điều kiện xóa. '+studentDeletionBlockReason(selected[0]),'warning');
      const names=eligible.slice(0,5).map(s=>s.name+' ('+s.studentCode+')').join('\n');
      const more=eligible.length>5?'\n… và '+(eligible.length-5)+' môn sinh khác.':'';
      const note=skipped?'\n\nGiữ lại '+skipped+' môn sinh chưa đủ điều kiện (còn điểm danh, học phí hoặc lịch trạng thái chưa kết thúc).':'';
      if(v8.enabled?!confirm('Chuyển '+eligible.length+' môn sinh vào thùng rác? Hồ sơ, điểm danh và học phí sẽ tạm không xuất hiện trong báo cáo; tài khoản bị khóa. Có thể khôi phục hồ sơ và dữ liệu sau. Dữ liệu tháng đã khóa sẽ không được chuyển.\n\n'+names+more):!confirm('XÓA VĨNH VIỄN '+eligible.length+' môn sinh?\n\n'+names+more+note+'\n\nHồ sơ và lịch sử trạng thái của các môn sinh này sẽ bị xóa. Tài khoản liên quan sẽ bị khóa. Không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      updateStudentSelectionUI();
      try{
        const result=await api('students_delete',{studentIds:eligible.map(s=>s.id),revision,...(v8.enabled?{confirmed:true}:{})});
        acceptSnapshot(result);
        selectedStudentIds.clear();
        renderStudents();
        showToast('Đã xóa '+result.deletedCount+' môn sinh.'+(skipped?' Giữ lại '+skipped+' môn sinh có lịch sử.':''));
      }catch(e){
        if(e.status===401)clearLocalSession();
        else if(e.status===409){try{acceptSnapshot(await api('me'));renderStudents();}catch{}}
        showToast(e.message+' Chưa xác nhận được việc xóa hàng loạt.','error');
      }finally{setBusy(false);updateStudentSelectionUI();}
    }
    // Rewrite only the initial static labels, never imported student names or records.
    function normalizeStudentTerminology(){
      const rename=s=>String(s).replace(/học sinh/gi,m=>m===m.toUpperCase()?'MÔN SINH':m==='Học Sinh'?'Môn Sinh':m[0]===m[0].toUpperCase()?'Môn sinh':'môn sinh');
      document.title=rename(document.title);
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      let node;
      while((node=walker.nextNode()))if(!node.parentElement?.closest('script,style,textarea'))node.nodeValue=rename(node.nodeValue);
      document.querySelectorAll('[title],[placeholder],[aria-label],button[value],input[type=submit][value]').forEach(el=>{
        for(const a of ['title','placeholder','aria-label', 'value'])if(el.hasAttribute(a)&&(a!=='value'||el.matches('button[value],input[type=submit]')))el.setAttribute(a,rename(el.getAttribute(a)));
      });
    }

    function renderStudents() {
      populateStudentClubFilter();
      refreshStudentResetPicker();
      const q = normalizeVN(document.getElementById('searchStudentInput')?.value || '');
      const beltFilter = document.getElementById('stuBeltFilter')?.value || 'all';
      const clbFilter = document.getElementById('stuClbFilter')?.value || 'all';
      const statusFilter = document.getElementById('stuStatusFilter')?.value || 'all';
      const list = appData.students.filter(s => {
        if (beltFilter !== 'all' && (s.belt || '').trim() !== beltFilter) return false;
        if (clbFilter !== 'all' && (s.clb || '').trim() !== clbFilter) return false;
        if (statusFilter !== 'all' && statusOn(s) !== statusFilter) return false;
        if (!q) return true;
        return normalizeVN(`${esc(s.name)} ${esc(s.studentCode)} ${esc(s.phone)} ${esc(s.personalPhone || '')} ${esc(s.address || '')} ${esc(s.clb)} ${esc(s.belt)}`).includes(q);
      });

      setVisibleStudentSelection(list);
      document.getElementById('studentsTableBody').innerHTML = list.map((s, idx) => {
        const discountText = Number(s.discount || 0) > 0 ? `Giảm ${formatVND(s.discount)}` : 'Không giảm';
        return `<tr data-student-selection-row="${esc(s.id)}" class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30 transition-colors">
          ${allowed('admin')?`<td class="px-3 py-3.5 text-center">${studentSelectionCheckbox(s)}</td>`:''}
          <td class="px-4 py-3.5 text-xs font-bold text-slate-500 text-center">${idx + 1}</td>
          <td class="px-4 py-3.5">
            <div class="font-bold text-slate-800 dark:text-vvnYellow">${esc(s.name)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">NS: ${esc(s.dob || s.birthYear || '---')} • Mã: ${esc(s.studentCode || '---')}</div>
            ${enrollmentDateMarkup(s)}
          </td>
          <td class="px-4 py-3.5 text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">

            <div><span class="text-slate-400">PH:</span> <strong class="text-slate-800 dark:text-slate-100">${esc(s.phone || '---')}</strong></div>${s.personalPhone? `<div><span class="text-slate-400">CN:</span> ${esc(s.personalPhone)}</div>`: ''}${getZaloUrl(s.zaloPhone)? `<a href="${esc(getZaloUrl(s.zaloPhone))}" target="_blank" rel="noopener noreferrer" class="text-sky-700 font-bold">Mở Zalo</a>`: ''}
            <div class="flex items-center gap-1 text-slate-500">
              <i data-lucide="map-pin" class="w-3 h-3 shrink-0 text-slate-400"></i>
              <span class="truncate max-w-[200px]">Địa chỉ: <em>${esc(s.address || 'Chưa cập nhật')}</em></span>
            </div>
          </td>
          <td class="px-4 py-3.5 text-xs space-y-1">
            <div class="font-bold text-slate-800 dark:text-slate-100">${esc(s.clb)}</div>
            <span class="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200 border border-blue-200 dark:border-blue-700 font-bold text-[10px]">${esc(s.belt)}</span>
            <div class="text-[10px] text-slate-400 leading-tight">
              <div>Khóa thi: ${esc(s.examBatch || '---')}</div>
              <div>Ngày cấp: ${esc(s.beltDate || '---')}</div>
            </div>
          </td>
          <td class="px-4 py-3.5 text-right whitespace-nowrap">
            <div class="font-extrabold text-vvnBlue dark:text-vvnYellow">${formatVND(s.baseFee)}</div>
            <div class="text-[10px] font-bold ${Number(s.discount || 0) > 0 ? 'text-emerald-600' : 'text-amber-600'}">${discountText}</div>
          </td>
          <td class="px-4 py-3.5 text-center">
            <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold ${statusColor(s)}">${esc(statusOn(s))}</span>${statusNote(s)}
          </td>
          <td class="px-4 py-3.5 text-center whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              <button type="button" onclick="openStudentModal('${s.id}')" title="Chỉnh sửa" class="p-2 rounded-lg bg-slate-100 hover:bg-blue-100 dark:bg-slate-700 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-200 hover:text-vvnBlue transition">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="deleteStudent('${s.id}')" title="Tạm nghỉ / Học lại / Nghỉ học" class="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-900/30 text-rose-600 transition">
                <i data-lucide="user-minus" class="w-3.5 h-3.5"></i>
              </button>
              ${allowed('admin') ? `<button type="button" onclick="openStudentUpdateDialog('individual','${s.id}')" title="Reset cá nhân" aria-label="Reset cá nhân" class="p-2 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200"><i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i></button>` : ''}
              ${allowed('admin') ? `<button type="button" onclick="permanentlyDeleteStudent('${s.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 dark:hover:bg-red-900/70 text-red-700 dark:text-red-300 transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>` : ''}
            </div>
          </td>
        </tr>`;
      }).join('') || `<tr><td colspan="${allowed('admin')?8:7}" class="p-8 text-center text-slate-500">Không tìm thấy môn sinh nào phù hợp.</td></tr>`;

      document.getElementById('studentCount').textContent= list.length+' / '+appData.students.length+' môn sinh';
      document.getElementById('studentsGridWrap').innerHTML=list.map(st=>`<article data-student-selection-row="${esc(st.id)}" class="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3"><div class="flex items-center gap-3">${studentSelectionCheckbox(st)}<div><strong>${esc(st.name)}</strong><p class="text-xs text-slate-500">${esc(st.studentCode)} · ${esc(st.belt)}</p></div></div><p class="text-sm">${esc(st.clb)} • ${formatVND(st.baseFee)}</p>${enrollmentDateMarkup(st)}<div class="flex justify-between items-center"><span class="text-sm text-slate-500">${esc(statusOn(st))}${statusNote(st)}</span><div class="flex items-center gap-2"><button class="px-3 py-2 rounded-lg bg-blue-100 text-blue-800 text-xs font-bold" onclick="openStudentModal('${st.id}')">Chỉnh sửa</button><button type="button" class="p-2 rounded-lg bg-rose-50 text-rose-600" onclick="deleteStudent('${st.id}')" title="Tạm nghỉ / Học lại"><i data-lucide="user-minus" class="w-4 h-4"></i></button>${allowed('admin')?`<button type="button" class="p-2 rounded-lg bg-amber-100 text-amber-800" onclick="openStudentUpdateDialog('individual','${st.id}')" title="Reset cá nhân" aria-label="Reset cá nhân"><i data-lucide="rotate-ccw" class="w-4 h-4"></i></button>`:''}${allowed('admin')?`<button type="button" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 text-red-700 dark:text-red-300" onclick="permanentlyDeleteStudent('${st.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`:''}</div></div></article>`).join('');
      setStudentViewMode(studentViewMode);
      updateStudentSelectionUI();
      if (window.lucide) lucide.createIcons();
    }

    // Read ordinary .xlsx files in the browser, without external CDN scripts.
    // Limit ZIP records and decompressed XML, and never evaluate cell formulas.
    async function readStudentXlsx(file,requiredSheet='',optionalSheet=false) {
      const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer);
      const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
      const decoder=new TextDecoder('utf-8',{fatal:true});
      const invalid=()=>{throw Error('File Excel không hợp lệ hoặc không được hỗ trợ. Hãy lưu lại dạng .xlsx.');};
      let end=-1;
      for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){
        if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){end=p;break;}
      }
      if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))invalid();
      const count=u16(end+10),start=u32(end+16),size=u32(end+12);
      if(count>512||start+size>end)invalid();
      const entries=new Map();let p=start,total=0;
      for(let i=0;i<count;i++){
        if(p+46>start+size||u32(p)!==0x02014b50)invalid();
        const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),length=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),offset=u32(p+42);
        if(p+46+nl+xl+cl>start+size||flags&1||length>24*1024*1024||(total+=length)>48*1024*1024)invalid();
        const name=decoder.decode(bytes.subarray(p+46,p+46+nl));if(entries.has(name))invalid();
        entries.set(name,{method,compressed,length,offset});p+=46+nl+xl+cl;
      }
      async function xml(path,optional=false){
        const e=entries.get(path);if(!e){if(optional)return null;invalid();}
        const {method,compressed,length,offset}=e;
        if(offset+30>start||u32(offset)!==0x04034b50)invalid();
        const pos=offset+30+u16(offset+26)+u16(offset+28);
        if(pos+compressed>start||![0,8].includes(method))invalid();
        let data=bytes.subarray(pos,pos+compressed);
        if(method===8){
          if(typeof DecompressionStream!=='function')throw Error('Trình duyệt chưa hỗ trợ Excel. Hãy dùng Safari/Chrome mới hoặc nhập CSV.');
          let stream;try{stream=new DecompressionStream('deflate-raw');}catch{throw Error('Trình duyệt chưa hỗ trợ Excel. Hãy dùng Safari/Chrome mới hoặc nhập CSV.');}
          const reader=new Blob([data]).stream().pipeThrough(stream).getReader();
          const result=new Uint8Array(length);let n=0;
          try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>length){await reader.cancel();invalid();}result.set(value,n);n+=value.length;}} finally{reader.releaseLock();}
          if(n!==length)invalid();data=result;
        }else if(data.length!==length)invalid();
        const content=decoder.decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(content))invalid();
        const doc=new DOMParser().parseFromString(content,'application/xml');
        if(doc.getElementsByTagName('parsererror').length)invalid();
        return doc;
      }
      const all=(root,tag)=>Array.from(root.getElementsByTagNameNS('*',tag));
      const wb=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');
      const sheets=all(wb,'sheet'),chosen=requiredSheet?sheets.find(s=>normalizeVN(s.getAttribute('name'))===normalizeVN(requiredSheet)):(sheets.find(s=>normalizeVN(s.getAttribute('name'))==='mon sinh')||sheets[0]);
      if(!chosen){if(requiredSheet&&optionalSheet)return null;if(requiredSheet)throw Error('Thiếu sheet '+requiredSheet+'. Hãy dùng đúng file mẫu tổng hợp.');invalid();}
      const relId=chosen.getAttribute('r:id')||chosen.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
      const rel=all(rels,'Relationship').find(r=>r.getAttribute('Id')===relId&&r.getAttribute('Type')?.endsWith('/worksheet')&&r.getAttribute('TargetMode')!=='External');
      if(!rel)invalid();
      function pathFor(target){const path=target.startsWith('/')?target.slice(1):'xl/'+target; if(!/^xl\/[A-Za-z0-9_./-]+\.xml$/.test(path)||path.split('/').includes('..'))invalid();return path;}
      const stringsRel=all(rels,'Relationship').find(r=>r.getAttribute('Type')?.endsWith('/sharedStrings')&&r.getAttribute('TargetMode')!=='External');
      const stringsDoc=await xml(stringsRel?pathFor(stringsRel.getAttribute('Target')):'xl/sharedStrings.xml',true);
      const stringText=el=>all(el,'t').filter(t=>t.parentNode?.localName!=='rPh').map(t=>t.textContent.replace(/_x([0-9a-fA-F]{4})_/g,(_,h)=>String.fromCharCode(parseInt(h,16)))).join('');
      const strings=stringsDoc?all(stringsDoc,'si').map(stringText):[];
      const sheet=await xml(pathFor(rel.getAttribute('Target'))),date1904=['1','true'].includes(all(wb,'workbookPr')[0]?.getAttribute('date1904'));
      const rows=[];let last=0;
      for(const row of all(sheet,'row')){
        const rowNo=Number(row.getAttribute('r')||last+1);if(!Number.isInteger(rowNo)||rowNo<=last||rowNo>10001)throw Error('Chỉ hỗ trợ tối đa 10.000 dòng dữ liệu.');last=rowNo;
        const cells=[];let next=0;
        for(const c of all(row,'c')){
          const addr=c.getAttribute('r'),match=addr?.match(/^([A-Z]+)(\d+)$/);
          if(addr&&!match)invalid();
          const col=match?[...match[1]].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0)-1:next;
          if(col<next||col>255)invalid();next=col+1;
          const type=c.getAttribute('t'),v=all(c,'v')[0]?.textContent??'';
          let value='';
          if(all(c,'f').length||type==='e')value={bad:true};
          else if(type==='s'){if(!/^\d+$/.test(v)||+v>=strings.length)invalid();value=strings[+v];}
          else if(type==='inlineStr')value=stringText(c);
          else if(type==='str'||type==='d')value=v;
          else if(type==='b')value={bad:true};
          else if(v!==''){value=Number(v);if(!Number.isFinite(value))value={bad:true};}
          cells[col]=value;
        }
        if(cells.some(v=>v!==''&&v!=null))rows.push({rowNo,cells});
      }
      return {rows,date1904};
    }

    const STUDENT_HEADERS=['Mã số','Họ tên','Ngày sinh','Địa chỉ liên hệ','SĐT Phụ huynh','SĐT Cá nhân','Đơn vị','Cấp đai','Khóa thi','Ngày cấp','Trạng thái','Học phí gốc','Miễn giảm','Giới tính','Zalo','Ngày vào học'];
    function studentImportKey(value){
      return normalizeVN(value).replace(/[^a-z0-9]/g,'');
    }
    function studentImportDate(value,yearOnly=false,date1904=false){
      if(value==null||value==='')return '';
      let s=String(value).trim(),y,m,d;
      if(yearOnly&&/^(19|20)\d{2}$/.test(s)){
        if(+s>+dateVN().slice(0,4))throw Error('năm sinh không hợp lệ');
        return s;
      }
      if(typeof value==='number'){
        if(!Number.isInteger(value)||value<0||value>100000||(!date1904&&value<=60))throw Error('ngày Excel không hợp lệ');
        const t=new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:30)+value*86400000);
        s=t.toISOString().slice(0,10);
      }
      let match=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T00:00:00(?:\.000)?Z?)?$/);
      if(match){[,y,m,d]=match;}
      else if((match=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/))){[,d,m,y]=match;if(y.length===2)y=String(+y<30?2000+ +y:1900+ +y);}
      else throw Error('ngày không đúng định dạng (dd/mm/yyyy)');
      s=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');
      const t=new Date(s+'T00:00:00Z');
      if(!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(s)||isNaN(+t)||t.toISOString().slice(0,10)!==s||s>dateVN())throw Error('ngày không hợp lệ hoặc ở tương lai');
      return s;
    }
    function prepareStudentImport(rows,date1904=false,existing=appData.students){
      if(rows.length>10001)throw Error('Chỉ hỗ trợ tối đa 10.000 dòng dữ liệu.');
      if(!rows.length||rows[0].rowNo!==1)throw Error('Tiêu đề phải ở dòng 1 trong sheet Môn sinh.');
      const aliases=[
        ['maso','mahs','mamonsinh'],['hoten'],['ngaysinh','namsinh'],['diachilienhe','diachi'],
        ['sdtphuhuynh','sdt','sdtlienhe'],['sdtcanhan','sdtmonsinh'],['donvi','clb'],['capdai'],['khoathi'],['ngaycap','ngaycapdai'],['trangthai'],['hocphigoc','hocphi'],['miengiam'],['gioitinh'],['zalo','sdtzalo','sdtzalolinkzalo'],['ngayvaohoc','ngaynhaphoc','ngaybatdauhoc','ngaythamgia']
      ];
      const header=rows[0].cells.map(studentImportKey),cols=aliases.map(a=>header.findIndex(h=>a.includes(h)));
      if(cols[0]<0||cols[1]<0)throw Error('Thiếu cột Mã số hoặc Họ tên. Hãy dùng file mẫu.');
      for(const a of aliases)if(header.filter(h=>a.includes(h)).length>1)throw Error('Có cột tiêu đề trùng nhau. Hãy dùng file mẫu.');
      const codes=new Set(existing.map(s=>normalizeVN(s.studentCode))),added=[],errors=[];
      const clean=(v,max,label)=>{
        if(v&&typeof v==='object')throw Error(label+' không được chứa công thức hoặc lỗi Excel');
        let s=String(v??'').trim();if(s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw Error(label+' không hợp lệ');
        return s;
      };
      const fee=(v,fallback,label)=>{
        let s=clean(v,25,label);if(!s)return fallback;
        if(/^\d{1,3}([., ]\d{3})+$/.test(s))s=s.replace(/[., ]/g,'');
        if(!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s>1e9)throw Error(label+' phải là số tiền nguyên không âm');
        return +s;
      };
      for(const {rowNo,cells} of rows.slice(1)){
        if(!cells.some(x=>x!==''&&x!=null))continue;
        try{
          const v=i=>cols[i]<0?'':cells[cols[i]]??'';
          const read=(i,max)=>clean(v(i),max,STUDENT_HEADERS[i]);
          const studentCode=read(0,80),name=read(1,160),key=normalizeVN(studentCode);
          if(!/^[A-Za-z0-9@._+-]{1,80}$/.test(studentCode)||!name)throw Error('thiếu hoặc sai Mã số / Họ tên');
          if(codes.has(key))throw Error('trùng mã môn sinh');
          const birth=studentImportDate(v(2),true,date1904),beltDate=studentImportDate(v(9),false,date1904),enrollmentDate=studentImportDate(v(15),false,date1904);
          const baseFee=fee(v(11),300000,'Học phí gốc'),discount=fee(v(12),0,'Miễn giảm');
          if(discount>baseFee)throw Error('miễn giảm vượt học phí gốc');
          const rawStatus=read(10,30),status=rawStatus?['Đang học','Nghỉ học'].find(s=>normalizeVN(s)===normalizeVN(rawStatus)):'Đang học';
          if(!status)throw Error('trạng thái phải là Đang học hoặc Nghỉ học');
          const phone=read(4,30),personalPhone=read(5,30),zaloPhone=read(14,200);
          const st={id:crypto.randomUUID(),studentCode,name,dob:birth.length===4?'':birth,birthYear:birth.length===4?birth:'',address:read(3,500),phone,personalPhone,clb:read(6,150)||'Chưa phân CLB',belt:read(7,80)||'Lam đai',examBatch:read(8,120),beltDate,status,baseFee,discount,gender:read(13,30),zaloPhone,enrollmentDate};
          if(existing.length+added.length>=10000)throw Error('vượt giới hạn 10.000 môn sinh');
          codes.add(key);added.push(st);
        }catch(err){errors.push('Dòng '+rowNo+': '+err.message);}
      }
      return {added,errors};
    }

    // Embed the actual, validated OOXML workbook for reliable downloads.
    // No HTTP request: a Vercel rewrite or missing static file cannot return HTML as .xlsx.
    const STUDENT_SAMPLE_XLSX_BASE64 =
      'UEsDBBQAAAAIAMhxnl1Gx01IlQAAAM0AAAAQAAAAZG9jUHJvcHMvYXBwLnhtbE3PTQvCMAwG4L9SdreZih6kDkQ9ip68zy51hbYp'
      + 'bYT67+0EP255ecgboi6JIia2mEXxLuRtMzLHDUDWI/o+y8qhiqHke64x3YGMsRoPpB8eA8OibdeAhTEMOMzit7Dp1C5GZ3XPlkJ3'
      + 'sjpRJsPiWDQ6sScfq9wcChDneiU+ixNLOZcrBf+LU8sVU57mym/8ZAW/B7oXUEsDBBQAAAAIAMhxnl1Jpcgr7gAAACsCAAARAAAA'
      + 'ZG9jUHJvcHMvY29yZS54bWzNkstqwzAQRX+laG+PH8UL4WjT0lUChQZauhPSJBG1HkhT7Px9LTdxKO0HFLTRzNWZM6BeBa58xOfo'
      + 'A0YymO4mO7jEVdiwE1HgAEmd0MpUzgk3Nw8+WknzNR4hSPUhjwhNVXVgkaSWJCEDi7ASmei14iqiJB8veK1WfPiMwwLTCnBAi44S'
      + '1GUNTOSJ4TwNPdwAGUYYbfouoF6JS/VP7NIBdklOyaypcRzLsV1y8w41vO22L8u6hXGJpFM4v0qG0znghl0nv7YPj/snJpqq6Yq6'
      + 'KdpqX9/zfLr37PrD7yZsvTYH84+Nr4Kih1//QnwBUEsDBBQAAAAIAMhxnl3kJyftBgMAAOINAAATAAAAeGwvdGhlbWUvdGhlbWUx'
      + 'LnhtbLVX2VLjMBD8FZXfF/k+UgSKI1ke2KMWfkCx5WOR7ZSlEPj7lRUfsh1lAyShCiype7qtGY3C5fVbTsArrmhWFnPNuNA1gIuw'
      + 'jLIimWsbFn/zteurSzRjKc4xKFCO59pditj3388a4NyCztBcSxlbzyCkIUchelGuccHX4rLKEePDKoFRhbY8Zk6gqesuzFFWaF3c'
      + 'BeG/CkbriZBUT+EesXotejHqP/Sd3pEKvCIy13jQqNw+4zemAYIo4wtzTRcfDcCrS9ixCFOQJeJSfFpiw4heTEGsklXH1Bembxu9'
      + 'grlTmAIXfv3TRxQIFIb8dY0J2HBc3TdbsITaPe6JHniGNSJICtZUIXBvTXtIsHqCPX3RZbC4d4YEuyc4E8KNbt4G1pDg9AR3QrAX'
      + 'N565GBIEKiVZ8TKFu57vuy28w8QlediLD1xX9+5bfA+DUqntAhRsUHi/4jgLsai7HP0tqyUHiCwjlhWAva9xjEKOe8DkFbMsROAn'
      + '3mAhhGYYSYg7RLJVlYHHLElZAwjpQQAcieZZcQIHB7Q71V4IypsitihnyqMZZ4Q8sXeCH6nwSEuSRUs+KQaC1aVknfLHVnAATCrU'
      + 'P9MmVELBuqS8FDVlLNFJsoLt5lyvPf18rzb5jzJqit/Q+wWKWL+gO1K/6BTEKKGyB0dEONKHZyl89HJjH9aRPgz9I0Z848NGgoNG'
      + 'oJQefpwAqm8Lx27aLg0RwVGdsCbAIK0nSXFgq97I/OrWHpFimqIIt3F1lRNVsRn6CZMsWfH8/U6CQGHEPGzk00mG03ZAiuEIbGt9'
      + 'r327TzWLdUXZPaLpDieWunu2kGQCXuXnlzHrnTmfDBzvIY5jHDLFTD/ka02UvctfRdeDcsNw9ZRGW7Aim+oP4kXheAbfcxBllLUJ'
      + '4IOqL5/p94x+HpF1ippOPji0O7x47jQls8LO2Drct1OrZHmS6+r/rFHXUrVbT30Sz3A/BtK9JPWPQNE/1D3VObaTfejalH3I9pSN'
      + '1lLYs87UaF2V4Bkb6rhkofR1TIxG/0i1M1f/AFBLAwQUAAAACADIcZ5dCWuaqjAyAADhYAIAGAAAAHhsL3dvcmtzaGVldHMvc2hl'
      + 'ZXQxLnhtbL3dXW9dR3bm8a9CqIG+CiLt835atoGw3qt3VxXSmQwwd2ybtoSWRIWi2/F8+iEpnkrv3Wv9vXdfzE0i68daWtJ6JCQP'
      + 'JPKbX+7u//rl3e3tw9V/f/zw6cu3r949PHz+w+vXX75/d/vx5su/3n2+/fQoP97df7x5ePzP+59ef/l8f3vzw/Ojjx9eb968Obz+'
      + 'ePP+06vvvnn+vnb/3Td3Pz98eP/ptt1fffn548eb+1+vbz/c/fLtq+HV5Tv+/f1P7x6evuP1d998vvnp9s+3D//rc7t//K/XfcoP'
      + '7z/efvry/u7T1f3tj9+++rfhD2375vnF84f85/vbX7783bevvry7+yXcv/9hfPyhvzz/YE8/u7/c3f31idMP37568+rpR/t0e/Xr'
      + 'nz9/eP/841893H0eb398MLcfPjz+GJtXVzffP7z/2217/LBvX/3l7uHh7uOTP27+cPPw+F0/3t/939tPz1vcfrh9/NjH/b4+eRnx'
      + '9JP8r5eNX/Wf0NMKf//ty+b++Vf28VfqLzdfbs3dh//9/oeHd9++Or26+uH2x5ufPzz8+90v8fblV2v/NO/7uw9fnv/n1S9fP3bY'
      + 'vbr6/ucvj4u+PH7a4OHXD4/Lbt+8uvr4/tPzd328+e+XX/C/e7s5/fbbzcvbzezt4zq/+Xb78nY7e7s9/Pbb3cvb3fzHPf/22/3L'
      + '2/387YKf7+Hl7WH2dvfmt98eX94e5z/u8bffnl7enuY3Gn777fnl7fmfuNHw5hKON//M6x6tebaW/JyHS7iGfyZdwyVewzxfi15f'
      + 'AjbME7ZZsvklYsM/ZGzJj30J2fCcstdff1M//4lgbx5uvvvm/u6Xq/vnp0+/87c9ev3PgseZz9//+EM/feC/ff2Ox8Uf8f2npz9+'
      + '//xw/6jvH+c+fPen3/9uszm+vfry+98dT6fz229ePzz+qE/2+vuXCddfJ5yUCfH55f7t1cPjqO3u7SdhhOER5aenLXZvf7368v7T'
      + 'O+G95fePr4+bt897bN/eXH3/7vmbw9urD+9fdrp6/q6j+PNzPPzPX6f/x1V7mnF+c3579e7nX8U1/cJJ5umn+/gr9und0zcO4i9Z'
      + 'WPZT3g3Hx5/d315+7sKcyHPM08vd/u3nq6eJj79674UZiWf88emnsXv6lX94Jz3PS6///WUZYcgfech/3D+/Hd5++ulxi6+/vtIu'
      + '47Iwf3/1+WnI9vF3xk8vvzO+F6b9iaf96f1z6p4u9NPzNx9/kT4KYwqPCc9vz+e377/+HnucJ6Wvfp1yVqb8n5sPd8KrtvQ4f/v6'
      + 'jbuvv5Wefo2m014//snU/3jafP3jaTj85h9Pm6/fMTz/+E//x+L//Lmjk9HJ6uR08joFnaJOSaf8Qpt/pD/qr8YX2v4j/Umnog+s'
      + 'OjVxw8mBt4sPvNUPrJPRyerkdPI6BZ2iTkmnvNUPrL8at/qBdSr6wKpTEzecHHi3+MA7/cA6GZ2sTk4nr1PQKeqUdMo7/cD6q3Gn'
      + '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'
      + 'eG1sUEsFBgAAAAAKAAoAhAIAANxFAAAAAA==';
    function downloadStudentSampleCSV() {
      if(!guard('admin'))return;
      let url,anchor;
      try {
        const raw=atob(STUDENT_SAMPLE_XLSX_BASE64);
        const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
        if(bytes.length!==18550||bytes[0]!==0x50||bytes[1]!==0x4b||bytes[2]!==0x03||bytes[3]!==0x04)throw Error('File mẫu Excel không hợp lệ.');
        const blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
        url=URL.createObjectURL(blob);
        anchor=document.createElement('a');
        anchor.href=url;
        anchor.download='mau-nhap-mon-sinh-vovinam.xlsx';
        anchor.style.display='none';
        document.body.appendChild(anchor);
        anchor.click();
        showToast('Đã tạo file mẫu Excel. Kiểm tra thư mục Tải về.');
      }catch(err){
        showToast('Không tải được file mẫu: '+err.message,'error');
      }finally{
        if(anchor)anchor.remove();
        if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);
      }
    }

    async function importStudentsCSV(e) {
      if(!guard('admin'))return;
      const file=e.target.files?.[0];if(!file)return;
      try{
        const maxSize=/\.xlsx$/i.test(file.name)?25*1024*1024:2*1024*1024;
        if(file.size>maxSize)throw Error('File vượt quá '+(maxSize/(1024*1024))+' MB.');
        let input;
        if(/\.xlsx$/i.test(file.name))input=await readStudentXlsx(file);
        else if(/\.csv$/i.test(file.name))input={rows:parseCSV(await file.text()).map((cells,i)=>({rowNo:i+1,cells})),date1904:false};
        else throw Error('Chọn file .xlsx hoặc .csv (không hỗ trợ .xls cũ).');
        const {added,errors}=prepareStudentImport(input.rows,input.date1904);
        const details=errors.slice(0,12).join('\n')+(errors.length>12?'\n… và '+(errors.length-12)+' dòng lỗi nữa.':'');
        if(!added.length)throw Error('Không có dòng hợp lệ. '+(details||'File chưa có dữ liệu.'));
        if(!confirm('Nhập '+added.length+' môn sinh hợp lệ? '+(errors.length?'Bỏ qua '+errors.length+' dòng lỗi/trùng:\n'+details+'\n':'')+'Hệ thống chỉ thêm mới, không ghi đè hồ sơ đang có.'))return;
        if(!allowed('admin')||busy)throw Error('Phiên làm việc đã thay đổi hoặc đang bận. Hãy thử lại.');
        appData.students.push(...added);if(!await saveAppData())return;renderStudents();showToast('Đã nhập '+added.length+' môn sinh; bỏ qua '+errors.length+' dòng.');
      }catch(err){showToast(err.message,'error');}finally{e.target.value='';}
    }

    function exportStudentsCSV() {
      if(!guard('admin'))return;
      const r=appData.students.map(s=>[s.studentCode,s.name,s.dob||s.birthYear,s.address,s.phone,s.personalPhone,s.clb,s.belt,s.examBatch,s.beltDate,statusOn(s),money(s.baseFee,300000),money(s.discount),s.gender,s.zaloPhone,s.enrollmentDate||'',(s.statusHistory||[]).filter(e=>e.date>dateVN()).map(e=>e.date+" "+e.status).join("; ")]);
      downloadExcelTable('danh-sach-mon-sinh-'+getCurrentMonth()+'.xlsx',[[...STUDENT_HEADERS,'Lịch thay đổi sắp tới'],...r],{sheetName:'Môn sinh',widths:[15,30,16,38,20,20,36,18,22,16,18,17,17,14,26,18,38],dateCols:[2,9,15],moneyCols:[11,12],textCols:[0,4,5,14],freezeCols:2});
    }

    function configureStudentExcelUI(){
      const setLabel=(el,label)=>{if(!el)return;const text=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(text)text.textContent=' '+label+' ';};
      const sampleButton=document.querySelector('button[onclick="downloadStudentSampleCSV()"]');
      setLabel(sampleButton,'File mẫu Excel');
      const exportLabels={exportStudentsCSV:'Xuất Excel',exportAttendanceCSV:'Xuất điểm danh Excel',exportTuitionCSV:'Xuất Excel học phí',exportLedgerCSV:'Xuất Excel sổ quỹ',exportAuditCSV:'Xuất nhật ký Excel'};
      for(const [fn,label] of Object.entries(exportLabels))setLabel(document.querySelector('button[onclick="'+fn+'()"]'),label);
      const upload=document.querySelector('input[onchange="importStudentsCSV(event)"]');
      if(upload){upload.accept='.xlsx,.csv';setLabel(upload.parentElement,'Thêm mới Excel / CSV');}
      const addField=(after,id,label,type,placeholder)=>{
        if(document.getElementById(id))return;
        const original=document.getElementById(after);if(!original)return;
        const container=document.createElement('div'),caption=document.createElement('label'),input=document.createElement('input');
        caption.htmlFor=id;caption.className='block text-xs font-bold mb-1';caption.textContent=label;
        input.id=id;input.type=type;input.placeholder=placeholder;input.className=original.className;input.maxLength=type==='tel'?30:4;
        if(id==='stuBirthYear'){input.inputMode='numeric';input.pattern='[0-9]{4}';}
        container.append(caption,input);original.parentElement.after(container);
      };
      const phone=document.getElementById('stuPhone');if(phone){const label=phone.parentElement.querySelector('label');if(label)label.textContent='SĐT phụ huynh';}
      addField('stuPhone','stuPersonalPhone','SĐT cá nhân','tel','Không bắt buộc');
      addField('stuDob','stuBirthYear','Năm sinh (nếu chưa biết ngày)','text','VD: 2013');
      addField('stuBeltDate','stuEnrollmentDate','Ngày vào học','date','Không bắt buộc');
      const enrollment=document.getElementById('stuEnrollmentDate');if(enrollment){enrollment.min='1900-01-01';enrollment.max=dateVN();}
      const gender=document.getElementById('stuGender');if(gender&&!Array.from(gender.options).some(o=>o.value===''))gender.add(new Option('Chưa xác định',''),0);
    }


    // A two-sheet, data-free template. Format codes/phones as text before typing.
    const RESET_FEE_HEADERS=['Mã số','Tháng học','Học phí gốc','Miễn giảm','Số tiền đã thu','Ngày đóng','Trạng thái'];
    function makeStudentResetWorkbook(){
      const blank=(headers,count)=>[headers,...Array.from({length:count},()=>headers.map(()=>''))];
      const pupils=makeTableXlsx(blank(STUDENT_HEADERS,200),{sheetName:'Môn sinh',widths:[16,30,16,38,21,21,35,18,22,16,18,17,17,14,26,18],dateCols:[2,9,15],moneyCols:[11,12],textCols:[0,4,5,14],freezeCols:2,returnParts:true,templateMode:true});
      const fees=makeTableXlsx(blank(RESET_FEE_HEADERS,500),{sheetName:'Học phí',widths:[16,17,19,19,20,18,18],textCols:[0,1,6],dateCols:[5],moneyCols:[2,3,4],freezeCols:1,returnParts:true,templateMode:true});
      pupils['xl/worksheets/sheet2.xml']=fees['xl/worksheets/sheet1.xml'];
      pupils['[Content_Types].xml']=pupils['[Content_Types].xml'].replace('</Types>','<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
      pupils['xl/workbook.xml']=pupils['xl/workbook.xml'].replace('</sheets>','<sheet name="Học phí" sheetId="2" r:id="rId3"/></sheets>');
      pupils['xl/_rels/workbook.xml.rels']=pupils['xl/_rels/workbook.xml.rels'].replace('</Relationships>','<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>');
      return xlsxZip(pupils);
    }
    function downloadResetFile(blob,name){
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      try{a.href=url;a.download=name;a.style.display='none';document.body.append(a);a.click();}
      finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
    }
    function downloadStudentResetTemplate(){
      if(!guard('admin')||busy)return;
      try{downloadResetFile(makeStudentResetWorkbook(),'Mau_Nhap_Lai_Mon_Sinh_Va_Hoc_Phi.xlsx');showToast('Đã tạo file mẫu tổng hợp (2 sheet).');}
      catch(e){showToast(e.message,'error');}
    }
    function resetImportMonth(value,date1904){
      let s=String(value??'').trim(),m,y,match;
      if((match=s.match(/^(20\d{2})[-/](\d{1,2})$/))){[,y,m]=match;}
      else if((match=s.match(/^(\d{1,2})[-/](20\d{2})$/))){[,m,y]=match;}
      else if(typeof value==='number'||/^20\d{2}-\d{2}-\d{2}/.test(s)){
        // Excel sometimes stores MM/YYYY as a true date; do not reject future
        // months because an actual payment may have been made in advance.
        if(typeof value==='number'){
          if(!Number.isInteger(value)||value<=60||value>100000)throw Error('tháng học không hợp lệ');
          s=new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:30)+value*86400000).toISOString().slice(0,10);
        }else{s=s.slice(0,10);}
        const d=new Date(s+'T00:00:00Z');
        if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error('tháng học không hợp lệ');
        [y,m]=s.split('-');
      }else throw Error('tháng học phải là MM/YYYY');
      const key=y+'-'+m.padStart(2,'0');
      if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(key))throw Error('tháng học không hợp lệ');
      return key;
    }
    function prepareResetFees(rows,date1904,students){
      if(!rows.length||rows[0].rowNo!==1)throw Error('Sheet Học phí phải có tiêu đề ở dòng 1.');
      const aliases=[['maso','mamonsinh'],['thanghoc','thanghocphi'],['hocphigoc','hocphi'],['miengiam'],['sotiendathu','sotien','sotiendadong'],['ngaydong','ngaythu','ngaydonghocphi'],['trangthai','trangthaithu']];
      const headers=rows[0].cells.map(studentImportKey);
      const cols=aliases.map(a=>headers.findIndex(h=>a.includes(h)));
      if(cols.some(i=>i<0)||aliases.some(a=>headers.filter(h=>a.includes(h)).length!==1))throw Error('Sheet Học phí thiếu hoặc trùng tiêu đề. Dùng đúng file mẫu.');
      const byCode=new Map(students.map(st=>[st.studentCode.toLowerCase(),st])),seen=new Set(),fees=[],errors=[];
      const feeNum=(value,fallback)=>{
        if(value==null||value===''){if(fallback!==undefined)return fallback;throw Error('thiếu số tiền đã thu');}
        let s=String(value).trim();
        if(/^\d{1,3}([., ]\d{3})+$/.test(s))s=s.replace(/[., ]/g,'');
        if(!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s>1e9)throw Error('số tiền phải là số nguyên không âm');
        return +s;
      };
      for(const {rowNo,cells} of rows.slice(1)){
        if(!cells.some(v=>v!=null&&v!==''))continue;
        try{
          if(cells.some(v=>v&&typeof v==='object'))throw Error('không dùng công thức hoặc ô lỗi');
          const [code,monthValue,base,discountValue,received,dayValue,status]=cols.map(i=>cells[i]??'');
          const st=byCode.get(String(code).trim().toLowerCase());
          if(!st)throw Error('mã môn sinh không có trong sheet Môn sinh');
          const month=resetImportMonth(monthValue,date1904);
          if(st.enrollmentDate&&month<st.enrollmentDate.slice(0,7))throw Error('tháng học phí trước tháng vào học');
          const key=st.id+'|'+month;if(seen.has(key))throw Error('trùng mã môn sinh và tháng học phí');
          const state=normalizeVN(status),paid=['da thu','da dong'].includes(state);
          if(!paid&&!['chua thu','chua dong'].includes(state))throw Error('trạng thái phải là Đã thu hoặc Chưa thu');
          const baseFee=feeNum(base,st.baseFee),discount=feeNum(discountValue,st.discount),amount=baseFee-discount;
          if(amount<0)throw Error('miễn giảm vượt học phí gốc');
          const cash=feeNum(received,paid?undefined:0),paidAt=studentImportDate(dayValue,false,date1904);
          if(paid&&(!/^20\d{2}-/.test(paidAt)||cash<=0||cash!==amount))throw Error('Đã thu cần ngày đóng, số tiền dương khớp học phí gốc trừ miễn giảm');
          if(!paid&&(cash!==0||paidAt))throw Error('Chưa thu phải để trống ngày đóng, số tiền đã thu bằng 0 hoặc để trống');
          fees.push({studentCode:st.studentCode,month,baseFee,discount,amount,paid,paidAt});seen.add(key);
        }catch(e){errors.push('Học phí · dòng '+rowNo+': '+e.message);}
      }
      return {fees,errors};
    }
    async function readStudentResetWorkbook(file){
      if(!/\.xlsx$/i.test(file.name)||file.size>25*1024*1024)throw Error('Chọn file .xlsx tối đa 25 MB.');
      const a=await readStudentXlsx(file,'Môn sinh'),b=await readStudentXlsx(file,'Học phí');
      // Reject incomplete column sets rather than silently defaulting missing columns.
      const headers=a.rows[0]?.cells.map(studentImportKey)||[];
      if(STUDENT_HEADERS.some(h=>headers.filter(x=>x===studentImportKey(h)).length!==1))throw Error('Sheet Môn sinh thiếu hoặc trùng tiêu đề. Hãy dùng đúng file mẫu tổng hợp.');
      const students=prepareStudentImport(a.rows,a.date1904,[]);
      const fee=prepareResetFees(b.rows,b.date1904,students.added);
      const errors=[...students.errors.map(e=>'Môn sinh · '+e),...fee.errors];
      // Explicit replacement always uses a complete, non-empty workbook.
      if(!students.added.length)errors.unshift('Sheet Môn sinh chưa có dữ liệu hợp lệ.');
      return {students:students.added,fees:fee.fees,errors};
    }

    let studentResetDraft=null,studentResetSequence=0;
    const resetEl=id=>document.getElementById(id);
    function clearStudentResetDialog(){
      studentResetSequence++;studentResetDraft=null;
      const d=resetEl('studentResetDialog');if(d?.open)d.close();
      for(const id of ['studentResetPassword','studentResetConfirm','studentResetFile']){const el=resetEl(id);if(el)el.value='';}
      const ack=resetEl('studentResetAck');if(ack)ack.checked=false;
      for(const id of ['studentResetPreview','studentResetError','studentResetBackupStatus']){const el=resetEl(id);if(el)el.textContent='';}
    }
    function configureStudentResetUI(){
      const tab=resetEl('tab-students');if(!tab||resetEl('studentResetCard'))return;
      const card=document.createElement('section');card.id='studentResetCard';
      card.className='space-y-3';
      card.innerHTML=`<section id="studentExcelManagement" class="bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex-1 min-w-[240px]"><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow flex items-center gap-2"><i data-lucide="file-spreadsheet" class="w-5 h-5"></i> Nhập và cập nhật danh sách môn sinh</h3><p class="text-sm text-slate-500 mt-1">Thêm mới hoặc bổ sung thông tin theo mã số đã cấp. Ô trống giữ nguyên, không cần reset.</p></div>
          <div class="flex flex-wrap gap-2"><button type="button" onclick="downloadStudentResetTemplate()" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-white text-xs font-bold">Tải mẫu tổng hợp</button><button type="button" onclick="exportStudentsCSV()" class="px-3 py-2 rounded-xl bg-blue-50 text-blue-800 dark:bg-slate-700 dark:text-white text-xs font-bold">Tải danh sách hiện tại</button><button type="button" onclick="openStudentUpdateDialog('import')" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-xs font-extrabold">Nhập / cập nhật Excel</button></div>
        </div>
      </section>
      <section id="studentResetManagement" class="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div id="studentIndividualResetPanel" class="bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 border border-amber-200 dark:border-amber-800 shadow-sm flex flex-col gap-3">
          <div><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow flex items-center gap-2"><i data-lucide="user-round" class="w-5 h-5 text-amber-600"></i> Reset dữ liệu từng cá nhân</h3><p class="text-sm text-slate-500 mt-1">Xóa điểm danh, học phí theo tháng hoặc toàn thời gian của một môn sinh. Giữ mã số, hồ sơ và tài khoản.</p></div>
          <div class="flex flex-col sm:flex-row gap-2"><input id="studentIndividualResetSearch" aria-label="Tìm môn sinh cần reset" placeholder="Tìm tên, mã số, CLB…" oninput="refreshStudentResetPicker()" class="w-full sm:w-2/5 min-w-0 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:bg-slate-900 dark:border-slate-600"/><select id="studentIndividualResetSelect" aria-label="Chọn môn sinh cần reset" onchange="refreshStudentResetPickerButton()" class="w-full sm:flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-600"><option value="">Chọn môn sinh</option></select></div>
          <div class="mt-auto flex flex-wrap items-center justify-between gap-2"><span id="studentIndividualResetCount" class="text-xs text-slate-500" aria-live="polite"></span><button type="button" id="studentIndividualResetButton" onclick="resetIndividualFromPicker()" disabled class="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100 text-xs font-extrabold disabled:opacity-50">Reset cá nhân</button></div>
        </div>
        <div id="studentFullResetPanel" class="bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 border border-rose-200 dark:border-rose-800 shadow-sm flex flex-col gap-3">
          <div><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow flex items-center gap-2"><i data-lucide="database" class="w-5 h-5 text-rose-600"></i> Reset toàn bộ dữ liệu môn sinh</h3><p class="text-sm text-slate-500 mt-1">Xóa toàn bộ hồ sơ, điểm danh, học phí và khóa tài khoản môn sinh/phụ huynh cũ. Cần sao lưu trước khi thực hiện.</p></div>
          <div class="mt-auto flex flex-wrap gap-2 justify-end"><button type="button" onclick="openStudentResetDialog('replace')" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-xs font-extrabold">Reset + nhập Excel</button><button type="button" onclick="openStudentResetDialog('empty')" class="px-4 py-2 rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-100 text-xs font-extrabold">Reset trống</button></div>
        </div>
      </section>`;
      tab.firstElementChild.after(card);
      const d=document.createElement('dialog');d.id='studentResetDialog';d.className='rounded-2xl p-0 w-[min(96vw,720px)] max-w-full max-h-[90vh] overflow-auto bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-2xl border border-slate-200 dark:border-slate-700';
      d.innerHTML=`<div class="p-5 space-y-4"><div class="flex items-start justify-between gap-3"><div><h2 class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow" id="studentResetTitle"></h2><p id="studentResetExisting" class="mt-1 text-sm text-slate-500"></p></div><button type="button" id="studentResetClose" class="rounded-lg bg-slate-100 text-slate-700 px-3 py-2 font-bold" onclick="clearStudentResetDialog()" aria-label="Đóng">✕</button></div><div class="rounded-xl border border-rose-200 bg-rose-50 text-rose-800 p-3 text-sm"><b>Cảnh báo: không thể hoàn tác trực tiếp.</b> Xóa hồ sơ, điểm danh, lịch sử học phí và trạng thái của tất cả môn sinh; khóa tài khoản môn sinh/phụ huynh cũ. Giữ Admin, HLV, chấm công HLV, thu chi khác, tài liệu, logo và ngân hàng.</div><fieldset id="studentResetFields" class="space-y-3"><div id="studentResetFileSection" class="space-y-2"><label for="studentResetFile" class="block text-sm font-bold">1. Chọn file Excel tổng hợp</label><input type="file" id="studentResetFile" accept=".xlsx" class="block max-w-full text-sm" onchange="previewStudentResetFile(event)"/><p class="text-xs text-slate-500">Mã môn sinh phải khớp giữa 2 sheet. Mỗi mã/tháng chỉ có 1 dòng. Không nhập công thức. Nếu không có lịch sử học phí, giữ nguyên tiêu đề sheet Học phí.</p></div><div id="studentResetPreview" class="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-sm" aria-live="polite"></div><div id="studentResetError" class="text-sm text-rose-700 dark:text-rose-300 whitespace-pre-line max-h-48 overflow-auto" role="alert"></div><div class="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-2"><button type="button" id="studentResetBackup" onclick="backupStudentReset()" class="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold text-sm disabled:opacity-50">Tải sao lưu JSON trước khi reset</button><p id="studentResetBackupStatus" class="text-xs text-slate-500" aria-live="polite"></p><label class="flex items-start gap-2 text-sm"><input id="studentResetAck" type="checkbox" class="mt-1" onchange="updateStudentResetControls()"/> Tôi đã kiểm tra file sao lưu tải về và hiểu tài khoản cũ phải cấp lại. JSON không chứa mật khẩu; không thể khôi phục toàn bộ tài khoản từ file này.</label></div><label class="block text-sm font-bold" for="studentResetConfirm">Gõ đúng RESET MON SINH</label><input id="studentResetConfirm" type="text" autocomplete="off" oninput="updateStudentResetControls()" placeholder="RESET MON SINH" class="w-full rounded-xl px-3 py-2 border bg-white dark:bg-slate-900"/><label class="block text-sm font-bold" for="studentResetPassword">Mật khẩu Admin hiện tại</label><input id="studentResetPassword" type="password" autocomplete="current-password" maxlength="128" oninput="updateStudentResetControls()" class="w-full rounded-xl px-3 py-2 border bg-white dark:bg-slate-900"/><div class="flex justify-end gap-2"><button type="button" onclick="clearStudentResetDialog()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold">Hủy</button><button type="button" id="studentResetSubmit" onclick="commitStudentReset()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50" disabled>Xác nhận reset</button></div></fieldset></div>`;
      document.body.append(d);
      d.addEventListener('cancel',e=>{e.preventDefault();if(!studentResetDraft?.working)clearStudentResetDialog();});
    }
    function refreshStudentResetPickerButton(){
      const el=document.getElementById('studentIndividualResetSelect'),button=document.getElementById('studentIndividualResetButton');
      if(el&&button)button.disabled=!allowed('admin')||!el.value;
    }
    function refreshStudentResetPicker(){
      const input=document.getElementById('studentIndividualResetSearch'),el=document.getElementById('studentIndividualResetSelect'),count=document.getElementById('studentIndividualResetCount');
      if(!input||!el||!count)return;
      const selected=el.value,q=normalizeVN(input.value).trim();
      const matches=allowed('admin')?appData.students.filter(st=>!q||normalizeVN([st.studentCode,st.name,st.clb].join(' ')).includes(q)):[];
      el.replaceChildren(new Option(matches.length?'Chọn môn sinh':'Không tìm thấy môn sinh',''),...matches.map(st=>new Option(st.studentCode+' · '+st.name+' · '+st.clb,st.id)));
      el.value=matches.some(st=>st.id===selected)?selected:'';
      count.textContent=matches.length+' môn sinh phù hợp';
      refreshStudentResetPickerButton();
    }
    function resetIndividualFromPicker(){
      if(!guard('admin'))return;
      const id=document.getElementById('studentIndividualResetSelect')?.value;
      if(!id)return showToast('Chọn môn sinh cần reset.','warning');
      openStudentUpdateDialog('individual',id);
    }

    function updateStudentResetControls(){
      const d=studentResetDraft;if(!d)return;
      const ok=d.valid&&d.owner===currentSession?.id&&d.revision===revision;
      resetEl('studentResetFields').disabled=!!d.working;
      resetEl('studentResetClose').disabled=!!d.working;
      resetEl('studentResetBackup').disabled=!ok||d.working;
      resetEl('studentResetAck').disabled=d.backupRevision!==d.revision;
      resetEl('studentResetSubmit').disabled=!(ok&&!d.working&&d.backupRevision===d.revision&&resetEl('studentResetAck').checked&&resetEl('studentResetConfirm').value==='RESET MON SINH'&&resetEl('studentResetPassword').value.length);
    }
    function renderStudentResetPreview(){
      const d=studentResetDraft;if(!d)return;
      const paid=d.fees.filter(f=>f.paid);
      resetEl('studentResetPreview').innerHTML=d.valid?`<div class="grid grid-cols-2 sm:grid-cols-3 gap-2"><div><span class="block text-xs text-slate-500">Môn sinh mới</span><b class="text-lg">${d.students.length}</b></div><div><span class="block text-xs text-slate-500">Khoản đã thu</span><b class="text-lg">${paid.length}</b></div><div><span class="block text-xs text-slate-500">Tổng đã thu</span><b class="text-lg text-emerald-700">${formatVND(paid.reduce((n,f)=>n+f.amount,0))}</b></div></div><p class="text-xs mt-2">Khoản chưa thu: ${d.fees.length-paid.length} · Điểm danh sẽ bắt đầu trống.</p>`:(d.working?'Đang kiểm tra file…':'Chưa có file Excel hợp lệ.');
      if(d.valid&&d.mode==='replace'&&d.students.length){
        const preview=d.students.slice(0,4).map(st=>'<li>'+esc(st.studentCode+' · '+st.name+' · '+st.clb)+'</li>').join('');
        const feePreview=paid.slice(0,4).map(f=>'<li>'+esc(f.studentCode+' · '+f.month.split('-').reverse().join('/')+' · '+formatVND(f.amount)+' · Đóng '+f.paidAt.split('-').reverse().join('/'))+'</li>').join('');
        resetEl('studentResetPreview').insertAdjacentHTML('beforeend','<div class="border-t border-slate-200 dark:border-slate-700 mt-3 pt-2 space-y-2"><div><b class="text-xs">Ví dụ hồ sơ mới</b><ul class="text-xs space-y-1 mt-1">'+preview+'</ul></div>'+(feePreview?'<div><b class="text-xs">Ví dụ học phí đã đóng</b><ul class="text-xs space-y-1 mt-1">'+feePreview+'</ul></div>':'')+'</div>');
      }
      resetEl('studentResetError').textContent=(d.errors||[]).slice(0,30).join('\n')+((d.errors||[]).length>30?'\n… và '+(d.errors.length-30)+' lỗi khác.':'');
      updateStudentResetControls();
    }
    function openStudentResetDialog(mode){
      if(!guard('admin')||busy||attendanceHasPending())return showToast('Hãy lưu xong mọi thay đổi trước khi reset.','warning');
      if(!['empty','replace'].includes(mode))return;
      configureStudentResetUI();clearStudentResetDialog();
      studentResetDraft={mode,owner:currentSession.id,revision,students:[],fees:[],errors:[],valid:mode==='empty',backupRevision:null,working:false};
      resetEl('studentResetTitle').textContent=mode==='replace'?'Reset + nhập dữ liệu từ Excel':'Reset trống toàn bộ môn sinh';
      const previousPaid=Object.values(appData.tuition||{}).flatMap(Object.values).filter(f=>f.paid);
      resetEl('studentResetExisting').textContent='Hiện có '+appData.students.length+' môn sinh · '+previousPaid.length+' khoản đã thu ('+formatVND(previousPaid.reduce((n,f)=>n+money(f.amount),0))+'). Áp dụng tất cả CLB, không phụ thuộc bộ lọc.';
      resetEl('studentResetFileSection').classList.toggle('hidden',mode==='empty');
      resetEl('studentResetSubmit').textContent=mode==='replace'?'Xóa cũ và nhập dữ liệu mới':'Xóa toàn bộ môn sinh';
      renderStudentResetPreview();resetEl('studentResetDialog').showModal();
    }
    async function previewStudentResetFile(e){
      const d=studentResetDraft,file=e.target.files?.[0];if(!d||d.mode!=='replace'||d.working||!file)return;
      const seq=++studentResetSequence;
      d.valid=false;d.working=true;d.students=[];d.fees=[];d.errors=[];d.backupRevision=null;resetEl('studentResetAck').checked=false;resetEl('studentResetBackupStatus').textContent='';
      renderStudentResetPreview();
      try{
        const result=await readStudentResetWorkbook(file);
        if(studentResetDraft!==d||studentResetSequence!==seq)return;
        Object.assign(d,result);d.valid=!d.errors.length;
        // Match server request limits before any destructive request.
        if(new TextEncoder().encode(JSON.stringify({students:d.students,fees:d.fees})).length>2_600_000){d.valid=false;d.errors.push('File quá lớn cho phiên bản này. Chưa có dữ liệu nào bị xóa.');}
      }catch(err){if(studentResetDraft===d)d.errors=[err.message];}
      finally{if(studentResetDraft===d){d.working=false;renderStudentResetPreview();}}
    }
    async function backupStudentReset(){
      const d=studentResetDraft;if(!guard('admin')||busy||!d?.valid||d.working||d.revision!==revision)return;
      d.working=true;d.backupRevision=null;resetEl('studentResetAck').checked=false;updateStudentResetControls();
      try{
        const latest=await api('me');
        if(studentResetDraft!==d||latest.session.id!==d.owner)return;
        if(latest.revision!==d.revision){acceptSnapshot(latest);refreshVisible();throw Error('Dữ liệu đã thay đổi. Đóng cửa sổ, mở lại và kiểm tra file trước khi tiếp tục.');}
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=latest.data;
        downloadResetFile(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}),'vovinam-backup-truoc-reset-'+dateVN()+'-r'+latest.revision+'.json');
        d.backupRevision=latest.revision;resetEl('studentResetBackupStatus').textContent='Đã yêu cầu tải xuống bản sao lưu. Kiểm tra thư mục Tải về và mở file trước khi xác nhận.';
      }catch(err){if(studentResetDraft===d)resetEl('studentResetBackupStatus').textContent=err.message;}
      finally{if(studentResetDraft===d){d.working=false;updateStudentResetControls();}}
    }
    async function commitStudentReset(){
      const d=studentResetDraft;
      if(!guard('admin')||busy||attendanceHasPending()||!d?.valid||d.working||d.owner!==currentSession.id||d.revision!==revision||d.backupRevision!==revision||!resetEl('studentResetAck').checked||resetEl('studentResetConfirm').value!=='RESET MON SINH')return;
      const password=resetEl('studentResetPassword').value;if(!password)return;
      if(!confirm('Xác nhận xóa '+appData.students.length+' môn sinh cũ và nhập '+d.students.length+' môn sinh mới? Tất cả lịch sử điểm danh/học phí cũ và quyền đăng nhập gia đình sẽ bị reset.'))return;
      d.working=true;updateStudentResetControls();setBusy(true);resetEl('studentResetError').textContent='';
      try{
        const result=await api('students_reset',{revision:d.revision,backupRevision:d.backupRevision,backupConfirmed:true,confirmation:'RESET MON SINH',password,mode:d.mode,students:d.students,fees:d.fees});
        acceptSnapshot(result);clearStudentResetDialog();selectedStudentIds.clear();visibleStudentIds=[];currentReceiptCtx=null;setBulkDays('student',[]);attendanceStatsMonth='';
        for(const id of ['stuClbFilter','stuBeltFilter','stuStatusFilter']){const el=resetEl(id);if(el)el.value='all';}
        const search=resetEl('searchStudentInput');if(search)search.value='';
        refreshVisible();showToast('Đã reset '+result.resetSummary.removed+' môn sinh cũ. Đã nhập '+result.resetSummary.imported+' môn sinh và '+result.resetSummary.paid+' khoản đã thu.');
      }catch(err){
        if(err.status===401)clearLocalSession();
        else if(studentResetDraft===d){
          d.backupRevision=null;resetEl('studentResetAck').checked=false;
          resetEl('studentResetError').textContent=err.message+' Không tự thử lại. Hãy tải lại trang và kiểm tra dữ liệu trước khi thực hiện lại.';
          if(err.status===409){try{acceptSnapshot(await api('me'));refreshVisible();}catch{}}
        }
      }finally{
        setBusy(false);if(studentResetDraft===d){resetEl('studentResetPassword').value='';d.working=false;updateStudentResetControls();}
      }
    }


    // Sparse workbook: blank cells do not overwrite existing records. The server
    // resolves codes and monthly fees from the current locked state.
    function readUpdateRows(rows,headers,sheet,parse){
      if(rows.length>10001||!rows.length||rows[0].rowNo!==1)throw Error(sheet+': cần tiêu đề dòng 1 và tối đa 10.000 dòng.');
      const names=Array.from(rows[0].cells,studentImportKey),keys=headers.map(studentImportKey);
      const required=sheet==='Học phí'?keys.slice(0,2):keys.slice(0,1);
      const ignored=new Set(['stt',studentImportKey('Lịch thay đổi sắp tới')]);
      if(sheet==='Môn sinh'){ignored.add('socccd');ignored.add('cccd');}
      const recognized=new Set([...keys,...ignored]);
      if(required.some(k=>!names.includes(k)))throw Error(sheet+': thiếu cột '+(sheet==='Học phí'?'Mã số hoặc Tháng học':'Mã số')+'.');
      const nonblank=names.filter(Boolean);
      if(new Set(nonblank).size!==nonblank.length)throw Error(sheet+': trùng tiêu đề cột.');
      if(nonblank.some(k=>!recognized.has(k)))throw Error(sheet+': có tiêu đề không nhận diện được. Dùng đúng tên cột trong file mẫu.');
      const indexes=keys.map(k=>names.indexOf(k)),result=[],errors=[];
      for(const row of rows.slice(1)){
        if(!row.cells.some(v=>v!==null&&v!==undefined&&v!==''))continue;
        try{
          if(row.cells.some((v,i)=>!ignored.has(names[i])&&v&&typeof v==='object'))throw Error('Không sử dụng công thức hoặc ô lỗi Excel.');
          if(row.cells.some((v,i)=>!importCellBlank(v)&&!names[i]))throw Error('Có dữ liệu ở cột không có tiêu đề.');
          result.push(parse(indexes.map(i=>i<0?'':row.cells[i]??'')));
        }catch(e){errors.push(sheet+' · dòng '+row.rowNo+': '+e.message);}
      }
      return {result,errors};
    }
    const importCellBlank=v=>v==null||String(v).trim()==='';
    function updateCellMoney(v){
      let s=String(v).trim();if(/^\d{1,3}([., ]\d{3})+$/.test(s))s=s.replace(/[., ]/g,'');
      if(!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s>1e9)throw Error('Số tiền phải là số nguyên không âm.');
      return +s;
    }
    function updateCellCode(v){const s=String(v??'').trim();if(!/^[A-Za-z0-9@._+-]{1,80}$/.test(s))throw Error('Mã số thiếu hoặc không hợp lệ.');return s;}
    function prepareUpdateWorkbook(a,b){
      const profiles=a?readUpdateRows(a.rows,STUDENT_HEADERS,'Môn sinh',v=>{
        const studentCode=updateCellCode(v[0]),fields={};
        const textFields={1:'name',3:'address',4:'phone',5:'personalPhone',6:'clb',7:'belt',8:'examBatch',13:'gender',14:'zaloPhone'};
        for(const [i,key] of Object.entries(textFields))if(!importCellBlank(v[i]))fields[key]=String(v[i]).trim();
        if(!importCellBlank(v[2])){const birth=studentImportDate(v[2],true,a.date1904);fields[birth.length===4?'birthYear':'dob']=birth;}
        if(!importCellBlank(v[9]))fields.beltDate=studentImportDate(v[9],false,a.date1904);
        if(!importCellBlank(v[15]))fields.enrollmentDate=studentImportDate(v[15],false,a.date1904);
        if(!importCellBlank(v[10])){const raw=normalizeVN(v[10]);const status=['Đang học','Nghỉ học','Tạm nghỉ'].find(s=>normalizeVN(s)===raw);if(!status)throw Error('Trạng thái không hợp lệ.');fields.status=status;}
        if(!importCellBlank(v[11]))fields.baseFee=updateCellMoney(v[11]);
        if(!importCellBlank(v[12]))fields.discount=updateCellMoney(v[12]);
        return {studentCode,fields};
      }):{result:[],errors:[]};
      const fees=b?readUpdateRows(b.rows,RESET_FEE_HEADERS,'Học phí',v=>{
        const f={studentCode:updateCellCode(v[0]),month:resetImportMonth(v[1],b.date1904)};
        for(const [i,key] of [[2,'baseFee'],[3,'discount'],[4,'received']])if(!importCellBlank(v[i]))f[key]=updateCellMoney(v[i]);
        if(!importCellBlank(v[5]))f.paidAt=studentImportDate(v[5],false,b.date1904);
        if(!importCellBlank(v[6])){const state=normalizeVN(v[6]);if(['da thu','da dong'].includes(state))f.paid=true;else if(['chua thu','chua dong'].includes(state))f.paid=false;else throw Error('Trạng thái phải là Đã thu hoặc Chưa thu.');}
        return f;
      }):{result:[],errors:[]};
      const errors=[...profiles.errors,...fees.errors];
      if(!profiles.result.length&&!fees.result.length&&!errors.length)errors.push('File chưa có dữ liệu cần cập nhật.');
      return {profiles:profiles.result,fees:fees.result,errors};
    }
    async function readStudentUpdateWorkbook(file){
      if(!/\.xlsx$/i.test(file.name)||file.size>25*1024*1024)throw Error('Chọn file .xlsx tối đa 25 MB.');
      const a=await readStudentXlsx(file,'Môn sinh',true),b=await readStudentXlsx(file,'Học phí',true);
      if(!a&&!b)throw Error('Đặt tên sheet Môn sinh hoặc Học phí theo file mẫu.');
      return prepareUpdateWorkbook(a,b);
    }

    let studentUpdateDraft=null;
    const updEl=id=>document.getElementById(id);
    function clearStudentUpdateDialog(){
      studentUpdateDraft=null;
      const dialog=updEl('studentUpdateDialog');if(dialog?.open)dialog.close();
      for(const id of ['studentUpdatePassword','studentUpdateCode','studentUpdateFile']){const el=updEl(id);if(el)el.value='';}
    }
    function configureStudentUpdateUI(){
      if(updEl('studentUpdateDialog'))return;
      const d=document.createElement('dialog');d.id='studentUpdateDialog';d.className='rounded-2xl p-0 max-w-full max-h-[90vh] overflow-auto bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-2xl border border-slate-200 dark:border-slate-700';
      d.style.width='min(96vw,760px)';
      d.innerHTML=`<div class="p-5 space-y-4"><div class="flex items-start justify-between gap-3"><div><h2 id="studentUpdateTitle" class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow"></h2><p id="studentUpdateSubtitle" class="mt-1 text-sm text-slate-500"></p></div><button type="button" id="studentUpdateClose" onclick="clearStudentUpdateDialog()" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold" aria-label="Đóng">✕</button></div>
      <fieldset id="studentUpdateFields" class="space-y-4">
      <div id="studentUpdateImportSection" class="space-y-2"><label for="studentUpdateImportMode" class="block font-bold text-sm">Chế độ nhập</label><select id="studentUpdateImportMode" onchange="changeStudentUpdateImportMode()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"><option value="existing">Chỉ cập nhật mã số đã có</option><option value="merge">Thêm mới và cập nhật theo mã số</option></select><label for="studentUpdateFile" class="block font-bold text-sm">Chọn file Excel (.xlsx)</label><input id="studentUpdateFile" type="file" accept=".xlsx" onchange="previewStudentUpdateFile(event)" class="block max-w-full text-sm"/><p class="text-xs text-slate-500">Mã cũ: cập nhật ô có dữ liệu. Mã mới: thêm hồ sơ (cần họ tên). Ô trống giữ nguyên. Học phí khớp mã số + tháng. Có thể dùng 1 sheet Môn sinh hoặc Học phí; chỉ cần Mã số và các cột cần sửa (Học phí cần thêm Tháng học).</p></div>
      <div id="studentUpdateResetSection" class="space-y-3"><div class="rounded-xl border border-rose-200 bg-rose-50 text-rose-800 p-3 text-sm"><b>Chỉ reset môn sinh đang chọn.</b> Hồ sơ, mã số, tài khoản và lịch sử trạng thái vẫn giữ nguyên. Dữ liệu đã xóa cần khôi phục từ bản sao lưu.</div>
      <label class="block text-sm font-bold" for="studentUpdateScope">Phạm vi thời gian</label><select id="studentUpdateScope" onchange="renderIndividualResetSummary()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"></select>
      <div class="flex flex-wrap gap-5"><label class="flex items-center gap-2 text-sm"><input type="checkbox" id="studentUpdateAttendance" onchange="renderIndividualResetSummary()"/> Điểm danh</label><label class="flex items-center gap-2 text-sm"><input type="checkbox" id="studentUpdateTuition" onchange="renderIndividualResetSummary()"/> Học phí</label></div></div>
      <div id="studentUpdatePreview" class="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-sm" aria-live="polite"></div>
      <div id="studentUpdateError" class="text-rose-700 dark:text-rose-300 text-sm whitespace-pre-line max-h-48 overflow-auto" role="alert"></div>
      <div class="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3"><button type="button" id="studentUpdateBackup" onclick="backupStudentUpdate()" class="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold text-sm disabled:opacity-50">Tải sao lưu JSON</button><p id="studentUpdateBackupStatus" class="text-xs text-slate-500"></p><label class="flex items-start gap-2 text-sm"><input type="checkbox" id="studentUpdateAck" class="mt-1" onchange="updateStudentUpdateControls()"/> Tôi đã kiểm tra bản sao lưu và đối chiếu dữ liệu xem trước.</label></div>
      <label id="studentUpdatePaidAckWrap" class="flex items-start gap-2 text-sm text-rose-700 dark:text-rose-300"><input id="studentUpdatePaidAck" type="checkbox" class="mt-1" onchange="updateStudentUpdateControls()"/> Tôi xác nhận thay đổi các khoản học phí đã thu, kể cả hủy xác nhận thu nếu file yêu cầu.</label>
      <div id="studentUpdateAuth" class="space-y-2"><label for="studentUpdateCode" class="block text-sm font-bold">Gõ đúng mã môn sinh để xác nhận</label><input id="studentUpdateCode" type="text" autocomplete="off" maxlength="80" oninput="updateStudentUpdateControls()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"/><label for="studentUpdatePassword" class="block text-sm font-bold">Mật khẩu Admin hiện tại</label><input id="studentUpdatePassword" type="password" autocomplete="current-password" maxlength="128" oninput="updateStudentUpdateControls()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"/></div>
      <div class="flex justify-end gap-2"><button type="button" onclick="clearStudentUpdateDialog()" class="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold">Hủy</button><button type="button" id="studentUpdateSubmit" onclick="commitStudentUpdate()" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold disabled:opacity-50" disabled></button></div></fieldset></div>`;
      document.body.append(d);
      d.addEventListener('cancel',e=>{e.preventDefault();if(!studentUpdateDraft?.working)clearStudentUpdateDialog();});
    }
    function updateStudentUpdateControls(){
      const d=studentUpdateDraft;if(!d)return;
      const own=d.owner===currentSession?.id&&d.revision===revision;
      const paidNeeded=d.mode==='import'&&!!d.summary?.changedPaid;
      const ok=own&&d.valid&&!d.working;
      updEl('studentUpdateFields').disabled=!!d.working;updEl('studentUpdateClose').disabled=!!d.working;
      updEl('studentUpdateBackup').disabled=!ok;
      updEl('studentUpdateAck').disabled=d.backupRevision!==d.revision;
      updEl('studentUpdatePaidAckWrap').classList.toggle('hidden',!paidNeeded);
      const auth=d.mode!=='individual'||(updEl('studentUpdateCode').value===d.studentCode&&updEl('studentUpdatePassword').value.length>0);
      updEl('studentUpdateSubmit').disabled=!(ok&&d.backupRevision===d.revision&&updEl('studentUpdateAck').checked&&(!paidNeeded||updEl('studentUpdatePaidAck').checked)&&auth);
    }
    function openStudentUpdateDialog(mode,id=''){
      if(!guard('admin')||busy||attendanceHasPending())return showToast('Hãy lưu xong các thay đổi trước khi tiếp tục.','warning');
      if(!['individual','import'].includes(mode))return;
      const st=mode==='individual'?appData.students.find(s=>s.id===id):null;
      if(mode==='individual'&&!st)return showToast('Không tìm thấy môn sinh.','warning');
      configureStudentUpdateUI();clearStudentUpdateDialog();
      studentUpdateDraft={mode,studentId:st?.id,studentCode:st?.studentCode,owner:currentSession.id,revision,valid:false,working:false,backupRevision:null,payload:null,summary:null};
      updEl('studentUpdateTitle').textContent=st?'Reset riêng môn sinh':'Nhập bổ sung / cập nhật Excel';
      updEl('studentUpdateSubtitle').textContent=st?st.studentCode+' · '+st.name:'Không xóa các hồ sơ, học phí hoặc điểm danh khác.';
      updEl('studentUpdateImportSection').classList.toggle('hidden',!!st);
      updEl('studentUpdateResetSection').classList.toggle('hidden',!st);
      updEl('studentUpdateAuth').classList.toggle('hidden',!st);
      updEl('studentUpdateSubmit').textContent=st?'Xác nhận reset cá nhân':'Xác nhận cập nhật';
      updEl('studentUpdateSubmit').className='px-4 py-2 rounded-xl font-bold disabled:opacity-50 '+(st?'bg-rose-600 text-white':'bg-vvnBlue text-vvnYellow');
      updEl('studentUpdateError').textContent='';updEl('studentUpdateBackupStatus').textContent='';
      updEl('studentUpdateAck').checked=false;updEl('studentUpdatePaidAck').checked=false;
      if(st){
        const months=new Set([getCurrentMonth(),...Object.keys(appData.attendance||{}).filter(m=>Object.hasOwn(appData.attendance[m],id)),...Object.keys(appData.tuition||{}).filter(m=>Object.hasOwn(appData.tuition[m],id))]);
        updEl('studentUpdateScope').replaceChildren(new Option('Toàn bộ thời gian','all'),...[...months].sort().reverse().map(m=>new Option(m.split('-').reverse().join('/'),m)));
        updEl('studentUpdateScope').value=getCurrentMonth();
        updEl('studentUpdateAttendance').checked=false;updEl('studentUpdateTuition').checked=false;
        updEl('studentUpdateCode').placeholder=st.studentCode;renderIndividualResetSummary();
      }else{updEl('studentUpdateImportMode').value=appData.students.length?'existing':'merge';updEl('studentUpdatePreview').textContent='Chưa chọn file Excel.';updateStudentUpdateControls();}
      updEl('studentUpdateDialog').showModal();
    }
    function renderIndividualResetSummary(){
      const d=studentUpdateDraft;if(!d||d.mode!=='individual')return;
      const id=d.studentId,scope=updEl('studentUpdateScope').value,kinds=[];
      if(updEl('studentUpdateAttendance').checked)kinds.push('attendance');
      if(updEl('studentUpdateTuition').checked)kinds.push('tuition');
      d.payload={studentId:id,scope,kinds};let cells=0,months=0,total=0;
      if(kinds.includes('attendance'))for(const [m,rows] of Object.entries(appData.attendance||{}))if(scope==='all'||scope===m)cells+=Object.values(rows[id]||{}).filter(Boolean).length;
      if(kinds.includes('tuition'))for(const [m,rows] of Object.entries(appData.tuition||{}))if((scope==='all'||scope===m)&&rows[id]){months++;if(rows[id].paid)total+=Number(rows[id].amount||0);}
      d.valid=kinds.length>0&&(cells>0||months>0);updEl('studentUpdateAck').checked=false;
      updEl('studentUpdatePreview').innerHTML=`<b>Dữ liệu sẽ xóa:</b><div class="mt-2 grid grid-cols-2 gap-2"><div>Ô điểm danh: <b>${cells}</b></div><div>Tháng học phí: <b>${months}</b></div><div class="col-span-2 text-rose-700">Tiền đã thu sẽ bỏ ghi nhận: <b>${formatVND(total)}</b></div></div>${d.valid?'':'<p class="mt-2 text-slate-500">Chọn loại dữ liệu và thời gian có bản ghi cần reset.</p>'}`;
      updateStudentUpdateControls();
    }
    function renderStudentUpdateSummary(){
      const d=studentUpdateDraft;if(!d||!d.summary)return;
      const s=d.summary,rows=s.profileExamples.map(r=>'<li>'+esc(r.code+' · '+(r.oldName&&r.oldName!==r.name?r.oldName+' → ':'')+r.name+' · '+r.kind)+'</li>').join('');
      const fees=s.feeExamples.map(r=>'<li>'+esc(r.code+' · '+r.month.split('-').reverse().join('/')+' · '+(r.paid?formatVND(r.amount)+' · '+r.paidAt:'Chưa thu')+' · '+r.kind)+'</li>').join('');
      const changed=s.paidExamples.map(r=>'<li>'+esc(r.code+' · '+r.month+' · '+formatVND(r.oldAmount)+' → '+formatVND(r.newAmount)+' · '+(r.oldDate||'—')+' → '+(r.newDate||'—'))+'</li>').join('');
      updEl('studentUpdatePreview').innerHTML=`<div class="grid grid-cols-2 sm:grid-cols-3 gap-3"><div>Thêm mới hồ sơ<br><b class="text-xl">${s.newStudents}</b></div><div>Cập nhật hồ sơ<br><b class="text-xl">${s.updatedStudents}</b></div><div>Hồ sơ không đổi<br><b class="text-xl">${s.unchangedStudents}</b></div><div>Thêm khoản phí<br><b class="text-xl">${s.newFees}</b></div><div>Cập nhật khoản phí<br><b class="text-xl">${s.updatedFees}</b></div><div>Khoản phí không đổi<br><b class="text-xl">${s.unchangedFees}</b></div></div><p class="my-2">Tổng tiền đã thu của các dòng trong file: <b>${formatVND(s.paidTotal)}</b> (không phải số thu tăng thêm).</p>${s.phoneChanges?'<p class="text-amber-700 font-bold">Có '+s.phoneChanges+' thay đổi SĐT phụ huynh. Liên kết cũ không còn khớp sẽ bị gỡ; Admin cần xác minh và liên kết lại.</p>':''}${rows?'<div class="mt-2 border-t pt-2"><b>Hồ sơ mẫu</b><ul class="text-xs space-y-1">'+rows+'</ul></div>':''}${fees?'<div class="mt-2 border-t pt-2"><b>Học phí mẫu</b><ul class="text-xs space-y-1">'+fees+'</ul></div>':''}${s.changedPaid?'<div class="mt-2 bg-rose-50 text-rose-800 rounded-lg p-2"><b>'+s.changedPaid+' khoản đã thu sẽ thay đổi ('+s.reversedPaid+' khoản thành Chưa thu).</b><ul class="text-xs space-y-1">'+changed+'</ul></div>':''}`;
    }
    function changeStudentUpdateImportMode(){
      const d=studentUpdateDraft;if(!d||d.mode!=='import'||d.working)return;
      updEl('studentUpdateFile').value='';d.valid=false;d.summary=null;d.payload=null;d.backupRevision=null;
      updEl('studentUpdateAck').checked=false;updEl('studentUpdatePaidAck').checked=false;
      updEl('studentUpdateError').textContent='';updEl('studentUpdateBackupStatus').textContent='';
      updEl('studentUpdatePreview').textContent='Chọn lại file Excel để kiểm tra theo chế độ mới.';
      updateStudentUpdateControls();
    }
    async function previewStudentUpdateFile(e){
      const d=studentUpdateDraft,file=e.target.files?.[0];if(!d||d.mode!=='import'||d.working||!file)return;
      d.valid=false;d.working=true;d.summary=null;d.payload=null;d.backupRevision=null;
      updEl('studentUpdateAck').checked=false;updEl('studentUpdatePaidAck').checked=false;updEl('studentUpdateError').textContent='';updEl('studentUpdateBackupStatus').textContent='';updEl('studentUpdatePreview').textContent='Đang kiểm tra file Excel…';updateStudentUpdateControls();
      try{
        const payload=await readStudentUpdateWorkbook(file);
        if(studentUpdateDraft!==d)return;
        if(payload.errors.length)throw Error(payload.errors.slice(0,30).join('\n')+(payload.errors.length>30?'\n… và '+(payload.errors.length-30)+' lỗi khác.':''));
        d.payload={profiles:payload.profiles,fees:payload.fees,existingOnly:updEl('studentUpdateImportMode').value==='existing'};
        if(new TextEncoder().encode(JSON.stringify(d.payload)).length>2_600_000)throw Error('File quá lớn. Hãy chia thành nhiều file bổ sung.');
        const r=await api('students_upsert_preview',{revision:d.revision,...d.payload});
        if(studentUpdateDraft!==d)return;
        d.summary=r.summary;d.valid=true;renderStudentUpdateSummary();
      }catch(err){if(studentUpdateDraft===d){updEl('studentUpdateError').textContent=err.message;updEl('studentUpdatePreview').textContent='Chưa có bản xem trước hợp lệ. Không có dữ liệu nào bị thay đổi.';if(err.status===401)clearLocalSession();}}
      finally{if(studentUpdateDraft===d){d.working=false;updateStudentUpdateControls();}}
    }
    async function backupStudentUpdate(){
      const d=studentUpdateDraft;if(!guard('admin')||busy||!d?.valid||d.working||d.revision!==revision)return;
      d.working=true;d.backupRevision=null;updEl('studentUpdateAck').checked=false;updateStudentUpdateControls();
      try{
        const latest=await api('me');
        if(studentUpdateDraft!==d||latest.session.id!==d.owner)return;
        if(latest.revision!==d.revision){acceptSnapshot(latest);refreshVisible();throw Error('Dữ liệu đã thay đổi. Đóng cửa sổ, mở lại và xem trước lại.');}
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=latest.data;
        downloadResetFile(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}),'vovinam-backup-truoc-cap-nhat-'+dateVN()+'-r'+latest.revision+'.json');
        d.backupRevision=latest.revision;updEl('studentUpdateBackupStatus').textContent='Đã yêu cầu tải sao lưu JSON. Kiểm tra file trên máy trước khi xác nhận.';
      }catch(err){if(studentUpdateDraft===d){updEl('studentUpdateBackupStatus').textContent=err.message;if(err.status===401)clearLocalSession();}}
      finally{if(studentUpdateDraft===d){d.working=false;updateStudentUpdateControls();}}
    }
    async function commitStudentUpdate(){
      const d=studentUpdateDraft;if(!guard('admin')||busy||attendanceHasPending()||!d?.valid||d.working||d.owner!==currentSession.id||d.revision!==revision||d.backupRevision!==revision||!updEl('studentUpdateAck').checked)return;
      const one=d.mode==='individual',paidConfirmed=updEl('studentUpdatePaidAck').checked;
      const password=updEl('studentUpdatePassword').value,confirmation=updEl('studentUpdateCode').value;
      if(one&&(!password||confirmation!==d.studentCode)||!one&&d.summary?.changedPaid&&!paidConfirmed)return;
      if(!confirm(one?'Xác nhận reset dữ liệu đã chọn của '+d.studentCode+'? Mã số và hồ sơ vẫn giữ nguyên.':'Xác nhận cập nhật file Excel theo mã số? Các dữ liệu ngoài file được giữ nguyên.'))return;
      d.working=true;updateStudentUpdateControls();setBusy(true);updEl('studentUpdateError').textContent='';
      try{
        const common={revision:d.revision,backupRevision:d.backupRevision,backupConfirmed:true,...d.payload};
        const r=await api(one?'student_reset_one':'students_upsert_commit',one?{...common,confirmation,password}:{...common,confirmed:true,confirmPaidChanges:paidConfirmed});
        acceptSnapshot(r);clearStudentUpdateDialog();currentReceiptCtx=null;refreshVisible();
        const s=one?r.resetSummary:r.importSummary;
        showToast(one?'Đã reset '+s.studentCode+' · '+s.attendanceCells+' ô điểm danh · '+s.tuitionMonths+' tháng học phí.':'Đã xử lý Excel: thêm '+s.newStudents+', cập nhật '+s.updatedStudents+' hồ sơ; thêm/cập nhật '+(s.newFees+s.updatedFees)+' khoản học phí.');
      }catch(err){
        if(err.status===401)clearLocalSession();
        else if(studentUpdateDraft===d){d.backupRevision=null;updEl('studentUpdateAck').checked=false;updEl('studentUpdateError').textContent=err.message+' Hãy kiểm tra dữ liệu trước khi thực hiện lại.';if(err.status===409){try{acceptSnapshot(await api('me'));refreshVisible();}catch{}}}
      }finally{setBusy(false);if(studentUpdateDraft===d){d.working=false;updEl('studentUpdatePassword').value='';updateStudentUpdateControls();}}
    }

    // Birth date is used only as an explicitly issued first-login password.
    function studentBirthDatePassword(dob){
      if(typeof dob!=='string'||!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(dob)||dob>dateVN())return '';
      const d=new Date(dob+'T00:00:00Z');
      if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==dob)return '';
      return dob.slice(8,10)+dob.slice(5,7)+dob.slice(0,4);
    }
    function configureStudentBirthPasswordUI(stuId){
      const input=document.getElementById('stuPasswordInput'),dob=document.getElementById('stuDob');
      if(!input||!dob)return;
      let choice=document.getElementById('stuUseBirthPassword');
      if(!choice){
        const row=document.createElement('div');
        row.className='mt-3 space-y-1';
        const label=document.createElement('label');label.className='flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200';
        choice=document.createElement('input');choice.type='checkbox';choice.id='stuUseBirthPassword';choice.className='h-4 w-4';
        label.append(choice,document.createTextNode('Tự tạo mật khẩu ban đầu từ ngày sinh (DDMMYYYY)'));
        const hint=document.createElement('p');hint.id='stuBirthPasswordHint';hint.className='text-xs text-slate-600 dark:text-slate-300';
        row.append(label,hint);
        input.parentElement.after(row);
        const refresh=()=>{
          const value=studentBirthDatePassword(dob.value);
          if(choice.disabled)return;
          if(choice.dataset.autoDob==='1'){
            choice.checked=!!value;
            if(!value){input.value='';hint.textContent='Nhập đủ ngày sinh để tự tạo mật khẩu 8 số, hoặc lưu hồ sơ chưa cấp tài khoản.';return;}
          }
          if(!choice.checked)return;
          input.type='password';input.value=value;
          hint.textContent=value?'Đã tự tạo mật khẩu tạm 8 số. Phải xác nhận cấp và đổi ngay ở lần đăng nhập đầu tiên.':'Cần nhập đúng ngày, tháng, năm sinh (không chỉ năm sinh).';
        };
        choice.addEventListener('change',()=>{
          choice.dataset.autoDob='0';
          if(choice.checked)refresh();
          else{input.value='';hint.textContent='Có thể cấp mật khẩu ngẫu nhiên thay cho ngày sinh.';}
        });
        dob.addEventListener('input',refresh);dob.addEventListener('change',refresh);
        input.addEventListener('input',()=>{choice.dataset.autoDob='0';if(choice.checked){choice.checked=false;hint.textContent='Đang sử dụng mật khẩu do quản trị viên nhập.';}});
      }
      choice.checked=false;
      choice.disabled=!!stuId&&studentHasAccount(stuId);
      choice.dataset.autoDob=stuId?'0':'1';
      document.getElementById('stuBirthPasswordHint').textContent=choice.disabled
        ?'Môn sinh đã có tài khoản; giữ nguyên hoặc cấp lại mật khẩu ngẫu nhiên.'
        :stuId?'Chỉ cấp khi xác minh môn sinh/phụ huynh và sẵn sàng đổi ngay. Ngày sinh dễ đoán.':'Nhập đủ ngày sinh để tự tạo mật khẩu tạm. Xác nhận cấp khi lưu; có thể bỏ tích.';
    }

    function openStudentModal(stuId = '') {
      if(!guard('admin'))return;
      const s = stuId ? appData.students.find(x => x.id === stuId) : null;
      document.getElementById('studentModalTitle').textContent = s ? 'Cập nhật môn sinh' : 'Thêm môn sinh mới';
      document.getElementById('stuEditId').value = s?.id || '';
      document.getElementById('stuCode').value = s?.studentCode || nextCode();
      document.getElementById('stuCode').readOnly=!!s&&v8.enabled;
      document.getElementById('stuName').value = s?.name || '';
      document.getElementById('stuDob').value = s?.dob || '';
      document.getElementById('stuBirthYear').value = s?.birthYear || '';
      document.getElementById('stuGender').value = s ? (s.gender || '') : 'Nam';
      document.getElementById('stuPhone').value = s?.phone || '';
      document.getElementById('stuPersonalPhone').value = s?.personalPhone || '';
      document.getElementById('stuZaloPhone').value = s?.zaloPhone || '';
      document.getElementById('stuClb').value = s?.clb || appData.students[0]?.clb || 'Chưa phân CLB';
      document.getElementById('stuBelt').value = s?.belt || 'Lam đai';
      document.getElementById('stuBaseFee').value = s?.baseFee ?? 300000;
      const sel=document.getElementById('stuStatus');
      sel.value=s?.status||'Đang học';sel.disabled=!!s;sel.classList.toggle('hidden',!!s);
      document.getElementById('leaveProfileButton').classList.toggle('hidden',!s);
      document.getElementById('leaveProfileButton').textContent=s?'Trạng thái: '+statusOn(s)+' · Quản lý nghỉ / học lại':'';
      
      document.getElementById('stuAddress').value = s?.address || '';
      document.getElementById('stuDiscount').value=s?.discount||0;
      document.getElementById('stuExamBatch').value=s?.examBatch||'';
      document.getElementById('stuBeltDate').value=s?.beltDate||'';
      const enrollment=document.getElementById('stuEnrollmentDate');if(enrollment){enrollment.max=dateVN();enrollment.value=s?s.enrollmentDate||'':dateVN();}
      document.getElementById('stuPasswordInput').type='password';document.getElementById('stuPasswordInput').value='';
      configureStudentBirthPasswordUI(stuId);
      document.getElementById('studentModal').classList.remove('hidden');
      if (window.lucide) lucide.createIcons();
    }

    function closeStudentModal() {
      document.getElementById('studentModal').classList.add('hidden');
    }

    function copyPhoneToZalo() {
      const phone = document.getElementById('stuPhone').value.replace(/\D/g, '');
      if (!phone) { showToast('Hãy nhập SĐT liên hệ trước!', 'warning'); return; }
      document.getElementById('stuZaloPhone').value = phone;
      showToast('Đã lấy SĐT Zalo từ SĐT liên hệ!');
    }

    function resetStudentPwdInForm() {
      if(!guard('admin'))return;
      const choice=document.getElementById('stuUseBirthPassword');
      if(choice){choice.checked=false;choice.dataset.autoDob='0';document.getElementById('stuBirthPasswordHint').textContent='Đang sử dụng mật khẩu tạm ngẫu nhiên.';}
      const p=crypto.randomUUID().replace(/-/g,'').slice(0,16);
      const input=document.getElementById('stuPasswordInput');input.type='text';input.value=p;
      showToast('Đã tạo mật khẩu tạm. Bấm lưu để áp dụng.');
    }

    function quickResetStudentPassword(stuId) {
      if(!guard('admin'))return; openStudentModal(stuId);resetStudentPwdInForm(); }

    async function saveStudent(e) {
      if(!guard('admin'))return;
      e.preventDefault();
      const id = document.getElementById('stuEditId').value;
      const obj = {
        id: id || crypto.randomUUID(),
        studentCode: document.getElementById('stuCode').value.trim(),
        name: document.getElementById('stuName').value.trim(),
        dob: document.getElementById('stuDob').value,
        birthYear: document.getElementById('stuDob').value ? '' : document.getElementById('stuBirthYear').value.trim(),
        enrollmentDate:document.getElementById('stuEnrollmentDate')?.value??(appData.students.find(s=>s.id===id)?.enrollmentDate||''),
        gender: document.getElementById('stuGender').value,
        phone: document.getElementById('stuPhone').value.trim(),
        personalPhone: document.getElementById('stuPersonalPhone').value.trim(),
        zaloPhone: document.getElementById('stuZaloPhone').value.trim(),
        clb: document.getElementById('stuClb').value.trim() || 'CLB Võ Đường Trung Tâm',
        belt: document.getElementById('stuBelt').value.trim() || 'Lam đai',
        baseFee: money(document.getElementById('stuBaseFee').value,300000),
        discount:money(document.getElementById('stuDiscount').value),
        examBatch:document.getElementById('stuExamBatch').value.trim(),
        beltDate:document.getElementById('stuBeltDate').value,
        status: appData.students.find(s=>s.id===id)?.status||document.getElementById('stuStatus').value,
        statusHistory:appData.students.find(s=>s.id===id)?.statusHistory||[],
        address: document.getElementById('stuAddress').value.trim(),
        
      };
      if(!validEnrollmentDate(obj.enrollmentDate))return showToast('Ngày vào học không hợp lệ hoặc sau ngày hiện tại.','error');
      if(obj.birthYear&&(!/^(19|20)\d{2}$/.test(obj.birthYear)||obj.birthYear>dateVN().slice(0,4)))return showToast('Năm sinh không hợp lệ.','error');
      if (!obj.name || !obj.studentCode) return showToast('Cần nhập họ tên và mã môn sinh.', 'error');
      if(appData.students.some(x=>x.id!==id&&normalizeVN(x.studentCode)===normalizeVN(obj.studentCode))) return showToast('Mã môn sinh đã tồn tại.', 'error');
      if(obj.discount>obj.baseFee) return showToast('Miễn giảm không được vượt học phí gốc.', 'error');
      const birthChoice=document.getElementById('stuUseBirthPassword');
      if(birthChoice?.dataset.autoDob==='1'&&!id){birthChoice.checked=!!studentBirthDatePassword(obj.dob);document.getElementById('stuPasswordInput').value=studentBirthDatePassword(obj.dob);}
      const password=document.getElementById('stuPasswordInput').value;
      if(password&&!validPassword(password))return showToast('Mật khẩu tạm cần từ 8 ký tự.','error');
      const useBirthDate=!!document.getElementById('stuUseBirthPassword')?.checked;
      if(useBirthDate){
        if(id&&studentHasAccount(id))return showToast('Môn sinh đã có tài khoản; không cấp lại bằng ngày sinh.','error');
        if(!studentBirthDatePassword(obj.dob))return showToast('Cần nhập đầy đủ ngày, tháng, năm sinh hợp lệ.','error');
        if(!confirm('Cấp mật khẩu tạm theo ngày sinh cho '+obj.name+'? Ngày sinh dễ đoán. Chỉ cấp khi đã xác minh người dùng và họ sẵn sàng đổi mật khẩu ngay.'))return;
      }
      if (id) {
        const idx = appData.students.findIndex(x => x.id === id);
        if (idx >= 0) appData.students[idx] = obj;

      } else {
        appData.students.push(obj);

      }
      if(!await saveAppData())return;
      document.getElementById('stuEditId').value=obj.id;
      if(obj.enrollmentDate&&(appData.students.find(s=>s.id===obj.id)?.enrollmentDate||'')!==obj.enrollmentDate){showToast('Hồ sơ đã lưu nhưng ngày vào học chưa được máy chủ ghi nhận. Kiểm tra phiên bản server/domain.mjs.','error');return;}
      if(password||useBirthDate){
        setBusy(true);
        try{acceptSnapshot(await api('student_password',useBirthDate?{studentId:obj.id,mode:'dob'}:{studentId:obj.id,password}));showToast('Đã lưu hồ sơ và cấp mật khẩu tạm. Cần đổi ở lần đăng nhập đầu tiên.');}
        catch(e){showToast('Hồ sơ đã lưu nhưng tài khoản chưa cấp được: '+e.message,'error');return;}
        finally{setBusy(false);}
      }else showToast('Đã lưu hồ sơ lên máy chủ.');
      document.getElementById('stuPasswordInput').value='';closeStudentModal();renderStudents();
    }

    function configureLeaveUI(){
      const filter=document.getElementById('stuStatusFilter');
      if(filter&&!Array.from(filter.options).some(x=>x.value==='Tạm nghỉ'))filter.add(new Option('Tạm nghỉ','Tạm nghỉ'));
      const sel=document.getElementById('stuStatus');
      if(sel&&!document.getElementById('leaveProfileButton')){
        const btn=document.createElement('button');btn.id='leaveProfileButton';btn.type='button';btn.className='hidden mt-2 text-sm font-bold text-blue-700 dark:text-blue-300 underline';
        btn.onclick=()=>{const id=document.getElementById('stuEditId').value;if(confirm('Mở quản lý trạng thái? Các thay đổi hồ sơ chưa lưu sẽ không được giữ.')){closeStudentModal();deleteStudent(id);}};
        sel.after(btn);
      }
      if(document.getElementById('leaveDialog'))return;
      const dlg=document.createElement('dialog');dlg.id='leaveDialog';dlg.className='rounded-2xl border border-slate-200 shadow-xl p-0 w-full max-w-lg bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100';
      dlg.style.cssText='margin:auto;max-height:90vh;max-width:min(94vw,32rem);overflow:auto;';
      dlg.innerHTML=`<form id="leaveForm" class="p-5 space-y-4">
        <h3 class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Quản lý trạng thái môn sinh</h3>
        <p id="leaveName" class="font-bold"></p>
        <div id="leaveHistory" class="text-xs bg-slate-100 dark:bg-slate-700 rounded-lg p-3 max-h-40 overflow-auto"></div>
        <label class="block text-sm font-bold">Thao tác<select id="leaveAction" class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"><option value="Tạm nghỉ">Tạm nghỉ có ngày trở lại</option><option value="Đang học">Đi học lại / hủy lịch nghỉ chưa bắt đầu</option><option value="Nghỉ học">Nghỉ học (chưa có ngày trở lại)</option></select></label>
        <label class="block text-sm font-bold">Ngày có hiệu lực<input id="leaveStart" type="date" required class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"></label>
        <label id="leaveReturnWrap" class="block text-sm font-bold">Ngày học lại (tự động)<input id="leaveReturn" type="date" class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"></label>
        <label class="block text-sm font-bold">Lý do / ghi chú (không bắt buộc)<textarea id="leaveReason" maxlength="250" rows="2" class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"></textarea></label>
        <p class="text-xs text-slate-500">Giữ nguyên mã, học phí đã thu và điểm danh đã ghi. Lưu sẽ thay lịch tương lai; mốc đã qua được giữ nguyên. Nghỉ trọn tháng: miễn thu nếu chưa đóng.</p>
        <div class="flex justify-end gap-2"><button id="leaveCancel" type="button" class="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold">Hủy</button><button id="leaveSave" type="submit" class="px-4 py-2 rounded-lg bg-vvnBlue text-white font-bold">Lưu thay đổi</button></div>
      </form>`;
      document.body.append(dlg);
      dlg.querySelector('#leaveCancel').onclick=()=>dlg.close();
      dlg.querySelector('#leaveAction').onchange=()=>updateLeaveForm();
      dlg.querySelector('#leaveStart').onchange=()=>updateLeaveForm();
      dlg.querySelector('#leaveForm').onsubmit=saveLeaveStatus;
    }
    let leaveStudentId='';
    function updateLeaveForm(){
      const temp=document.getElementById('leaveAction').value==='Tạm nghỉ', ret=document.getElementById('leaveReturn');
      document.getElementById('leaveReturnWrap').classList.toggle('hidden',!temp);
      ret.required=temp;ret.disabled=!temp;
      const start=document.getElementById('leaveStart').value;
      const d=new Date(start+'T00:00:00Z');if(!isNaN(d.getTime())){d.setUTCDate(d.getUTCDate()+1);ret.min=d.toISOString().slice(0,10);}
    }
    function deleteStudent(stuId){
      if(!guard('admin')||busy)return;
      const st=appData.students.find(s=>s.id===stuId);if(!st)return;
      configureLeaveUI();leaveStudentId=stuId;
      const today=dateVN(),h=st.statusHistory||[];
      document.getElementById('leaveName').textContent=st.name+' · '+st.studentCode+' · '+statusOn(st);
      document.getElementById('leaveHistory').innerHTML='<strong>Mốc trạng thái</strong><div>Ban đầu: '+esc(st.status)+'</div>'+h.map(e=>'<div class="mt-1">'+esc(e.date.split('-').reverse().join('/'))+' · '+esc(e.status)+(e.date>today?' (dự kiến)':'')+(e.reason?' · '+esc(e.reason):'')+'</div>').join('');
      const start=document.getElementById('leaveStart');
      const completed=h.filter(e=>e.date<today).at(-1)?.date;
      const min=today.slice(0,7)+'-01';
      if(completed&&completed>=min){const d=new Date(completed+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);start.min=d.toISOString().slice(0,10);}else start.min=min;
      start.value=today;
      document.getElementById('leaveAction').value=statusOn(st)==='Đang học'?'Tạm nghỉ':'Đang học';
      document.getElementById('leaveReturn').value=h.find(e=>e.date>today&&e.status==='Đang học')?.date||'';
      document.getElementById('leaveReason').value='';updateLeaveForm();
      document.getElementById('leaveDialog').showModal();
    }
    async function saveLeaveStatus(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const st=appData.students.find(s=>s.id===leaveStudentId);if(!st)return;
      const today=dateVN(),date=document.getElementById('leaveStart').value,action=document.getElementById('leaveAction').value,back=document.getElementById('leaveReturn').value,reason=document.getElementById('leaveReason').value.trim(),history=st.statusHistory||[];
      if(!date||date<today.slice(0,7)+'-01'||history.some(x=>x.date>=date&&x.date<today)||action==='Tạm nghỉ'&&(!back||back<=date))return showToast('Ngày không phù hợp hoặc trùng mốc đã qua.','error');
      const next=history.filter(x=>x.date<date&&x.date<=today);
      next.push({date,status:action,reason});
      if(action==='Tạm nghỉ')next.push({date:back,status:'Đang học',reason:'Học lại theo lịch'});
      if(next.length>240)return showToast('Đã đạt giới hạn mốc trạng thái.','error');
      if(!confirm('Lưu thay đổi trạng thái của '+st.name+' từ '+date+'? Lịch tương lai trước đó (nếu có) sẽ được thay thế.'))return;
      st.statusHistory=next;
      const dlg=document.getElementById('leaveDialog'),save=document.getElementById('leaveSave');save.disabled=true;
      try{if(await saveAppData()){dlg.close();refreshVisible();showToast('Đã lưu lịch trạng thái môn sinh.');}}finally{save.disabled=false;}
    }

    async function permanentlyDeleteStudent(stuId) {
      if(!guard('admin')||busy||!safeId(stuId))return;
      const st=appData.students.find(s=>s.id===stuId);if(!st)return showToast('Không tìm thấy môn sinh.','warning');
      // Inform the admin early; the server repeats these checks on locked, current data.
      const blocked=v8.enabled?'':studentDeletionBlockReason(st);
      if(blocked)return showToast(blocked,'warning');
      if(v8.enabled?!confirm('Chuyển '+st.name+' ('+st.studentCode+') vào thùng rác? Điểm danh và học phí của hồ sơ tạm không xuất hiện trong báo cáo; tài khoản bị khóa. Có thể khôi phục sau. Dữ liệu tháng đã khóa sẽ không được chuyển.'):!confirm('XÓA VĨNH VIỄN môn sinh '+st.name+' ('+st.studentCode+')? Hồ sơ và lịch sử trạng thái sẽ bị xóa khỏi danh sách, tài khoản môn sinh liên quan sẽ bị khóa. Thao tác này không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      try{
        acceptSnapshot(await api('student_delete',{studentId:stuId,revision,...(v8.enabled?{confirmed:true}:{})}));
        renderStudents();showToast('Đã xóa môn sinh khỏi danh sách.');
      }catch(e){
        if(e.status===401)clearLocalSession();
        else if(e.status===409){try{acceptSnapshot(await api('me'));renderStudents();}catch{}}
        showToast(e.message+' Chưa xác nhận được việc xóa.','error');
      }finally{setBusy(false);}
    }

    // ==========================================
    // ATTENDANCE (C / V / T / L) BY CLUB & SCHEDULE
    // ==========================================
    function setAttendanceSchedule(mode) {
      attendanceSchedule = mode === '357' ? '357' : '246';
      const btn246 = document.getElementById('attSchedule246');
      const btn357 = document.getElementById('attSchedule357');
      if (btn246 && btn357) {
        btn246.className = attendanceSchedule === '246'
          ? 'px-3 py-1 rounded-lg text-xs font-bold bg-vvnBlueLight text-white shadow'
          : 'px-3 py-1 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200';
        btn357.className = attendanceSchedule === '357'
          ? 'px-3 py-1 rounded-lg text-xs font-bold bg-vvnBlueLight text-white shadow'
          : 'px-3 py-1 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200';
      }
      renderAttendanceTable();
    }

    function populateAttendanceClubFilter() {
      const sel = document.getElementById('attClbFilter');
      if (!sel) return;
      const prev = sel.value || 'all';
      const clubs = Array.from(new Set(appData.students.filter(s=>attendanceMonthStudent(s,getCurrentMonth())).map(s => (s.clb || '').trim()).filter(Boolean))).sort();
      sel.innerHTML = `<option value="all">Tất cả CLB</option>` +
        clubs.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      sel.value = clubs.includes(prev) ? prev : 'all';
    }

    function getScheduleDatesForMonth(monthStr, scheduleMode) {
      const [yearStr, monStr] = String(monthStr || '').split('-');
      const year = Number(yearStr);
      const month = Number(monStr);
      if (!year || !month) return [];
      const daysInMonth = new Date(year, month, 0).getDate();
      // JS getDay(): 0=CN, 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7
      const targetDays = scheduleMode === '357' ? [2, 4, 6] : [1, 3, 5];
      const dayLabels = { 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7' };
      const results = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(year, month - 1, d);
        const dow = dt.getDay();
        if (targetDays.includes(dow)) {
          const dd = String(d).padStart(2, '0');
          const mm = String(month).padStart(2, '0');
          results.push({
            key: `${year}-${mm}-${dd}`,
            dayLabel: dayLabels[dow],
            dateLabel: `${dd}/${mm}`
          });
        }
      }
      return results;
    }

    function getFilteredAttendanceStudents() {
      const clb=document.getElementById('attClbFilter')?.value||'all';
      return appData.students.filter(s=>attendanceMonthStudent(s,getCurrentMonth())&&(clb==='all'||s.clb.trim()===clb));
    }

    // Attendance drafts are kept separate from the last server-confirmed snapshot.
    // The existing save API retains its transactional revision check and all role validation.
    const attendanceDrafts=new Map();
    let attendanceFlight=null,attendanceTimer=null,attendanceFirstEdit=0,attendanceError='',attendanceRecovering=false,attendanceEpoch=0,attendanceOwnsBusy=false,attendanceLockedMonth='',attendanceLockedNodes=[];
    const ATTENDANCE_ORDER=['','C','V','T','P','L'];
    const attendanceKey=(id,day)=>id+'|'+day;
    const attendanceConfirmed=(id,day)=>appData.attendance[day.slice(0,7)]?.[id]?.[day]||'';
    function attendanceValue(id,day){
      return attendanceDrafts.get(attendanceKey(id,day))?.value??attendanceConfirmed(id,day);
    }
    function attendanceCellClass(val){
      return val==='C'?'bg-emerald-500 text-white':val==='V'?'bg-rose-500 text-white':val==='T'?'bg-amber-400 text-vvnBlue':val==='P'?'bg-blue-500 text-white':val==='L'?'bg-purple-500 text-white':'bg-slate-100 dark:bg-slate-700 text-slate-400';
    }
    const attendanceStatusLabel=val=>({C:'Có mặt',V:'Vắng',T:'Đi trễ',P:'Nghỉ có phép',L:'Lễ/Tết'})[val]||'Chưa điểm danh';
    function attendanceHasPending(){return attendanceDrafts.size>0||!!attendanceFlight||attendanceRecovering;}
    function attendanceBeforeUnload(e){
      if(attendanceHasPending()){e.preventDefault();e.returnValue='';}
    }
    function attendanceLock(active){
      if(active&&!attendanceOwnsBusy){
        attendanceOwnsBusy=true;busy=true;attendanceLockedMonth=getCurrentMonth();
        // Keep only the attendance panel interactive; other mutation/navigation flows remain locked.
        const panel=document.getElementById('tab-attendance'),app=document.getElementById('mainApp');
        if(panel&&app&&app.contains(panel)){
          for(let node=panel;node&&node!==app;node=node.parentElement){
            for(const sibling of node.parentElement?.children||[]){
              if(sibling!==node&&!sibling.inert){sibling.inert=true;attendanceLockedNodes.push(sibling);}
            }
          }
        }
        window.addEventListener('beforeunload',attendanceBeforeUnload);
      }else if(!active&&attendanceOwnsBusy){
        for(const node of attendanceLockedNodes)node.inert=false;
        attendanceLockedNodes=[];attendanceOwnsBusy=false;attendanceLockedMonth='';busy=false;
        window.removeEventListener?.('beforeunload',attendanceBeforeUnload);
      }
    }
    function clearAttendanceTimer(){
      if(attendanceTimer!==null)clearTimeout(attendanceTimer);
      attendanceTimer=null;attendanceFirstEdit=0;
    }
    function resetAttendanceQueue(){
      attendanceEpoch++;clearAttendanceTimer();attendanceDrafts.clear();attendanceFlight=null;attendanceError='';attendanceRecovering=false;attendanceLock(false);
    }
    function updateAttendanceSyncUI(){
      const pending=attendanceHasPending(),count=attendanceDrafts.size,wasLocked=attendanceOwnsBusy;
      if(!pending)attendanceError='';
      attendanceLock(pending);
      const status=document.getElementById('attendanceSyncStatus'),save=document.getElementById('attendanceSyncSave'),discard=document.getElementById('attendanceSyncDiscard'),global=document.getElementById('saveState');
      const text=rolePreview?'Chế độ xem trước · không ghi dữ liệu':attendanceError?(count+' ô chưa xác nhận lưu. '+attendanceError):attendanceRecovering?'Đang kiểm tra dữ liệu máy chủ…':attendanceFlight?'Đang lưu điểm danh · '+count+' ô chờ xác nhận':count?'Đã chọn '+count+' ô · tự động lưu…':'Đã đồng bộ điểm danh';
      if(status){status.textContent=text;status.className='text-xs font-bold '+(attendanceError?'text-rose-600 dark:text-rose-400':pending?'text-amber-700 dark:text-amber-300':'text-emerald-700 dark:text-emerald-400');}
      if(save){save.disabled=!count||!!attendanceFlight||attendanceRecovering;save.textContent=attendanceError?'Thử lưu lại':'Lưu ngay';}
      if(discard){discard.disabled=!count||!!attendanceFlight||attendanceRecovering;discard.classList.toggle('hidden',!count);}
      if(global&&(pending||wasLocked))global.textContent=attendanceError?'Điểm danh chưa lưu':pending?'Đang đồng bộ điểm danh…':'Đã đồng bộ';
      renderDailyAttendanceStats();
    }
    // The single-date input remains a quick choice; chips allow arbitrary multiple dates.
    const bulkDateSets={student:new Set(),coach:new Set()};
    const bulkDateInputId=scope=>scope==='coach'?'coachPayBulkDate':'attDaySelect';
    function bulkDayOptions(scope){
      const m=getCurrentMonth(),today=dateVN();
      return scope==='coach'
        ?coachPayCalendar(m).filter(d=>d.date<=today).map(d=>({key:d.date,label:d.label+' '+d.date.slice(8,10)+'/'+d.date.slice(5,7)}))
        :getScheduleDatesForMonth(m,attendanceSchedule).filter(d=>d.key<=today).map(d=>({key:d.key,label:d.dayLabel+' '+d.dateLabel}));
    }
    function selectedBulkDays(scope){
      const picked=bulkDateSets[scope],input=document.getElementById(bulkDateInputId(scope));
      return picked.size?[...picked].sort():input?.value?[input.value]:[];
    }
    function validBulkDays(scope,days){
      const valid=new Set(bulkDayOptions(scope).map(d=>d.key));
      return days.length>0&&days.every(d=>valid.has(d));
    }
    function setBulkDays(scope,days){
      const set=bulkDateSets[scope];set.clear();for(const d of days)set.add(d);
      const input=document.getElementById(bulkDateInputId(scope));
      if(input)input.value=set.size===1?[...set][0]:'';
    }
    function bulkDateControls(scope){
      return `<div id="${scope}BulkDates" class="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 space-y-2">
        <div class="flex flex-wrap gap-2 justify-between items-center"><strong id="${scope}BulkDateCount" class="text-xs text-vvnBlue dark:text-vvnYellow" aria-live="polite">Chọn nhiều ngày</strong><div class="flex gap-2"><button type="button" onclick="selectBulkDates('${scope}',true)" class="px-2 py-1 rounded-md bg-blue-50 dark:bg-slate-700 text-blue-700 dark:text-blue-200 text-xs font-bold">Chọn tất cả ngày</button><button type="button" onclick="selectBulkDates('${scope}',false)" class="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-700 text-xs font-bold">Bỏ chọn ngày</button></div></div>
        <div id="${scope}BulkDateChips" class="flex gap-1.5 flex-wrap" role="group" aria-label="Chọn ngày điểm danh"></div></div>`;
    }
    function renderBulkDateControls(scope){
      const options=bulkDayOptions(scope),valid=new Set(options.map(d=>d.key)),raw=selectedBulkDays(scope),dates=raw.filter(d=>valid.has(d));
      if(dates.length!==raw.length)setBulkDays(scope,dates);
      const chosen=new Set(dates),box=document.getElementById(scope+'BulkDateChips'),label=document.getElementById(scope+'BulkDateCount');
      if(label)label.textContent='Đã chọn '+dates.length+'/'+options.length+' ngày';
      if(box)box.innerHTML=options.map(d=>`<button type="button" data-date="${d.key}" aria-pressed="${chosen.has(d.key)}" onclick="toggleBulkDate('${scope}','${d.key}')" class="px-2.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap ${chosen.has(d.key)?'bg-vvnBlue text-white border-vvnBlue dark:bg-blue-700':'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600'}">${chosen.has(d.key)?'✓ ':''}${esc(d.label)}</button>`).join('')||'<span class="text-xs text-slate-500">Chưa có ngày có thể điểm danh trong tháng/lịch này.</span>';
    }
    function bulkDateSelectionAllowed(scope){
      return !rolePreview&&(scope==='coach'?allowed('admin')&&!busy:scope==='student'&&(allowed('admin')||allowed('coach'))&&(!busy||attendanceOwnsBusy)&&!attendanceRecovering);
    }
    function notifyBulkDateChange(scope){
      renderBulkDateControls(scope);if(scope==='coach')updateCoachPayBulkUI();
      else{
        const days=selectedBulkDays('student'),input=document.getElementById('attendanceStatsDate');
        if(input&&days.length===1){attendanceStatsMonth=getCurrentMonth();input.value=days[0];}
        renderDailyAttendanceStats();
      }
    }
    function singleBulkDateChanged(scope){
      if(!bulkDateSelectionAllowed(scope))return;
      bulkDateSets[scope].clear();notifyBulkDateChange(scope);
    }
    function toggleBulkDate(scope,day){
      if(!bulkDateSelectionAllowed(scope)||!bulkDayOptions(scope).some(d=>d.key===day))return;
      const chosen=new Set(selectedBulkDays(scope));
      if(chosen.has(day))chosen.delete(day);else chosen.add(day);
      setBulkDays(scope,chosen);notifyBulkDateChange(scope);
    }
    function selectBulkDates(scope,all){
      if(!bulkDateSelectionAllowed(scope))return;
      setBulkDays(scope,all?bulkDayOptions(scope).map(d=>d.key):[]);notifyBulkDateChange(scope);
    }
    function bulkDaysLabel(days){return days.map(d=>d.split('-').reverse().join('/')).join(', ');}
    // Daily attendance summary follows the current month, CLB and selected day.
    let attendanceStatsMonth='';
    function coachDailyCount(day,club){
      if(allowed('admin')){
        const names=new Set(coachPayRows(day.slice(0,7)).filter(r=>(club==='all'||r.club===club)&&Number(r.days?.[day]||0)>0).map(r=>r.name.trim().normalize('NFC').toLocaleLowerCase('vi-VN')));
        return names.size;
      }
      if(!allowed('coach')||!appData.coachAttendanceStats)return null;
      const rec=appData.coachAttendanceStats[day.slice(0,7)]?.[day];
      return club==='all'?(rec?.total||0):(rec?.clubs?.find(x=>x[0]===club)?.[1]||0);
    }
    function getDailyAttendanceStats(day){
      const month=getCurrentMonth(),club=document.getElementById('attClbFilter')?.value||'all';
      if(!coachPayDateOK(day)||day.slice(0,7)!==month||!allowed('admin')&&!allowed('coach'))return null;
      const scheduled=getScheduleDatesForMonth(month,attendanceSchedule).some(d=>d.key===day);
      const counts={present:0,absent:0,excused:0,holiday:0,unmarked:0,late:0,coaches:coachDailyCount(day,club),scheduled};
      for(const st of getFilteredAttendanceStudents()){
        if(!canAttend(st,day))continue;
        const v=attendanceValue(st.id,day);
        if(v==='C'||v==='T'){counts.present++;if(v==='T')counts.late++;}
        else if(v==='V')counts.absent++;
        else if(v==='P')counts.excused++;
        else if(v==='L')counts.holiday++;
        else if(scheduled&&(!st.enrollmentDate||st.enrollmentDate<=day))counts.unmarked++;
      }
      return counts;
    }
    function configureAttendanceStats(){
      const panel=document.getElementById('tab-attendance');
      if(!panel||document.getElementById('attendanceDailyStats'))return;
      const box=document.createElement('section');box.id='attendanceDailyStats';
      box.className='bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3';
      box.innerHTML=`<div class="flex flex-wrap gap-2 items-center justify-between"><h3 class="text-sm font-extrabold text-vvnBlue dark:text-vvnYellow">Thống kê điểm danh theo ngày</h3><label class="text-xs font-bold flex items-center gap-2">Ngày thống kê <input id="attendanceStatsDate" type="date" onchange="renderDailyAttendanceStats()" class="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label></div><div id="attendanceStatsCards" class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2"></div><p id="attendanceStatsNote" class="text-xs text-slate-500" role="status"></p>`;
      (document.getElementById('attendanceSyncStatus')?.parentElement?.parentElement||panel.firstElementChild)?.after(box);
      if(!box.parentElement)panel.appendChild(box);
    }
    function renderDailyAttendanceStats(){
      const input=document.getElementById('attendanceStatsDate'),cards=document.getElementById('attendanceStatsCards'),note=document.getElementById('attendanceStatsNote');
      if(!input||!cards)return;
      const m=getCurrentMonth(),today=dateVN(),last=coachPayCalendar(m).at(-1)?.date||'',max=last<today?last:today,min=m+'-01';
      if(attendanceStatsMonth!==m||!input.value||input.value.slice(0,7)!==m||!coachPayDateOK(input.value)){
        attendanceStatsMonth=m;input.value=min<=max?max:'';
      }
      input.min=min;input.max=max;input.disabled=!last||min>max;
      const stats=getDailyAttendanceStats(input.value);
      if(!stats){cards.innerHTML='<p class="col-span-full text-xs text-slate-500">Chưa có ngày thống kê hợp lệ.</p>';if(note)note.textContent='';return;}
      const items=[['Môn sinh đi học',stats.present,'text-emerald-600'],['Môn sinh vắng',stats.absent,'text-rose-600'],['Nghỉ có phép',stats.excused,'text-blue-600'],['Nghỉ lễ',stats.holiday,'text-purple-600'],['Chưa điểm danh',stats.unmarked,'text-slate-500'],['HLV đã chấm công',stats.coaches===null?'—':stats.coaches,'text-vvnBlue dark:text-vvnYellow']];
      cards.innerHTML=items.map(([label,num,cls])=>`<div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3"><p class="text-xs font-bold text-slate-500">${label}</p><p class="text-xl font-extrabold ${cls}">${num}</p></div>`).join('');
      if(note)note.textContent='Đi học gồm cả '+stats.late+' môn sinh đi trễ. HLV được tính nếu đã chấm công ít nhất một buổi trong ngày. '+(!stats.scheduled?'Ngày không thuộc lịch đang chọn; chỉ đếm các ô đã ghi nhận. ':'')+(stats.coaches===null?'Chưa có số liệu HLV từ máy chủ. ':'')+(attendanceHasPending()?'Có điểm danh đang chờ đồng bộ.':'');
    }
    function configureExcusedAttendanceUI(){
      const label=document.getElementById('attMonthLabel');
      const info=label?.parentElement?.parentElement?.querySelector('p');
      if(info&&!info.dataset.attendanceLabels){info.dataset.attendanceLabels='1';info.innerHTML='Chạm từng ô: <strong>C</strong> Có mặt · <strong>V</strong> Vắng · <strong>T</strong> Đi trễ · <strong class="text-blue-600">P</strong> Nghỉ có phép · <strong>L</strong> Lễ/Tết. P, L không tính vào tỷ lệ vắng. N là tạm nghỉ hoặc nghỉ học. — là chưa vào học.';}
      const daySelect=document.getElementById('attDaySelect'),actions=daySelect?.parentElement;
      if(actions&&!document.getElementById('attendanceBulkClear')){
        const mark=actions.querySelector("button[onclick=\"markAllAttendance('C')\"]");
        if(mark){mark.textContent='Điểm danh đồng loạt (C)';mark.title='Có mặt đồng loạt cho các ngày đã chọn';}
        const clear=document.createElement('button');clear.id='attendanceBulkClear';clear.type='button';
        clear.className='px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200 text-xs font-bold';
        clear.textContent='Xóa điểm danh đồng loạt';clear.addEventListener('click',()=>markAllAttendance(''));
        if(mark)mark.after(clear);else actions.appendChild(clear);
        const wrap=document.createElement('div');wrap.className='w-full';wrap.innerHTML=bulkDateControls('student');actions.appendChild(wrap);
        daySelect.addEventListener('change',()=>singleBulkDateChanged('student'));
      }
      const panel=document.getElementById('tab-attendance');
      if(panel&&!document.getElementById('attendanceSyncStatus')){
        const box=document.createElement('div');
        box.className='flex flex-wrap gap-2 items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800';
        box.innerHTML='<div><p id="attendanceSyncStatus" role="status" aria-live="polite" class="text-xs font-bold text-emerald-700">Đã đồng bộ điểm danh</p><p class="text-xs text-slate-500 mt-1">Ô có viền vàng đang chờ xác nhận. Chờ lưu xong trước khi rời trang.</p></div><div class="flex gap-2"><button id="attendanceSyncSave" type="button" onclick="requestAttendanceSave()" class="px-3 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold text-xs disabled:opacity-40" disabled>Lưu ngay</button><button id="attendanceSyncDiscard" type="button" onclick="discardAttendanceDrafts()" class="hidden px-3 py-2 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs" disabled>Bỏ thay đổi chưa lưu</button></div>';
        panel.firstElementChild?.after(box);
        updateAttendanceSyncUI();
      }
      configureAttendanceStats();
    }
    function attendanceRate(s,sessions){
      let absent=0,total=0;
      for(const date of sessions){if(s.enrollmentDate&&date.key<s.enrollmentDate)continue;const val=attendanceValue(s.id,date.key);if(['C','V','T'].includes(val))total++;if(val==='V')absent++;}
      return total?Math.round(absent/total*100):0;
    }
    function attendanceCellProps(s,sess,today){
      const val=attendanceValue(s.id,sess.key),beforeEnrollment=!!s.enrollmentDate&&sess.key<s.enrollmentDate,status=beforeEnrollment?'Chưa vào học':statusOn(s,sess.key),off=status!=='Đang học',pending=attendanceDrafts.has(attendanceKey(s.id,sess.key));
      return {text:val||(beforeEnrollment?'—':off?'N':'-'),label:s.name+' - '+sess.dateLabel+': '+(!val&&off?status:attendanceStatusLabel(val))+(pending?' · Chưa xác nhận lưu':''),title:sess.dayLabel+' '+sess.dateLabel+(off?' · '+status:sess.key>today?' · Chưa đến ngày học':' · '+attendanceStatusLabel(val))+(pending?' · Chưa xác nhận lưu':''),disabled:!!rolePreview||monthLocked(sess.key.slice(0,7))||sess.key>today||off,cls:'w-8 h-8 rounded-lg font-extrabold '+attendanceCellClass(val)+(pending?' ring-2 ring-amber-400 ring-offset-1':'')};
    }
    function renderAttendanceTable() {
      configureExcusedAttendanceUI();
      populateAttendanceClubFilter();
      const m=getCurrentMonth(),today=dateVN();
      document.getElementById('attMonthLabel').textContent=formatMonthDisplay(m);
      const sessions=getScheduleDatesForMonth(m,attendanceSchedule),filteredStudents=getFilteredAttendanceStudents();
      const day=document.getElementById('attDaySelect');const prev=day.value;day.innerHTML='<option value="">Chọn buổi</option>'+sessions.filter(x=>x.key<=today).map(x=>`<option value="${x.key}">${x.dayLabel} ${x.dateLabel}</option>`).join('');day.value=sessions.some(x=>x.key===prev&&x.key<=today)?prev:'';renderBulkDateControls('student');
      document.getElementById('attendanceHeadRow').innerHTML=
        '<th class="px-3 py-3 min-w-[160px] sticky left-0 bg-vvnBlue z-10">Môn sinh</th>'+sessions.map(x=>`<th class="px-2 py-2 text-center whitespace-nowrap leading-tight min-w-[46px]"><div class="text-vvnYellow text-[11px] font-extrabold">${x.dayLabel}</div><div class="text-[10px] font-semibold text-blue-100">${x.dateLabel}</div></th>`).join('')+'<th class="px-3 py-3 text-center whitespace-nowrap">% Vắng</th>';
      document.getElementById('attendanceTableBody').innerHTML=filteredStudents.map(s=>{
        const cells=sessions.map(sess=>{
          const x=attendanceCellProps(s,sess,today);
          return `<td class="p-1 text-center"><button id="att-cell-${esc(s.id)}-${sess.key}" type="button" onclick="cycleAttendance('${esc(s.id)}', '${sess.key}')" aria-label="${esc(x.label)}" ${x.disabled?'disabled':''} title="${esc(x.title)}" class="${x.cls}">${esc(x.text)}</button></td>`;
        }).join('');
        const rate=attendanceRate(s,sessions);
        return `<tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30"><td class="px-3 py-2 font-bold sticky left-0 bg-white dark:bg-slate-800 z-10">${esc(s.name)}<div class="text-[10px] font-normal text-slate-500">${esc(s.clb)}</div></td>${cells}<td id="att-rate-${esc(s.id)}" class="px-3 py-2 text-center font-extrabold ${rate>=50?'text-rose-600':'text-emerald-600'}">${rate}%</td></tr>`;
      }).join('')||`<tr><td colspan="${sessions.length+2}" class="p-6 text-center text-slate-500">Không có môn sinh nào trong CLB đã chọn.</td></tr>`;
      renderDailyAttendanceStats();v7ApplyAttendanceMode();
    }
    function refreshAttendanceCells(entries){
      const m=getCurrentMonth(),today=dateVN(),sessions=getScheduleDatesForMonth(m,attendanceSchedule),byDay=new Map(sessions.map(x=>[x.key,x])),byId=new Map(appData.students.map(s=>[s.id,s])),rates=new Set();
      for(const entry of entries){
        const s=byId.get(entry.id),sess=byDay.get(entry.day),el=document.getElementById('att-cell-'+entry.id+'-'+entry.day);
        if(!s||!sess||!el)continue;
        const x=attendanceCellProps(s,sess,today);el.textContent=x.text;el.className=x.cls;el.title=x.title;el.disabled=x.disabled;el.setAttribute('aria-label',x.label);rates.add(s.id);
      }
      for(const id of rates){const el=document.getElementById('att-rate-'+id);if(el){const rate=attendanceRate(byId.get(id),sessions);el.textContent=rate+'%';el.className='px-3 py-2 text-center font-extrabold '+(rate>=50?'text-rose-600':'text-emerald-600');}}
    }
    function stageAttendance(id,day,value){
      if(rolePreview)return;
      const key=attendanceKey(id,day),base=attendanceConfirmed(id,day),old=attendanceDrafts.get(key);
      // While a write is in flight, even returning to the previous confirmed value is a new intent.
      if(value===base&&!attendanceFlight?.has(key))attendanceDrafts.delete(key);
      else attendanceDrafts.set(key,{id,day,value,base:old?.base??base});
    }
    function scheduleAttendanceSave(){
      if(!attendanceDrafts.size){clearAttendanceTimer();return;}
      if(attendanceFlight||attendanceRecovering||attendanceError)return;
      const now=Date.now();if(!attendanceFirstEdit)attendanceFirstEdit=now;
      if(attendanceTimer!==null)clearTimeout(attendanceTimer);
      const delay=Math.max(0,Math.min(650,1600-(now-attendanceFirstEdit)));
      attendanceTimer=setTimeout(()=>{attendanceTimer=null;void flushAttendance();},delay);
    }
    function withAttendanceDrafts(batch){
      const proposed=structuredClone(appData);
      for(const {id,day,value} of batch.values()){
        const m=day.slice(0,7);
        if(value){proposed.attendance[m]||={};proposed.attendance[m][id]||={};proposed.attendance[m][id][day]=value;}
        else if(proposed.attendance[m]?.[id])delete proposed.attendance[m][id][day];
      }
      return proposed;
    }
    async function flushAttendance(){
      if(rolePreview)return;
      if(!currentSession||!attendanceDrafts.size||attendanceFlight||attendanceRecovering||attendanceError||busy&&!attendanceOwnsBusy)return;
      clearAttendanceTimer();
      const owner=currentSession.id,epoch=attendanceEpoch,batch=new Map(attendanceDrafts);
      attendanceFlight=batch;updateAttendanceSyncUI();
      try{
        const usePatch=v8.enabled;
        const result=usePatch?await api('attendance_patch',{revision,edits:[...batch.values()].map(({id,day,value})=>({id,day,value}))}):await api('save',{revision,data:withAttendanceDrafts(batch)});
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(usePatch){appData=withAttendanceDrafts(batch);revision=result.revision;lastConfirmed=structuredClone(appData);}else acceptSnapshot(result);
        // New taps made during the request remain queued. Only server-confirmed values are removed.
        for(const [key,e] of attendanceDrafts){
          const confirmed=attendanceConfirmed(e.id,e.day);
          if(confirmed===e.value)attendanceDrafts.delete(key);else attendanceDrafts.set(key,{...e,base:confirmed});
        }
        refreshAttendanceCells([...batch.values(),...attendanceDrafts.values()]);
      }catch(e){
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(e.status===401){clearLocalSession();showToast('Phiên đăng nhập đã hết hạn. Điểm danh chưa xác nhận lưu; đăng nhập lại và kiểm tra.','error');return;}
        attendanceError=e.status===409?(v8.enabled?e.message:'Dữ liệu đã thay đổi ở thiết bị khác. Thử lưu lại để kiểm tra xung đột.'):'Không xác nhận được lượt lưu. Kiểm tra kết nối rồi thử lại.';
        showToast('Điểm danh còn thay đổi chưa xác nhận lưu.','warning');
      }finally{
        if(epoch===attendanceEpoch&&currentSession?.id===owner){
          attendanceFlight=null;updateAttendanceSyncUI();
          if(!attendanceError&&attendanceDrafts.size)scheduleAttendanceSave();
        }
      }
    }
    async function requestAttendanceSave(){
      if(!currentSession||!attendanceDrafts.size||attendanceFlight||attendanceRecovering)return;
      if(!attendanceError){await flushAttendance();return;}
      const owner=currentSession.id,epoch=attendanceEpoch;
      attendanceRecovering=true;updateAttendanceSyncUI();
      let conflicts=0;
      try{
        const result=await api('me');
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        acceptSnapshot(result);
        const students=new Map(appData.students.map(s=>[s.id,s]));
        for(const [key,e] of attendanceDrafts){
          const current=attendanceConfirmed(e.id,e.day),student=students.get(e.id);
          if(!student||monthLocked(e.day.slice(0,7))||!canAttend(student,e.day)||e.day>dateVN()||current!==e.base&&current!==e.value){conflicts++;continue;}
          if(current===e.value)attendanceDrafts.delete(key);
          else attendanceDrafts.set(key,{...e,base:current});
        }
        attendanceError=conflicts?conflicts+' ô xung đột hoặc không còn quyền sửa. Không tự ghi đè; hãy bỏ thay đổi chưa lưu và đối chiếu lại.':'';
        renderAttendanceTable();
      }catch(e){
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(e.status===401){clearLocalSession();showToast('Phiên đăng nhập đã hết hạn. Hãy kiểm tra lại điểm danh sau khi đăng nhập.','error');return;}
        attendanceError='Không tải được dữ liệu mới nhất. Kiểm tra kết nối rồi thử lại.';
      }finally{
        if(epoch===attendanceEpoch&&currentSession?.id===owner){attendanceRecovering=false;updateAttendanceSyncUI();}
      }
      if(epoch===attendanceEpoch&&currentSession?.id===owner&&!attendanceError&&attendanceDrafts.size)await flushAttendance();
    }
    async function discardAttendanceDrafts(){
      if(!attendanceDrafts.size||attendanceFlight||attendanceRecovering||!currentSession)return;
      if(!confirm('Bỏ '+attendanceDrafts.size+' ô chưa xác nhận lưu và tải lại dữ liệu từ máy chủ? Các ô đã lưu không bị xóa.'))return;
      const owner=currentSession.id,epoch=attendanceEpoch;clearAttendanceTimer();attendanceRecovering=true;updateAttendanceSyncUI();
      try{
        const result=await api('me');if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        attendanceDrafts.clear();attendanceError='';acceptSnapshot(result);renderAttendanceTable();showToast('Đã tải lại điểm danh trên máy chủ.');
      }catch(e){
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(e.status===401){clearLocalSession();return;}
        attendanceError='Chưa tải được dữ liệu máy chủ; các ô đang chờ vẫn được giữ.';
      }finally{
        if(epoch===attendanceEpoch&&currentSession?.id===owner){attendanceRecovering=false;updateAttendanceSyncUI();}
      }
    }
    function cycleAttendance(stuId,dateKey){
      if(rolePreview||monthLocked(dateKey.slice(0,7)))return;
      if(busy&&!attendanceOwnsBusy||attendanceRecovering)return;
      if(!canAttend(appData.students.find(s=>s.id===stuId),dateKey)||dateKey>dateVN()||!getScheduleDatesForMonth(getCurrentMonth(),attendanceSchedule).some(x=>x.key===dateKey))return;
      const cur=attendanceValue(stuId,dateKey);
      stageAttendance(stuId,dateKey,ATTENDANCE_ORDER[(ATTENDANCE_ORDER.indexOf(cur)+1)%ATTENDANCE_ORDER.length]);
      refreshAttendanceCells([{id:stuId,day:dateKey}]);
      updateAttendanceSyncUI();scheduleAttendanceSave();
    }
    function markAllAttendance(val){
      if(rolePreview||blockLockedMonth(getCurrentMonth()))return;
      if(busy&&!attendanceOwnsBusy||attendanceRecovering||!['','C','L'].includes(val)||!allowed('admin')&&!allowed('coach'))return;
      const dates=selectedBulkDays('student');
      if(!validBulkDays('student',dates))return showToast('Chọn một hoặc nhiều buổi đã đến hạn trong lịch đang chọn.','warning');
      const students=getFilteredAttendanceStudents(),changed=[];
      for(const date of dates)for(const st of students)if(canAttend(st,date)&&attendanceValue(st.id,date)!==val)changed.push({id:st.id,day:date});
      if(!changed.length)return showToast(val?'Không có ô cần đổi trạng thái.':'Các ngày chọn chưa có điểm danh để xóa.','warning');
      const club=document.getElementById('attClbFilter')?.value||'all',scope=club==='all'?'các CLB đang được hiển thị':club,dayLabel=bulkDaysLabel(dates),people=new Set(changed.map(x=>x.id)).size;
      const overwrite=changed.filter(x=>attendanceValue(x.id,x.day)).length;
      const prompt=val?'Đánh dấu '+attendanceStatusLabel(val)+' cho '+people+' môn sinh ('+scope+'), '+dates.length+' ngày: '+dayLabel+'? '+changed.length+' ô sẽ thay đổi.'+(overwrite?' '+overwrite+' ô đã điểm danh sẽ được thay bằng trạng thái mới.':''):'Xóa điểm danh ngày '+dayLabel+' của '+people+' môn sinh ('+scope+')? '+changed.length+' ô về trạng thái chưa điểm danh; không xóa hồ sơ hay dữ liệu ngày khác.';
      if(!confirm(prompt))return;
      for(const x of changed)stageAttendance(x.id,x.day,val);
      refreshAttendanceCells(changed);
      updateAttendanceSyncUI();scheduleAttendanceSave();
    }

    // ==========================================
    // TUITION & RECEIPT
    // ==========================================
    function exportAttendanceCSV(){
      if(!allowed('admin')&&!allowed('coach'))return;
      if(attendanceHasPending())return showToast('Hãy lưu xong điểm danh trước khi xuất Excel.','warning');
      const m=getCurrentMonth(),days=getScheduleDatesForMonth(m,attendanceSchedule);
      const rows=getFilteredAttendanceStudents().map(st=>{const rec=appData.attendance[m]?.[st.id]||{};return [st.studentCode,st.name,st.clb,...days.map(x=>rec[x.key]||(st.enrollmentDate&&x.key<st.enrollmentDate?'Chưa vào học':statusOn(st,x.key)!=='Đang học'?'Nghỉ':'')),days.filter(x=>rec[x.key]==='P').length,getStudentAbsenceRate(st.id,m)];});
      downloadExcelTable('diem-danh-'+m+'.xlsx',[['Mã số','Họ tên','Đơn vị',...days.map(x=>x.dateLabel+'/'+m.slice(0,4)),'Số buổi nghỉ có phép','Tỷ lệ vắng (%)'],...rows],{sheetName:'Điểm danh',widths:[15,30,35,...days.map(()=>14),23,17],textCols:[0],centerCols:days.map((_,i)=>i+3),percentCols:[days.length+4],freezeCols:3});
    }
    function onTuitionMonthChange(val) {
      if (!val) return;
      const gp = document.getElementById('globalMonthPicker');
      if (gp) gp.value = val;
      renderTuitionTable();renderLedger();
    }

    function setTuitionPillFilter(val) {
      tuitionPillFilter = val;
      renderTuitionTable();
    }

    function populateTuitionClubFilter() {
      const sel = document.getElementById('tuitionClbFilter');
      if (!sel) return;
      const prev = sel.value || 'all';
      const clubs = Array.from(new Set(appData.students.map(s => (s.clb || '').trim()).filter(Boolean))).sort();
      sel.innerHTML = `<option value="all">Tất cả CLB</option>` +
        clubs.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      sel.value = clubs.includes(prev) ? prev : 'all';
    }

    function getStudentAbsenceRate(stuId, monthStr) {
      const rec = appData.attendance[monthStr]?.[stuId] || {};
      const enrollment=appData.students.find(s=>s.id===stuId)?.enrollmentDate||'';
      let absent = 0, validTotal = 0;
      Object.entries(rec).forEach(([date,val]) => {
        if(date>dateVN()||!date.startsWith(monthStr)||(enrollment&&date<enrollment))return;
        if (['C','V','T'].includes(val)) validTotal++;
        if (val === 'V') absent++;
      });
      return validTotal > 0 ? Math.round((absent / validTotal) * 100) : 0;
    }

    async function updateStudentFeeField(stuId, field, value) {
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);if(f.notEnrolled){showToast('Tháng này trước ngày vào học, không phát sinh học phí.','warning');renderTuitionTable();return;}if(f.rec.paid){showToast('Học phí đã thu. Hủy xác nhận trước khi điều chỉnh.','warning');renderTuitionTable();return;}
      const num=money(value);const baseFee=field==='baseFee'?num:f.baseFee;const discount=field==='discount'?num:f.discount;
      if(discount>baseFee){showToast('Miễn giảm không được vượt học phí gốc.','error');renderTuitionTable();return;}
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={...f.rec,paid:false,baseFee,discount,amount:baseFee-discount};
      if(!await saveAppData())return;renderTuitionTable();
    }

    // Reuse the existing paidAt field. Older versions stored a Vietnamese
    // local date/time; edited dates use an unambiguous ISO calendar date.
    function validEnrollmentDate(value){
      if(value==='')return true;
      if(typeof value!=='string'||!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(value)||value>dateVN())return false;
      const date=new Date(value+'T00:00:00Z');
      return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
    }
    function displayEnrollmentDate(s){
      const value=s?.enrollmentDate;
      return value&&validEnrollmentDate(value)?value.split('-').reverse().join('/'):'Chưa cập nhật';
    }
    function enrollmentDateMarkup(s,quickEdit=false){
      const date=displayEnrollmentDate(s);
      return '<div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-300"><span>Ngày vào học: <strong>'+esc(date)+'</strong></span>'+
        (quickEdit&&allowed('admin')&&safeId(s.id)?'<button type="button" onclick="openEnrollmentDateDialog(\''+esc(s.id)+'\')" title="Chỉnh sửa ngày vào học" aria-label="Chỉnh sửa ngày vào học" class="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700"><i data-lucide="pencil" class="w-3 h-3"></i> Sửa</button>':'')+'</div>';
    }

    function tuitionPaidDate(value){
      if(typeof value!=='string')return '';
      const text=value.trim();
      if(/^\d{4}-\d{2}-\d{2}$/.test(text))return xlsxDateSerial(text)!==null?text:'';
      const local=text.match(/^(?:\d{1,2}:\d{2}(?::\d{2})?[,\s]+)?(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+\d{1,2}:\d{2}(?::\d{2})?)?$/);
      if(local){
        const iso=local[3]+'-'+local[2].padStart(2,'0')+'-'+local[1].padStart(2,'0');
        return xlsxDateSerial(iso)!==null?iso:'';
      }
      // If a previous import supplied a timezone-qualified ISO timestamp,
      // display the calendar day in Vietnam rather than the UTC day.
      if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(text)&&xlsxDateSerial(text.slice(0,10))!==null){
        const date=new Date(text);
        if(Number.isFinite(date.getTime())){
          const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
          const d=Object.fromEntries(parts.map(p=>[p.type,p.value]));
          return d.year+'-'+d.month+'-'+d.day;
        }
      }
      return '';
    }
    function displayTuitionPaidDate(rec){
      const day=tuitionPaidDate(rec?.paidAt);
      return day?day.split('-').reverse().join('/'):'Chưa xác định';
    }
    function tuitionDateStatusMarkup(stuId,month,rec){
      if(!rec?.paid)return '';
      const date=displayTuitionPaidDate(rec);
      return '<div class="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 whitespace-nowrap"><span class="text-[11px] text-slate-600 dark:text-slate-300">Ngày thu: <strong>'+esc(date)+'</strong></span>'+
        (allowed('admin')&&safeId(stuId)&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)?'<button type="button" onclick="openTuitionDateDialog(\''+esc(stuId)+'\',\''+month+'\')" title="Chỉnh sửa ngày thu" aria-label="Chỉnh sửa ngày thu: '+esc(date)+'" class="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700"><i data-lucide="pencil" class="w-3 h-3"></i> Sửa</button>':'')+'</div>';
    }

    let tuitionDateEdit=null,tuitionDateSaving=false;
    function ensureTuitionDateDialog(){
      let dialog=document.getElementById('tuitionDateDialog');
      if(dialog)return dialog;
      dialog=document.createElement('dialog');
      dialog.id='tuitionDateDialog';
      dialog.setAttribute('aria-labelledby','tuitionDateTitle');
      dialog.className='rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-2xl border border-slate-200 dark:border-slate-700';
      dialog.style.cssText='width:min(92vw,420px);max-width:420px;margin:auto;padding:0;max-height:90vh;overflow:auto;';
      dialog.innerHTML='<form id="tuitionDateForm" class="p-5 space-y-4"><div><h3 id="tuitionDateTitle" class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Chỉnh sửa ngày thu</h3><p id="tuitionDateStudent" class="text-xs font-semibold text-slate-500 mt-1"></p></div><div><label id="tuitionDateLabel" class="block text-sm font-bold mb-2" for="tuitionDateInput">Ngày thực tế thu học phí</label><input id="tuitionDateInput" type="date" required min="1900-03-01" class="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold"><p id="tuitionDateHint" class="text-xs text-slate-500 mt-2">Chỉ thay đổi ngày thu, không thay đổi số tiền hoặc tháng học phí.</p></div><p id="tuitionDateError" role="alert" class="text-xs font-bold text-rose-600 dark:text-rose-400 hidden"></p><div class="flex justify-end gap-2"><button id="tuitionDateCancel" type="button" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-sm font-bold">Hủy</button><button id="tuitionDateSave" type="submit" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-sm font-bold disabled:opacity-50">Lưu ngày thu</button></div></form>';
      document.body.appendChild(dialog);
      document.getElementById('tuitionDateForm').addEventListener('submit',saveTuitionDateDialog);
      document.getElementById('tuitionDateCancel').addEventListener('click',()=>{if(!tuitionDateSaving)dialog.close();});
      dialog.addEventListener('cancel',event=>{if(tuitionDateSaving)event.preventDefault();});
      dialog.addEventListener('close',()=>{tuitionDateEdit=null;document.getElementById('tuitionDateStudent').textContent='';document.getElementById('tuitionDateInput').value='';});
      return dialog;
    }
    function tuitionDateError(message=''){
      const el=document.getElementById('tuitionDateError');
      if(el){el.textContent=message;el.classList.toggle('hidden',!message);}
    }
    function openTuitionDateDialog(stuId,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||tuitionDateSaving||!safeId(stuId)||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return;
      const s=appData.students.find(x=>x.id===stuId),rec=appData.tuition[month]?.[stuId];
      if(!s||!rec?.paid)return showToast('Chỉ được chỉnh ngày của khoản học phí đã thu.','warning');
      const dialog=ensureTuitionDateDialog(),input=document.getElementById('tuitionDateInput');
      tuitionDateEdit={kind:'paid',id:stuId,month,original:rec.paidAt,owner:currentSession.id};
      document.getElementById('tuitionDateTitle').textContent='Chỉnh sửa ngày thu';
      document.getElementById('tuitionDateLabel').textContent='Ngày thực tế thu học phí';
      document.getElementById('tuitionDateHint').textContent='Chỉ thay đổi ngày thu, không thay đổi số tiền hoặc tháng học phí.';
      document.getElementById('tuitionDateSave').textContent='Lưu ngày thu';
      input.required=true;input.min='1900-03-01';
      document.getElementById('tuitionDateStudent').textContent=s.name+' · Tháng '+formatMonthDisplay(month)+' · '+formatVND(rec.amount);
      input.max=dateVN();input.value=tuitionPaidDate(rec.paidAt);
      tuitionDateError('');
      if(!dialog.open)dialog.showModal();
      input.focus();
    }
    function openEnrollmentDateDialog(stuId){
      if(!guard('admin')||busy||tuitionDateSaving||!safeId(stuId))return;
      const s=appData.students.find(x=>x.id===stuId);
      if(!s)return showToast('Không tìm thấy môn sinh.','warning');
      const dialog=ensureTuitionDateDialog(),input=document.getElementById('tuitionDateInput');
      tuitionDateEdit={kind:'enrollment',id:stuId,original:s.enrollmentDate||'',owner:currentSession.id};
      document.getElementById('tuitionDateTitle').textContent='Chỉnh sửa ngày vào học';
      document.getElementById('tuitionDateStudent').textContent=s.name+' · '+s.studentCode+' · '+s.clb;
      document.getElementById('tuitionDateLabel').textContent='Ngày bắt đầu học';
      document.getElementById('tuitionDateHint').textContent='Chỉ hiển thị thu học phí từ tháng vào học. Không xóa dữ liệu cũ; khoản đã thu trước đó được giữ để đối chiếu. Để trống nếu chưa rõ.';
      document.getElementById('tuitionDateSave').textContent='Lưu ngày vào học';
      input.required=false;input.min='1900-01-01';input.max=dateVN();input.value=s.enrollmentDate||'';
      tuitionDateError('');
      if(!dialog.open)dialog.showModal();
      input.focus();
    }
    async function updateEnrollmentDate(stuId,value,original){
      if(!guard('admin')||busy||!safeId(stuId))return false;
      if(!validEnrollmentDate(value)){tuitionDateError('Chọn ngày hợp lệ, không sau ngày hôm nay.');return false;}
      const index=appData.students.findIndex(s=>s.id===stuId),record=appData.students[index];
      if(!record||(record.enrollmentDate||'')!==original){tuitionDateError('Hồ sơ đã thay đổi. Hãy đóng và mở lại để kiểm tra.');return false;}
      if((record.enrollmentDate||'')===value)return true;
      appData.students[index]={...record,enrollmentDate:value};
      if(!await saveAppData()){tuitionDateError('Chưa lưu được ngày vào học. Kiểm tra kết nối hoặc mở lại sau khi tải dữ liệu mới.');return false;}
      if(value&&(appData.students.find(s=>s.id===stuId)?.enrollmentDate||'')!==value){tuitionDateError('Máy chủ chưa lưu được ngày vào học. Kiểm tra đã cập nhật server/domain.mjs cùng phiên bản chưa.');return false;}
      renderTuitionTable();showToast('Đã cập nhật ngày vào học.');
      return true;
    }

    async function updateTuitionPaidDate(stuId,month,value,original){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy)return false;
      if(!safeId(stuId)||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||typeof value!=='string'||xlsxDateSerial(value)===null||value>dateVN()){
        tuitionDateError('Chọn ngày hợp lệ, không sau ngày hôm nay.');return false;
      }
      const rec=appData.tuition[month]?.[stuId];
      if(!appData.students.some(s=>s.id===stuId)||!rec?.paid||rec.paidAt!==original){
        tuitionDateError('Khoản thu đã thay đổi. Hãy đóng cửa sổ và mở lại để kiểm tra.');return false;
      }
      if(tuitionPaidDate(rec.paidAt)===value)return true; // Do not lose a legacy timestamp unnecessarily.
      appData.tuition[month][stuId]={...rec,paidAt:value};
      if(!await saveAppData()){
        tuitionDateError('Chưa lưu được ngày thu. Kiểm tra kết nối hoặc đóng và mở lại sau khi tải dữ liệu mới.');return false;
      }
      if(currentReceiptCtx?.s.id===stuId&&currentReceiptCtx.monthStr===month)currentReceiptCtx.tInfo.paidAt=appData.tuition[month]?.[stuId]?.paidAt;
      renderTuitionTable();showToast('Đã cập nhật ngày thu.');
      return true;
    }
    async function saveTuitionDateDialog(event){
      event.preventDefault();
      if(!tuitionDateEdit||tuitionDateSaving||busy||!allowed('admin')||currentSession.id!==tuitionDateEdit.owner)return;
      const ctx=tuitionDateEdit,dialog=document.getElementById('tuitionDateDialog'),input=document.getElementById('tuitionDateInput'),save=document.getElementById('tuitionDateSave'),cancel=document.getElementById('tuitionDateCancel');
      const value=input.value;tuitionDateError('');tuitionDateSaving=true;input.disabled=save.disabled=cancel.disabled=true;save.textContent='Đang lưu…';
      try{
        const saved=ctx.kind==='enrollment'?await updateEnrollmentDate(ctx.id,value,ctx.original):await updateTuitionPaidDate(ctx.id,ctx.month,value,ctx.original);
        if(saved&&dialog.open)dialog.close();
      }finally{
        tuitionDateSaving=false;input.disabled=save.disabled=cancel.disabled=false;save.textContent=ctx.kind==='enrollment'?'Lưu ngày vào học':'Lưu ngày thu';
      }
    }

    function renderPriorEnrollmentPayments(m,club){
      const body=document.getElementById('tuitionTableBody'),table=body?.closest?.('table');
      if(!table)return;
      let box=document.getElementById('priorEnrollmentPayments');
      if(!box){
        box=document.createElement('details');box.id='priorEnrollmentPayments';
        box.className='mt-3 rounded-xl border border-amber-200 dark:border-amber-700 p-3 text-xs bg-amber-50 dark:bg-slate-800';
        table.parentElement.after(box);
      }
      const records=priorEnrollmentPayments(m,club);
      box.hidden=!records.length;
      if(!records.length){box.replaceChildren();box.open=false;return;}
      const total=records.reduce((n,x)=>n+money(x.rec.amount),0);
      box.innerHTML=`<summary class="cursor-pointer font-bold text-amber-800 dark:text-amber-300">Đối chiếu khoản đã thu trước tháng vào học: ${records.length} khoản · ${formatVND(total)}</summary><p class="mt-2 text-slate-600 dark:text-slate-300">Các khoản cũ vẫn được lưu, không nằm trong danh sách phải thu và tổng chỉ tiêu học phí tháng. Hủy xác nhận chỉ khi ghi nhận nhầm.</p><div class="mt-2 divide-y divide-amber-100 dark:divide-slate-700">${records.map(({s,rec})=>`<div class="py-2 flex flex-wrap justify-between gap-2 items-center"><div><strong>${esc(s.name)}</strong> · ${esc(s.studentCode)} <span class="text-slate-500">· Vào học ${esc(displayEnrollmentDate(s))}</span><div>${formatVND(rec.amount)} · Ngày thu ${esc(displayTuitionPaidDate(rec))}</div></div><div class="flex flex-wrap gap-2"><button type="button" onclick="openReceiptModal('${esc(s.id)}')" class="font-bold text-blue-700 dark:text-blue-300">Phiếu thu cũ</button><button type="button" onclick="togglePaid('${esc(s.id)}')" class="font-bold text-rose-600">Hủy xác nhận</button></div></div>`).join('')}</div>`;
    }
    function renderTuitionTable() {
      populateTuitionClubFilter();
      const m = getCurrentMonth();
      const mDisp = formatMonthDisplay(m);
      const mirror = document.getElementById('tuitionMonthMirror');
      if (mirror) mirror.value = m;
      const clbLabel = document.getElementById('tuitionClbMonthLabel');
      if (clbLabel) clbLabel.textContent = `Tháng ${mDisp}`;

      const clbFilter = document.getElementById('tuitionClbFilter')?.value || 'all';
      const q = normalizeVN(document.getElementById('tuitionSearchInput')?.value || '');

      let totalPaid = 0, paidCount = 0;
      let totalDue = 0, unpaidCount = 0;
      let exemptCount = 0;

      const clbStats = Object.create(null);
      const eligibleStudents=appData.students.filter(s=>tuitionEnrolled(s,m));
      eligibleStudents.forEach(s => {
        const clubName = (s.clb || 'Chưa phân CLB').trim();
        clbStats[clubName] = clbStats[clubName] || { count: 0, shouldPay: 0, paid: 0, due: 0 };
        const {baseFee,discount,mustPay,absRate,isExempt,rec}=feeInfo(s,m);

        if (!isExempt) {
          clbStats[clubName].count++;
          clbStats[clubName].shouldPay += mustPay;
          if (rec.paid) clbStats[clubName].paid += Number(rec.amount ?? mustPay);
          else clbStats[clubName].due += mustPay;
        }
      });

      const scopedStudents = eligibleStudents.filter(s => clbFilter === 'all' || (s.clb || '').trim() === clbFilter);
      let countAll = 0, countPaid = 0, countUnpaid = 0, countExempt = 0;

      const rows = scopedStudents.map(s => {
        const {baseFee,discount,mustPay,absRate,isExempt,rec}=feeInfo(s,m);

        countAll++;
        if (isExempt) {
          exemptCount++;
          countExempt++;
        } else if (rec.paid) {
          totalPaid += Number(rec.amount ?? mustPay);
          paidCount++;
          countPaid++;
        } else {
          totalDue += mustPay;
          unpaidCount++;
          countUnpaid++;
        }

        if (tuitionPillFilter === 'paid' && (isExempt || !rec.paid)) return null;
        if (tuitionPillFilter === 'unpaid' && (isExempt || rec.paid)) return null;
        if (tuitionPillFilter === 'exempt' && !isExempt) return null;
        if (q && !normalizeVN(`${esc(s.name)} ${esc(s.clb)} ${esc(s.belt)} ${esc(s.studentCode || '')}`).includes(q)) return null;

        return { s, baseFee, discount, mustPay, absRate, isExempt, rec };
      }).filter(Boolean);

      const kpiEl = document.getElementById('tuitionKpiCards');
      if (kpiEl) {
        kpiEl.innerHTML = `
          <div class="rounded-2xl p-5 bg-vvnBlue text-white shadow-sm">
            <div class="text-[11px] font-bold uppercase tracking-wider text-blue-200">Học phí đã thu trong tháng</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-vvnYellow mt-1">${formatVND(totalPaid)}</div>
            <div class="text-xs text-blue-200 mt-1">${paidCount} môn sinh đã đóng</div>
          </div>
          <div class="rounded-2xl p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Học phí còn thiếu</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-rose-600 mt-1">${formatVND(totalDue)}</div>
            <div class="text-xs text-slate-500 mt-1">${unpaidCount} môn sinh chưa đóng</div>
          </div>
          <div class="rounded-2xl p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Miễn thu (Nghỉ trọn tháng / ≥80% vắng)</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white mt-1">${exemptCount}</div>
            <div class="text-xs text-slate-500 mt-1">Không tính nợ học phí</div>
          </div>`;
      }

      document.getElementById('clbProgressWrap').innerHTML = Object.entries(clbStats).map(([clb, st]) => `
        <div class="rounded-xl p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">${esc(clb)}</span>
            <span class="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-[10px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">${st.count} HS</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-[11px]">
            <div><div class="text-slate-400">Phải thu</div><div class="font-bold text-slate-800 dark:text-slate-100">${formatVND(st.shouldPay)}</div></div>
            <div><div class="text-slate-400">Đã thu</div><div class="font-bold text-emerald-600">${formatVND(st.paid)}</div></div>
            <div><div class="text-slate-400">Còn thiếu</div><div class="font-bold text-rose-600">${formatVND(st.due)}</div></div>
          </div>
        </div>`).join('') || '<div class="text-xs text-slate-400">Chưa có dữ liệu CLB.</div>';

      const pillsEl = document.getElementById('tuitionFilterPills');
      if (pillsEl) {
        const pills = [
          { key: 'all', label: `Tất cả (${countAll})`, active: 'bg-vvnBlue text-white', idle: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200' },
          { key: 'paid', label: `Đã thu (${countPaid})`, active: 'bg-emerald-600 text-white', idle: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
          { key: 'unpaid', label: `Chưa thu (${countUnpaid})`, active: 'bg-rose-600 text-white', idle: 'bg-rose-50 text-rose-700 border border-rose-200' },
          { key: 'exempt', label: `Nghỉ trọn tháng / Miễn thu (${countExempt})`, active: 'bg-slate-700 text-white', idle: 'bg-slate-100 text-slate-600 border border-slate-200' }
        ];
        pillsEl.innerHTML = pills.map(p =>
          `<button type="button" onclick="setTuitionPillFilter('${p.key}')" class="px-3 py-1.5 rounded-full text-[11px] font-bold transition ${tuitionPillFilter === p.key ? p.active : p.idle}">${p.label}</button>`
        ).join('');
      }

      document.getElementById('tuitionTableBody').innerHTML = rows.map(({ s, baseFee, discount, mustPay, absRate, isExempt, rec }, idx) => `
        <tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30">
          <td class="px-4 py-3 text-xs font-bold text-slate-500 text-center">${idx + 1}</td>
          <td class="px-4 py-3">
            <div class="font-bold text-slate-800 dark:text-vvnYellow">${esc(s.name)}</div>
            <div class="text-[11px] text-slate-500">${esc(s.clb)} • ${esc(s.belt)}</div>
            ${enrollmentDateMarkup(s,true)}
          </td>
          <td class="px-4 py-3 text-right">
            <input type="number" min="0" value="${baseFee}" ${rec.paid?'disabled':''} onchange="updateStudentFeeField('${s.id}', 'baseFee', this.value)"
              class="w-28 text-right px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold outline-none" />
          </td>
          <td class="px-4 py-3 text-right">
            <input type="number" min="0" value="${discount}" ${rec.paid?'disabled':''} onchange="updateStudentFeeField('${s.id}', 'discount', this.value)"
              class="w-24 text-right px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-amber-700 dark:text-amber-300 outline-none" />
          </td>
          <td class="px-4 py-3 text-right font-extrabold text-vvnBlue dark:text-vvnYellow whitespace-nowrap">
            ${isExempt ? '<span class="text-slate-400 line-through">' + formatVND(mustPay) + '</span>' : formatVND(mustPay)}
          </td>
          <td class="px-4 py-3 text-center">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${absRate >= 80 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}">${absRate}%</span>
          </td>
          <td class="px-4 py-3 text-center">
            ${isExempt
              ? '<span class="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">Miễn thu</span>'
              : `<button type="button" onclick="togglePaid('${s.id}')" class="px-3 py-1 rounded-full text-[11px] font-bold transition ${rec.paid ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${rec.paid ? 'Đã thu' : 'Chưa thu'}</button>`}
            ${tuitionDateStatusMarkup(s.id,m,rec)}
          </td>
          <td class="px-4 py-3 text-center">
            <button type="button" onclick="openReceiptModal('${s.id}')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-vvnBlue hover:text-vvnYellow dark:bg-slate-700 text-xs font-bold transition">
              <i data-lucide="receipt" class="w-3.5 h-3.5"></i> Phiếu thu
            </button>
          </td>
        </tr>`).join('') || '<tr><td colspan="8" class="p-8 text-center text-slate-500">Không có dữ liệu phù hợp.</td></tr>';

      renderPriorEnrollmentPayments(m,clbFilter);
      if (window.lucide) lucide.createIcons();
    }

    function exportTuitionCSV() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>tuitionEnrolled(s,m)&&(clb==='all'||s.clb===clb)).map(s=>{const f=feeInfo(s,m);return [s.studentCode,s.name,s.clb,s.belt,f.baseFee,f.discount,f.mustPay,f.absRate,f.isExempt?'Miễn thu':f.rec.paid?'Đã thu':'Chưa thu',f.rec.paid?(tuitionPaidDate(f.rec.paidAt)||f.rec.paidAt||''):'',s.enrollmentDate||''];});
      downloadExcelTable('hoc-phi-'+m+'.xlsx',[['Mã số','Họ tên','Đơn vị','Cấp đai','Học phí gốc','Miễn giảm','Số tiền','Tỷ lệ vắng (%)','Trạng thái','Ngày thu','Ngày vào học'],...rows],{sheetName:'Học phí',widths:[15,30,35,18,18,18,18,17,18,24,18],textCols:[0],moneyCols:[4,5,6],percentCols:[7],dateCols:[9,10],freezeCols:2});
    }

    function exportLedgerCSV() {
      if(!guard('admin'))return;
      const rows=appData.ledger.filter(x=>x.date.startsWith(getCurrentMonth())).map(l=>[l.date,l.category==='coach_pay'?'Chi huấn luyện viên':l.category,l.note,l.qty,l.price,l.amount]);
      downloadExcelTable('so-quy-'+getCurrentMonth()+'.xlsx',[['Ngày','Nhóm','Nội dung','SL','Đơn giá','Thành tiền'],...rows],{sheetName:'Sổ quỹ',widths:[16,24,45,12,18,20],dateCols:[0],moneyCols:[3,4,5]});
    }

    function notifyUnpaidViaZalo() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>{const f=feeInfo(s,m);return tuitionEnrolled(s,m)&&(clb==='all'||s.clb===clb)&&!f.rec.paid&&!f.isExempt;});
      if(!rows.length)return showToast('Không có khoản học phí chưa thu.');copyText(['NHẮC HỌC PHÍ THÁNG '+formatMonthDisplay(m),...rows.map(s=>s.name+' ('+s.studentCode+'): '+formatVND(feeInfo(s,m).mustPay))].join('\n'),'danh sách nhắc học phí');
    }

    async function togglePaid(stuId) {
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);
      if(f.notEnrolled&&!f.rec.paid)return showToast('Tháng này trước ngày vào học, không được thu học phí.','warning');
      if(f.isExempt&&!f.rec.paid)return;
      if(!confirm(f.rec.paid?'Hủy xác nhận khoản thu này?':'Xác nhận đã nhận '+formatVND(f.mustPay)+' từ '+s.name+'?'))return;
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={paid:!f.rec.paid,paidAt:f.rec.paid?'':new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),amount:f.rec.paid?f.rec.amount:f.mustPay,baseFee:f.baseFee,discount:f.discount};
      if(!await saveAppData())return;renderTuitionTable();
    }

    function buildReceiptMessage(s, monthStr, tInfo) {
      return [
        tInfo.paid ? 'PHIẾU THU HỌC PHÍ VOVINAM' : 'THÔNG BÁO HỌC PHÍ VOVINAM',
        `Môn sinh: ${s.name} (${s.studentCode || ''})`,
        `CLB: ${s.clb} | Đai: ${s.belt}`,
        `Tháng: ${formatMonthDisplay(monthStr)}`,
        `Số tiền: ${formatVND(tInfo.amount ?? s.baseFee)}`,
        `Trạng thái: ${tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}`,
        tInfo.paid ? `Ngày thu: ${displayTuitionPaidDate(tInfo)}` : ''
      ].filter(Boolean).join('\n');
    }

    function openReceiptModal(stuId) {
      if(!guard('admin'))return;
      const s = appData.students.find(x => x.id === stuId);
      if (!s) return;
      const m = getCurrentMonth();
      const f=feeInfo(s,m);
      if(f.notEnrolled&&!f.rec.paid)return showToast('Chưa vào học trong tháng này. Không có phiếu thu học phí.','warning');
      const tInfo={...f.rec,amount:f.rec.paid?f.rec.amount:f.mustPay,exempt:f.notEnrolled?false:f.isExempt};
      currentReceiptCtx = { s, monthStr: m, tInfo };

      document.getElementById('receiptContent').innerHTML = `
        <div class="text-center border-b-2 border-vvnBlue pb-3 mb-3">
          <h2 class="text-lg font-extrabold text-vvnBlue uppercase">${tInfo.paid ? 'PHIẾU THU HỌC PHÍ VOVINAM' : 'THÔNG BÁO HỌC PHÍ VOVINAM'}</h2>
          <p class="text-xs text-slate-500">Tháng ${formatMonthDisplay(m)}</p>
        </div>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between"><span class="text-slate-500">Họ tên:</span><strong>${esc(s.name)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-500">Mã HS:</span><strong class="font-mono">${esc(s.studentCode || '---')}</strong></div>
          <div class="flex justify-between"><span class="text-slate-500">CLB / Cấp đai:</span><strong>${esc(s.clb)} • ${esc(s.belt)}</strong></div>
          ${getZaloUrl(s.zaloPhone) ? `<div class="flex justify-between"><span class="text-slate-500">Zalo liên kết:</span><a href="${esc(getZaloUrl(s.zaloPhone))}" target="_blank" rel="noopener" class="font-semibold text-sky-600 hover:underline truncate max-w-[220px]">${esc(getZaloLabel(s.zaloPhone))}</a></div>` : ''}
          <div class="flex justify-between"><span class="text-slate-500">Số tiền:</span><strong class="text-vvnBlue">${formatVND(tInfo.amount ?? s.baseFee)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-500">Trạng thái:</span><strong class="${tInfo.paid ? 'text-emerald-600' : 'text-rose-600'}">${tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ THU' : 'CHƯA THU'}</strong></div>
          ${tInfo.paid ? `<div class="flex justify-between"><span class="text-slate-500">Ngày thu:</span><strong>${esc(displayTuitionPaidDate(tInfo))}</strong></div>` : ''}
        </div>`;

      const zaloDisplay = document.getElementById('receiptZaloDisplay');
      const zaloCheck = document.getElementById('receiptSendZaloCheck');
      const zaloBtn = document.getElementById('receiptSendZaloBtn');
      const zaloUrl = getZaloUrl(s.zaloPhone);
      if (zaloUrl) {
        zaloDisplay.textContent = getZaloLabel(s.zaloPhone);
        zaloCheck.disabled = false;
        zaloCheck.checked = !!document.getElementById('autoZaloOnReceipt')?.checked;
        zaloBtn.classList.remove('opacity-50', 'pointer-events-none');
      } else {
        zaloDisplay.textContent = 'Chưa có SĐT / link Zalo';
        zaloCheck.checked = false;
        zaloCheck.disabled = true;
        zaloBtn.classList.add('opacity-50', 'pointer-events-none');
      }
      document.getElementById('receiptModal').classList.remove('hidden');
    }

    function closeReceiptModal() {
      document.getElementById('receiptModal').classList.add('hidden');
    }

    function copyCurrentReceipt() {
      if (!currentReceiptCtx) return;
      copyText(buildReceiptMessage(currentReceiptCtx.s, currentReceiptCtx.monthStr, currentReceiptCtx.tInfo), 'nội dung phiếu thu');
    }

    function sendCurrentReceiptToZalo() {
      if (!currentReceiptCtx) return;
      const { s, monthStr, tInfo } = currentReceiptCtx;
      const zaloUrl = getZaloUrl(s.zaloPhone);
      copyText(buildReceiptMessage(s, monthStr, tInfo), 'nội dung phiếu thu');
      if (!zaloUrl) { showToast('Môn sinh chưa có SĐT hoặc link Zalo!', 'warning'); return; }
      window.open(zaloUrl, '_blank', 'noopener');
    }

    function exportReceiptWithZalo() {
      if (document.getElementById('receiptSendZaloCheck')?.checked) sendCurrentReceiptToZalo();
      window.print();
    }

    // ==========================================
    // LEDGER & GEAR PROFIT
    // ==========================================
    // ==========================================
    // COACH ATTENDANCE AND MONTHLY PAYROLL (ADMIN)
    // ==========================================
    let coachPayDraft=null,coachPaySaving=false;
    const coachPayMonthValid=m=>typeof m==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(m);
    const coachPayRows=m=>Array.isArray(appData.coachPayroll?.[m])?appData.coachPayroll[m]:[];
    const coachPayRow=(m,id)=>coachPayRows(m).find(r=>r.id===id);
    const coachPayTotals=r=>{const sessions=Object.values(r.days||{}).reduce((n,v)=>n+Number(v||0),0),workPay=sessions*Number(r.rate||0);return {sessions,workPay,total:workPay+Number(r.bonus||0)};};
    const coachPayKey=r=>JSON.stringify([r.name,r.club||''].map(v=>String(v).trim().normalize('NFC').toLocaleLowerCase('vi-VN')));
    const coachPayFingerprint=r=>JSON.stringify([r.id,r.name,r.club||'',Number(r.rate),Number(r.bonus),r.paidDate||'',Object.entries(r.days||{}).sort((a,b)=>a[0].localeCompare(b[0]))]);
    function coachPayCalendar(month){
      if(!coachPayMonthValid(month))return [];
      const [y,m]=month.split('-').map(Number),n=new Date(Date.UTC(y,m,0)).getUTCDate(),labels=['CN','T2','T3','T4','T5','T6','T7'];
      return Array.from({length:n},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0');return {date,day:i+1,label:labels[new Date(date+'T00:00:00Z').getUTCDay()]};});
    }
    function coachPayNumber(v,max=1e9){
      if(typeof v==='string'&&!/^\d+$/.test(v.trim()))return null;
      if(typeof v!=='string'&&typeof v!=='number')return null;
      const n=Number(v);return Number.isSafeInteger(n)&&n>=0&&n<=max?n:null;
    }
    function coachPayDateOK(date){
      return typeof date==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(date)&&xlsxDateSerial(date)!==null&&date<=dateVN();
    }
    // Bulk actions apply only to a selected date and explicitly selected unpaid HLV rows.
    const coachPayBulkSelection=new Set();
    let coachPayBulkMonth='';
    function resetCoachPayBulk(){
      coachPayBulkSelection.clear();coachPayBulkMonth='';setBulkDays('coach',[]);
    }
    function prepareCoachPayBulk(month,rows){
      const date=document.getElementById('coachPayBulkDate'),qty=document.getElementById('coachPayBulkQty');
      if(coachPayBulkMonth!==month){
        coachPayBulkSelection.clear();coachPayBulkMonth=month;setBulkDays('coach',[]);
        if(date)date.value=dateVN().startsWith(month)?dateVN():'';
        if(qty)qty.value='1';
      }
      const selectable=new Set(rows.filter(r=>!r.paidDate).map(r=>r.id));
      for(const id of coachPayBulkSelection)if(!selectable.has(id))coachPayBulkSelection.delete(id);
      if(date){
        const end=coachPayCalendar(month).at(-1)?.date||'';
        date.min=month+'-01';date.max=end<dateVN()?end:dateVN();
        date.disabled=!selectable.size||!end||date.min>date.max;
        if(date.value&&(!coachPayDateOK(date.value)||!date.value.startsWith(month)))date.value='';
      }
    }
    function updateCoachPayBulkUI(){
      const rows=coachPayRows(coachPayBulkMonth).filter(r=>!r.paidDate),ids=new Set(rows.map(r=>r.id));
      for(const id of coachPayBulkSelection)if(!ids.has(id))coachPayBulkSelection.delete(id);
      const count=coachPayBulkSelection.size,head=document.getElementById('coachPayBulkAll'),label=document.getElementById('coachPayBulkCount');
      if(head){head.checked=!!rows.length&&count===rows.length;head.indeterminate=count>0&&count<rows.length;head.disabled=!rows.length;}
      if(label)label.textContent='Đã chọn '+count+'/'+rows.length+' HLV chưa chi';
      for(const r of rows){
        const input=document.getElementById('coach-pay-select-'+r.id);
        if(input)input.checked=coachPayBulkSelection.has(r.id);
      }
      const dates=selectedBulkDays('coach'),validDay=coachPayBulkMonth===getCurrentMonth()&&validBulkDays('coach',dates),ready=allowed('admin')&&count>0&&validDay;
      const dayHeading=document.getElementById('coachPaySelectedDayHeading');
      if(dayHeading)dayHeading.textContent=validDay?(dates.length===1?'Buổi ngày '+dates[0].slice(8,10)+'/'+dates[0].slice(5,7):'Buổi trong '+dates.length+' ngày chọn'):'Buổi ngày chọn';
      for(const r of coachPayRows(coachPayBulkMonth)){
        const cell=document.getElementById('coach-pay-selected-day-'+r.id);
        if(cell){const n=validDay?dates.reduce((sum,d)=>sum+Number(r.days?.[d]||0),0):0;cell.textContent=validDay?String(n):'—';cell.className='px-3 py-3 text-center font-bold whitespace-nowrap '+(n?'text-emerald-600 dark:text-emerald-400':'text-slate-400');}
      }
      for(const id of ['coachPayBulkMark','coachPayBulkClear']){
        const btn=document.getElementById(id);if(btn)btn.disabled=!ready;
      }
      const clearMonth=document.getElementById('coachPayBulkClearMonth');
      if(clearMonth)clearMonth.disabled=!allowed('admin')||coachPayBulkMonth!==getCurrentMonth()||!rows.some(r=>coachPayBulkSelection.has(r.id)&&coachPayTotals(r).sessions>0);
    }
    function selectCoachPayBulk(id,checked){
      if(!allowed('admin')||busy||coachPayBulkMonth!==getCurrentMonth())return;
      const r=coachPayRow(coachPayBulkMonth,id);if(!r||r.paidDate)return;
      if(checked)coachPayBulkSelection.add(id);else coachPayBulkSelection.delete(id);
      updateCoachPayBulkUI();
    }
    function selectAllCoachPayBulk(checked){
      if(!allowed('admin')||busy||coachPayBulkMonth!==getCurrentMonth())return;
      coachPayBulkSelection.clear();
      if(checked)for(const r of coachPayRows(coachPayBulkMonth))if(!r.paidDate)coachPayBulkSelection.add(r.id);
      updateCoachPayBulkUI();
    }
    async function applyCoachPayBulk(mode){
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin')||busy||!['mark','clear'].includes(mode))return false;
      const month=getCurrentMonth(),dates=selectedBulkDays('coach');
      if(month!==coachPayBulkMonth||!coachPayMonthValid(month)||!validBulkDays('coach',dates)){
        showToast('Chọn một hoặc nhiều ngày chấm công hợp lệ trong tháng đang xem.','warning');return false;
      }
      const count=mode==='clear'?0:coachPayNumber(document.getElementById('coachPayBulkQty')?.value,20);
      if(count===null||(mode==='mark'&&count<1)){
        showToast('Số buổi phải là số nguyên từ 1 đến 20.','warning');return false;
      }
      const rows=coachPayRows(month),selected=rows.filter(r=>!r.paidDate&&coachPayBulkSelection.has(r.id));
      if(!selected.length){showToast('Chọn ít nhất một HLV chưa chi.','warning');return false;}
      const changed=selected.filter(r=>dates.some(day=>(r.days?.[day]||0)!==count));
      if(!changed.length){showToast(mode==='clear'?'Ngày chọn chưa có buổi chấm công để xóa.':'Các HLV đã có đúng số buổi này.','warning');return false;}
      const dateLabel=bulkDaysLabel(dates),oldCount=changed.reduce((n,r)=>n+dates.filter(day=>r.days?.[day]>0&&r.days[day]!==count).length,0),changedCells=changed.reduce((n,r)=>n+dates.filter(day=>(r.days?.[day]||0)!==count).length,0);
      const prompt=mode==='clear'
        ?'Xóa điểm danh ngày '+dateLabel+' của '+changed.length+' HLV đã chọn? '+changedCells+' ô sẽ về 0; không xóa hồ sơ, đơn giá hoặc chuyên cần.'
        :'Đặt '+count+' buổi/ngày cho '+changed.length+' HLV trong '+dates.length+' ngày: '+dateLabel+'? '+changedCells+' ô sẽ thay đổi.'+(oldCount?' '+oldCount+' ô đã có chấm công sẽ được thay bằng số buổi mới (không cộng dồn).':'')+' Chỉ áp dụng các ngày đã chọn.';
      if(!confirm(prompt))return false;
      const updates=new Map(changed.map(r=>{
        const days={...r.days};
        for(const day of dates){if(count)days[day]=count;else delete days[day];}
        return [r.id,{...r,days}];
      }));
      appData.coachPayroll[month]=rows.map(r=>updates.get(r.id)||r);
      if(!await saveAppData())return false;
      if(![...updates].every(([id,expected])=>{const persisted=coachPayRow(month,id);return persisted&&coachPayFingerprint(persisted)===coachPayFingerprint(expected);})){
        showToast('Chưa xác nhận được chấm công trên máy chủ. Kiểm tra đã cập nhật domain.mjs chưa.','error');return false;
      }
      renderLedger();renderDailyAttendanceStats();
      showToast((mode==='clear'?'Đã xóa điểm danh ':'Đã điểm danh ')+changed.length+' HLV trong '+dates.length+' ngày đã chọn.');
      return true;
    }
    function configureCoachPayrollUI(){
      if(!allowed('admin'))return;
      const tab=document.getElementById('tab-payroll')||document.getElementById('tab-tuition');
      if(!tab||document.getElementById('coachPayrollSection'))return;
      const section=document.createElement('section');section.id='coachPayrollSection';
      section.className='bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4';
      section.innerHTML=`
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div><h3 class="text-base font-extrabold text-vvnBlue dark:text-vvnYellow">Chấm công &amp; chi tiền huấn luyện viên</h3><p id="coachPayMonthLabel" class="text-xs text-slate-500 mt-1"></p></div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="openCoachPayEditor()" class="px-3 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-xs font-bold">+ Thêm HLV</button>
            <button type="button" onclick="copyPreviousCoachPay()" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold">Lấy danh sách tháng trước</button>
            <button type="button" onclick="exportCoachPayExcel()" class="px-3 py-2 rounded-xl bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100 text-xs font-bold">Xuất Excel HLV</button>
          </div>
        </div>
        <div id="coachPaySummary" class="grid grid-cols-1 sm:grid-cols-3 gap-3"></div>
        <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3 flex flex-wrap gap-3 items-end">
          <label class="text-xs font-bold">Ngày chấm công<input id="coachPayBulkDate" type="date" onchange="singleBulkDateChanged('coach')" class="block mt-1 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"></label>
          <label class="text-xs font-bold">Số buổi / ngày<input id="coachPayBulkQty" type="number" min="1" max="20" step="1" value="1" class="block mt-1 w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"></label>
          <button id="coachPayBulkMark" type="button" disabled onclick="applyCoachPayBulk('mark')" class="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold disabled:opacity-40">Điểm danh đồng loạt</button>
          <button id="coachPayBulkClear" type="button" disabled onclick="applyCoachPayBulk('clear')" class="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-900/40 text-rose-700 dark:text-rose-200 text-xs font-bold disabled:opacity-40">Xóa ngày đã chọn</button>
          <button id="coachPayBulkClearMonth" type="button" disabled onclick="clearCoachPayMonth()" class="px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 text-xs font-bold disabled:opacity-40" title="Xóa toàn bộ buổi trong tháng của các HLV chưa chi đã tích chọn">Xóa cả tháng (HLV đã chọn)</button>
          <span id="coachPayBulkCount" role="status" aria-live="polite" class="text-xs font-bold text-slate-600 dark:text-slate-300"></span>
          ${bulkDateControls('coach')}
          <p class="w-full text-xs text-slate-500">Tích chọn HLV chưa chi. Có thể xóa những ngày đã chọn hoặc xóa toàn bộ chấm công trong tháng của HLV đã chọn. Cả hai thao tác giữ nguyên tên HLV, CLB, đơn giá và chuyên cần.</p>
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table class="w-full text-left border-collapse text-xs"><thead><tr class="bg-vvnBlue text-white whitespace-nowrap">
            <th class="px-3 py-3 text-center"><input id="coachPayBulkAll" type="checkbox" aria-label="Chọn tất cả HLV chưa chi" onchange="selectAllCoachPayBulk(this.checked)" class="w-4 h-4 accent-emerald-600"></th><th class="px-3 py-3">Huấn luyện viên / CLB</th><th id="coachPaySelectedDayHeading" class="px-3 py-3 text-center">Buổi ngày chọn</th><th class="px-3 py-3 text-center">Tổng số buổi</th><th class="px-3 py-3 text-right">Tiền / buổi</th><th class="px-3 py-3 text-right">Tiền công</th><th class="px-3 py-3 text-right">Chuyên cần</th><th class="px-3 py-3 text-right">Tổng phải chi</th><th class="px-3 py-3 text-center">Trạng thái chi</th><th class="px-3 py-3 text-center">Thao tác</th>
          </tr></thead><tbody id="coachPayTableBody" class="divide-y divide-slate-100 dark:divide-slate-700"></tbody></table>
        </div>
        <p id="coachPayCashNote" class="text-xs text-slate-500"></p>
        <p class="text-xs text-slate-500">Tiền công = số buổi × đơn giá. Tổng phải chi = tiền công + chuyên cần. Chỉ ghi sổ quỹ sau khi xác nhận đã chi.</p>`;
      const ledgerCard=document.getElementById('ledgerBalanceText')?.parentElement?.parentElement;
      if(ledgerCard&&tab.contains(ledgerCard))ledgerCard.before(section);else tab.appendChild(section);
    }
    function renderCoachPayroll(){
      if(!allowed('admin'))return;
      configureCoachPayrollUI();
      const body=document.getElementById('coachPayTableBody'),summary=document.getElementById('coachPaySummary');
      if(!body||!summary)return;
      const month=getCurrentMonth(),rows=coachPayRows(month),today=dateVN();
      prepareCoachPayBulk(month,rows);
      const label=document.getElementById('coachPayMonthLabel');if(label)label.textContent='Tháng '+formatMonthDisplay(month)+' · '+rows.length+' HLV / CLB';
      let total=0,paid=0;
      const workCash=appData.ledger.filter(l=>l.category==='coach_pay'&&l.date.startsWith(month)).reduce((n,l)=>n+money(l.amount),0);
      body.innerHTML=rows.map(r=>{
        const {sessions,workPay,total:amount}=coachPayTotals(r);total+=amount;if(r.paidDate)paid+=amount;
        const last=Object.keys(r.days||{}).filter(d=>r.days[d]>0).sort().at(-1)||'2000-01-01';
        return `<tr class="hover:bg-slate-50 dark:hover:bg-slate-700/30">
          <td class="px-3 py-3 text-center"><input id="coach-pay-select-${esc(r.id)}" type="checkbox" aria-label="Chọn ${esc(r.name)}" onchange="selectCoachPayBulk('${esc(r.id)}',this.checked)" ${r.paidDate?'disabled title="Đã chi, không thể sửa chấm công"':''} ${coachPayBulkSelection.has(r.id)&&!r.paidDate?'checked':''} class="w-4 h-4 accent-emerald-600 disabled:opacity-40"></td>
          <td class="px-3 py-3 min-w-[170px]"><strong class="text-sm">${esc(r.name)}</strong><div class="text-slate-500 mt-1">${esc(r.club||'Chưa phân CLB')}</div></td>
          <td id="coach-pay-selected-day-${esc(r.id)}" class="px-3 py-3 text-center font-bold text-slate-400">—</td>
          <td class="px-3 py-3 text-center font-extrabold text-vvnBlue dark:text-vvnYellow">${sessions}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap">${formatVND(r.rate)}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap">${formatVND(workPay)}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap text-amber-700 dark:text-amber-300 font-bold">${formatVND(r.bonus)}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap text-vvnBlue dark:text-vvnYellow font-extrabold">${formatVND(amount)}</td>
          <td class="px-3 py-3 text-center min-w-[150px]">${r.paidDate?`<span class="rounded-full bg-emerald-100 text-emerald-700 px-3 py-1 font-bold">Đã chi</span><div class="mt-2 text-slate-500">Ngày chi: ${esc(r.paidDate.split('-').reverse().join('/'))}</div>`:`<span class="rounded-full bg-rose-100 text-rose-700 px-3 py-1 font-bold">Chưa chi</span><div class="mt-2"><label class="sr-only" for="coach-pay-date-${esc(r.id)}">Ngày chi</label><input id="coach-pay-date-${esc(r.id)}" type="date" value="${today}" min="${last}" max="${today}" class="w-full rounded-lg px-2 py-1 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"></div>`}</td>
          <td class="px-3 py-3"><div class="flex flex-wrap justify-center gap-1.5 min-w-[150px]"><button type="button" class="px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 font-bold whitespace-nowrap" onclick="openCoachPayEditor('${esc(r.id)}','${month}')">${r.paidDate?'Xem chấm công':'Chấm công / Sửa'}</button>
          ${r.paidDate?`<button type="button" onclick="cancelCoachPay('${esc(r.id)}','${month}')" class="px-2.5 py-2 rounded-lg bg-rose-50 text-rose-700 font-bold">Hủy xác nhận</button>`:`<button type="button" ${amount<=0?'disabled':''} onclick="confirmCoachPay('${esc(r.id)}','${month}')" class="px-2.5 py-2 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-40">Xác nhận chi</button>${sessions>0?`<button type="button" onclick="clearCoachPayMonth('${esc(r.id)}','${month}')" title="Xóa toàn bộ buổi chấm công của HLV này trong tháng đang xem" class="px-2.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-900/40 text-rose-700 dark:text-rose-200 font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Xóa chấm công</button>`:`<button type="button" onclick="deleteCoachPay('${esc(r.id)}','${month}')" class="px-2.5 py-2 rounded-lg text-rose-700 dark:text-rose-300 font-bold whitespace-nowrap">Xóa dòng HLV</button>`}`}</div></td>
        </tr>`;
      }).join('')||'<tr><td colspan="10" class="p-6 text-center text-slate-500">Chưa có HLV trong tháng này. Bấm Thêm HLV để bắt đầu chấm công.</td></tr>';
      summary.innerHTML=[['Tổng phải chi',total,'text-vvnBlue dark:text-vvnYellow'],['Đã chi',paid,'text-emerald-600'],['Còn phải chi',total-paid,'text-rose-600']].map(([name,amount,cls])=>`<div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3"><p class="text-xs text-slate-500 font-bold">${name}</p><p class="text-lg font-extrabold ${cls}">${formatVND(amount)}</p></div>`).join('');
      renderBulkDateControls('coach');updateCoachPayBulkUI();v7TagScrollTables();
      const cash=document.getElementById('coachPayCashNote');if(cash)cash.textContent='Chi HLV ghi sổ theo ngày chi trong tháng đang xem: '+formatVND(workCash)+'. Nếu trả công ở tháng sau, sổ quỹ ghi vào tháng thực tế chi.';
    }
    function ensureCoachPayDialog(){
      let d=document.getElementById('coachPayDialog');if(d)return d;
      d=document.createElement('dialog');d.id='coachPayDialog';d.setAttribute('aria-labelledby','coachPayDialogTitle');d.className='rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-2xl border border-slate-200 dark:border-slate-700';
      d.style.cssText='width:min(94vw,780px);max-width:780px;margin:auto;padding:0;max-height:90vh;overflow:auto;';
      d.innerHTML=`<form id="coachPayForm" class="p-4 sm:p-5 space-y-4">
        <div><h3 id="coachPayDialogTitle" class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Chấm công HLV</h3><p id="coachPayEditMonth" class="text-xs text-slate-500"></p></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="block text-sm font-bold">Họ và tên HLV<input id="coachPayName" required maxlength="160" list="coachPayNameOptions" class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900" autocomplete="off"><datalist id="coachPayNameOptions"></datalist></label>
          <label class="block text-sm font-bold">CLB / Đơn vị<input id="coachPayClub" maxlength="150" list="coachPayClubOptions" class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900" placeholder="Không bắt buộc"><datalist id="coachPayClubOptions"></datalist></label>
          <label class="block text-sm font-bold">Tiền mỗi buổi (đ)<input id="coachPayRate" type="number" min="0" max="1000000000" step="1" required class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label>
          <label class="block text-sm font-bold">Tiền chuyên cần (đ)<input id="coachPayBonus" type="number" min="0" max="1000000000" step="1" required class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label>
        </div>
        <div><h4 class="font-extrabold text-vvnBlue dark:text-vvnYellow">Điểm danh ngày dạy</h4><p class="text-xs text-slate-500 mt-1">Chạm ngày để chấm 1 buổi. Nhập số buổi nếu dạy nhiều hơn trong ngày. Ngày tương lai chưa được chấm.</p></div>
        <div id="coachPayCalendar" class="grid grid-cols-4 sm:grid-cols-7 gap-2"></div>
        <div id="coachPayDraftTotal" class="rounded-xl p-3 border border-blue-200 dark:border-slate-600 bg-blue-50 dark:bg-slate-900"></div>
        <p id="coachPayError" role="alert" class="hidden text-sm font-bold text-rose-600 dark:text-rose-400"></p>
        <div class="flex justify-end gap-2"><button id="coachPayCancel" type="button" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold">Đóng</button><button id="coachPaySave" type="submit" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold disabled:opacity-40">Lưu chấm công</button></div>
      </form>`;
      document.body.appendChild(d);
      document.getElementById('coachPayForm').addEventListener('submit',saveCoachPayEditor);
      document.getElementById('coachPayCancel').addEventListener('click',()=>{if(!coachPaySaving)d.close();});
      d.addEventListener('cancel',event=>{if(coachPaySaving)event.preventDefault();});
      d.addEventListener('close',()=>{coachPayDraft=null;for(const id of ['coachPayName','coachPayClub','coachPayRate','coachPayBonus'])document.getElementById(id).value='';document.getElementById('coachPayCalendar').replaceChildren();document.getElementById('coachPayDraftTotal').replaceChildren();});
      for(const id of ['coachPayRate','coachPayBonus'])document.getElementById(id).addEventListener('input',updateCoachPayDraftTotal);
      return d;
    }
    function coachPayError(message=''){
      const el=document.getElementById('coachPayError');if(el){el.textContent=message;el.classList.toggle('hidden',!message);}
    }
    function openCoachPayEditor(id='',month=getCurrentMonth()){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||coachPaySaving||!coachPayMonthValid(month))return;
      const existing=id?coachPayRow(month,id):null;if(id&&!existing)return showToast('Không tìm thấy HLV.','warning');
      const d=ensureCoachPayDialog();
      coachPayDraft={month,row:existing?structuredClone(existing):{id:crypto.randomUUID(),name:'',club:'',days:{},rate:0,bonus:0,paidDate:''},original:existing?coachPayFingerprint(existing):null,owner:currentSession.id,readOnly:!!existing?.paidDate};
      const r=coachPayDraft.row;
      const titles=document.getElementById('coachPayDialogTitle');titles.textContent=existing?(coachPayDraft.readOnly?'Chấm công HLV đã chi':'Chỉnh sửa chấm công HLV'):'Thêm HLV / chấm công';
      document.getElementById('coachPayEditMonth').textContent='Tháng '+formatMonthDisplay(month)+(coachPayDraft.readOnly?' · Đã xác nhận chi; chỉ xem.':'');
      const names=[...new Set([...appData.coachAccounts.map(c=>c.name||c.email),...Object.values(appData.coachPayroll||{}).flat().map(c=>c.name)].filter(Boolean))].sort();
      const clubs=[...new Set([...appData.students.map(s=>s.clb),...appData.coachAccounts.flatMap(c=>c.clubs||[]),...Object.values(appData.coachPayroll||{}).flat().map(c=>c.club)].filter(Boolean))].sort();
      document.getElementById('coachPayNameOptions').innerHTML=names.map(x=>`<option value="${esc(x)}"></option>`).join('');
      document.getElementById('coachPayClubOptions').innerHTML=clubs.map(x=>`<option value="${esc(x)}"></option>`).join('');
      for(const [field,id] of [['name','coachPayName'],['club','coachPayClub'],['rate','coachPayRate'],['bonus','coachPayBonus']]){const e=document.getElementById(id);e.value=r[field]??'';e.disabled=coachPayDraft.readOnly;}
      document.getElementById('coachPaySave').classList.toggle('hidden',coachPayDraft.readOnly);
      document.getElementById('coachPaySave').disabled=coachPayDraft.readOnly;document.getElementById('coachPayCancel').disabled=false;
      renderCoachPayCalendar();coachPayError('');updateCoachPayDraftTotal();if(!d.open)d.showModal();
    }
    function renderCoachPayCalendar(){
      const ctx=coachPayDraft;if(!ctx)return;
      const today=dateVN();
      document.getElementById('coachPayCalendar').innerHTML=coachPayCalendar(ctx.month).map(({date,day,label})=>{
        const n=ctx.row.days[date]||0,disabled=ctx.readOnly||date>today;
        return `<div class="rounded-xl border border-slate-200 dark:border-slate-700 p-1.5 text-center ${date>today?'opacity-40':''}">
          <button type="button" id="coach-pay-day-${date}" ${disabled?'disabled':''} onclick="toggleCoachPayDay('${date}')" aria-pressed="${!!n}" class="w-full rounded-lg py-1.5 text-xs font-bold ${n?'bg-emerald-600 text-white':'bg-slate-100 dark:bg-slate-700'}">${label} ${String(day).padStart(2,'0')}/${ctx.month.slice(5)}</button>
          <input type="number" id="coach-pay-count-${date}" value="${n}" min="0" max="20" step="1" ${disabled?'disabled':''} onchange="setCoachPayDay('${date}',this.value)" aria-label="Số buổi dạy ngày ${date}" class="mt-1 w-full text-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1 py-1 text-xs font-bold">
        </div>`;
      }).join('');
    }
    function setCoachPayDay(date,value){
      const ctx=coachPayDraft;if(!ctx||ctx.readOnly||coachPaySaving||!coachPayDateOK(date)||date.slice(0,7)!==ctx.month)return;
      const n=coachPayNumber(value,20),input=document.getElementById('coach-pay-count-'+date),btn=document.getElementById('coach-pay-day-'+date);
      if(n===null){if(input)input.value=ctx.row.days[date]||0;return coachPayError('Số buổi mỗi ngày phải là số nguyên từ 0 đến 20.');}
      if(n)ctx.row.days[date]=n;else delete ctx.row.days[date];
      if(input)input.value=n;
      if(btn){btn.setAttribute('aria-pressed',String(!!n));btn.className='w-full rounded-lg py-1.5 text-xs font-bold '+(n?'bg-emerald-600 text-white':'bg-slate-100 dark:bg-slate-700');}
      coachPayError('');updateCoachPayDraftTotal();
    }
    function toggleCoachPayDay(date){if(coachPayDraft)setCoachPayDay(date,coachPayDraft.row.days[date]?0:1);}
    function updateCoachPayDraftTotal(){
      if(!coachPayDraft)return;
      const r={...coachPayDraft.row,rate:coachPayNumber(document.getElementById('coachPayRate').value)??0,bonus:coachPayNumber(document.getElementById('coachPayBonus').value)??0};
      const {sessions,workPay,total}=coachPayTotals(r),el=document.getElementById('coachPayDraftTotal');
      if(el)el.innerHTML=`<div class="text-xs text-slate-600 dark:text-slate-300">${sessions} buổi × ${formatVND(r.rate)} = ${formatVND(workPay)} · Chuyên cần ${formatVND(r.bonus)}</div><div class="mt-1 text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Tổng phải chi: ${formatVND(total)}</div>`;
    }
    function validateCoachPayRow(row,month,original){
      if(!coachPayMonthValid(month)||!safeId(row.id)||row.id.length>80||typeof row.name!=='string'||!row.name.trim()||row.name.length>160||typeof row.club!=='string'||row.club.length>150||coachPayNumber(row.rate)===null||coachPayNumber(row.bonus)===null)return 'Nhập họ tên, đơn giá và chuyên cần hợp lệ.';
      if(Object.entries(row.days||{}).some(([d,n])=>!coachPayDateOK(d)||d.slice(0,7)!==month||coachPayNumber(n,20)===null))return 'Ngày chấm công hoặc số buổi không hợp lệ.';
      if(coachPayTotals(row).total>1e12)return 'Tổng chi vượt giới hạn.';
      if(coachPayRows(month).some(r=>r.id!==row.id&&coachPayKey(r)===coachPayKey(row)))return 'HLV và CLB này đã có trong tháng.';
      const current=coachPayRow(month,row.id);
      if(original===null?!!current:!current||coachPayFingerprint(current)!==original)return 'Dữ liệu đã thay đổi. Đóng và mở lại để kiểm tra.';
      if(current?.paidDate)return 'Khoản đã chi bị khóa. Hủy xác nhận chi trước khi sửa.';
      return '';
    }
    async function persistCoachPayRow(month,row,original){
      if(!guard('admin')||busy)return false;
      const error=validateCoachPayRow(row,month,original);if(error){coachPayError(error);return false;}
      appData.coachPayroll||={};const rows=coachPayRows(month),idx=rows.findIndex(x=>x.id===row.id);
      appData.coachPayroll[month]=idx<0?[...rows,row]:rows.map(x=>x.id===row.id?row:x);
      if(!await saveAppData()){coachPayError('Chưa lưu được chấm công. Kiểm tra kết nối và thử lại.');return false;}
      const persisted=coachPayRow(month,row.id);
      if(!persisted||coachPayFingerprint(persisted)!==coachPayFingerprint(row)){
        coachPayError('Máy chủ chưa ghi nhận bảng chấm công. Kiểm tra đã cập nhật server/domain.mjs chưa.');return false;
      }
      renderLedger();showToast('Đã lưu chấm công HLV.');return true;
    }
    async function saveCoachPayEditor(event){
      event.preventDefault();
      const ctx=coachPayDraft;if(!ctx||ctx.readOnly||coachPaySaving||busy||!allowed('admin')||currentSession.id!==ctx.owner)return;
      const rate=coachPayNumber(document.getElementById('coachPayRate').value),bonus=coachPayNumber(document.getElementById('coachPayBonus').value);
      if(rate===null||bonus===null)return coachPayError('Tiền công và chuyên cần phải là số nguyên không âm.');
      const row={...ctx.row,name:document.getElementById('coachPayName').value.trim(),club:document.getElementById('coachPayClub').value.trim(),rate,bonus,paidDate:''};
      const problem=validateCoachPayRow(row,ctx.month,ctx.original);if(problem)return coachPayError(problem);
      const form=document.getElementById('coachPayForm'),save=document.getElementById('coachPaySave'),dialog=document.getElementById('coachPayDialog');
      const controls=[...form.querySelectorAll('button,input')].map(el=>[el,el.disabled]);coachPaySaving=true;coachPayError('');controls.forEach(([el])=>el.disabled=true);save.textContent='Đang lưu…';
      try{if(await persistCoachPayRow(ctx.month,row,ctx.original)&&dialog.open)dialog.close();}
      finally{coachPaySaving=false;controls.forEach(([el,disabled])=>el.disabled=disabled);save.textContent='Lưu chấm công';}
    }
    async function confirmCoachPay(id,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||!coachPayMonthValid(month))return;
      const row=coachPayRow(month,id);if(!row||row.paidDate)return;
      const date=document.getElementById('coach-pay-date-'+id)?.value||'',{total}=coachPayTotals(row);
      if(!coachPayDateOK(date)||total<=0||Object.keys(row.days||{}).some(d=>d>date))return showToast('Chọn ngày chi từ ngày dạy cuối cùng đến hôm nay và số tiền dương.','warning');
      if(!confirm('Xác nhận đã chi '+formatVND(total)+' cho '+row.name+' ngày '+date.split('-').reverse().join('/')+'? Khoản này sẽ được ghi một lần vào sổ quỹ.'))return;
      row.paidDate=date;
      if(!await saveAppData())return;
      if(coachPayRow(month,id)?.paidDate!==date||!appData.ledger.some(l=>l.id==='coach_pay_'+id&&l.amount===total&&l.date===date&&l.category==='coach_pay'))return showToast('Máy chủ chưa ghi nhận chi HLV. Kiểm tra bản cập nhật máy chủ.','error');
      renderLedger();showToast('Đã ghi nhận chi HLV vào sổ quỹ.');
    }
    async function cancelCoachPay(id,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy)return;
      const row=coachPayRow(month,id);if(!row?.paidDate)return;
      if(!confirm('Hủy xác nhận chi cho '+row.name+'? Khoản ghi sổ sẽ được bỏ; thao tác này không hoàn tiền hoặc hủy chuyển khoản ngân hàng.'))return;
      row.paidDate='';
      if(!await saveAppData())return;
      if(coachPayRow(month,id)?.paidDate!==''||appData.ledger.some(l=>l.id==='coach_pay_'+id))return showToast('Chưa hủy xác nhận chi. Kiểm tra dữ liệu.','error');
      renderLedger();showToast('Đã hủy xác nhận; có thể chỉnh sửa chấm công.');
    }
    async function clearCoachPayMonth(id=null,month=getCurrentMonth()){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||!coachPayMonthValid(month)||month!==getCurrentMonth())return false;
      const rows=coachPayRows(month);
      let selected;
      if(id!==null){
        const row=coachPayRow(month,id);
        if(!row||row.paidDate){showToast('Chỉ được xóa chấm công của HLV chưa chi.','warning');return false;}
        selected=[row];
      }else{
        if(coachPayBulkMonth!==month){showToast('Chọn HLV trong tháng đang xem.','warning');return false;}
        selected=rows.filter(r=>!r.paidDate&&coachPayBulkSelection.has(r.id));
      }
      const changed=selected.filter(r=>coachPayTotals(r).sessions>0);
      if(!changed.length){showToast('Không có buổi chấm công của HLV đã chọn để xóa.','warning');return false;}
      const sessions=changed.reduce((sum,r)=>sum+coachPayTotals(r).sessions,0);
      const workPay=changed.reduce((sum,r)=>sum+coachPayTotals(r).workPay,0);
      const names=changed.slice(0,3).map(r=>r.name+(r.club?' / '+r.club:'')).join('; ')+(changed.length>3?' và '+(changed.length-3)+' HLV khác':'');
      if(!confirm('XÓA TOÀN BỘ CHẤM CÔNG THÁNG '+formatMonthDisplay(month)+'?\n'+names+'\n'+changed.length+' dòng HLV / CLB · '+sessions+' buổi · giảm tiền công '+formatVND(workPay)+'.\nSố buổi sẽ về 0. Giữ nguyên HLV, CLB, đơn giá, tiền chuyên cần và dữ liệu các tháng khác. Không xóa các khoản đã xác nhận chi.'))return false;
      const updates=new Map(changed.map(r=>[r.id,{...r,days:{}}]));
      appData.coachPayroll[month]=rows.map(r=>updates.get(r.id)||r);
      if(!await saveAppData())return false;
      if(![...updates].every(([key,expected])=>{
        const persisted=coachPayRow(month,key);
        return persisted&&coachPayFingerprint(persisted)===coachPayFingerprint(expected);
      })){
        showToast('Máy chủ chưa xác nhận xóa chấm công. Vui lòng kiểm tra lại dữ liệu.','error');
        renderLedger();renderDailyAttendanceStats();return false;
      }
      renderLedger();renderDailyAttendanceStats();
      showToast('Đã xóa '+sessions+' buổi chấm công của '+changed.length+' dòng HLV / CLB trong tháng '+formatMonthDisplay(month)+'.');
      return true;
    }
    async function deleteCoachPay(id,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy)return;
      const row=coachPayRow(month,id);if(!row||row.paidDate||coachPayTotals(row).sessions)return showToast('Chỉ xóa dòng chưa chi và chưa có buổi chấm công.','warning');
      if(!confirm('Xóa dòng chấm công '+row.name+' khỏi tháng '+formatMonthDisplay(month)+'?'))return;
      appData.coachPayroll[month]=coachPayRows(month).filter(r=>r.id!==id);
      if(!await saveAppData())return;
      renderLedger();
    }
    async function copyPreviousCoachPay(){
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin')||busy)return;
      const month=getCurrentMonth();if(!coachPayMonthValid(month))return;
      const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);
      const prev=d.toISOString().slice(0,7),rows=coachPayRows(month),keys=new Set(rows.map(coachPayKey));
      const add=coachPayRows(prev).filter(r=>!keys.has(coachPayKey(r))).map(r=>({id:crypto.randomUUID(),name:r.name,club:r.club,days:{},rate:r.rate,bonus:0,paidDate:''}));
      if(!add.length)return showToast('Không có HLV mới từ tháng trước.','warning');
      if(!confirm('Lấy '+add.length+' HLV / CLB và đơn giá từ tháng trước? Số buổi, chuyên cần và ngày chi sẽ để mới.'))return;
      appData.coachPayroll||={};appData.coachPayroll[month]=[...rows,...add];
      if(!await saveAppData())return;
      if(!add.every(r=>coachPayRow(month,r.id)))return showToast('Máy chủ chưa lưu được danh sách HLV. Kiểm tra domain.mjs.','error');
      renderLedger();showToast('Đã thêm danh sách HLV tháng trước.');
    }
    function exportCoachPayExcel(){
      if(!guard('admin')||busy)return;
      const month=getCurrentMonth(),days=coachPayCalendar(month);
      const rows=coachPayRows(month).map(r=>{const t=coachPayTotals(r);return [r.name,r.club,...days.map(d=>r.days[d.date]||''),t.sessions,r.rate,t.workPay,r.bonus,t.total,r.paidDate?'Đã chi':'Chưa chi',r.paidDate||''];});
      const n=days.length+2;
      downloadExcelTable('cham-cong-thu-lao-hlv-'+month+'.xlsx',[['Huấn luyện viên','CLB / Đơn vị',...days.map(d=>d.date.split('-').reverse().join('/')),'Tổng buổi','Đơn giá/buổi','Tiền công','Chuyên cần','Tổng phải chi','Trạng thái','Ngày chi'],...rows],{sheetName:'Chấm công HLV',widths:[30,32,...days.map(()=>13),13,18,18,18,18,16,18],moneyCols:[n+1,n+2,n+3,n+4],dateCols:[n+6],freezeCols:2});
    }

    function onLedgerCategoryChange() {
      const cat = document.getElementById('ledgerCategory').value;
      const qty = document.getElementById('ledgerQty');
      qty.disabled = !(cat === 'gear_sale' || cat === 'gear_buy');
      if (qty.disabled) qty.value = 1;
    }

    async function addLedgerEntry(e) {
      if(!guard('admin'))return;
      e.preventDefault();if(blockLockedMonth(getCurrentMonth()))return;
      const category = document.getElementById('ledgerCategory').value;
      if(category==='coach_pay')return showToast('Ghi chi HLV bằng mục Chấm công & chi tiền huấn luyện viên.','warning');
      const note = document.getElementById('ledgerNote').value.trim();
      const qty = Math.max(1, Number(document.getElementById('ledgerQty').value) || 1);
      const price = Math.max(0, Number(document.getElementById('ledgerPrice').value) || 0);
      if(!note||price<=0||!Number.isInteger(qty)) return showToast('Nhập nội dung, số lượng nguyên và số tiền dương.','warning');
      if(!document.getElementById('ledgerDate').value.startsWith(getCurrentMonth())) return showToast('Ngày giao dịch phải thuộc tháng đang chọn.','warning');
      appData.ledger.unshift({
        id: crypto.randomUUID(),
        date: document.getElementById('ledgerDate').value || dateVN(),
        category, note, qty, price, amount: qty * price
      });
      document.getElementById('ledgerNote').value = '';
      document.getElementById('ledgerPrice').value = '';
      if(!await saveAppData())return;
      renderLedger();
      showToast('Đã thêm giao dịch vào sổ quỹ!');
    }

    async function deleteLedger(id) {
      if(!guard('admin'))return;
      if(blockLockedMonth(appData.ledger.find(l=>l.id===id)?.date?.slice(0,7)))return;
      if(appData.ledger.some(l=>l.id===id&&l.category==='coach_pay'))return showToast('Hủy xác nhận chi ở bảng HLV, không xóa trực tiếp sổ quỹ.','warning');
      if(!confirm('Xóa giao dịch khỏi sổ quỹ?'))return;
      appData.ledger = appData.ledger.filter(x => x.id !== id);
      if(!await saveAppData())return;
      renderLedger();
    }

    function renderLedger() {
      let balance = 0, gearBuy = 0, gearSale = 0, gearCost = 0;
      const labelMap = {
        gear_sale: ['Bán đồ võ (+)', 'text-emerald-600'],
        gear_buy: ['Nhập đồ võ (-)', 'text-rose-600'],
        gear_cost: ['Chi phí khác (-)', 'text-amber-600'],
        other_in: ['Thu khác (+)', 'text-emerald-600'],
        other_out: ['Chi khác (-)', 'text-rose-600'],
        coach_pay: ['Chi huấn luyện viên (-)', 'text-rose-600']
      };

      const dateInput=document.getElementById('ledgerDate');const m=getCurrentMonth(); if(!dateInput.value.startsWith(m))dateInput.value=dateVN().startsWith(m)?dateVN():m+'-01';
      document.getElementById('ledgerTableBody').innerHTML = appData.ledger.filter(l=>l.date.startsWith(m)).map(item => {
        const isIn = item.category === 'gear_sale' || item.category === 'other_in';
        balance += isIn ? money(item.amount) : -money(item.amount);
        if (item.category === 'gear_buy') gearBuy += money(item.amount);
        if (item.category === 'gear_sale') gearSale += money(item.amount);
        if (item.category === 'gear_cost') gearCost += money(item.amount);
        const [lbl, cls] = labelMap[item.category] || ['Khác', 'text-slate-600'];
        return `<tr>
          <td class="px-3 py-2.5">${esc(item.date)}</td>
          <td class="px-3 py-2.5 font-bold ${cls}">${lbl}</td>
          <td class="px-3 py-2.5 font-semibold">${esc(item.note)}</td>
          <td class="px-3 py-2.5 text-center">${item.qty} × ${formatVND(item.price)}</td>
          <td class="px-3 py-2.5 text-right font-extrabold ${cls}">${isIn ? '+' : '-'}${formatVND(item.amount)}</td>
          <td class="px-3 py-2.5 text-center">${item.category==='coach_pay'?'<span class="text-slate-500 font-bold">Từ chấm công HLV</span>':`<button onclick="deleteLedger('${esc(item.id)}')" class="text-rose-600 font-bold hover:underline">Xóa</button>`}</td>
        </tr>`;
      }).join('');

      renderCoachPayroll();
      const netProfit = gearSale - gearBuy - gearCost;
      document.getElementById('ledgerBalanceText').textContent = `Thu chi ròng trong tháng: ${formatVND(balance)}`;
      document.getElementById('gearProfitCards').innerHTML = `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">TỔNG VỐN NHẬP HÀNG</div><div class="text-sm font-extrabold text-rose-600">${formatVND(gearBuy)}</div></div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">TỔNG DOANH THU BÁN</div><div class="text-sm font-extrabold text-emerald-600">${formatVND(gearSale)}</div></div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">CHI PHÍ KHÁC</div><div class="text-sm font-extrabold text-amber-600">${formatVND(gearCost)}</div></div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">LỢI NHUẬN RÒNG</div><div class="text-sm font-extrabold ${netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}">${formatVND(netProfit)}</div></div>`;
    }

    // ==========================================
    // SETTINGS (ADMIN)
    // ==========================================
    function configureParentSettingsUI(){
      const settings=document.getElementById('tab-settings');
      if(!settings||document.getElementById('parentAdminSection'))return;
      const section=document.createElement('section');section.id='parentAdminSection';section.className='bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4';
      section.innerHTML=`<h3 class="text-base font-extrabold text-vvnBlue dark:text-vvnYellow">Quản lý tài khoản phụ huynh</h3>
        <form id="parentAdminForm" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block text-sm font-bold">SĐT phụ huynh<input type="tel" id="parentPhoneInput" required autocomplete="off" class="mt-1 w-full p-2 rounded-lg border border-slate-300 bg-white dark:bg-slate-900" placeholder="Nhập SĐT trong hồ sơ môn sinh"></label>
            <label class="block text-sm font-bold">Tên phụ huynh<input id="parentNameInput" required maxlength="160" autocomplete="off" class="mt-1 w-full p-2 rounded-lg border border-slate-300 bg-white dark:bg-slate-900" placeholder="Họ tên phụ huynh"></label>
          </div>
          <div id="parentPasswordWrap"><label for="parentPasswordInput" class="block text-sm font-bold">Mật khẩu tạm</label><div class="flex gap-2 mt-1"><input id="parentPasswordInput" type="password" minlength="8" maxlength="128" required autocomplete="new-password" class="min-w-0 flex-1 p-2 rounded-lg border border-slate-300 bg-white dark:bg-slate-900" placeholder="Tối thiểu 8 ký tự"><button type="button" id="parentGeneratePassword" class="px-3 py-2 rounded-lg font-bold text-xs bg-slate-100 text-slate-700">Tạo mã tạm</button></div></div>
          <p class="text-xs text-slate-500">Xác minh phụ huynh trước khi cấp tài khoản. Chỉ chọn những môn sinh thuộc gia đình, có đúng SĐT phụ huynh đã đăng ký.</p>
          <div id="parentCandidates" class="max-h-56 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-900 space-y-2"></div>
          <div class="flex flex-wrap gap-2"><button type="submit" id="parentSaveBtn" class="px-4 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold">Cấp tài khoản phụ huynh</button><button type="button" id="parentCancelEdit" class="hidden px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold">Hủy chỉnh sửa</button></div>
        </form>
        <h4 class="text-sm font-bold">Tài khoản đã cấp</h4><div id="parentListWrap" class="divide-y divide-slate-200 dark:divide-slate-700 text-sm"></div>`;
      settings.prepend(section);
      document.getElementById('parentPhoneInput').oninput=()=>renderParentCandidates();
      document.getElementById('parentAdminForm').onsubmit=saveParentAccount;
      document.getElementById('parentCancelEdit').onclick=()=>resetParentForm();
      document.getElementById('parentGeneratePassword').onclick=()=>{
        const pwd=document.getElementById('parentPasswordInput');pwd.value=crypto.randomUUID().replace(/-/g,'').slice(0,18);pwd.type='text';
      };
    }
    function selectedParentIds(){
      return [...document.querySelectorAll('#parentCandidates input[type=checkbox]:checked')].map(el=>el.value);
    }
    function renderParentCandidates(preselected){
      const list=document.getElementById('parentCandidates'),input=document.getElementById('parentPhoneInput');
      if(!list||!input)return;
      const phone=normalizeMobile(input.value),keep=new Set(preselected||((candidatePhone===phone)?selectedParentIds():[]));candidatePhone=phone;
      const matching=phone?appData.students.filter(s=>normalizeMobile(s.phone)===phone):[];
      list.innerHTML=!phone?'<p class="text-sm text-slate-500">Nhập số điện thoại phụ huynh để tìm môn sinh.</p>':!matching.length?'<p class="text-sm text-slate-500">Không tìm thấy môn sinh có SĐT này. Kiểm tra lại hồ sơ môn sinh.</p>':matching.map(s=>`<label class="flex gap-2 items-center p-2 rounded-lg bg-white dark:bg-slate-800"><input type="checkbox" value="${esc(s.id)}" ${keep.has(s.id)?'checked':''} class="w-4 h-4"><span><strong>${esc(s.name)}</strong><span class="block text-xs text-slate-500">${esc(s.studentCode)} · ${esc(s.clb)}</span></span></label>`).join('');
    }
    function resetParentForm(){
      parentEditingPhone='';candidatePhone='';
      const form=document.getElementById('parentAdminForm');if(!form)return;form.reset();
      const phone=document.getElementById('parentPhoneInput'),pwd=document.getElementById('parentPasswordInput');
      phone.disabled=false;pwd.disabled=false;pwd.required=true;pwd.type='password';pwd.value='';
      document.getElementById('parentPasswordWrap').classList.remove('hidden');
      document.getElementById('parentSaveBtn').textContent='Cấp tài khoản phụ huynh';
      document.getElementById('parentCancelEdit').classList.add('hidden');
      renderParentCandidates([]);
    }
    function editParentLinks(phone){
      if(!guard('admin')||busy)return;
      const a=appData.parentAccounts.find(x=>x.email===phone);if(!a)return;
      parentEditingPhone=phone;
      const input=document.getElementById('parentPhoneInput'),pwd=document.getElementById('parentPasswordInput');
      input.value=phone;input.disabled=true;document.getElementById('parentNameInput').value=a.name;
      pwd.value='';pwd.disabled=true;pwd.required=false;pwd.type='password';
      document.getElementById('parentPasswordWrap').classList.add('hidden');
      document.getElementById('parentSaveBtn').textContent='Lưu liên kết môn sinh';
      document.getElementById('parentCancelEdit').classList.remove('hidden');
      renderParentCandidates(a.studentIds||[]);document.getElementById('parentAdminForm').scrollIntoView({block:'start',behavior:'smooth'});
    }
    function renderParentSettings(){
      configureParentSettingsUI();
      const list=document.getElementById('parentListWrap');if(!list)return;
      list.innerHTML=appData.parentAccounts.map(a=>{
        const linked=(a.studentIds||[]).map(id=>appData.students.find(s=>s.id===id)).filter(s=>s&&normalizeMobile(s.phone)===a.email);
        return `<div class="py-3 flex flex-wrap items-center justify-between gap-3"><div class="min-w-0"><strong>${esc(a.name)}</strong> · ${esc(a.email)}<div class="text-xs text-slate-500">${esc(linked.map(s=>s.name+' ('+s.studentCode+')').join(', ')||'Chưa liên kết môn sinh')} · ${a.active?'Đang hoạt động':'Đã khóa'}</div></div><div class="flex flex-wrap gap-2"><button type="button" onclick="editParentLinks('${esc(a.email)}')" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold">Liên kết</button><button type="button" onclick="resetStaffAccount('parent','${esc(a.email)}')" class="px-2 py-1 rounded-lg bg-blue-100 text-blue-700 font-bold">${a.active?'Cấp lại mật khẩu':'Kích hoạt / cấp lại'}</button>${a.active?`<button type="button" onclick="disableAccount('parent','${esc(a.email)}')" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold">Khóa</button>`:''}</div></div>`;
      }).join('')||'<p class="py-2 text-slate-500">Chưa có tài khoản phụ huynh.</p>';
      renderParentCandidates();
    }
    async function saveParentAccount(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const username=normalizeMobile(document.getElementById('parentPhoneInput').value),name=document.getElementById('parentNameInput').value.trim(),password=document.getElementById('parentPasswordInput').value,studentIds=selectedParentIds();
      if(!username||!name||!studentIds.length||!parentEditingPhone&&!validPassword(password))return showToast('Nhập đúng SĐT, họ tên, chọn ít nhất một môn sinh và mật khẩu tạm từ 8 ký tự.','warning');
      if(!confirm('Xác nhận bạn đã kiểm tra đúng phụ huynh và '+studentIds.length+' môn sinh được liên kết?'))return;
      setBusy(true);
      try{acceptSnapshot(await api(parentEditingPhone?'parent_links':'parent_create',{username,name,password:parentEditingPhone?undefined:password,studentIds}));resetParentForm();renderSettings();showToast('Đã lưu tài khoản phụ huynh.');}
      catch(err){showToast(err.message,'error');}finally{setBusy(false);}
    }
    function renderSettings() {
      if(!guard('admin'))return;
      renderParentSettings();
      renderLogos();
      document.getElementById('logoScaleRange').value = appData.logoScale || 100;
      document.getElementById('logoScaleVal').textContent = `${appData.logoScale || 100}%`;

      document.getElementById('adminListWrap').innerHTML = appData.adminAccounts.map(a => `
        <div class="py-2 flex items-center justify-between">
          <div><strong>${esc(a.email)}</strong> <span class="text-slate-400">Quản trị viên</span></div>
          ${appData.adminAccounts.length > 1 ? `<button onclick="removeAdmin('${esc(a.email)}')" class="text-rose-600 font-bold hover:underline">Xóa</button>` : '<span class="text-[10px] text-slate-400">Mặc định</span>'}
        </div>`).join('');

      document.getElementById('coachListWrap').innerHTML = appData.coachAccounts.map(c => `
        <div class="py-2 flex items-center justify-between">
          <div><strong>${esc(c.email)}</strong> <span class="text-slate-400">· ${esc((c.clubs||[]).join(", ")||"Chưa phân CLB")}</span></div>
          <button onclick="removeCoach('${esc(c.email)}')" class="text-rose-600 font-bold hover:underline">Xóa</button>
        </div>`).join('');

      document.getElementById('coachClubInput').innerHTML=[...new Set(appData.students.map(s=>s.clb))].map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
      const b = appData.bankInfo || {};
      document.getElementById('bankNameInput').value = b.bankName || '';
      document.getElementById('bankAccountInput').value = b.accountNo || '';
      document.getElementById('bankHolderInput').value = b.accountHolder || '';
      document.getElementById('showQrToggle').checked = b.showQr !== false;
      document.getElementById('qrScaleRange').value = b.qrScale || 100;
      renderAdminQrPreview();
    }

    async function addAdminAccount(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const username=document.getElementById('adminUserInput').value.trim(),password=document.getElementById('adminPassInput').value;
      if(!validPassword(password))return showToast('Cần mật khẩu tạm ít nhất 8 ký tự.','warning');
      setBusy(true);
      try{acceptSnapshot(await api('account_create',{role:'admin',username,password}));document.getElementById('adminUserInput').value='';document.getElementById('adminPassInput').value='';renderSettings();showToast('Đã cấp tài khoản Admin.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }

    async function removeAdmin(email){await disableAccount('admin',email);}
    async function disableAccount(role,username){
      if(!guard('admin')||busy||!confirm('Vô hiệu hóa tài khoản này?'))return;
      setBusy(true);try{acceptSnapshot(await api('account_disable',{role,username}));renderSettings();showToast('Đã vô hiệu hóa tài khoản.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }
    async function resetStaffAccount(role,username) {
      if(!guard('admin')||busy)return;
      document.getElementById('staffResetRole').value=role;document.getElementById('staffResetAccount').value=username||'';document.getElementById('staffResetPwd').value='';document.getElementById('staffResetModal').classList.remove('hidden');
    }
    async function saveStaffReset(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const role=document.getElementById('staffResetRole').value,username=document.getElementById('staffResetAccount').value,password=document.getElementById('staffResetPwd').value;
      if(!validPassword(password))return showToast('Mật khẩu tạm từ 8 ký tự.','warning');
      setBusy(true);try{acceptSnapshot(await api('account_reset',{role,username,password}));document.getElementById('staffResetPwd').value='';document.getElementById('staffResetModal').classList.add('hidden');renderSettings();showToast('Đã cấp lại mật khẩu và thu hồi phiên đăng nhập cũ.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }

    function renderAdminQrPreview() {
      const b = appData.bankInfo || {};
      const badge = document.getElementById('qrStatusBadge');
      const box = document.getElementById('adminQrPreviewBox');
      const visible = b.showQr !== false;
      badge.textContent = visible ? 'Đang hiển thị' : 'Đang ẩn';
      badge.className = visible ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700' : 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-200 text-slate-600';
      if (!b.qrImage) {
        box.innerHTML = '<span class="text-[11px] text-slate-400">Chưa có ảnh QR</span>';
      } else {
        box.innerHTML = `<img src="${safeImage(b.qrImage)}" class="w-full h-full ${visible ? '' : 'opacity-30'}" style="object-fit:${b.qrFit==='cover'?'cover':'contain'};transform:scale(${Math.min(200,Math.max(50,money(b.qrScale,100)))/100})" />` +
          (visible ? '' : '<span class="absolute text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">Đã ẩn trên trang Môn sinh</span>');
      }
    }

    function configureClubLogoUI(){
      const preview=document.getElementById('settingsLogoPreview');
      const input=preview?.parentElement?.querySelector('input[type=file]');
      if(!input||document.getElementById('removeClubLogoBtn'))return;
      input.id='clubLogoFileInput';
      const row=document.createElement('div');row.className='flex flex-wrap items-center gap-2';
      input.before(row);row.append(input);input.classList.remove('w-full');input.classList.add('flex-1','min-w-0');input.style.maxWidth='100%';
      const btn=document.createElement('button');btn.id='removeClubLogoBtn';btn.className='px-3 py-2 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold whitespace-nowrap';btn.type='button';btn.innerHTML='<i data-lucide="trash-2" class="w-4 h-4 inline-block mr-1"></i>Xóa logo';btn.onclick=removeClubLogo;row.append(btn);
      renderLogos();
    }
    async function removeClubLogo(){
      if(!guard('admin')||busy||!appData.logo)return;
      if(!confirm('Xóa logo tròn CLB hiện tại? Hệ thống sẽ trở về hình VVN mặc định.'))return;
      logoReadVersion++;appData.logo='';appData.logoScale=100;
      if(!await saveAppData())return;
      const input=document.getElementById('clubLogoFileInput');if(input)input.value='';
      const scale=document.getElementById('logoScaleRange'),label=document.getElementById('logoScaleVal');
      if(scale)scale.value=100;if(label)label.textContent='100%';
      renderLogos();showToast('Đã xóa logo CLB.');
    }
    function uploadLogo(e) {
      if(!guard('admin')||busy)return;
      const file = e.target.files?.[0];
      if (!file) return;
      if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>450*1024)return showToast("Chọn PNG, JPEG hoặc WebP dưới 450 KB.","error");
      const r = new FileReader(),readVersion=++logoReadVersion,owner=currentSession?.id;
      r.onload = async () => { if(readVersion!==logoReadVersion||!allowed('admin')||currentSession?.id!==owner||busy)return;const img=safeImage(r.result);if(!img)return showToast('Tệp ảnh không hợp lệ.','error');appData.logo=img;if(!await saveAppData())return;renderLogos();showToast('Đã cập nhật Logo!'); };
      r.onerror=()=>showToast('Không đọc được tệp ảnh.','error');
      r.readAsDataURL(file);
    }

    async function updateLogoScale(v) {
      if(!guard('admin'))return;
      appData.logoScale = Number(v);
      document.getElementById('logoScaleVal').textContent = `${v}%`;
      if(!await saveAppData())return;
      renderLogos();
    }

    async function addCoachAccount(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const username=document.getElementById('coachEmailInput').value.trim(),password=document.getElementById('coachPassInput').value,club=document.getElementById('coachClubInput').value;
      if(!validPassword(password)||!club)return showToast('Chọn CLB và mật khẩu tạm từ 8 ký tự.','warning');
      setBusy(true);
      try{acceptSnapshot(await api('account_create',{role:'coach',username,password,clubs:[club]}));document.getElementById('coachEmailInput').value='';document.getElementById('coachPassInput').value='';renderSettings();showToast('Đã cấp tài khoản HLV.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }

    async function removeCoach(email){await disableAccount("coach",email);}

    async function saveBankInfo() {
      if(!guard('admin'))return;
      appData.bankInfo.bankName = document.getElementById('bankNameInput').value.trim();
      appData.bankInfo.accountNo = document.getElementById('bankAccountInput').value.trim();
      appData.bankInfo.accountHolder = document.getElementById('bankHolderInput').value.trim();
      if(!await saveAppData())return;
      showToast('Đã lưu thông tin ngân hàng!');
    }

    async function toggleQrVisibility(checked) {
      if(!guard('admin'))return;
      appData.bankInfo.showQr = checked;
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    function uploadQrImage(e) {
      if(!guard('admin'))return;
      const file = e.target.files?.[0];
      if (!file) return;
      if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>450*1024)return showToast("Chọn PNG, JPEG hoặc WebP dưới 450 KB.","error");
      const r = new FileReader();
      r.onload = async () => { appData.bankInfo.qrImage = safeImage(r.result); if(!await saveAppData())return; renderAdminQrPreview(); showToast('Đã tải ảnh QR lên!'); };
      r.readAsDataURL(file);
    }

    async function clearQrImage() {
      if(!guard('admin'))return;
      appData.bankInfo.qrImage = '';
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    async function setQrScale(val) {
      if(!guard('admin'))return;
      appData.bankInfo.qrScale = Math.min(200, Math.max(50, Number(val) || 100));
      document.getElementById('qrScaleRange').value = appData.bankInfo.qrScale;
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    function adjustQrScale(delta) {
      setQrScale((appData.bankInfo.qrScale || 100) + delta);
    }

    async function setQrFit(mode) {
      if(!guard('admin'))return;
      appData.bankInfo.qrFit = mode;
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    function exportBackupJSON(){
      if(!guard('admin')||busy)return;
      if(!confirm('File sao lưu chứa hồ sơ môn sinh và dữ liệu tài chính. Chỉ lưu ở nơi được bảo vệ. Tiếp tục?'))return;
      const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=appData;
      const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));a.href=url;a.download='vovinam-backup-'+dateVN()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    async function importBackupJSON(e){
      if(!guard('admin')||busy)return;const file=e.target.files?.[0];if(!file)return;
      try{
        if(file.size>2_700_000)throw Error('File quá lớn.');
        const data=JSON.parse(await file.text());if(!validBackup(data))throw Error('File sao lưu không hợp lệ.');
        if(v8.enabled){if(!confirm('Khôi phục '+data.students.length+' hồ sơ cùng dữ liệu nghiệp vụ từ file JSON? Dữ liệu hiện tại sẽ được sao lưu trước. Không nhập tài khoản/mật khẩu.'))return;const d=ensureV8Dialog();if(!d.open)d.showModal();d.querySelector('#v8Body').textContent='Khôi phục từ '+file.name+' · '+data.students.length+' hồ sơ môn sinh';d.querySelector('#v8Error').textContent='';v8Pending={action:'v8_restore_file',params:{data:{...data,coachPayroll:data.coachPayroll??appData.coachPayroll},confirmation:'KHOI PHUC'},tab:'data'};d.querySelector('#v8AuthNote').textContent='Nhập mật khẩu Admin để xác nhận khôi phục file JSON. Dữ liệu tháng khóa sổ không được sửa.';d.querySelector('#v8Auth').classList.remove('hidden');d.querySelector('#v8Password').focus();return;}
        if(!confirm('Khôi phục hồ sơ, điểm danh, học phí và sổ quỹ trên máy chủ? Tài khoản và mật khẩu cũ không được nhập.'))return;
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=data;
        appData={...emptyData(),coachPayroll:appData.coachPayroll||{},...records,students:records.students.map(({password,pass,...st})=>st)};
        if(await saveAppData()){refreshVisible();showToast('Đã khôi phục dữ liệu từ sao lưu lên máy chủ.');}
      }catch(e){showToast(e.message,'error');}finally{e.target.value='';}
    }
    async function exportAuditCSV(){
      if(!guard('admin'))return;
      try{const {rows}=await api('audit');downloadExcelTable('nhat-ky-'+dateVN()+'.xlsx',[['Thời gian','Tài khoản','Thao tác','Phiên bản'],...rows.map(x=>[x.created_at,x.display_name,x.event,x.revision])],{sheetName:'Nhật ký',widths:[30,30,46,16],centerCols:[3]});}catch(e){showToast(e.message,'error');}
    }


    function monthLocked(m){return v8.enabled&&v8.lockedMonths.includes(m);}
    function blockLockedMonth(m){if(monthLocked(m)){showToast('Tháng '+formatMonthDisplay(m)+' đã khóa sổ. Admin cần mở khóa trước khi sửa.','warning');return true;}return false;}
    function renderV8Cash(m){
      const el=document.getElementById('kpiCards');if(!el)return;
      let fees=0,other=0,expense=0,coach=0;
      for(const rows of Object.values(appData.tuition))for(const f of Object.values(rows))if(f.paid&&tuitionPaidDate(f.paidAt).slice(0,7)===m)fees+=money(f.amount);
      for(const r of appData.ledger)if(r.date?.slice(0,7)===m){if(['gear_sale','other_in'].includes(r.category))other+=money(r.amount);else {expense+=money(r.amount);if(r.category==='coach_pay')coach+=money(r.amount);}}
      const today=dateVN(),paused=appData.students.filter(s=>statusOn(s,today)==='Tạm nghỉ').length,retired=appData.students.filter(s=>statusOn(s,today)==='Nghỉ học').length;
      el.insertAdjacentHTML('beforeend','<div class="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700"><div class="text-xs font-bold text-slate-500">Tạm nghỉ / Nghỉ học (hôm nay)</div><div class="text-xl font-extrabold text-amber-600 mt-1">'+paused+' / '+retired+'</div></div>');
      const cards=[['Thực thu học phí (ngày đóng)',fees],['Tổng thu thực tế',fees+other],['Tổng chi thực tế',expense],['Trong đó chi HLV',coach],['Chênh lệch thu – chi',fees+other-expense]];
      el.insertAdjacentHTML('beforeend',cards.map(([name,val])=>'<div class="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700"><div class="text-xs font-bold text-slate-500">'+name+'</div><div class="text-xl font-extrabold '+(val<0?'text-rose-600':'text-emerald-600')+' mt-1">'+formatVND(val)+'</div></div>').join(''));
    }
    function renderV8Panel(tab){
      const panel=document.getElementById('tab-'+tab);if(!panel)return;
      panel.querySelector?.('.v8-panel')?.remove();
      if(rolePreview||!currentSession)return;
      const admin=allowed('admin'),locked=monthLocked(getCurrentMonth());
      if(!v8.enabled){if(admin&&tab==='settings'){const box=document.createElement('div');box.className='v8-panel rounded-xl bg-amber-50 text-amber-900 p-4';box.textContent='V8 chưa được kích hoạt. Chạy SQL 005_v8_stability.sql trong Supabase rồi tải lại.';panel.prepend(box);}return;}
      if(tab==='students'){
        const sample=document.querySelector('button[onclick="downloadStudentSampleCSV()"]');if(sample)sample.classList.add('hidden');
        const upload=document.querySelector('input[onchange="importStudentsCSV(event)"]');if(upload){upload.accept='.csv';const label=[...upload.parentElement.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(label)label.textContent=' Nhập CSV cũ (thêm mới) ';}
      }
      if(!['students','settings','attendance','tuition','payroll','ledger'].includes(tab))return;
      const control=admin&&(tab==='settings'||tab==='students');
      if(!control&&!locked&&tab!=='attendance')return;
      const box=document.createElement('div');box.className='v8-panel rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 mb-4 flex flex-wrap gap-3 items-center justify-between';
      const btn=(label,action,cls='bg-slate-100 text-slate-800')=>'<button type="button" class="px-3 py-2 text-sm font-bold rounded-xl '+cls+'" onclick="'+action+'">'+label+'</button>';
      if(control)box.innerHTML='<div><b class="text-vvnBlue dark:text-vvnYellow">An toàn dữ liệu V8</b><p class="text-xs text-slate-500">Giữ mã số · Khôi phục hồ sơ · Khóa sổ</p></div><div class="flex flex-wrap gap-2">'+btn('Thùng rác / Sao lưu',"openV8Dialog('data')",'bg-vvnBlue text-vvnYellow')+(tab==='settings'?btn('Khóa sổ / Nhật ký',"openV8Dialog('lock')")+btn('Đăng xuất thiết bị khác','v8RevokeSessions()'):'')+'</div>';
      else box.innerHTML='<div class="font-bold '+(locked?'text-amber-700':'text-emerald-700')+'">'+(locked?'Tháng '+formatMonthDisplay(getCurrentMonth())+' đã khóa sổ · Chỉ xem dữ liệu':'Điểm danh nhanh · Chỉ gửi các ô thay đổi')+'</div>'+(admin&&locked?btn('Quản lý khóa sổ',"openV8Dialog('lock')"):'');
      panel.prepend(box);
    }
    function ensureV8Dialog(){
      let d=document.getElementById('v8Dialog');if(d)return d;
      d=document.createElement('dialog');d.id='v8Dialog';d.className='rounded-2xl p-0 max-w-full max-h-[90vh] overflow-auto bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-2xl border border-slate-200';d.style.width='min(94vw,800px)';
      d.innerHTML='<div class="p-5 space-y-4"><div class="flex justify-between gap-2 items-center"><h2 class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow">Quản lý an toàn dữ liệu</h2><button type="button" onclick="document.getElementById(\'v8Dialog\').close()" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-800">Đóng</button></div><div class="flex flex-wrap gap-2"><button class="px-3 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold" onclick="loadV8Dialog(\'data\')">Thùng rác / Sao lưu</button><button class="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 font-bold" onclick="loadV8Dialog(\'lock\')">Khóa sổ</button><button class="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 font-bold" onclick="loadV8Dialog(\'audit\')">Nhật ký</button></div><p id="v8Error" class="text-rose-600 text-sm" role="alert"></p><div id="v8Body" class="space-y-4"></div><div id="v8Auth" class="hidden space-y-2 border-t pt-3"><label class="block font-bold" for="v8Password">Mật khẩu Admin</label><input id="v8Password" type="password" autocomplete="current-password" class="w-full border rounded-xl p-3 dark:bg-slate-900"><p id="v8AuthNote" class="text-sm text-amber-700"></p><button class="bg-rose-600 text-white rounded-xl px-4 py-2 font-bold" onclick="v8SubmitAuth()">Xác nhận</button></div></div>';
      document.body.append(d);d.addEventListener('close',()=>{v8Pending=null;d.querySelector('#v8Password').value='';});return d;
    }
    let v8Pending=null,v8Loading=false;
    function openV8Dialog(tab){if(!allowed('admin')||rolePreview||busy||!v8.enabled)return;const d=ensureV8Dialog();if(!d.open)d.showModal();void loadV8Dialog(tab);}
    async function loadV8Dialog(tab){
      if(v8Loading||!allowed('admin')||rolePreview)return;
      const d=ensureV8Dialog(),body=d.querySelector('#v8Body'),error=d.querySelector('#v8Error');error.textContent='';d.querySelector('#v8Auth').classList.add('hidden');d.querySelector('#v8Password').value='';v8Pending=null;v8Loading=true;
      body.textContent='Đang tải…';
      try{
        if(tab==='lock'){
          body.innerHTML='<h3 class="font-bold text-lg">Khóa sổ theo tháng</h3><p class="text-sm text-slate-500">Khóa điểm danh, các khoản học phí đã ghi, chấm công, sổ quỹ và giao dịch theo ngày thu/chi. Dự tính học phí vẫn có thể thay đổi khi sửa hồ sơ.</p><input id="v8Month" type="month" value="'+esc(getCurrentMonth())+'" max="'+currentMonthVN()+'" class="border rounded-lg p-2 dark:bg-slate-900"><div class="flex gap-2"><button class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold" onclick="v8MonthAction(true)">Khóa tháng</button><button class="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold" onclick="v8MonthAction(false)">Mở khóa</button></div><p class="text-sm">Đang khóa: '+(v8.lockedMonths.map(esc).join(', ')||'Chưa có tháng nào')+'</p>';
        }else if(tab==='audit'){
          const {rows}=await api('audit');
          body.innerHTML='<h3 class="font-bold text-lg">Nhật ký thao tác gần đây</h3><input id="v8AuditFilter" placeholder="Tìm tài khoản hoặc thao tác…" class="w-full border rounded-xl p-2 dark:bg-slate-900" oninput="filterV8Audit(this.value)"><div class="max-h-96 overflow-auto space-y-2">'+rows.map(r=>'<div class="v8-audit-row border-b py-2 text-sm"><b>'+esc(r.display_name||'—')+'</b> · '+esc(r.event)+'<div class="text-xs text-slate-500">'+esc(v8Time(r.created_at))+' · Phiên bản '+esc(r.revision??'—')+'</div></div>').join('')+'</div><button class="px-3 py-2 rounded-xl bg-slate-100 text-slate-800" onclick="exportAuditCSV()">Xuất nhật ký Excel</button>';
        }else{
          const {backups,trash}=await api('v8_list');
          body.innerHTML='<h3 class="font-bold text-lg">Sao lưu trên máy chủ</h3><p class="text-sm text-slate-500">Giữ 8 bản gần nhất; không gồm tài khoản, mật khẩu hoặc tệp lý thuyết. Vẫn nên tải JSON và sao lưu cơ sở dữ liệu riêng.</p><button class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold" onclick="v8Checkpoint()">Tạo bản sao lưu</button><button class="ml-2 px-3 py-2 rounded-xl bg-slate-100 text-slate-800" onclick="exportBackupJSON()">Tải JSON</button><div class="space-y-2">'+(backups.map(b=>'<div class="border rounded-xl p-3 flex justify-between gap-2 flex-wrap items-center"><div><b>'+esc(b.label)+'</b><div class="text-xs text-slate-500">'+esc(v8Time(b.created_at))+' · Phiên bản '+esc(b.revision)+'</div></div><button class="text-amber-700 font-bold" data-v8-id="'+esc(b.id)+'" onclick="v8PrepareRestore(this.dataset.v8Id)">Khôi phục</button></div>').join('')||'<p class="text-sm text-slate-500">Chưa có bản sao lưu.</p>')+'</div><h3 class="font-bold text-lg border-t pt-4">Thùng rác môn sinh</h3><p class="text-sm text-slate-500">Khôi phục dữ liệu giữ nguyên mã số. Cấp lại mật khẩu và liên kết phụ huynh nếu cần.</p><div class="max-h-80 overflow-auto space-y-2">'+(trash.map(t=>'<div class="border rounded-xl p-3 flex justify-between flex-wrap gap-2"><div><b>'+esc(t.code)+' · '+esc(t.name)+'</b><div class="text-xs text-slate-500">'+esc(t.club)+' · '+esc(v8Time(t.deleted_at))+'</div></div><button data-v8-id="'+esc(t.student_id)+'" class="font-bold text-emerald-700" onclick="v8RestoreStudent(this.dataset.v8Id)">Khôi phục hồ sơ</button></div>').join('')||'<p class="text-sm text-slate-500">Thùng rác trống.</p>')+'</div>';
        }
      }catch(e){error.textContent=e.message;body.textContent='';}finally{v8Loading=false;}
    }
    function v8Time(v){const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'';}
    function filterV8Audit(q){document.querySelectorAll('.v8-audit-row').forEach(el=>el.hidden=!normalizeVN(el.textContent).includes(normalizeVN(q)));}
    async function v8Mutation(action,params,tab='data'){
      if(v8Loading||!allowed('admin')||rolePreview||busy)return;
      v8Loading=true;const d=ensureV8Dialog(),error=d.querySelector('#v8Error');error.textContent='';
      try{const r=await api(action,{revision,...params});if(r.session){acceptSnapshot(r);refreshVisible();}showToast('Đã thực hiện thành công.');v8Pending=null;}
      catch(e){error.textContent=e.message;return;}
      finally{v8Loading=false;d.querySelector('#v8Password').value='';}
      await loadV8Dialog(tab);
    }
    function v8Checkpoint(){if(confirm('Tạo sao lưu dữ liệu hiện tại? Hệ thống giữ 8 bản gần nhất.'))void v8Mutation('v8_checkpoint',{});}
    function v8RestoreStudent(id){if(confirm('Khôi phục hồ sơ và dữ liệu đã lưu trong thùng rác? Tài khoản không tự mở lại.'))void v8Mutation('v8_trash_restore',{studentId:id,confirmed:true});}
    function v8PrepareRestore(id){if(!confirm('Khôi phục toàn bộ dữ liệu nghiệp vụ về bản này? Các thay đổi sau bản sao lưu sẽ bị thay thế. Hệ thống tạo bản sao lưu trước khi khôi phục.'))return;v8Pending={action:'v8_restore',params:{backupId:id,confirmation:'KHOI PHUC'},tab:'data'};const d=ensureV8Dialog();d.querySelector('#v8AuthNote').textContent='Xác nhận khôi phục toàn bộ hồ sơ, điểm danh, học phí, chấm công và sổ quỹ.';d.querySelector('#v8Auth').classList.remove('hidden');d.querySelector('#v8Password').focus();}
    function v8MonthAction(locked){const d=ensureV8Dialog(),month=d.querySelector('#v8Month').value;if(!month)return;if(!confirm((locked?'Khóa':'Mở khóa')+' tháng '+formatMonthDisplay(month)+'?'))return;if(locked){void v8Mutation('v8_month_lock',{month,locked,confirmed:true},'lock');return;}v8Pending={action:'v8_month_lock',params:{month,locked,confirmed:true},tab:'lock'};d.querySelector('#v8AuthNote').textContent='Mở khóa sẽ cho phép thay đổi dữ liệu đã chốt.';d.querySelector('#v8Auth').classList.remove('hidden');d.querySelector('#v8Password').focus();}
    function v8SubmitAuth(){const d=ensureV8Dialog(),password=d.querySelector('#v8Password').value;if(!v8Pending||!password)return;const {action,params,tab}=v8Pending;void v8Mutation(action,{...params,password},tab);}
    async function v8RevokeSessions(){if(!allowed('admin')||rolePreview||busy||!confirm('Đăng xuất tài khoản này khỏi tất cả thiết bị khác? Thiết bị hiện tại vẫn sử dụng được.'))return;try{const r=await api('sessions_revoke_others');showToast('Đã thu hồi '+r.revoked+' phiên đăng nhập khác.');}catch(e){showToast(e.message,'error');}}
    function nextCode(){let i=1;const codes=new Set([...appData.students.map(s=>normalizeVN(s.studentCode)),...(v8.reservedCodes||[]).map(normalizeVN)]);if(v8.enabled)for(const c of codes){const n=/^vvn-(\d+)$/.exec(c);if(n&&Number(n[1])<1e12)i=Math.max(i,Number(n[1])+1);}while(codes.has(normalizeVN('VVN-'+String(i).padStart(3,'0'))))i++;return 'VVN-'+String(i).padStart(3,'0');}
    async function createFirstAdmin(e){
      e.preventDefault();const btn=e.currentTarget.querySelector('button[type=submit]');btn.disabled=true;
      try{
        const result=await api('setup',{setupToken:document.getElementById('setupToken').value,username:document.getElementById('setupUsername').value,name:document.getElementById('setupName').value,password:document.getElementById('setupPassword').value});
        document.getElementById('setupForm').reset();document.getElementById('setupPanel').classList.add('hidden');showSession(result);showToast('Đã tạo tài khoản quản trị đầu tiên.');
      }catch(e){document.getElementById('setupError').textContent=e.message;}finally{btn.disabled=false;}
    }

    function copyStudentTransferNote(){
      const st=getPortalStudent();if(st)copyText(studentTransferNote(st,getCurrentMonth()),'nội dung CK');
    }
    function closeStaffReset(){document.getElementById("staffResetModal").classList.add("hidden");}

    // ADMIN: inspect the existing HLV/family views using the server's real
    // row/field scopes. No impersonation cookie, no target password, no writes.
    const rolePreviewLabels={coach:'Huấn luyện viên',student:'Môn sinh',parent:'Phụ huynh'};
    let rolePreviewReturnTab='dashboard';
    function rolePreviewCandidates(role){
      if(role==='coach')return appData.coachAccounts.map(a=>({key:a.email,label:(a.name||a.email)+' · '+a.email,detail:(a.clubs||[]).join(', ')}));
      if(role==='student')return appData.students.map(s=>({key:s.id,label:s.name+' · '+s.studentCode,detail:s.clb+(studentHasAccount(s.id)?'':' · Chưa cấp tài khoản')}));
      if(role==='parent')return appData.parentAccounts.filter(a=>a.active).map(a=>({key:a.email,label:(a.name||a.email)+' · '+a.email,detail:(a.studentIds||[]).length+' môn sinh liên kết'}));
      return [];
    }
    function renderRolePreviewCandidates(){
      const role=document.getElementById('adminPreviewRole'),search=document.getElementById('adminPreviewSearch'),select=document.getElementById('adminPreviewTarget'),note=document.getElementById('adminPreviewHelp'),submit=document.getElementById('adminPreviewSubmit');
      if(!role||!search||!select||!note||!submit)return;
      const all=rolePreviewCandidates(role.value),q=normalizeVN(search.value).trim(),options=all.filter(x=>!q||normalizeVN(x.label+' '+x.detail).includes(q)),old=select.value;
      select.innerHTML='<option value="">Chọn '+esc(rolePreviewLabels[role.value]||'tài khoản')+'</option>'+options.map(x=>'<option value="'+esc(x.key)+'">'+esc(x.label+(x.detail?' · '+x.detail:''))+'</option>').join('');
      select.value=options.some(x=>x.key===old)?old:'';
      note.textContent=!all.length?(role.value==='student'?'Chưa có hồ sơ môn sinh.':'Chưa có tài khoản '+(rolePreviewLabels[role.value]||'')+' đang hoạt động. Hãy cấp tài khoản trong Cấu hình.'):!options.length?'Không tìm thấy kết quả phù hợp.':options.length+' / '+all.length+' kết quả. '+(role.value==='student'?'Có thể xem cả hồ sơ chưa được cấp tài khoản.':'Chỉ xem tài khoản đang hoạt động.');
      submit.disabled=!select.value;
    }
    function configureRolePreviewUI(){
      const app=document.getElementById('mainApp'),main=app?.querySelector?.('main');
      if(!main||document.getElementById('adminPreviewControl'))return;
      const control=document.createElement('section');control.id='adminPreviewControl';control.className='hidden';
      control.innerHTML='<div id="adminPreviewLaunch" class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-blue-200 bg-blue-50 dark:bg-slate-800 dark:border-slate-600 mb-3"><div><p class="font-bold text-sm text-vvnBlue dark:text-vvnYellow">Kiểm tra giao diện người dùng</p><p class="text-xs text-slate-600 dark:text-slate-300">Xem theo quyền HLV, môn sinh và phụ huynh.</p></div><button id="adminPreviewOpen" type="button" class="px-3 py-2 rounded-lg bg-vvnBlue text-white font-bold text-xs">Xem giao diện</button></div><div id="adminPreviewBanner" class="hidden flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 dark:bg-amber-900/40 dark:text-amber-100 mb-3" role="status"><div class="min-w-0"><p id="adminPreviewIdentity" class="font-extrabold text-sm break-words"></p><p id="adminPreviewNotice" class="text-xs mt-1"></p></div><button id="adminPreviewExit" type="button" class="px-3 py-2 rounded-lg bg-vvnBlue text-white font-bold text-xs">Về giao diện Admin</button></div>';
      main.prepend(control);
      const dialog=document.createElement('dialog');dialog.id='adminPreviewDialog';dialog.className='w-full max-w-lg rounded-2xl p-0 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xl border border-slate-200 dark:border-slate-600';
      dialog.innerHTML='<form id="adminPreviewForm" class="p-5 space-y-4"><div class="flex gap-3 justify-between items-start"><div><h2 class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow">Xem giao diện theo vai trò</h2><p class="text-sm text-slate-500 dark:text-slate-300 mt-1">Chỉ xem, không đăng nhập thay và không thay đổi dữ liệu.</p></div><button id="adminPreviewClose" type="button" aria-label="Đóng" class="text-xl px-2">×</button></div><label class="block text-sm font-bold">Vai trò<select id="adminPreviewRole" class="mt-1 w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"><option value="coach">Huấn luyện viên</option><option value="student">Môn sinh</option><option value="parent">Phụ huynh</option></select></label><label class="block text-sm font-bold">Tìm theo tên, mã, số điện thoại hoặc CLB<input id="adminPreviewSearch" type="search" autocomplete="off" placeholder="Nhập từ khóa" class="mt-1 w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label><label class="block text-sm font-bold">Chọn đối tượng<select id="adminPreviewTarget" required class="mt-1 w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></select></label><p id="adminPreviewHelp" class="text-xs text-slate-500 dark:text-slate-300"></p><p id="adminPreviewError" class="hidden text-sm font-bold text-rose-600" role="alert"></p><div class="flex justify-end gap-2"><button id="adminPreviewCancel" type="button" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold text-sm">Hủy</button><button id="adminPreviewSubmit" type="submit" disabled class="px-4 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold text-sm disabled:opacity-40">Mở giao diện</button></div></form>';
      document.body.append(dialog);
      document.getElementById('adminPreviewOpen').onclick=openRolePreviewDialog;
      document.getElementById('adminPreviewExit').onclick=exitRolePreview;
      document.getElementById('adminPreviewClose').onclick=document.getElementById('adminPreviewCancel').onclick=()=>{if(!busy)dialog.close();};
      dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
      document.getElementById('adminPreviewRole').onchange=()=>{document.getElementById('adminPreviewSearch').value='';document.getElementById('adminPreviewTarget').value='';renderRolePreviewCandidates();};
      document.getElementById('adminPreviewSearch').oninput=renderRolePreviewCandidates;
      document.getElementById('adminPreviewTarget').onchange=e=>{document.getElementById('adminPreviewSubmit').disabled=!e.target.value;};
      document.getElementById('adminPreviewForm').onsubmit=startRolePreview;
      const style=document.createElement('style');style.id='adminPreviewStyles';style.textContent=
        '#adminPreviewDialog::backdrop{background:#071d35a6}#mainApp[data-role-preview="true"] #attDaySelect,#mainApp[data-role-preview="true"] #studentBulkDates,#mainApp[data-role-preview="true"] button[onclick^="markAllAttendance"],#mainApp[data-role-preview="true"] #attendanceBulkClear,#mainApp[data-role-preview="true"] #attendanceSyncSave,#mainApp[data-role-preview="true"] #attendanceSyncDiscard,#mainApp[data-role-preview="true"] #attendanceSyncStatus+p{display:none!important}#mainApp[data-role-preview="true"] #attendanceTableBody button:disabled{opacity:1;cursor:default}#mainApp[data-role-preview="true"] #studentPortalCard button:disabled{opacity:.55;cursor:not-allowed}';
      document.head.append(style);
      syncRolePreviewUI();
    }
    function syncRolePreviewUI(){
      const app=document.getElementById('mainApp'),control=document.getElementById('adminPreviewControl');
      if(!app||!control)return;
      const visible=!!rolePreview||allowed('admin')&&!currentSession?.mustChange;
      control.classList.toggle('hidden',!visible);
      app.dataset.rolePreview=rolePreview?'true':'false';
      document.getElementById('adminPreviewLaunch').classList.toggle('hidden',!!rolePreview);
      document.getElementById('adminPreviewBanner').classList.toggle('hidden',!rolePreview);
      const logoutButton=app.querySelector('button[onclick="logout()"]');
      if(logoutButton){logoutButton.title=rolePreview?'Về giao diện Admin':'Đăng xuất';logoutButton.setAttribute('aria-label',logoutButton.title);}
      const badge=document.getElementById('headerRoleBadge');
      if(rolePreview){
        document.getElementById('adminPreviewIdentity').textContent='ĐANG XEM TRƯỚC · '+rolePreviewLabels[rolePreview.role]+' · '+(currentSession?.name||'');
        document.getElementById('adminPreviewNotice').textContent='Chỉ đọc. Không thể chỉnh sửa hoặc đổi mật khẩu.'+(rolePreview.mustChange?' Tài khoản thực tế cần đổi mật khẩu tạm trước khi truy cập.':rolePreview.role==='student'&&!rolePreview.accountActive?' Hồ sơ chưa có tài khoản hoạt động.':'');
        if(badge)badge.textContent='Xem: '+rolePreviewLabels[rolePreview.role];
        const status=document.getElementById('attendanceSyncStatus');if(status)status.textContent='Chế độ xem trước · không ghi dữ liệu';
      }else{
        const status=document.getElementById('attendanceSyncStatus');if(status)status.textContent='Đã đồng bộ điểm danh';
      }
    }
    function openRolePreviewDialog(){
      if(!allowed('admin')||currentSession.mustChange||busy||attendanceHasPending()||rolePreview)return;
      const d=document.getElementById('adminPreviewDialog');if(!d)return;
      document.getElementById('adminPreviewSearch').value='';
      document.getElementById('adminPreviewTarget').value='';
      document.getElementById('adminPreviewError').classList.add('hidden');
      renderRolePreviewCandidates();d.showModal();
    }
    async function startRolePreview(e){
      e?.preventDefault?.();
      if(!allowed('admin')||currentSession.mustChange||busy||attendanceHasPending()||rolePreview)return;
      const role=document.getElementById('adminPreviewRole').value,target=document.getElementById('adminPreviewTarget').value;
      if(!rolePreviewCandidates(role).some(x=>x.key===target))return;
      const dialog=document.getElementById('adminPreviewDialog'),form=document.getElementById('adminPreviewForm'),error=document.getElementById('adminPreviewError');
      const owner=currentSession.id;
      rolePreviewReturnTab=document.querySelector('.nav-tab-btn[aria-current="page"]')?.dataset.tab||'dashboard';
      setBusy(true);form.inert=true;error.classList.add('hidden');
      try{
        const result=await requestApi('admin_preview',{role,target,operation:'open'});
        if(currentSession?.id!==owner)return;
        if(!result.preview||result.session?.role!==role||result.preview.target!==target||!result.data)throw Error('Máy chủ chưa hỗ trợ bản xem trước này. Kiểm tra phiên bản triển khai.');
        rolePreview=result.preview;portalChildId='';theoryRequest++;setBulkDays('student',[]);
        dialog.close();acceptSnapshot(result);renderLogos();enterApp();
      }catch(err){
        if(err.status===401)clearLocalSession();
        else if(rolePreview){showToast('Không thể hiển thị đầy đủ. Hãy quay về Admin hoặc tải lại trang.','error');syncRolePreviewUI();}
        else{error.textContent=err.message;error.classList.remove('hidden');}
      }finally{form.inert=false;setBusy(false);}
    }
    async function exitRolePreview(){
      if(!rolePreview||busy)return;
      setBusy(true);
      try{
        // Fetch the authenticated admin again, rather than restoring a stale
        // mutable copy. The browser's cookie has always remained the admin's.
        const result=await requestApi('me');
        if(result.session?.role!=='admin')throw Error('Phiên Admin không còn hợp lệ. Hãy tải lại trang.');
        rolePreview=null;portalChildId='';theoryRequest++;setBulkDays('student',[]);
        acceptSnapshot(result);renderLogos();enterApp();
        if(rolePreviewReturnTab!=='dashboard')switchMainTab(rolePreviewReturnTab);
      }catch(err){if(err.status===401)clearLocalSession();else showToast(err.message+' Có thể tải lại trang để trở về Admin.','error');}
      finally{setBusy(false);}
    }

    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    window.addEventListener('DOMContentLoaded',async()=>{
      try{if(localStorage.getItem(THEME_KEY)==='dark')document.documentElement.classList.add('dark');}catch{}
      normalizeStudentTerminology();
      configureStudentExcelUI();
      configureLeaveUI();
      configureLoginFamilyUI();
      configurePasswordMinimumUI();
      configureClubLogoUI();
      configureExcusedAttendanceUI();
      configureStudentSelectionUI();
      configureStudentResetUI();
      configureStudentUpdateUI();
      document.getElementById('globalMonthPicker').value=currentMonthVN();
      document.getElementById('stuDob').max=dateVN();document.getElementById('stuBeltDate').max=dateVN();
      renderLogos();switchLoginTab(readRememberedLogin()?.role||'admin');
      // A failure in optional theory controls must never block authentication.
      try{configureTheoryUI();}
      catch(e){
        console.error('Vovinam: không thể khởi tạo giao diện lý thuyết.',e);
        for(const id of ['tab-theory','theoryUploadDialog','theoryEditDialog'])document.getElementById(id)?.remove();
        document.querySelector('.nav-tab-btn[data-tab="theory"]')?.remove();
        showToast('Chưa thể mở mục Lý thuyết. Các chức năng đăng nhập vẫn hoạt động.','warning');
      }
      try{configureV7UI();}catch(e){console.error('Vovinam: V7 presentation unavailable',e);}
      try{configureRolePreviewUI();}catch(e){console.error('Vovinam: role preview unavailable',e);}
      try{
        const result=await api('me');showSession(result);
      }catch(e){
        if(e.status!==401){const el=document.getElementById('loginError');el.textContent=e.message;el.classList.remove('hidden');}
        try{const status=await api('status');if(!status.configured&&status.setupEnabled)document.getElementById('setupPanel').classList.remove('hidden');}catch{}
      }
      if(window.lucide)lucide.createIcons();
      document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.getElementById('coachPayDialog')?.open||document.getElementById('theoryUploadDialog')?.open||document.getElementById('theoryEditDialog')?.open)return;closeStudentModal();if(!currentSession?.mustChange)closeChangeStudentPwdModal();closeReceiptModal();closeStaffReset();}});
      // Text-only labels for controls missing a connected label.
      document.querySelectorAll('input:not([aria-label]),select:not([aria-label])').forEach(el=>{if(!el.id||el.type==='hidden')return;const label=el.parentElement.querySelector('label');if(label&&!label.htmlFor)label.htmlFor=el.id;else if(!label)el.setAttribute('aria-label',el.placeholder||el.id);});
    });

    const V7_STYLES="/* Vovinam V7 — visual layer, no changes to persisted data. */\n:root{--v7-navy:#092744;--v7-deep:#071d35;--v7-blue:#18518a;--v7-gold:#f6c844;--v7-paper:#fff;--v7-bg:#f1f5fa;--v7-line:#e0e8f2;--v7-muted:#64748b;--v7-ink:#142d48;--v7-side:232px;--v7-header:74px}\nhtml.dark{--v7-paper:#152841;--v7-bg:#0a1729;--v7-line:#2b405b;--v7-muted:#a7b9d0;--v7-ink:#eaf2fc}\nbody.v7-ready{background:var(--v7-bg)!important;color:var(--v7-ink);font-family:Inter,-apple-system,BlinkMacSystemFont,\"Segoe UI\",Arial,sans-serif}\nbody.v7-ready #mainApp:not(.hidden){min-height:100dvh;overflow:clip}\nbody.v7-ready #mainApp header{background:var(--v7-deep)!important;border:0!important;box-shadow:0 3px 16px #071d3518;z-index:40;position:sticky;top:0}\nbody.v7-ready #mainApp header>div:first-child{height:var(--v7-header);min-height:var(--v7-header);max-width:none;padding:12px 24px;gap:16px}\n#v7Brand{gap:12px;min-width:0}\nbody.v7-ready #headerLogoWrap{height:44px;width:44px;border-color:var(--v7-gold);box-shadow:0 0 0 4px #f6c84414}\nbody.v7-ready #mainApp header h1{color:#fff!important;font-size:16px;letter-spacing:1px;font-weight:800;line-height:1.3}\nbody.v7-ready #headerRoleBadge{background:#f6c844!important;color:#102b49!important;border-radius:6px;padding:2px 7px;line-height:1.4}\n#v7HeaderActions{display:flex;align-items:center;gap:9px}\n#v7HeaderActions button{border:1px solid #ffffff19;background:#ffffff09;color:#d9e6f5;border-radius:10px;height:37px;width:37px;display:grid;place-items:center}\n#v7HeaderActions button:hover{background:#ffffff20;color:#fff}\n#v7HeaderActions button[title=\"Đăng xuất\"]:hover{background:#b91c1c}\nbody.v7-ready #globalMonthPicker{color:#eaf3fc!important;background:#ffffff0c!important;border:1px solid #ffffff27;border-radius:10px;padding:8px 10px;color-scheme:dark;min-height:37px;max-width:155px}\n#v7MenuButton{display:grid;place-items:center;background:#ffffff0d;color:#f6c844;border:1px solid #ffffff25;border-radius:9px;width:38px;height:38px;flex-shrink:0}\n#v7MenuButton svg{width:20px;height:20px}\n#v7MenuShade{position:fixed;inset:var(--v7-header) 0 0;background:#06162b8a;z-index:39;display:none}\nbody.v7-ready #mainApp #mainNav{position:fixed;left:0;top:var(--v7-header);bottom:0;width:var(--v7-side);height:auto;max-width:90vw;overflow-y:auto;overflow-x:hidden;background:linear-gradient(160deg,#0b2948,#0b223c)!important;border-top:1px solid #ffffff0c;box-shadow:1px 0 0 #071d3514;padding:17px 12px 24px;z-index:41}\nbody.v7-ready #mainApp .nav-inner{max-width:none!important;display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:0!important;overflow:visible}\nbody.v7-ready #mainApp .nav-inner:before{content:none!important}\nbody.v7-ready #mainApp .nav-tab-btn:not(.hidden){display:flex;width:100%;min-width:0;min-height:46px;gap:12px;align-items:center;padding:12px!important;border:1px solid transparent!important;box-shadow:none;text-align:left;border-radius:11px;color:#b6cbe1;font-size:13px!important;line-height:1.3;background:transparent;font-weight:660!important}\nbody.v7-ready #mainApp .nav-tab-btn svg{width:19px;height:19px;flex:none;stroke-width:1.8}\nbody.v7-ready #mainApp .nav-tab-btn:hover{background:#ffffff0b;color:#fff}\nbody.v7-ready #mainApp .nav-tab-btn[aria-current=\"page\"]:not(.hidden){color:#ffdc70!important;background:linear-gradient(90deg,#f6c8441f,#ffffff0c)!important;border-color:#f6c84431!important;box-shadow:inset 3px 0 0 var(--v7-gold)!important;font-weight:780!important}\n.v7-nav-group{padding:17px 12px 5px;font-size:10px;font-weight:800;letter-spacing:1.4px;color:#7995b3}\n.v7-nav-group:first-child{padding-top:8px}\nbody.v7-ready #mainApp[data-role=\"coach\"] .v7-nav-group:not([data-v7-group=\"work\"]){display:none}\nbody.v7-ready #mainApp:not([data-role=\"student\"]) main{width:calc(100% - var(--v7-side));max-width:1800px;margin:0 0 0 var(--v7-side);padding:27px 32px 40px;min-width:0;flex:1}\nbody.v7-ready #mainApp:not([data-role=\"student\"]) footer{margin-left:var(--v7-side)}\nbody.v7-ready #mainApp[data-role=\"student\"] main{max-width:840px;width:100%;margin-inline:auto;padding:25px 24px 36px}\nbody.v7-ready #mainApp[data-role=\"student\"] #studentPortalSection{max-width:740px}\nbody.v7-ready #mainApp[data-role=\"student\"] #v7MenuButton{display:none}\nbody.v7-ready #mainApp[data-role=\"student\"] #mainNav{display:none!important}\nbody.v7-ready #mainApp[data-role=\"student\"] footer{margin-left:0}\nbody.v7-ready #mainApp footer{background:transparent!important;border-color:var(--v7-line);color:var(--v7-muted)!important;padding:14px}\nbody.v7-ready #mainApp.v7-collapsed{--v7-side:74px}\nbody.v7-ready #mainApp.v7-collapsed #mainNav{padding-inline:10px}\nbody.v7-ready #mainApp.v7-collapsed .v7-nav-group{font-size:0;padding:9px 8px;border-top:1px solid #ffffff10;margin-top:5px}\nbody.v7-ready #mainApp.v7-collapsed .nav-tab-btn:not(.hidden){justify-content:center;padding:12px!important;width:54px;gap:0}\nbody.v7-ready #mainApp.v7-collapsed .v7-nav-label{display:none}\nbody.v7-ready .workspace-heading{gap:10px;min-width:0}\nbody.v7-ready .workspace-eyebrow{display:none}\nbody.v7-ready .workspace-heading h2{font-size:29px;font-weight:800;letter-spacing:-.9px;color:var(--v7-ink);line-height:1.2}\nbody.v7-ready .workspace-status{background:var(--v7-paper);border:1px solid var(--v7-line);padding:8px 12px;border-radius:99px;color:var(--v7-muted);white-space:normal;font-size:11px;box-shadow:none}\nbody.v7-ready #saveState::before{background:#159b72}\nbody.v7-ready #saveState[data-v7-sync=\"pending\"]::before{background:#d99b18}\nbody.v7-ready #saveState[data-v7-sync=\"error\"]::before{background:#d33c57}\nbody.v7-ready .demo-banner{background:transparent;border:0;padding:0!important;color:var(--v7-muted);font-size:12px;margin-top:9px!important}\nbody.v7-ready .demo-banner button{color:#2467a5;text-decoration:none}\n.dark body.v7-ready .demo-banner button{color:#9ac7fd}\nbody.v7-ready #mainApp main>.tab-panel,body.v7-ready #studentPortalSection{margin-top:22px!important;min-width:0}\nbody.v7-ready .tab-panel>div:not(.dashboard-hero):not(.grid),body.v7-ready .tab-panel>section:not(.hidden),body.v7-ready #studentPortalCard{border-color:var(--v7-line);border-radius:16px;box-shadow:0 2px 7px #15365808}\nbody.v7-ready .tab-panel>div.bg-white,body.v7-ready .tab-panel>section.bg-white{background:var(--v7-paper)!important}\nbody.v7-ready .dashboard-hero{background:linear-gradient(118deg,#092744 0%,#124a7c 68%,#1c5e8d 100%);min-height:136px;border-radius:18px;padding:26px 28px;position:relative;overflow:hidden;box-shadow:0 7px 20px #09274418;isolation:isolate}\nbody.v7-ready .dashboard-hero:after{width:270px;height:270px;opacity:.22;background:linear-gradient(135deg,#f6c844,transparent 75%);border-radius:46px;right:-60px;top:-130px;transform:rotate(32deg)}\nbody.v7-ready .dashboard-hero h2{font-size:25px;color:white;letter-spacing:-.45px}\nbody.v7-ready .dashboard-hero p{font-size:13px;color:#cddff1}\nbody.v7-ready .dashboard-hero button{border-radius:10px;background:var(--v7-gold);color:#0b2948;box-shadow:0 4px 12px #061b3230}\nbody.v7-ready .dashboard-hero button:hover{background:#ffda63}\n.v7-quick{display:flex;flex-wrap:wrap;gap:9px;align-items:center}\nbody.v7-ready .dashboard-hero .v7-quick button.v7-secondary{color:#e7f0fa;background:#ffffff13;border:1px solid #ffffff35;box-shadow:none}\nbody.v7-ready #kpiCards{gap:14px;grid-template-columns:repeat(4,minmax(0,1fr))}\nbody.v7-ready #kpiCards>div{border:1px solid var(--v7-line);border-radius:15px!important;background:var(--v7-paper);box-shadow:0 3px 12px #15365809!important;padding:16px!important;min-height:132px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}\nbody.v7-ready #kpiCards>div>div:first-child{font-size:12px!important;color:var(--v7-muted);display:flex;align-items:center;justify-content:space-between;gap:5px;text-transform:none;letter-spacing:0;line-height:1.35}\nbody.v7-ready #kpiCards>div>div:nth-child(2){font-size:clamp(18px,2vw,27px)!important;font-weight:800;line-height:1.15;overflow-wrap:anywhere;margin-top:9px!important;letter-spacing:-.8px}\n.v7-kpi-icon{width:34px;height:34px;flex:none;border-radius:10px;display:grid;place-items:center;color:var(--v7-accent);background:var(--v7-tint)}\n.v7-kpi-icon svg{height:18px;width:18px}\n.v7-kpi-hint{color:var(--v7-muted);font-size:11px;margin-top:7px}\n.v7-kpi-blue{--v7-accent:#1c61a3;--v7-tint:#e6f1fd}\n.v7-kpi-green{--v7-accent:#037b60;--v7-tint:#d9f6eb}\n.v7-kpi-gold{--v7-accent:#9b6506;--v7-tint:#fff3cb}\n.v7-kpi-red{--v7-accent:#bc3454;--v7-tint:#ffe6ed}\n.v7-kpi-purple{--v7-accent:#7346c3;--v7-tint:#eee8ff}\n.dark .v7-kpi-icon{background:#ffffff13;color:#bcd8f4}\n.v7-today{border:1px solid var(--v7-line);border-radius:16px;background:var(--v7-paper);padding:19px 20px;box-shadow:0 2px 10px #15365808}\n.v7-section-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:13px}\n.v7-section-heading h3{font-size:16px;font-weight:800;color:var(--v7-ink)}\n.v7-section-heading p{font-size:11px;color:var(--v7-muted);margin-top:3px}\n.v7-text-link{font-size:12px;font-weight:750;color:#1c61a3;white-space:nowrap;display:flex;align-items:center;gap:5px}\n.dark .v7-text-link{color:#aaccf5}\n.v7-text-link svg{width:15px;height:15px}\n#v7TodayCards{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}\n.v7-day-metric{padding:12px;border:1px solid var(--v7-line);border-radius:12px;min-width:0;display:flex;flex-direction:column;gap:7px;background:var(--v7-bg)}\n.v7-day-metric .v7-kpi-icon{width:27px;height:27px;border-radius:8px}\n.v7-day-metric .v7-kpi-icon svg{width:15px;height:15px}\n.v7-day-metric strong{font-size:23px;line-height:1.15;font-weight:800;color:var(--v7-accent)}\n.dark .v7-day-metric strong{color:var(--v7-ink)}\n.v7-day-metric span:last-child{font-size:11px;font-weight:600;color:var(--v7-muted);line-height:1.3}\n.v7-note{font-size:11px;color:var(--v7-muted);margin-top:10px}\nbody.v7-ready #tab-dashboard>.grid:not(#kpiCards){grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}\nbody.v7-ready #tab-dashboard .grid>div.bg-white{border:1px solid var(--v7-line);background:var(--v7-paper)!important}\nbody.v7-ready #tab-dashboard .h-64{height:236px}\nbody.v7-ready #tuitionKpiCards>div:first-child{background:linear-gradient(125deg,#092744,#18558b)!important}\nbody.v7-ready #tuitionKpiCards>div:not(:first-child),body.v7-ready #coachPaySummary>div,body.v7-ready #gearProfitCards>div{border-color:var(--v7-line);border-radius:14px;background:var(--v7-paper)!important}\nbody.v7-ready #tuitionKpiCards>div,body.v7-ready #coachPaySummary>div{min-height:105px;min-width:0;overflow-wrap:anywhere}\nbody.v7-ready #mainApp input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not(#globalMonthPicker),body.v7-ready #mainApp select{border-color:#cbd7e5;border-radius:9px;min-height:34px;max-width:100%}\n.dark body.v7-ready #mainApp input:not([type=file]),.dark body.v7-ready #mainApp select{border-color:#39536f}\nbody.v7-ready #mainApp input[type=checkbox]{accent-color:#2467a5}\nbody.v7-ready #mainApp button:not(.nav-tab-btn){transition:background-color .12s,box-shadow .12s}\nbody.v7-ready #mainApp button:focus-visible,body.v7-ready #loginScreen button:focus-visible{outline:2px solid #4a96df;outline-offset:2px}\nbody.v7-ready #mainApp table{font-variant-numeric:tabular-nums;border-collapse:separate;border-spacing:0}\nbody.v7-ready #mainApp table thead th{font-size:11px!important;letter-spacing:.25px;font-weight:800;white-space:nowrap;background:#11395e!important;color:#f4f8ff!important;padding-top:12px!important;padding-bottom:12px!important}\nbody.v7-ready #mainApp table tbody td{font-size:12.5px!important;border-bottom:1px solid var(--v7-line);padding-top:11px!important;padding-bottom:11px!important}\nbody.v7-ready #mainApp table tbody tr:nth-child(even){background:#f7f9fc}\n.dark body.v7-ready #mainApp table tbody tr:nth-child(even){background:#1b304a}\nbody.v7-ready #mainApp table tbody tr:hover{background:#eaf2fc}\n.dark body.v7-ready #mainApp table tbody tr:hover{background:#263e5a}\nbody.v7-ready #mainApp .v7-table-scroll{overflow:auto;max-height:66vh;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#9eb4ca transparent}\nbody.v7-ready #mainApp .v7-table-scroll thead th{position:sticky;top:0;z-index:12}\nbody.v7-ready #mainApp #attendanceHeadRow th:first-child{z-index:15;left:0}\nbody.v7-ready #attendanceTableBody td:first-child{min-width:165px;max-width:245px;background:var(--v7-paper)!important;box-shadow:1px 0 0 var(--v7-line)}\nbody.v7-ready #attendanceTableBody button{height:35px;width:35px;border-radius:9px;font-size:13px;font-weight:800}\nbody.v7-ready #attendanceTableBody td{padding:5px!important}\nbody.v7-ready #attendanceTableBody td:first-child{padding:10px 12px!important}\nbody.v7-ready #attendanceTableBody button:not(:disabled):hover{box-shadow:0 0 0 2px #4a96df}\nbody.v7-ready #attendanceTableBody button:disabled{opacity:.42;cursor:not-allowed}\n#v7AttendanceMode{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--v7-line);background:var(--v7-paper);border-radius:13px}\n.v7-segment{display:flex;gap:3px;border-radius:10px;background:var(--v7-bg);padding:4px;max-width:100%}\n.v7-segment button{border-radius:8px;padding:8px 12px;color:var(--v7-muted);font-size:12px;font-weight:750;white-space:nowrap}\n.v7-segment button[aria-pressed=\"true\"]{background:#164e83;color:white;box-shadow:0 2px 5px #0c2c4d20}\n#v7AttendanceMode select{padding:6px 9px;font-size:12px;background:var(--v7-paper);border:1px solid var(--v7-line);color:var(--v7-ink)}\n#v7AttendanceMode label{font-size:12px;color:var(--v7-muted);font-weight:650;display:flex;align-items:center;gap:8px}\n#v7AttendanceMode .hidden{display:none!important}\n#attendanceHeadRow th.v7-day-hidden,#attendanceTableBody td.v7-day-hidden{display:none!important}\n#tab-attendance.v7-daily-mode #attendanceTableBody button{height:40px;width:46px;font-size:14px}\n#tab-attendance.v7-daily-mode #attendanceTableBody td:first-child{width:65%;max-width:none}\n#tab-attendance.v7-daily-mode #attendanceHeadRow th:first-child{width:65%}\n#tab-attendance.v7-daily-mode #attendanceTableBody td{min-width:68px}\nbody.v7-ready #studentPortalCard{border-radius:20px;overflow:hidden}\nbody.v7-ready #studentPortalCard>div:first-child{background:linear-gradient(125deg,#092744,#14548a)!important;padding:23px!important}\nbody.v7-ready #studentPortalCard>div:first-child h2{color:#ffda63;font-size:23px;letter-spacing:-.4px}\nbody.v7-ready #studentPortalCard>div:nth-child(2){padding:20px}\nbody.v7-ready #studentPortalCard>div:nth-child(2)>div{border-radius:15px}\n.v7-portal-fee{border-width:1px!important}\n.v7-portal-fee-exempt{background:#eef3fa!important;border-color:#d3deeb!important}\n.v7-portal-fee-exempt>div{color:#315473!important}\n.dark .v7-portal-fee-exempt{background:#263c56!important;border-color:#3a536e!important}\n.dark .v7-portal-fee-exempt>div{color:#d8e8f8!important}\nbody.v7-ready #loginScreen{background:radial-gradient(ellipse at 85% 16%,#23629966,transparent 44%),radial-gradient(ellipse at 15% 95%,#d7a82c20,transparent 40%),#071d35!important;padding:24px;min-height:100dvh}\nbody.v7-ready #loginScreen>div{max-width:850px;width:100%;background:var(--v7-paper);border-radius:24px;border:1px solid #ffffff22;border-top:0;box-shadow:0 30px 90px #0005;display:grid;grid-template-columns:42% 58%;overflow:hidden}\nbody.v7-ready #loginScreen>div>div:first-child{position:relative;isolation:isolate;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;text-align:left;min-height:450px;background:linear-gradient(145deg,#0c335c,#09213b)!important;padding:38px 30px!important;overflow:hidden;border-right:5px solid var(--v7-gold)}\nbody.v7-ready #loginScreen>div>div:first-child:after{content:\"\";position:absolute;border:1px solid #f6c84460;background:linear-gradient(140deg,#f6c84419,transparent 65%);width:230px;height:230px;transform:rotate(30deg);border-radius:56px;right:-145px;bottom:-60px;z-index:-1}\nbody.v7-ready #loginLogoWrap{margin:0 0 23px!important;box-shadow:0 0 0 6px #f6c84416;width:76px;height:76px;border-color:var(--v7-gold)}\nbody.v7-ready #loginScreen h1{color:#ffda63;font-size:25px!important;line-height:1.24;text-transform:none;letter-spacing:-.5px}\nbody.v7-ready #loginScreen h1+p{color:#c8dcef;max-width:270px;line-height:1.6}\nbody.v7-ready #loginScreen>div>div:nth-child(2){padding:35px 34px!important;align-self:center;min-width:0}\nbody.v7-ready #loginScreen input{min-height:44px;font-size:14px!important}\nbody.v7-ready #loginScreen button[type=submit]{background:var(--v7-gold);color:#0c2949;font-weight:850;letter-spacing:.2px;border-radius:10px;min-height:45px}\nbody.v7-ready #loginScreen button[type=submit]:hover{background:#ffd85f}\nbody.v7-ready #loginTabAdmin,body.v7-ready #loginTabCoach,body.v7-ready #loginTabStudent{min-height:42px;font-size:12px!important;white-space:normal;line-height:1.2;padding-inline:5px}\n#v7LoginHeading{font-size:23px;letter-spacing:-.5px;font-weight:820;color:var(--v7-ink)}\nbody.v7-ready #loginHintBox{line-height:1.5}\n@media(max-width:1200px) and (min-width:1000px){body.v7-ready #kpiCards{grid-template-columns:repeat(2,minmax(0,1fr))}#v7TodayCards{grid-template-columns:repeat(3,minmax(0,1fr))}}\n@media(max-width:999px){\n body.v7-ready #mainApp:not([data-role=\"student\"]) main{width:100%;margin:0;padding:21px 16px 32px;max-width:none}\n body.v7-ready #mainApp:not([data-role=\"student\"]) footer{margin-left:0}\n body.v7-ready #mainApp #mainNav{width:248px;transform:translateX(-105%);transition:transform .2s ease}\n body.v7-ready #mainApp.v7-menu-open #mainNav{transform:translateX(0)}\n body.v7-ready #mainApp.v7-menu-open #v7MenuShade{display:block}\n body.v7-ready #mainApp.v7-collapsed .v7-nav-group{font-size:10px;border-top:0;padding:17px 12px 5px;margin-top:0}\n body.v7-ready #mainApp.v7-collapsed .nav-tab-btn:not(.hidden){width:100%;justify-content:flex-start;gap:12px}\n body.v7-ready #mainApp.v7-collapsed .v7-nav-label{display:inline}\n body.v7-ready #mainApp header>div:first-child{padding:10px 16px}\n body.v7-ready #kpiCards{grid-template-columns:repeat(2,minmax(0,1fr))}\n #v7TodayCards{grid-template-columns:repeat(3,minmax(0,1fr))}\n body.v7-ready #tab-dashboard>.grid:not(#kpiCards){grid-template-columns:1fr}\n body.v7-ready #mainApp .v7-table-scroll{max-height:64vh}\n}\n@media(max-width:600px){\n :root{--v7-header:106px}\n body.v7-ready #mainApp header>div:first-child{height:var(--v7-header);min-height:var(--v7-header);flex-wrap:wrap;gap:5px;padding:10px 13px;align-content:center}\n #v7Brand{width:100%;gap:9px}\n body.v7-ready #headerLogoWrap{width:36px;height:36px}\n body.v7-ready #mainApp header h1{font-size:13px;letter-spacing:.4px}\n #v7MenuButton{width:33px;height:33px}\n #v7HeaderActions{width:100%;justify-content:flex-end;gap:7px}\n body.v7-ready #globalMonthPicker{margin-right:auto;min-height:34px;max-width:150px;font-size:12px}\n #v7HeaderActions button{height:33px;width:33px}\n body.v7-ready #mainApp main,body.v7-ready #mainApp[data-role=\"student\"] main{padding:16px 12px 26px}\n body.v7-ready .workspace-heading h2{font-size:23px}\n body.v7-ready .workspace-status{padding:6px 8px;font-size:10px;max-width:42%;line-height:1.2}\n body.v7-ready .dashboard-hero{padding:20px;min-height:0;flex-direction:column;align-items:flex-start;gap:15px}\n body.v7-ready .dashboard-hero h2{font-size:21px}\n body.v7-ready .dashboard-hero button{padding:9px 11px;font-size:11px}\n .v7-quick{gap:6px}\n body.v7-ready #kpiCards{gap:9px}\n body.v7-ready #kpiCards>div{min-height:110px;padding:12px!important}\n body.v7-ready #kpiCards>div>div:first-child{font-size:11px!important}\n body.v7-ready #kpiCards>div>div:nth-child(2){font-size:20px!important}\n .v7-kpi-icon{height:29px;width:29px}\n .v7-kpi-hint{font-size:10px}\n .v7-today{padding:13px}\n #v7TodayCards{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}\n .v7-day-metric{padding:10px}\n .v7-section-heading h3{font-size:15px}\n body.v7-ready #mainApp #attendanceTableBody td:first-child{min-width:130px;max-width:170px}\n body.v7-ready #tab-attendance.v7-daily-mode #attendanceTableBody td:first-child{width:60%;max-width:none}\n #v7AttendanceMode{padding:10px;gap:8px}\n #v7AttendanceMode label{flex-wrap:wrap}\n body.v7-ready #studentPortalCard>div:first-child{padding:16px!important;align-items:flex-start;flex-wrap:wrap}\n body.v7-ready #studentPortalCard>div:first-child h2{font-size:20px}\n body.v7-ready #studentPortalCard>div:nth-child(2){padding:12px}\n body.v7-ready #loginScreen{padding:14px}\n body.v7-ready #loginScreen>div{grid-template-columns:1fr;border-radius:20px}\n body.v7-ready #loginScreen>div>div:first-child{min-height:auto;padding:23px!important;align-items:center;justify-content:center;text-align:center;border-right:0;border-bottom:4px solid var(--v7-gold)}\n body.v7-ready #loginLogoWrap{width:60px;height:60px;margin:0 0 13px!important}\n body.v7-ready #loginScreen h1{font-size:20px!important}\n body.v7-ready #loginScreen>div>div:nth-child(2){padding:21px!important}\n #v7LoginHeading{font-size:20px}\n body.v7-ready #mainApp main .tab-panel{margin-top:16px!important}\n}\n@media(prefers-reduced-motion:reduce){body.v7-ready *{scroll-behavior:auto!important;animation-duration:0s!important;transition-duration:0s!important}}\n@media print{body.v7-ready #mainApp,body.v7-ready #loginScreen{display:none!important}}\n";
    // V7 presentation helpers. All data and actions still use the V6 domain/API.
    let v7AttendanceMode='',v7AttendanceDay='';
    const v7NavMeta={
      dashboard:['Tổng quan','layout-dashboard','work'],students:['Môn sinh','users','work'],
      attendance:['Điểm danh','calendar-check','work'],tuition:['Học phí','wallet','finance'],
      payroll:['HLV & chấm công','contact-round','finance'],ledger:['Thu chi','book-open','finance'],
      theory:['Tài liệu','folder-open','manage'],settings:['Cài đặt','settings','manage']
    };
    function v7SyncMenu(){
      const app=document.getElementById('mainApp'),button=document.getElementById('v7MenuButton'),nav=document.getElementById('mainNav');
      if(!app?.classList?.contains?.('v7-ready-app')||!button||!nav)return;
      const desktop=window.matchMedia('(min-width:1000px)').matches,open=app.classList.contains('v7-menu-open'),family=app.dataset.role==='student';
      nav.inert=family||(!desktop&&!open);nav.setAttribute('aria-hidden',String(nav.inert));
      button.setAttribute('aria-expanded',String(!family&&(desktop?!app.classList.contains('v7-collapsed'):open)));
    }
    function v7CloseMenu(){
      const app=document.getElementById('mainApp');
      if(!app?.classList?.contains?.('v7-ready-app'))return;
      const wasOpen=app.classList.contains('v7-menu-open');app.classList.remove('v7-menu-open');v7SyncMenu();
      if(wasOpen&&app.contains(document.activeElement)&&document.getElementById('mainNav')?.contains(document.activeElement))document.getElementById('v7MenuButton')?.focus();
    }
    function v7ToggleMenu(){
      if(busy)return;
      const app=document.getElementById('mainApp'),button=document.getElementById('v7MenuButton');
      if(!app||!button)return;
      if(window.matchMedia('(min-width:1000px)').matches){
        const collapsed=app.classList.toggle('v7-collapsed');
        v7SyncMenu();try{localStorage.setItem('vvn_v7_sidebar',collapsed?'collapsed':'expanded');}catch{}
      }else{
        const open=app.classList.toggle('v7-menu-open');v7SyncMenu();
        if(open)document.querySelector('#mainNav .nav-tab-btn[aria-current="page"]')?.focus();
      }
    }
    function v7Panel(id){
      const old=document.getElementById('tab-'+id);if(old)return old;
      const panel=document.createElement('section');panel.id='tab-'+id;
      panel.className='tab-panel hidden space-y-4 tab-animate';return panel;
    }
    function v7ConfigureFinance(){
      const tuition=document.getElementById('tab-tuition'),nav=document.querySelector('#mainNav .nav-inner');
      const ledger=document.getElementById('ledgerBalanceText')?.parentElement?.parentElement;
      if(!tuition||!nav||!ledger||!tuition.contains(ledger))return;
      const payroll=v7Panel('payroll'),ledgerPanel=v7Panel('ledger');
      tuition.after(payroll,ledgerPanel);
      const existing=document.getElementById('coachPayrollSection');if(existing)payroll.append(existing);
      ledgerPanel.append(ledger);
      const exportButton=tuition.querySelector('button[onclick="exportLedgerCSV()"]');
      if(exportButton){exportButton.innerHTML='<i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Xuất Excel sổ quỹ';ledger.firstElementChild?.append(exportButton);}
      const heading=tuition.querySelector('h2');if(heading)heading.innerHTML='<i data-lucide="wallet" class="w-5 h-5"></i> Quản lý học phí theo tháng';
      let after=nav.querySelector('[data-tab="tuition"]');
      for(const id of ['payroll','ledger']){
        if(nav.querySelector('[data-tab="'+id+'"]'))continue;
        const btn=document.createElement('button');btn.type='button';btn.dataset.tab=id;btn.className='nav-tab-btn';
        btn.onclick=()=>switchMainTab(id);after?.after(btn);after=btn;
      }
    }
    function v7ConfigureNav(){
      const app=document.getElementById('mainApp'),nav=document.querySelector('#mainNav .nav-inner'),header=app?.querySelector('header>div:first-child');
      if(!app||!nav||!header)return;
      const brand=header.firstElementChild,actions=header.lastElementChild;
      if(!brand||!actions||brand===actions)return;
      brand.id='v7Brand';actions.id='v7HeaderActions';
      const menu=document.createElement('button');menu.id='v7MenuButton';menu.type='button';menu.title='Thu gọn / mở menu';menu.setAttribute('aria-label','Mở hoặc thu gọn menu');menu.setAttribute('aria-controls','mainNav');menu.innerHTML='<i data-lucide="menu"></i>';menu.onclick=v7ToggleMenu;brand.prepend(menu);
      const shade=document.createElement('div');shade.id='v7MenuShade';shade.setAttribute('aria-hidden','true');shade.onclick=()=>{v7CloseMenu();menu.focus();};app.append(shade);
      try{if(localStorage.getItem('vvn_v7_sidebar')==='collapsed')app.classList.add('v7-collapsed');}catch{}
      const groups={work:'QUẢN LÝ LỚP',finance:'TÀI CHÍNH',manage:'HỆ THỐNG'};
      let last='';
      for(const [id,[name,icon,group]] of Object.entries(v7NavMeta)){
        const btn=nav.querySelector('[data-tab="'+id+'"]');if(!btn)continue;
        if(group!==last){const label=document.createElement('p');label.className='v7-nav-group';label.dataset.v7Group=group;label.textContent=groups[group];nav.append(label);last=group;}
        btn.innerHTML='<i data-lucide="'+icon+'"></i><span class="v7-nav-label">'+name+'</span>';btn.title=name;btn.setAttribute('aria-label',name);nav.append(btn);
      }
      app.classList.add('v7-ready-app');v7CloseMenu();
      const media=window.matchMedia('(min-width:1000px)');if(media.addEventListener)media.addEventListener('change',v7CloseMenu);else media.addListener?.(v7CloseMenu);
      document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.classList.contains('v7-menu-open')){e.stopPropagation();v7CloseMenu();menu.focus();}},true);
      const save=document.getElementById('saveState');
      if(save&&typeof MutationObserver!=='undefined'){
        const update=()=>{const text=save.textContent.toLowerCase();save.dataset.v7Sync=/chưa lưu|lỗi|không/.test(text)?'error':/đang|chờ/.test(text)?'pending':'ok';};
        new MutationObserver(update).observe(save,{childList:true,characterData:true,subtree:true});update();
      }
    }
    function v7ConfigureDashboard(){
      const hero=document.querySelector('#tab-dashboard .dashboard-hero'),cards=document.getElementById('kpiCards');if(!hero||!cards)return;
      const add=hero.querySelector('button');if(add){const actions=document.createElement('div');actions.className='v7-quick';add.before(actions);actions.append(add);
        for(const [tab,icon,label] of [['attendance','calendar-check','Điểm danh'],['tuition','wallet','Học phí']]){
          const b=document.createElement('button');b.className='v7-secondary';b.type='button';b.innerHTML='<i data-lucide="'+icon+'" class="w-4 h-4"></i> '+label;b.onclick=()=>switchMainTab(tab);actions.append(b);
        }
      }
      const today=document.createElement('section');today.id='v7Today';today.className='v7-today';
      today.innerHTML='<div class="v7-section-heading"><div><h3>Tình hình tập luyện hôm nay</h3><p id="v7TodayDate"></p></div><button type="button" class="v7-text-link" onclick="switchMainTab(\'attendance\')">Điểm danh <i data-lucide="arrow-right"></i></button></div><div id="v7TodayCards"></div><p class="v7-note">Thống kê toàn bộ CLB từ các lượt điểm danh đã ghi nhận. HLV có ít nhất một buổi chấm công trong ngày.</p>';
      cards.after(today);
    }
    function v7DailyCounts(day){
      // The dashboard shows actual recorded status only, not assumed attendance or a planned headcount.
      const counts={present:0,absent:0,excused:0,holiday:0,coaches:0};
      if(!allowed('admin'))return counts;
      for(const st of appData.students){
        if(!canAttend(st,day)||(st.enrollmentDate&&st.enrollmentDate>day))continue;
        const v=attendanceValue(st.id,day);
        if(v==='C'||v==='T')counts.present++;else if(v==='V')counts.absent++;else if(v==='P')counts.excused++;else if(v==='L')counts.holiday++;
      }
      counts.coaches=coachDailyCount(day,'all');return counts;
    }
    function v7RenderDashboard(){
      const wrap=document.getElementById('v7TodayCards');if(!wrap||!allowed('admin'))return;
      const labels=document.getElementById('v7TodayDate'),day=dateVN(),c=v7DailyCounts(day);
      if(labels)labels.textContent=new Date(day+'T12:00:00+07:00').toLocaleDateString('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'})+' · Tất cả CLB';
      const cards=[['Có mặt',c.present,'user-check','green'],['Vắng mặt',c.absent,'user-x','red'],['Nghỉ có phép',c.excused,'calendar-heart','blue'],['Nghỉ lễ',c.holiday,'calendar-days','purple'],['HLV có mặt',c.coaches,'contact-round','gold']];
      wrap.innerHTML=cards.map(([label,n,icon,tint])=>'<div class="v7-day-metric v7-kpi-'+tint+'"><span class="v7-kpi-icon"><i data-lucide="'+icon+'"></i></span><strong>'+n+'</strong><span>'+label+'</span></div>').join('');
      const meta=[['users','blue','Toàn bộ hồ sơ'],['user-check','green','Trong tháng đang xem'],['wallet','gold','Đã xác nhận thu'],['circle-alert','red','Chưa thu trong tháng']];
      const kpis=document.getElementById('kpiCards');if(kpis?.children)Array.from(kpis.children).forEach((el,i)=>{
        const [icon,tint,hint]=meta[i]||meta[0];el.classList.add('v7-kpi-'+tint);
        const label=el.firstElementChild;if(label)label.insertAdjacentHTML('beforeend','<span class="v7-kpi-icon"><i data-lucide="'+icon+'"></i></span>');
        el.insertAdjacentHTML('beforeend','<p class="v7-kpi-hint">'+hint+'</p>');
      });
    }
    function v7TagScrollTables(){
      for(const id of ['studentsTableBody','attendanceTableBody','tuitionTableBody','coachPayTableBody','ledgerTableBody']){
        const body=document.getElementById(id),wrap=body?.closest?.('table')?.parentElement;wrap?.classList?.add('v7-table-scroll');
      }
    }
    function v7ConfigureAttendance(){
      const body=document.getElementById('attendanceTableBody'),table=body?.closest('table'),wrap=table?.parentElement;if(!wrap)return;
      const control=document.createElement('div');control.id='v7AttendanceMode';
      control.innerHTML='<div class="v7-segment" aria-label="Kiểu xem điểm danh"><button type="button" id="v7DailyView" aria-pressed="false">Theo ngày</button><button type="button" id="v7MonthView" aria-pressed="true">Cả tháng</button></div><label id="v7DayLabel" class="hidden">Ngày hiển thị <select id="v7DayPick" aria-label="Ngày hiển thị điểm danh"></select></label>';
      wrap.before(control);
      document.getElementById('v7DailyView').onclick=()=>{v7AttendanceMode='day';v7ApplyAttendanceMode();};
      document.getElementById('v7MonthView').onclick=()=>{v7AttendanceMode='month';v7ApplyAttendanceMode();};
      document.getElementById('v7DayPick').onchange=e=>{v7AttendanceDay=e.target.value;v7ApplyAttendanceMode();};
    }
    function v7ApplyAttendanceMode(){
      const pick=document.getElementById('v7DayPick'),head=document.getElementById('attendanceHeadRow'),body=document.getElementById('attendanceTableBody'),panel=document.getElementById('tab-attendance');
      if(!pick||!head?.children||!body?.rows||!panel)return;
      if(!v7AttendanceMode)v7AttendanceMode=window.matchMedia('(max-width:700px)').matches?'day':'month';
      const sessions=getScheduleDatesForMonth(getCurrentMonth(),attendanceSchedule),available=sessions.filter(s=>s.key<=dateVN());
      if(!available.some(s=>s.key===v7AttendanceDay))v7AttendanceDay=available.at(-1)?.key||'';
      const daily=v7AttendanceMode==='day'&&!!v7AttendanceDay,index=sessions.findIndex(s=>s.key===v7AttendanceDay)+1;
      pick.innerHTML=available.map(s=>'<option value="'+s.key+'">'+s.dayLabel+' '+s.dateLabel+'</option>').join('')||'<option value="">Chưa đến ngày học</option>';pick.value=v7AttendanceDay;
      document.getElementById('v7DayLabel').classList.toggle('hidden',v7AttendanceMode!=='day');
      document.getElementById('v7DailyView').setAttribute('aria-pressed',String(v7AttendanceMode==='day'));
      document.getElementById('v7MonthView').setAttribute('aria-pressed',String(v7AttendanceMode==='month'));
      panel.classList.toggle('v7-daily-mode',daily);
      Array.from(head.children).forEach((cell,i)=>cell.classList.toggle('v7-day-hidden',daily&&i>0&&i<=sessions.length&&i!==index));
      for(const row of body.rows)if(row.cells.length===sessions.length+2)Array.from(row.cells).forEach((cell,i)=>cell.classList.toggle('v7-day-hidden',daily&&i>0&&i<=sessions.length&&i!==index));
      // The day picker is visual only: it never changes bulk selections or attendance statuses.
    }
    function configureV7UI(){
      if(document.getElementById('v7Styles'))return;
      const style=document.createElement('style');style.id='v7Styles';style.textContent=V7_STYLES;document.head.append(style);
      document.body.classList.add('v7-ready');
      const login=document.getElementById('loginScreen'),title=login?.querySelector('h1');
      if(title)title.textContent='Hệ thống quản lý môn sinh Vovinam';
      if(login?.firstElementChild?.children[1]){
        const h=document.createElement('h2');h.id='v7LoginHeading';h.textContent='Đăng nhập';login.firstElementChild.children[1].prepend(h);
      }
      v7ConfigureFinance();v7ConfigureNav();v7ConfigureDashboard();v7ConfigureAttendance();v7TagScrollTables();
      const month=document.getElementById('globalMonthPicker');if(month)month.setAttribute('aria-label','Tháng quản lý');
      document.title='Vovinam Manager | Quản lý võ đường';
    }


// V9 PRO — independent tools; legacy navigation and session APIs stay unchanged.
const V9_SECTIONS={
 leave:{label:'Xin nghỉ có phép',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['from','Từ ngày','date'],['to','Đến ngày','date'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối'],['note','Lý do / ghi chú','area']],help:'Duyệt đơn tại đây; sau đó đánh dấu P tại Điểm danh. Không tự thay đổi dữ liệu điểm danh đã khóa.'},
 registration:{label:'Đăng ký học',roles:'admin student parent',fields:[['name','Họ tên môn sinh mới','text'],['club','CLB','clubOnly'],['phone','Điện thoại liên hệ','text'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối'],['note','Ghi chú','area']],help:'Tiếp nhận yêu cầu từ tài khoản đang đăng nhập. Sau khi duyệt, Admin thêm môn sinh trong Quản lý môn sinh để cấp mã và tài khoản.'},
 schedule:{label:'Lịch học / học bù',roles:'admin coach student parent',fields:[['title','Tên buổi học','text'],['club','CLB','club'],['date','Ngày','date'],['time','Giờ học','text'],['type','Loại buổi','select','Buổi thường|Học bù|Hủy buổi'],['note','Ghi chú','area']],help:'Lịch thông báo bổ sung; chưa thay thế lịch điểm danh 2–4–6 / 3–5–7.'},
 exam:{label:'Kỳ thi thăng đai',roles:'admin coach student parent',fields:[['title','Tên kỳ thi','text'],['club','CLB','club'],['date','Ngày thi','date'],['belt','Cấp đai dự thi','text'],['criteria','Điều kiện dự thi','area'],['note','Ghi chú','area']],help:'Admin thiết lập kỳ thi, cấp đai và điều kiện. Kiểm tra điều kiện thực tế trước khi duyệt đăng ký.'},
 exam_result:{label:'Đăng ký / kết quả thi',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['examId','Kỳ thi','exam'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối|Đạt|Chưa đạt'],['note','Ghi chú','area']],help:'Lưu kết quả và lịch sử thi. Khi đạt, Admin sửa cấp đai tại hồ sơ môn sinh để đồng bộ tài liệu theo đai.'},
 evaluation:{label:'Nhận xét tập luyện',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['date','Ngày nhận xét','date'],['score','Đánh giá','select','Tốt|Khá|Đạt|Cần cố gắng'],['note','Nhận xét','area']],help:'HLV tạo nhận xét cho môn sinh thuộc CLB được giao. Gia đình chỉ xem nhận xét của môn sinh được liên kết.'},
 lesson:{label:'Giáo án',roles:'admin coach student parent',fields:[['title','Tên bài tập','text'],['club','CLB','club'],['belt','Cấp đai','text'],['date','Ngày','date'],['note','Nội dung bài học','area']]},
 event:{label:'Sự kiện / hoạt động',roles:'admin coach student parent',fields:[['title','Tên hoạt động','text'],['club','CLB','club'],['date','Ngày tổ chức','date'],['note','Thông tin hoạt động','area']]},
 achievement:{label:'Thành tích môn sinh',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['title','Thành tích','text'],['date','Ngày','date'],['note','Ghi chú','area']]},
 notice:{label:'Thông báo',roles:'admin coach student parent',fields:[['title','Tiêu đề','text'],['club','CLB','club'],['date','Ngày thông báo','date'],['note','Nội dung','area']],help:'Thông báo nội bộ khi người dùng đăng nhập; không gửi SMS hoặc Zalo tự động.'},
 transfer:{label:'Hồ sơ chuyển CLB',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['date','Ngày chuyển','date'],['toClub','CLB đến','clubOnly'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối'],['note','Lý do','area']],help:'Ghi nhận lịch sử chuyển CLB; Admin cập nhật CLB trong hồ sơ sau khi duyệt.'},
 coach_profile:{label:'Hồ sơ HLV',roles:'admin',fields:[['login','Tài khoản HLV','coach'],['qualification','Trình độ / bằng cấp','text'],['phone','Điện thoại','text'],['note','Ghi chú','area']]},
 product:{label:'Danh mục dụng cụ',roles:'admin',fields:[['sku','Mã hàng','text'],['title','Tên sản phẩm','text'],['size','Kích cỡ','text'],['cost','Giá nhập (đ)','number'],['price','Giá bán (đ)','number'],['note','Ghi chú','area']],help:'Tồn kho được tính từ các phiếu nhập/xuất. Không tự tạo thêm khoản thu/chi để tránh ghi trùng sổ quỹ.'},
 stock_move:{label:'Nhập / xuất kho',roles:'admin',fields:[['productId','Sản phẩm','product'],['direction','Loại giao dịch','select','Nhập|Xuất'],['date','Ngày','date'],['qty','Số lượng','number'],['price','Đơn giá thực tế (đ)','number'],['note','Nội dung / lý do','area']],help:'Không xóa giao dịch kho. Nhập/xuất điều chỉnh khi cần; ghi khoản tiền thực tế tại Thu chi.'},
 report:{label:'Báo cáo tài chính',roles:'admin'},
 export:{label:'Sao lưu V9',roles:'admin'}
};
let v9Generation=0;
const v9El=id=>document.getElementById(id);
function v9Can(k){return !!currentSession&&V9_SECTIONS[k]?.roles.split(' ').includes(currentSession.role);}
function v9Clear(){v9Generation++;v9El('v9Dialog')?.remove?.();v9El('v9Launch')?.remove?.();}
const V9_CSS=`
#v9Launch{display:flex;justify-content:flex-end;align-items:center;flex:none}
#v9Launch button{background:#123c60;color:#fff;border:0;border-radius:9px;padding:9px 16px;font-weight:800;cursor:pointer}
#v7HeaderActions #v9Launch button{width:auto;padding:0 9px;white-space:nowrap;background:#f6c844;color:#092744;font-size:11px;line-height:1.1}
#v7HeaderActions #v9Launch button:hover{background:#ffda70;color:#092744}
#v9Dialog{border:1px solid #d7e1eb;border-radius:18px;padding:0;background:#f3f7fb;color:#17324d;max-width:calc(100vw - 24px);width:1050px;max-height:90vh;box-shadow:0 25px 100px #02132766;overflow:auto}
#v9Dialog::backdrop{background:#071e36b0}
#v9Dialog .v9-head{position:sticky;top:0;z-index:2;background:#0d2e50;color:white;padding:17px 20px;display:flex;gap:12px;justify-content:space-between;align-items:center;border-bottom:4px solid #f7c844}
#v9Dialog h2{font-size:21px;font-weight:850;margin:0}#v9Dialog h3{font-size:18px;font-weight:800;margin:4px 0 13px}
#v9Dialog .v9-content{padding:18px;display:grid;grid-template-columns:210px minmax(0,1fr);gap:16px}
#v9Dialog .v9-nav{display:flex;flex-direction:column;gap:6px;align-self:start}
#v9Dialog button,#v9Dialog input,#v9Dialog select,#v9Dialog textarea{font:inherit}
#v9Dialog button{cursor:pointer;padding:9px 12px;border-radius:9px;background:#e3ebf3;color:#17324d;font-size:13px;font-weight:750;border:0}
#v9Dialog .v9-nav button{text-align:left;background:transparent}
#v9Dialog button.v9-active,#v9Dialog button.v9-primary{background:#123c60;color:#fff}
#v9Dialog button.v9-danger{background:#fee4e5;color:#a51628}
#v9Dialog button:disabled{opacity:.5;cursor:not-allowed}
#v9Dialog .v9-pane{min-width:0}
#v9Dialog .v9-box{background:#fff;padding:16px;border-radius:13px;border:1px solid #dbe4ee;margin-bottom:12px}
#v9Dialog .v9-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px}
#v9Dialog label{display:block;font-size:13px;font-weight:700}
#v9Dialog input:not([type=file]),#v9Dialog select,#v9Dialog textarea{background:#fff;color:#17324d;width:100%;border:1px solid #b8c8da;padding:9px 10px;border-radius:8px;box-sizing:border-box;min-width:0}
#v9Dialog textarea{min-height:85px;resize:vertical}
#v9Dialog .v9-field{display:grid;gap:5px}
#v9Dialog .v9-help{font-size:13px;color:#52667c;line-height:1.5;margin:0 0 12px}
#v9Dialog .v9-message{padding:10px;border-radius:9px;background:#fff5d9;color:#7a4a05;white-space:pre-wrap;margin-bottom:10px}
#v9Dialog .v9-row{display:flex;align-items:start;justify-content:space-between;gap:8px;border-top:1px solid #e3ebf3;padding:12px 0}
#v9Dialog .v9-row:first-child{border:0}
#v9Dialog .v9-row strong{font-size:15px}
#v9Dialog .v9-row p{font-size:13px;color:#536980;white-space:pre-wrap;overflow-wrap:anywhere}
#v9Dialog .v9-actions{display:flex;flex-wrap:wrap;gap:7px}
#v9Dialog .v9-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#v9Dialog .v9-kpi{padding:14px;border-radius:10px;background:#ebf2f9;font-size:13px;overflow-wrap:anywhere}
#v9Dialog .v9-kpi b{display:block;font-size:19px;margin-top:4px}
@media(max-width:700px){#v9Dialog .v9-content{grid-template-columns:minmax(0,1fr);padding:12px}#v9Dialog .v9-nav{flex-direction:row;overflow:auto;max-width:100%;padding-bottom:7px}#v9Dialog .v9-nav button{white-space:nowrap}#v9Dialog .v9-fields{grid-template-columns:minmax(0,1fr)}#v9Dialog .v9-row{flex-direction:column}}
`;
function v9InstallUI(){
 if(!currentSession||!document.createElement)return;
 if(!v9El('v9Styles')){const style=document.createElement('style');style.id='v9Styles';style.textContent=V9_CSS;document.head.append(style);}
 if(!v9El('v9Launch')){
  const bar=document.createElement('div');bar.id='v9Launch';
  const btn=document.createElement('button');btn.type='button';btn.textContent='V9 PRO';btn.title='Tiện ích V9 PRO';btn.onclick=()=>v9Open();
  bar.append(btn);const anchor=v9El('v7HeaderActions')||v9El('mainApp');anchor?.append(bar);
 }
}
function v9Message(message){const node=v9El('v9Message');if(node){node.textContent=message||'';node.hidden=!message;}}
async function v9Open(preferred='notice'){
 if(!currentSession||currentSession.mustChange||busy||attendanceHasPending())return showToast('Hãy lưu thao tác đang thực hiện trước.','warning');
 v9InstallUI();
 v9El('v9Dialog')?.remove?.();
 const d=document.createElement('dialog');d.id='v9Dialog';
 d.innerHTML='<div class="v9-head"><div><h2>V9 PRO</h2><small>'+esc(rolePreview?'Chế độ xem trước · chỉ đọc':currentSession.name||'Quản lý võ đường')+'</small></div><button type="button" id="v9Close">Đóng</button></div><div class="v9-content"><div class="v9-nav" id="v9Nav"></div><div class="v9-pane"><div id="v9Message" class="v9-message" hidden></div><div id="v9Body"><p>Đang kiểm tra phiên bản…</p></div></div></div>';
 document.body.append(d);v9El('v9Close').onclick=()=>d.close();d.addEventListener('close',()=>{v9Generation++;d.remove();});d.showModal();
 const g=++v9Generation;
 try{
  const status=await api('v9_status');if(g!==v9Generation)return;
  if(!status.enabled){v9El('v9Body').textContent='V9 chưa kích hoạt. Admin cần chạy 006_v9_pro.sql trên Supabase sau V8.';return;}
  const list=Object.keys(V9_SECTIONS).filter(v9Can);
  for(const k of list){const b=document.createElement('button');b.type='button';b.dataset.kind=k;b.textContent=V9_SECTIONS[k].label;b.onclick=()=>v9Load(k);v9El('v9Nav').append(b);}
  await v9Load(list.includes(preferred)?preferred:list[0]);
 }catch(e){if(g===v9Generation){v9El('v9Body').textContent='Chưa tải được V9 PRO.';v9Message(e.message);}}
}
function v9Opts(entries,chosen=''){return entries.map(([v,label])=>'<option value="'+esc(v)+'" '+(v===chosen?'selected':'')+'>'+esc(label)+'</option>').join('');}
function v9Choices(k){
 const c=[...new Set(appData.students.map(s=>s.clb).filter(Boolean))].sort();
 if(k==='student')return appData.students.map(s=>[s.id,s.studentCode+' · '+s.name+' · '+s.clb]);
 if(k==='club'||k==='clubOnly')return [...(k==='club'?[['all','Tất cả CLB']]:[]),...c.map(x=>[x,x])];
 if(k==='coach')return (appData.coachAccounts||[]).map(a=>[a.email,a.name||a.email]);
 return [];
}
async function v9ReadRefs(kind){
 if(!['exam_result','stock_move'].includes(kind))return [];
 const k=kind==='exam_result'?'exam':'product',all=[];let offset=0;
 do{const r=await api('v9_list',{kind:k,offset});all.push(...r.rows);offset=r.next;}while(offset!==null&&all.length<10000);
 return all.map(r=>[r.id,(r.payload.sku?r.payload.sku+' · ':'')+r.payload.title+(r.payload.date?' · '+r.payload.date:'')]);
}
function v9Form(kind,row,refs){
 const def=V9_SECTIONS[kind],p=row?.payload||{},fields=def.fields.filter(f=>f[0]!=='status'||allowed('admin'));
 return '<form id="v9Form"><div class="v9-fields">'+fields.map(([key,label,type,opts])=>{
  const v=p[key]??(type==='date'?dateVN():type==='number'?key==='qty'?1:0:'');
  const required=['note','phone','criteria','belt','qualification','size','time'].includes(key)?'':' required';
  let control;
  if(type==='area')control='<textarea name="'+key+'" maxlength="1200"'+required+'>'+esc(v)+'</textarea>';
  else if(type==='select'||['student','club','clubOnly','coach','exam','product'].includes(type)){
   const list=type==='select'?opts.split('|').map(x=>[x,x]):['exam','product'].includes(type)?refs:v9Choices(type);
   control='<select name="'+key+'"'+required+'><option value="">Chọn '+esc(label.toLowerCase())+'</option>'+v9Opts(list,v|| (type==='select'?list[0]?.[0]:type==='student'&&isFamilyPortal()?getPortalStudent()?.id:''))+'</select>';
  }else control='<input name="'+key+'" type="'+(type==='number'?'number':type==='date'?'date':'text')+'" '+(type==='number'?'min="0" max="1000000000" step="1"':'maxlength="200"')+' value="'+esc(v)+'"'+required+'>';
  return '<label class="v9-field">'+esc(label)+control+'</label>';
 }).join('')+'</div><div class="v9-actions"><button class="v9-primary" type="submit">'+(row?'Lưu chỉnh sửa':'Lưu bản ghi')+'</button>'+(row?'<button type="button" id="v9CancelEdit">Hủy</button>':'')+'</div></form>';
}
function v9RowText(kind,r){
 const p=r.payload,labels=V9_SECTIONS[kind].fields;
 const heading=p.studentName||p.title||p.name||p.sku||p.login||V9_SECTIONS[kind].label;
 const parts=[...(p.studentCode?[p.studentCode]:[]),...(p.examTitle?[p.examTitle]:[]),...(p.club?['CLB: '+(p.club==='all'?'Tất cả':p.club)]:[])];
 for(const [key,label,type] of labels){if(['name','title','studentId','examId','productId','club'].includes(key)||!Object.hasOwn(p,key)||p[key]==='')continue;parts.push(label+': '+(type==='date'?p[key].split('-').reverse().join('/'):p[key]));}
 if(kind==='product')parts.push('Tồn kho: '+r.stock);
 return {heading,details:parts.join('\n')};
}
async function v9Load(kind,offset=0){
 if(!v9Can(kind)||!v9El('v9Body'))return;
 const g=++v9Generation,body=v9El('v9Body');v9Message('');
 for(const b of v9El('v9Nav').children)b.classList.toggle('v9-active',b.dataset.kind===kind);
 body.textContent='Đang tải…';
 try{
  if(kind==='report'){v9Report(body);return;}
  if(kind==='export'){v9Export(body,g);return;}
  const r=await api('v9_list',{kind,offset});if(g!==v9Generation)return;
  const editable=!rolePreview&&r.canEdit,creatable=!rolePreview&&r.canCreate,refs=creatable?await v9ReadRefs(kind):[];
  if(g!==v9Generation)return;
  const def=V9_SECTIONS[kind];
  body.innerHTML='<h3>'+esc(def.label)+'</h3>'+(def.help?'<p class="v9-help">'+esc(def.help)+'</p>':'')+(creatable?'<div class="v9-box"><h3 id="v9FormTitle">Thêm mới</h3><div id="v9FormWrap"></div></div>':'')+'<div class="v9-box"><div id="v9Rows"></div><div class="v9-actions" id="v9Pages"></div></div>';
  const bindForm=row=>{
   const wrap=v9El('v9FormWrap');if(!wrap)return;v9El('v9FormTitle').textContent=row?'Chỉnh sửa':'Thêm mới';wrap.innerHTML=v9Form(kind,row,refs);
   v9El('v9CancelEdit')?.addEventListener('click',()=>bindForm(null));
   const form=v9El('v9Form');form.onsubmit=async e=>{e.preventDefault();if(g!==v9Generation||form.inert)return;const payload=Object.fromEntries(new FormData(form));form.inert=true;
    try{await api('v9_save',{kind,payload,...(row?{id:row.id,version:row.version}:{})});if(g===v9Generation){await v9Load(kind);v9Message('Đã lưu bản ghi.');}}
    catch(e){if(g===v9Generation)v9Message(e.message);}finally{form.inert=false;}
   };
  };
  if(creatable)bindForm(null);
  const rows=v9El('v9Rows');
  if(!r.rows.length)rows.textContent='Chưa có dữ liệu.';
  for(const item of r.rows){
   const row=document.createElement('div');row.className='v9-row';const display=v9RowText(kind,item);
   const desc=document.createElement('div');const strong=document.createElement('strong'),p=document.createElement('p');strong.textContent=display.heading;p.textContent=display.details;desc.append(strong,p);row.append(desc);
   if(editable){
    const tools=document.createElement('div');tools.className='v9-actions';
    const edit=document.createElement('button');edit.type='button';edit.textContent='Sửa';edit.onclick=()=>{bindForm(item);v9El('v9FormWrap')?.scrollIntoView({block:'nearest'});};
    const del=document.createElement('button');del.type='button';del.className='v9-danger';del.textContent='Xóa';del.onclick=async()=>{if(!confirm('Xóa bản ghi này? Hành động không thể hoàn tác từ V8.'))return;del.disabled=true;try{await api('v9_delete',{kind,id:item.id,version:item.version,confirmed:true});if(g===v9Generation)await v9Load(kind,offset);}catch(e){if(g===v9Generation)v9Message(e.message);}finally{del.disabled=false;}};
    tools.append(edit,del);row.append(tools);
   }
   rows.append(row);
  }
  for(const [name,next] of [['Trang trước',offset>0?Math.max(offset-100,0):null],['Trang sau',r.next]])if(next!==null){const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=()=>v9Load(kind,next);v9El('v9Pages').append(b);}
 }catch(e){if(g===v9Generation){body.textContent='Không tải được dữ liệu.';v9Message(e.message);}}
}
function v9Finance(period){
 let fees=0,other=0,expense=0,coach=0,unknown=0,owed=0,count=0;
 for(const rows of Object.values(appData.tuition||{}))for(const f of Object.values(rows||{}))if(f.paid){const d=tuitionPaidDate(f.paidAt);if(!d)unknown+=money(f.amount);else if(d.startsWith(period))fees+=money(f.amount);}
 for(const r of appData.ledger||[])if(r.date?.startsWith(period)){if(['gear_sale','other_in'].includes(r.category))other+=money(r.amount);else{expense+=money(r.amount);if(r.category==='coach_pay')coach+=money(r.amount);}}
 if(period.length===7)for(const s of appData.students){const f=feeInfo(s,period);if(!f.notEnrolled&&!f.isExempt&&!f.rec.paid){owed+=f.mustPay;count++;}}
 return {fees,other,expense,coach,unknown,owed,count};
}
function v9Report(body){
 body.innerHTML='<h3>Báo cáo tài chính</h3><p class="v9-help">Tính theo ngày thu thực tế và sổ quỹ hiện có. Không ghi thêm giao dịch.</p><div class="v9-box"><div class="v9-fields"><label>Kỳ báo cáo<select id="v9ReportMode"><option value="month">Theo tháng</option><option value="year">Theo năm</option></select></label><label>Tháng / năm<input type="month" id="v9ReportMonth" value="'+esc(getCurrentMonth())+'"></label></div><div class="v9-kpis" id="v9ReportKpis"></div><div id="v9ReportNote" class="v9-help"></div><button type="button" id="v9ReportXlsx" class="v9-primary">Xuất Excel</button></div>';
 const month=v9El('v9ReportMonth'),mode=v9El('v9ReportMode');
 const values=()=>{const period=mode.value==='year'?month.value.slice(0,4):month.value;if(!/^20\d\d(?:-\d\d)?$/.test(period))throw Error('Chọn kỳ báo cáo.');const x=v9Finance(period);return {period,x,rows:[['Học phí thực thu',x.fees],['Thu khác',x.other],['Tổng thu',x.fees+x.other],['Tổng chi',x.expense],['Chi HLV',x.coach],['Chênh lệch',x.fees+x.other-x.expense],...(mode.value==='month'?[['Học phí chưa thu trong tháng',x.owed],['Số môn sinh chưa thu',x.count]]:[])]};};
 const render=()=>{try{const {x,rows}=values();v9El('v9ReportKpis').innerHTML=rows.map(([name,v])=>'<div class="v9-kpi">'+esc(name)+'<b>'+esc(name.startsWith('Số môn sinh')?String(v):formatVND(v))+'</b></div>').join('');v9El('v9ReportNote').textContent=x.unknown?'Lưu ý: '+formatVND(x.unknown)+' học phí đã thu chưa có ngày hợp lệ trên toàn bộ dữ liệu; chưa tính vào thực thu kỳ báo cáo.':'';}catch(e){v9Message(e.message);}};
 mode.onchange=month.onchange=render;v9El('v9ReportXlsx').onclick=()=>{try{const {period,rows,x}=values();downloadExcelTable('Bao_cao_V9_'+period+'.xlsx',[['Chỉ tiêu','Giá trị'],...rows,['Khoản chưa xác định ngày thu (toàn bộ)',x.unknown]]);}catch(e){v9Message(e.message);}};render();
}
function v9Export(body,g){
 body.innerHTML='<h3>Sao lưu dữ liệu V9</h3><div class="v9-box"><p class="v9-help">Xuất các bản ghi V9 thành JSON để lưu riêng. Không chứa ảnh, mật khẩu hoặc dữ liệu V8. V8 có sao lưu riêng trong Cấu hình; ảnh tải từ Supabase Storage. Trong lúc xuất, không nên chỉnh sửa dữ liệu.</p><button type="button" class="v9-primary" id="v9ExportBtn">Tải JSON V9</button></div>';
 const btn=v9El('v9ExportBtn');if(rolePreview){btn.disabled=true;return;}
 btn.onclick=async()=>{btn.disabled=true;try{const rows=[];let offset=0;do{const r=await api('v9_export',{offset});if(g!==v9Generation)return;rows.push(...r.rows);offset=r.next;}while(offset!==null);const blob=new Blob([JSON.stringify({version:'9.0',exportedAt:new Date().toISOString(),records:rows},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Vovinam_V9_'+dateVN()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);v9Message('Đã tạo tệp JSON. Giữ tệp ở nơi an toàn.');}catch(e){if(g===v9Generation)v9Message(e.message);}finally{btn.disabled=false;}};
}
    }
    function isFamilyPortal(){return ['student','parent'].includes(currentSession?.role);}
    function getPortalStudent(){
      if(currentSession?.role==='student')return appData.students.find(x=>x.id===currentSession.studentId);
      if(currentSession?.role==='parent'){
        const st=appData.students.find(x=>x.id===portalChildId)||appData.students[0];
        portalChildId=st?.id||'';return st;
      }
      return undefined;
    }
    function readRememberedLogin(){
      try{const x=JSON.parse(localStorage.getItem(REMEMBER_LOGIN_KEY)||'null');return x&&['admin','coach','student','parent'].includes(x.role)&&typeof x.username==='string'&&x.username.length<=150?x:null;}catch{return null;}
    }
    function rememberLogin(role,username,enabled){
      try{if(enabled)localStorage.setItem(REMEMBER_LOGIN_KEY,JSON.stringify({role,username}));else localStorage.removeItem(REMEMBER_LOGIN_KEY);}catch{}
    }
    const DEFAULT_DATA={logo:'',logoScale:100,bankInfo:{bankName:'',accountNo:'',accountHolder:'',qrImage:'',qrScale:100,qrFit:'contain',showQr:false},adminAccounts:[],coachAccounts:[],studentAccounts:[],parentAccounts:[],students:[],attendance:{},tuition:{},coachPayroll:{},coachAttendanceStats:null,ledger:[]};
    let revision=0, lastConfirmed=structuredClone(DEFAULT_DATA), busy=false;
    let appData=structuredClone(DEFAULT_DATA),currentSession=null,loginMode='admin',studentViewMode='table',attendanceSchedule='246',tuitionPillFilter='all',beltChartInstance=null,clbChartInstance=null,currentReceiptCtx=null;
    const selectedStudentIds=new Set();
    let visibleStudentIds=[];
    const dateVN = () => {const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const d=Object.fromEntries(parts.map(p=>[p.type,p.value]));return d.year+'-'+d.month+'-'+d.day;};
    const currentMonthVN = () => dateVN().slice(0,7);
    function emptyData() {return structuredClone(DEFAULT_DATA);}

    function esc(value) { return String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
    function safeImage(value) { return /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(value||'')) ? value : ''; }
    function safeId(value) { return /^[A-Za-z0-9_-]{1,100}$/.test(String(value||'')); }
    function safeUser(value) { return /^[A-Za-z0-9@._+-]{1,150}$/.test(String(value||'')); }
    function money(value, fallback=0) { const n=Number(value); return value!=='' && value!=null && Number.isFinite(n) && n>=0 ? Math.round(n) : fallback; }
    function allowed(role) { return currentSession?.role===role; }
    function guard(role) { if (!allowed(role)) { showToast('Bạn không có quyền thực hiện thao tác này.', 'error'); return false; } return true; }
    function statusOn(st,day=dateVN()){
      let status=st?.status;for(const e of st?.statusHistory||[]){if(e.date>day)break;status=e.status;}return status;
    }
    function activeInMonth(st,m){
      const [y,mo]=m.split('-').map(Number),n=new Date(Date.UTC(y,mo,0)).getUTCDate();
      for(let i=1;i<=n;i++){const day=m+'-'+String(i).padStart(2,'0');if((!st.enrollmentDate||day>=st.enrollmentDate)&&statusOn(st,day)==='Đang học')return true;}
      return false;
    }
    function attendanceClubAllowed(st){return !!st&&(allowed('admin')||(allowed('coach')&&currentSession.clubs?.includes(st.clb)));}
    function canAttend(st,day=dateVN()){return attendanceClubAllowed(st)&&(!st.enrollmentDate||st.enrollmentDate<=day)&&statusOn(st,day)==='Đang học';}
    function attendanceMonthStudent(st,m){return attendanceClubAllowed(st)&&(activeInMonth(st,m)||!!Object.keys(appData.attendance[m]?.[st.id]||{}).length);}
    function statusColor(st){const status=statusOn(st);return status==='Đang học'?'bg-emerald-100 text-emerald-700':status==='Tạm nghỉ'?'bg-amber-100 text-amber-800':'bg-rose-100 text-rose-700';}
    function statusNote(st){
      const event=(st.statusHistory||[]).find(e=>e.date>dateVN());
      return event?'<span class="block text-[10px] text-slate-500 mt-1">'+esc(event.status)+' từ '+esc(event.date.split('-').reverse().join('/'))+'</span>':'';
    }
    // The tuition period is a month: include the entire enrollment month,
    // exclude earlier months, and retain legacy pupils with no known start date.
    function tuitionEnrolled(st,m){return !!st&&(!st.enrollmentDate||st.enrollmentDate.slice(0,7)<=m);}
    function tuitionActiveInMonth(st,m){
      if(!tuitionEnrolled(st,m))return false;
      const [y,mo]=m.split('-').map(Number),n=new Date(Date.UTC(y,mo,0)).getUTCDate();
      const first=st.enrollmentDate?.slice(0,7)===m?Number(st.enrollmentDate.slice(8,10)):1;
      for(let i=first;i<=n;i++)if(statusOn(st,m+'-'+String(i).padStart(2,'0'))==='Đang học')return true;
      return false;
    }
    function priorEnrollmentPayments(m,club='all'){
      return appData.students.filter(s=>!tuitionEnrolled(s,m)&&(club==='all'||(s.clb||'').trim()===club)&&appData.tuition[m]?.[s.id]?.paid).map(s=>({s,rec:appData.tuition[m][s.id]}));
    }
    function feeInfo(st,m) {
      const rec=appData.tuition[m]?.[st.id] || {};
      const baseFee=money(rec.baseFee, money(st.baseFee,300000)), discount=Math.min(baseFee,money(rec.discount,money(st.discount)));
      const absRate=getStudentAbsenceRate(st.id,m);
      const notEnrolled=!tuitionEnrolled(st,m);
      const isExempt=notEnrolled||!rec.paid&&(!tuitionActiveInMonth(st,m)||absRate>=80&&(!v8.enabled||m<currentMonthVN())||baseFee-discount===0);
      return {rec,baseFee,discount,absRate,isExempt,notEnrolled,mustPay:isExempt?0:money(rec.paid?rec.amount:null,baseFee-discount)};
    }
    function csvCell(v) { let x=String(v??''); if (/^\s*[=+@-]/.test(x)||/^[\t\r\n]/.test(x)) x="'"+x; return '"'+x.replace(/"/g,'""')+'"'; }
    // Native XLSX writer for all tabular exports. Valid Office Open XML with a
    // ZIP container; no external CDN or Vercel file route is required.
    const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    function xlsxText(value){
      return String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uFFFE\uFFFF]/g,'')
        .replace(/_x[0-9a-fA-F]{4}_/g,m=>'_x005F_'+m.slice(1))
        .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;').replace(/\r/g,'&#13;');
    }
    function xlsxColumn(n){
      let s='';for(n++;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;
    }
    function xlsxDateSerial(value){
      if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
      const ts=Date.parse(value+'T00:00:00Z');if(!Number.isFinite(ts)||new Date(ts).toISOString().slice(0,10)!==value||value<'1900-03-01')return null;
      return (ts-Date.UTC(1899,11,30))/86400000;
    }
    function xlsxZip(parts){
      // ZIP method 0 (stored). Keep the download synchronous for Safari.
      const enc=new TextEncoder(),table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):c>>>1;return c>>>0;});
      const crc=bytes=>{let c=0xffffffff;for(const b of bytes)c=(c>>>8)^table[(c^b)&255];return (c^0xffffffff)>>>0;};
      const locals=[],centrals=[];let offset=0,centralSize=0;
      const mk=(n)=>{const b=new Uint8Array(n),v=new DataView(b.buffer);return {b,u16:(p,x)=>v.setUint16(p,x,true),u32:(p,x)=>v.setUint32(p,x,true)};};
      for(const [path,xml] of Object.entries(parts)){
        const name=enc.encode(path),data=enc.encode(xml),size=data.length,checksum=crc(data);
        const a=mk(30);a.u32(0,0x04034b50);a.u16(4,20);a.u16(6,0x800);a.u16(12,33);a.u32(14,checksum);a.u32(18,size);a.u32(22,size);a.u16(26,name.length);
        locals.push(a.b,name,data);
        const b=mk(46);b.u32(0,0x02014b50);b.u16(4,20);b.u16(6,20);b.u16(8,0x800);b.u16(14,33);b.u32(16,checksum);b.u32(20,size);b.u32(24,size);b.u16(28,name.length);b.u32(42,offset);
        centrals.push(b.b,name);centralSize+=46+name.length;offset+=30+name.length+size;
      }
      if(offset+centralSize>128*1024*1024)throw Error('Bảng quá lớn. Hãy thu hẹp phạm vi dữ liệu trước khi xuất.');
      const e=mk(22),count=Object.keys(parts).length;e.u32(0,0x06054b50);e.u16(8,count);e.u16(10,count);e.u32(12,centralSize);e.u32(16,offset);
      return new Blob([...locals,...centrals,e.b],{type:XLSX_MIME});
    }
    function makeTableXlsx(rows,{sheetName='Dữ liệu',widths=[],dateCols=[],moneyCols=[],percentCols=[],centerCols=[],textCols=[],freezeCols=0,returnParts=false,templateMode=false}={}){
      if(!Array.isArray(rows)||!rows.length||!Array.isArray(rows[0])||!rows[0].length)throw Error('Không có tiêu đề để xuất.');
      const count=rows[0].length;if(count>256||rows.length>100001)throw Error('Bảng quá lớn. Hãy thu hẹp phạm vi dữ liệu.');
      const sets=[dateCols,moneyCols,percentCols,centerCols,textCols].map(a=>new Set(a));
      const [dates,moneyValues,percents,centered,forcedText]=sets;
      const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pack='http://schemas.openxmlformats.org/package/2006/relationships',ct='http://schemas.openxmlformats.org/package/2006/content-types';
      const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
      const last=xlsxColumn(count-1),end=last+rows.length,cols=Array.from({length:count},(_,i)=>{
        const width=widths[i]||Math.max(12,Math.min(38,String(rows[0][i]??'').length+4));
        return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+width+'" customWidth="1"/>';
      }).join('');
      // 0 default, 1 navy header, 2 text, 3 money/integer, 4 percent,
      // 5 true Excel date, 6 centered text. Inline strings never execute formulas.
      const sheetRows=rows.map((row,ri)=>{
        if(!Array.isArray(row)||row.length!==count)throw Error('Dòng '+(ri+1)+' không khớp số cột.');
        const cells=row.map((value,ci)=>{
          const addr=xlsxColumn(ci)+(ri+1);
          const inline=(v,style)=>'<c r="'+addr+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xlsxText(v)+'</t></is></c>';
          const number=(v,style)=>'<c r="'+addr+'" s="'+style+'"><v>'+v+'</v></c>';
          if(ri===0)return inline(value,1);
          if(value===undefined||value===null||value==='')return templateMode?'<c r="'+addr+'" s="'+(forcedText.has(ci)?2:dates.has(ci)?5:moneyValues.has(ci)?3:0)+'"/>':'';
          if(forcedText.has(ci))return inline(value,2);
          if(dates.has(ci)){const serial=xlsxDateSerial(value);return serial===null?inline(value,2):number(serial,5);}
          if(typeof value==='number'&&Number.isFinite(value)){
            if(percents.has(ci))return number(value/100,4);
            return number(value,moneyValues.has(ci)?3:0);
          }
          return inline(value,centered.has(ci)?6:2);
        }).join('');
        return '<row r="'+(ri+1)+'"'+(ri===0?' ht="29" customHeight="1"':'')+'>'+cells+'</row>';
      }).join('');
      const frozen=Math.min(Math.max(0,freezeCols|0),count-1),pane=frozen?' xSplit="'+frozen+'"':'',top=xlsxColumn(frozen)+'2',active=frozen?'bottomRight':'bottomLeft';
      const sheet=decl+'<worksheet xmlns="'+ns+'" xmlns:r="'+rel+'"><dimension ref="A1:'+end+'"/><sheetViews><sheetView workbookViewId="0" showGridLines="1"><pane'+pane+' ySplit="1" topLeftCell="'+top+'" activePane="'+active+'" state="frozen"/><selection pane="'+active+'" activeCell="'+top+'" sqref="'+top+'"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>'+cols+'</cols><sheetData>'+sheetRows+'</sheetData><autoFilter ref="A1:'+end+'"/></worksheet>';
      const styles=decl+'<styleSheet xmlns="'+ns+'"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="11"/><color rgb="FF172B4D"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C2E52"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFFFFFFF"/></left><right style="thin"><color rgb="FFFFFFFF"/></right><top style="thin"><color rgb="FFFFFFFF"/></top><bottom style="thin"><color rgb="FFFFFFFF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
      const safeName=String(sheetName).replace(/[\\/?*\[\]:]/g,' ').slice(0,31)||'Dữ liệu';
      const parts={
        '[Content_Types].xml':decl+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
        '_rels/.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml':decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><workbookPr date1904="0"/><bookViews><workbookView/></bookViews><sheets><sheet name="'+xlsxText(safeName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
        'xl/styles.xml':styles,'xl/worksheets/sheet1.xml':sheet
      };
      return returnParts?parts:xlsxZip(parts);
    }
    function downloadExcelTable(name,rows,options){
      let url,anchor;
      try {
        const blob=makeTableXlsx(rows,options);
        url=URL.createObjectURL(blob);anchor=document.createElement('a');anchor.href=url;anchor.download=name.endsWith('.xlsx')?name:name+'.xlsx';anchor.style.display='none';
        document.body.appendChild(anchor);anchor.click();showToast('Đã tạo file Excel. Kiểm tra thư mục Tải về.');
      }catch(err){showToast('Không xuất được Excel: '+err.message,'error');}
      finally{if(anchor)anchor.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);}
    }
    function parseCSV(str) {
      const rows=[];let row=[],cell='',quoted=false;str=String(str).replace(/^\uFEFF/,'');
      for(let i=0;i<str.length;i++){const c=str[i];if(quoted){if(c==='"'&&str[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"'&&cell==='')quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\r'||c==='\n'){if(c==='\r'&&str[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
      if(quoted)throw Error('Dấu ngoặc kép CSV chưa đóng.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
    }
    function validBackup(d) {return !!d&&Array.isArray(d.students)&&Array.isArray(d.ledger)&&d.attendance&&d.tuition&&d.bankInfo;}

    async function api(action,params={}) {
      if(rolePreview){
        const operation=action==='me'?'refresh':action;
        if(!['refresh','theory_list','theory_download','v9_status','v9_list'].includes(operation))throw Error('Đang xem trước giao diện. Không thể thay đổi dữ liệu.');
        return requestApi('admin_preview',{...params,role:rolePreview.role,target:rolePreview.target,operation});
      }
      return requestApi(action,params);
    }
    async function requestApi(action,params={}) {
      const res=await fetch('/api/vovinam',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...params,action}),cache:'no-store'});
      const body=await res.json().catch(()=>({error:'API không phản hồi đúng. Kiểm tra triển khai máy chủ Vercel.'}));
      if(!res.ok){const e=new Error((body.error||'Không thực hiện được.').replace(/học sinh/gi,m=>m[0]===m[0].toUpperCase()?'Môn sinh':'môn sinh'));e.status=res.status;throw e;}return body;
    }
    function acceptSnapshot(result){
      currentSession=result.session;
      v8=result.v8||{enabled:false,lockedMonths:[],reservedCodes:[]};
      if(rolePreview&&result.preview)rolePreview=result.preview;
      revision=result.revision;appData={...emptyData(),...(result.data||{})};lastConfirmed=structuredClone(appData);
      document.getElementById('saveState').textContent='Đã đồng bộ';
    }
    function setBusy(on){
      busy=on;['mainApp','studentModal','receiptModal'].forEach(id=>{document.getElementById(id).inert=on;});
      document.getElementById('saveState').textContent=on?'Đang xử lý…':rolePreview?'Chỉ xem':'Đã đồng bộ';
    }
    function refreshVisible(){
      if(!currentSession)return;
      if(isFamilyPortal()){renderStudentPortalCard();return;}
      const active=document.querySelector('.nav-tab-btn[aria-current="page"]')?.dataset.tab|| (currentSession.role==='coach'?'attendance':'dashboard');switchMainTab(active);
    }
    async function refreshData(){
      if(busy)return;setBusy(true);
      try{acceptSnapshot(await api('me'));refreshVisible();syncRolePreviewUI();showToast('Đã tải dữ liệu mới nhất.');}catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{setBusy(false);}
    }
    function lockPasswordScreen(){
      document.getElementById('loginScreen').classList.add('hidden');document.getElementById('mainApp').classList.add('hidden');
      openChangeStudentPwdModal();document.getElementById('studentPwdError').textContent='Bạn cần đặt mật khẩu mới trước khi sử dụng.';document.getElementById('studentPwdError').classList.remove('hidden');
    }
    function showSession(result){acceptSnapshot(result);renderLogos();if(currentSession.mustChange)lockPasswordScreen();else enterApp();}
    function clearLocalSession(){
      v9Clear();
      rolePreview=null;document.getElementById('adminPreviewDialog')?.close?.();syncRolePreviewUI();
      clearStudentResetDialog();clearStudentUpdateDialog();
      resetAttendanceQueue();setBulkDays('student',[]);attendanceStatsMonth='';document.getElementById('priorEnrollmentPayments')?.remove?.();
      document.getElementById('leaveDialog')?.close();
      const dateDialog=document.getElementById('tuitionDateDialog');if(dateDialog?.open)dateDialog.close();tuitionDateEdit=null;
      const coachDialog=document.getElementById('coachPayDialog');if(coachDialog?.open)coachDialog.close();coachPayDraft=null;resetCoachPayBulk();document.getElementById('coachPayrollSection')?.remove?.();
      theoryRequest++;theoryAdminFiles=[];theoryUploadBelts=[];theoryEditBelts=[];theoryEditingFile=null;document.getElementById('theoryEditForm')?.reset();if(document.getElementById('theoryEditDialog')?.open)document.getElementById('theoryEditDialog').close();document.getElementById('theoryUploadForm')?.reset();syncTheoryFileSelection();for(const id of ['theoryAdminList','theorySpace','theoryUploadProgress','theoryBeltOptions','theoryBeltChoices','theoryEditBeltChoices','theoryBeltCount','theoryEditBeltCount']){const el=document.getElementById(id);if(el)el.textContent='';}
      logoReadVersion++;v8={enabled:false,lockedMonths:[],reservedCodes:[]};document.getElementById('v8Dialog')?.remove?.();currentSession=null;appData=emptyData();lastConfirmed=emptyData();revision=0;portalChildId='';parentEditingPhone='';candidatePhone='';
      selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();
      currentReceiptCtx=null;
      v7CloseMenu();v7AttendanceMode='';v7AttendanceDay='';
      ['v7TodayCards','v7TodayDate','studentsTableBody','studentsGridWrap','attendanceTableBody','attendanceHeadRow','tuitionTableBody','ledgerTableBody','kpiCards','dashboardClubs','tuitionKpiCards','clbProgressWrap','gearProfitCards','studentPortalCard','receiptContent','coachListWrap','adminListWrap','parentListWrap','parentCandidates','parentChildPicker'].forEach(id=>{const el=document.getElementById(id);if(el)el.replaceChildren();});
      document.querySelectorAll('#studentModal input,#tab-settings input:not([type=file]),#tab-tuition input[type=text],#tab-ledger input[type=text]').forEach(el=>{if(['text','password','email','tel','date','hidden'].includes(el.type))el.value='';});
      resetParentForm();
      if(beltChartInstance){beltChartInstance.destroy();beltChartInstance=null;}if(clbChartInstance){clbChartInstance.destroy();clbChartInstance=null;}
      renderLogos();
      ['mainApp','studentModal','receiptModal','studentPwdModal','staffResetModal'].forEach(id=>document.getElementById(id).classList.add('hidden'));
      document.getElementById('loginScreen').classList.remove('hidden');switchLoginTab(readRememberedLogin()?.role||loginMode);['loginPassInput','stuPasswordInput','adminPassInput','coachPassInput','staffResetPwd','oldStuPwd','newStuPwd','confirmStuPwd'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    }

    async function saveAppData() {
      if(!currentSession||busy||rolePreview)return false;
      let failed=false;setBusy(true);
      try{
        const result=await api('save',{revision,data:appData});acceptSnapshot(result);return true;
      }catch(e){
        failed=true;appData=structuredClone(lastConfirmed);
        if(e.status===409){try{acceptSnapshot(await api('me'));}catch{}}
        if(e.status===401)clearLocalSession();else refreshVisible();
        showToast(e.message+' Thay đổi chưa được lưu.','error');
        return false;
      }finally{setBusy(false);if(failed)document.getElementById('saveState').textContent='Thao tác chưa được lưu';}
    }

    function normalizeVN(str) {
      return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();
    }

    function validPassword(p){return typeof p==="string"&&p.length>=8&&p.length<=128;}

    function studentHasAccount(id){return appData.studentAccounts.some(x=>x.studentId===id);}

    function formatVND(num) {
      return `${Number(num || 0).toLocaleString('vi-VN')} đ`;
    }

    function getCurrentMonth() {
      const picker = document.getElementById('globalMonthPicker');
      if (picker && picker.value) return picker.value;
      return currentMonthVN();
    }

    function formatMonthDisplay(monthStr) {
      const parts = String(monthStr || '').split('-');
      if (parts.length !== 2) return String(monthStr || '');
      return `${parts[1]}-${parts[0]}`;
    }

    function getZaloUrl(val) {
      const x=String(val||'').trim();
      if(/^\d{9,12}$/.test(x)) return 'https://zalo.me/'+x;
      try {const u=new URL(x.startsWith('zalo.me/')?'https://'+x:x);return u.protocol==='https:'&&['zalo.me','www.zalo.me'].includes(u.hostname)&&!u.username&&!u.password ? u.href:'';}catch{return '';}
    }

    function getZaloLabel(val) {
      const raw = String(val || '').trim();
      if (!raw) return '';
      if (/^https?:\/\//i.test(raw) || /^zalo\.me\//i.test(raw)) return raw.replace(/^https?:\/\//i, '');
      return raw;
    }

    function showToast(msg, type = 'success') {
      const c = document.getElementById('toastContainer');
      const el = document.createElement('div');
      const cls = type === 'error' ? 'bg-red-600 text-white' : type === 'warning' ? 'bg-amber-500 text-vvnBlue' : 'bg-vvnBlue text-vvnYellow border border-vvnYellow';
      el.className = `px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold ${cls}`;
      el.textContent = msg;
      c.appendChild(el);
      setTimeout(() => el.remove(), 3200);
    }

    function copyText(text, label = 'Nội dung') {
      if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(()=>showToast('Đã sao chép '+label+'!')).catch(()=>fallbackCopy(text,label));return;}
      fallbackCopy(text,label);
    }
    function fallbackCopy(text,label){
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        if(!document.execCommand('copy'))throw Error('copy');
        showToast(`Đã sao chép ${label}!`, 'success');
      } catch {
        showToast('Không thể sao chép tự động.', 'warning');
      }
      ta.remove();
    }

    function applyTheme(dark) {
      document.documentElement.classList.toggle('dark', dark);
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    }

    function toggleDarkMode() {
      applyTheme(!document.documentElement.classList.contains('dark'));
      if(allowed('admin')&&!document.getElementById('tab-dashboard').classList.contains('hidden'))renderDashboard();
    }

    function renderLogos() {
      const scale = Math.min(200,Math.max(50,money(appData.logoScale,100)))/100;
      const html = appData.logo
        ? `<img src="${safeImage(appData.logo)}" alt="Logo Vovinam" class="w-full h-full object-cover" style="transform:scale(${scale})" />`
        : `<span class="text-vvnBlue font-black text-xs">VVN</span>`;
      ['loginLogoWrap', 'headerLogoWrap', 'settingsLogoPreview'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
      });
      const remove=document.getElementById('removeClubLogoBtn');if(remove){remove.disabled=!appData.logo;remove.style.opacity=appData.logo?'1':'0.45';}
    
    }

    // ==========================================
    // AUTHENTICATION & NAVIGATION
    // ==========================================
    function configurePasswordMinimumUI(){
      // Adjust existing HTML controls without replacing customized HTML, logo or metadata.
      for(const id of ['setupPassword','adminPassInput','coachPassInput','stuPasswordInput','staffResetPwd','newStuPwd','confirmStuPwd','parentPasswordInput']){
        const field=document.getElementById(id);if(!field)continue;
        field.minLength=8;field.maxLength=128;
        if(field.placeholder)field.placeholder=field.placeholder.replace(/12\s+ký tự/gi,'8 ký tự');
        const label=field.parentElement?.querySelector('label');
        if(label)for(const node of label.childNodes)if(node.nodeType===3)node.textContent=node.textContent.replace(/12\s+ký tự/gi,'8 ký tự');
      }
    }
    function configureLoginFamilyUI(){
      const studentTab=document.getElementById('loginTabStudent'),group=studentTab?.parentElement;
      if(group){
        group.classList.remove('grid-cols-2','sm:grid-cols-4');group.classList.add('grid-cols-3');
        document.getElementById('loginTabParent')?.remove();
        studentTab.textContent='Môn sinh / Phụ huynh';studentTab.onclick=()=>switchLoginTab('family');
        const coach=document.getElementById('loginTabCoach');if(coach){coach.textContent='HLV';coach.title='Huấn luyện viên';}
      }
      const userInput=document.getElementById('loginUserInput');
      if(userInput&&!document.getElementById('familyLoginTypeWrap')){
        const chooser=document.createElement('div');chooser.id='familyLoginTypeWrap';chooser.className='hidden';
        chooser.innerHTML='<label for="familyLoginType" class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Loại tài khoản</label><select id="familyLoginType" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"><option value="family">Tự nhận diện</option><option value="student">Môn sinh</option><option value="parent">Phụ huynh</option></select>';
        userInput.parentElement.after(chooser);
      }
      const password=document.getElementById('loginPassInput');
      if(password&&!document.getElementById('loginShowPass')){
        const toggles=document.createElement('div');toggles.className='flex flex-wrap justify-between gap-2 text-xs text-slate-600 dark:text-slate-300';
        toggles.innerHTML='<label class="flex items-center gap-1.5"><input type="checkbox" id="loginShowPass" class="w-4 h-4"> Hiện mật khẩu</label><label class="flex items-center gap-1.5"><input type="checkbox" id="loginRememberUser" class="w-4 h-4"> Ghi nhớ tài khoản</label>';
        password.parentElement.after(toggles);
        const show=document.getElementById('loginShowPass'),remember=document.getElementById('loginRememberUser');
        show.onchange=()=>{password.type=show.checked?'text':'password';};
        remember.onchange=()=>{if(!remember.checked)rememberLogin('','',false);};
      }
      const portal=document.getElementById('studentPortalSection');
      if(portal&&!document.getElementById('parentChildSelector')){
        const selector=document.createElement('div');selector.id='parentChildSelector';selector.className='hidden bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 mb-4';
        selector.innerHTML='<label for="parentChildPicker" class="block text-sm font-bold mb-2">Chọn môn sinh cần theo dõi</label><select id="parentChildPicker" class="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></select>';
        portal.prepend(selector);
        document.getElementById('parentChildPicker').onchange=e=>{portalChildId=e.target.value;renderStudentPortalCard();};
      }
      for(const [id,ac] of [['oldStuPwd','current-password'],['newStuPwd','new-password'],['confirmStuPwd','new-password']]){
        const el=document.getElementById(id);if(el)el.autocomplete=ac;
      }
      configureParentSettingsUI();
    }
    function switchLoginTab(mode) {
      if(['student','parent'].includes(mode))mode='family';
      if(loginInFlight||!['admin','coach','family'].includes(mode))return;
      loginMode = mode;
      const family=mode==='family',familyWrap=document.getElementById('familyLoginTypeWrap'),familyChoice=document.getElementById('familyLoginType');
      if(familyWrap)familyWrap.classList.toggle('hidden',!family);
      if(familyChoice)familyChoice.value='family';
      const tabs = {
        admin: document.getElementById('loginTabAdmin'),
        coach: document.getElementById('loginTabCoach'),
        family: document.getElementById('loginTabStudent')
      };
      Object.entries(tabs).forEach(([k, el]) => {
        if (!el) return;
        el.setAttribute('aria-pressed',String(k===mode));
        el.className = k === mode
          ? 'py-2 rounded-lg text-xs font-bold bg-vvnBlueLight text-white shadow'
          : 'py-2 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200';
      });
      const userLabel = document.getElementById('loginUserLabel');
      const userInput = document.getElementById('loginUserInput');
      const passLabel = document.getElementById('loginPassLabel');
      const hintBox = document.getElementById('loginHintBox');
      document.getElementById('loginError')?.classList.add('hidden');

      userLabel.textContent=family?'Mã môn sinh hoặc số điện thoại':mode==='coach'?'Email / tài khoản HLV':'Tài khoản quản trị';
      userInput.placeholder=family?'Nhập mã môn sinh hoặc SĐT':mode==='coach'?'Nhập email / tài khoản':'Nhập tài khoản';
      userInput.inputMode='text';
      const remembered=readRememberedLogin(),rememberMatches=family?['student','parent'].includes(remembered?.role):remembered?.role===mode;
      userInput.value=rememberMatches?remembered.username:'';
      const remember=document.getElementById('loginRememberUser'),show=document.getElementById('loginShowPass'),pw=document.getElementById('loginPassInput');
      if(remember)remember.checked=rememberMatches;
      if(show)show.checked=false;
      if(pw){pw.type='password';pw.value='';}
      passLabel.textContent='Mật khẩu';
      hintBox.textContent=family?'Môn sinh: mã hoặc SĐT cá nhân. Phụ huynh: SĐT đã được cấp tài khoản. Nếu dùng chung SĐT, có thể chọn loại tài khoản.':'Đăng nhập bằng tài khoản do quản trị viên cấp. Dữ liệu được lưu trên máy chủ.';
    }

    async function handleLogin(e) {
      e.preventDefault();if(loginInFlight)return;loginInFlight=true;const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;
      try{
        const username=document.getElementById('loginUserInput').value.trim(),password=document.getElementById('loginPassInput').value,choice=document.getElementById('familyLoginType')?.value,role=loginMode==='family'&&['student','parent'].includes(choice)?choice:loginMode,remember=!!document.getElementById('loginRememberUser')?.checked;
        const result=await api('login',{username,password,role});
        rememberLogin(result.session.role,username,remember);
        portalChildId='';showSession(result);
        document.getElementById('loginPassInput').value='';
      }catch(err){const el=document.getElementById('loginError');el.textContent=err.message;el.classList.remove('hidden');}
      finally{btn.disabled=false;loginInFlight=false;}
    }

    function enterApp() {
      if (!currentSession) return;
      v9Clear();
      document.getElementById('loginScreen')?.classList.add('hidden');
      document.getElementById('mainApp')?.classList.remove('hidden');
      document.getElementById('headerUserName').textContent = currentSession.name || '';
      const roleLabels = { admin: 'Admin', coach: 'HLV', student: 'Môn sinh',parent:'Phụ huynh' };
      document.getElementById('headerRoleBadge').textContent = roleLabels[currentSession.role] || '';

      const nav = document.getElementById('mainNav');
      const portal = document.getElementById('studentPortalSection');
      // Reuse existing responsive read-only portal styling; authorization always uses currentSession.role.
      document.getElementById('mainApp').dataset.role=isFamilyPortal()?'student':currentSession.role;
      if (isFamilyPortal()) {
        document.getElementById('pageTitle').textContent=allowed('parent')?'Theo dõi môn sinh':'Hồ sơ môn sinh';
        nav?.classList.add('hidden');
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
        portal?.classList.remove('hidden');
        renderStudentPortalCard();
      } else if (currentSession.role === 'coach') {
        portal?.classList.add('hidden');
        nav?.classList.remove('hidden');
        document.querySelectorAll('.nav-tab-btn').forEach(btn => {
          btn.classList.toggle('hidden', btn.dataset.tab !== 'attendance');
        });
        switchMainTab('attendance');
      } else {
        portal?.classList.add('hidden');
        nav?.classList.remove('hidden');
        document.querySelectorAll('.nav-tab-btn').forEach(btn => btn.classList.remove('hidden'));
        switchMainTab('dashboard');
      }
      v7CloseMenu();syncRolePreviewUI();try{v9InstallUI();}catch(e){console.error('Vovinam: không thể khởi tạo V9.',e);}
      if (window.lucide) lucide.createIcons();
    }

    async function logout() {
      if(busy)return;
      if(rolePreview){await exitRolePreview();return;}
      try{await api('logout');clearLocalSession();}catch(err){showToast('Chưa thể đăng xuất khỏi máy chủ. '+err.message,'error');}
    }

    // Private study material library. The server checks current belt at every download.
    const THEORY_CHUNK_SIZE=1048576,THEORY_MAX_SIZE=10*THEORY_CHUNK_SIZE;
    let theoryAdminFiles=[],theoryRequest=0,theoryUploadTask=null,theoryUploadBelts=[],theoryEditBelts=[],theoryEditingFile=null;
    function theoryUIKey(v){return String(v||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');}
    function theorySize(n){return n===0?'0 KB':n>=1048576?(n/1048576).toLocaleString('vi-VN',{maximumFractionDigits:1})+' MB':Math.max(1,Math.ceil(n/1024))+' KB';}
    function configureTheoryUI(){
      if(document.getElementById('tab-theory'))return;
      const settings=document.querySelector('.nav-tab-btn[data-tab="settings"]'),panel=document.getElementById('tab-settings');
      if(!settings||!panel)return;
      const btn=document.createElement('button');btn.type='button';btn.dataset.tab='theory';
      btn.className='nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-blue-100 hover:text-white';
      btn.innerHTML='<i data-lucide="book-open" class="w-4 h-4"></i> Lý thuyết';btn.onclick=()=>switchMainTab('theory');settings.before(btn);
      const section=document.createElement('section');section.id='tab-theory';section.className='tab-panel hidden space-y-5 tab-animate';
      section.innerHTML=`
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <h3 class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow mb-4">Đăng tài liệu lý thuyết</h3>
          <form id="theoryUploadForm" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label for="theoryTitle" class="block text-sm font-bold mb-1">Tên tài liệu</label><input id="theoryTitle" required maxlength="160" placeholder="VD: Lý thuyết ôn thi Lam đai" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></div>
              <div>${theoryBeltChoicesMarkup('theory')}<datalist id="theoryBeltOptions"></datalist></div>
            </div>
            <div><label for="theoryFile" class="block text-sm font-bold mb-1">Chọn tệp</label><div class="flex flex-col sm:flex-row sm:items-center gap-2"><input type="file" required id="theoryFile" accept=".pdf,.docx,.pptx,.xlsx" class="w-full min-w-0 flex-1 text-sm"><button type="button" id="theoryRemoveSelected" class="hidden self-start shrink-0 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 px-3 py-2 font-bold text-xs hover:bg-rose-100" disabled>Xóa tệp đã chọn</button></div><p class="text-xs text-slate-500 mt-1">PDF, DOCX, PPTX, XLSX · tối đa 10 MB/tệp</p></div>
            <div class="flex flex-wrap items-center gap-3"><button id="theoryUploadBtn" type="submit" class="px-4 py-2.5 rounded-xl bg-vvnBlue text-vvnYellow font-extrabold text-sm">Đăng tài liệu</button><p id="theoryUploadProgress" role="status" aria-live="polite" class="text-xs text-slate-500"></p></div>
          </form>
        </div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div class="flex flex-wrap gap-3 justify-between items-center mb-4"><h3 class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Kho tài liệu</h3><div class="flex flex-wrap items-center gap-2"><select id="theoryFilterBelt" aria-label="Lọc cấp đai" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"><option value="">Tất cả cấp đai</option></select><button type="button" id="theoryRefresh" class="rounded-xl bg-slate-100 dark:bg-slate-700 px-3 py-2 font-bold text-sm">Tải lại</button></div></div>
          <div id="theorySpace" class="text-xs text-slate-500 mb-3"></div><div id="theoryAdminList" class="space-y-2" aria-live="polite"></div>
        </div>`;
      panel.before(section);
      section.querySelector('#theoryUploadForm').onsubmit=uploadTheoryFile;
      section.querySelector('#theoryFile').onchange=()=>{syncTheoryFileSelection();document.getElementById('theoryUploadProgress').textContent='';};
      section.querySelector('#theoryRemoveSelected').onclick=removeSelectedTheoryFile;
      configureTheoryUploadDialog();configureTheoryEditDialog();bindTheoryBeltChoices('theory');syncTheoryFileSelection();
      section.querySelector('#theoryFilterBelt').onchange=renderTheoryAdminList;
      section.querySelector('#theoryRefresh').onclick=loadTheoryAdmin;
      section.querySelector('#theoryAdminList').addEventListener('click',event=>{
        const button=event.target.closest('button[data-theory-action]');if(!button)return;
        const file=theoryAdminFiles.find(x=>x.id===button.dataset.theoryId);if(!file)return;
        if(button.dataset.theoryAction==='download')downloadTheoryFile(file,'',button);
        if(button.dataset.theoryAction==='delete')deleteTheoryFile(file);
        if(button.dataset.theoryAction==='edit')editTheoryFile(file);
      });
    }
    function syncTheoryFileSelection(){
      const input=document.getElementById('theoryFile'),button=document.getElementById('theoryRemoveSelected');if(!input||!button)return;
      const hasFile=!!input.files?.length;button.classList.toggle('hidden',!hasFile);button.disabled=!hasFile||!!theoryUploadTask;
    }
    function clearSelectedTheoryFile(){
      const input=document.getElementById('theoryFile');if(input)input.value='';syncTheoryFileSelection();
    }
    function removeSelectedTheoryFile(){
      if(!guard('admin')||busy||theoryUploadTask)return;
      if(!document.getElementById('theoryFile')?.files?.length)return;
      clearSelectedTheoryFile();
      document.getElementById('theoryUploadProgress').textContent='Đã bỏ tệp đã chọn. Bạn có thể chọn tệp khác.';
    }
    function configureTheoryUploadDialog(){
      if(document.getElementById('theoryUploadDialog'))return;
      // Keep the dialog outside mainApp so setBusy cannot make its cancel button inert.
      const dialog=document.createElement('dialog');dialog.id='theoryUploadDialog';
      dialog.className='rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xl p-5';
      dialog.style.cssText='width:min(92vw,28rem);max-height:90vh;margin:auto;';
      dialog.setAttribute('aria-labelledby','theoryUploadDialogTitle');
      dialog.innerHTML=`<h3 id="theoryUploadDialogTitle" class="font-extrabold text-vvnBlue dark:text-vvnYellow text-lg mb-2">Đăng tài liệu lý thuyết</h3>
        <p id="theoryUploadDialogFile" class="text-sm font-bold break-all mb-3"></p>
        <progress id="theoryUploadMeter" max="100" value="0" class="w-full h-3 mb-2" aria-label="Tiến độ tải tài liệu"></progress>
        <p id="theoryUploadDialogStatus" role="status" aria-live="polite" class="text-sm text-slate-600 dark:text-slate-300 mb-4"></p>
        <div class="flex justify-end"><button type="button" id="theoryCancelUpload" class="rounded-xl border border-rose-200 bg-rose-50 text-rose-700 px-4 py-2 font-bold text-sm disabled:opacity-50">Hủy tải lên</button></div>`;
      document.body.appendChild(dialog);
      document.getElementById('theoryCancelUpload').onclick=requestTheoryUploadCancel;
      dialog.addEventListener('cancel',e=>{e.preventDefault();requestTheoryUploadCancel();});
    }
    function theoryUploadStatus(message,percent){
      for(const id of ['theoryUploadProgress','theoryUploadDialogStatus']){const el=document.getElementById(id);if(el)el.textContent=message;}
      const meter=document.getElementById('theoryUploadMeter');if(meter&&percent!==undefined)meter.value=percent;
    }
    function requestTheoryUploadCancel(){
      const task=theoryUploadTask;
      if(!task||task.phase!=='upload'||task.cancelRequested)return;
      task.cancelRequested=true;
      const button=document.getElementById('theoryCancelUpload');if(button)button.disabled=true;
      theoryUploadStatus('Đang hủy và xóa phần tệp đã tải lên…');
    }
    function checkTheoryUpload(task){
      if(task.cancelRequested)throw Error('Đã yêu cầu hủy lượt tải lên.');
      if(theoryUploadTask!==task||currentSession?.id!==task.session||!allowed('admin'))throw Error('Phiên đăng nhập đã thay đổi.');
    }
    function theoryFileBelts(file){return Array.isArray(file.belts)&&file.belts.length?file.belts:[file.belt].filter(Boolean);}
    function distinctTheoryBelts(values){
      const result=new Map();
      for(const value of values){const label=String(value||'').normalize('NFC').trim(),key=theoryUIKey(label);if(key&&!result.has(key))result.set(key,label);}
      return [...result.values()];
    }
    function availableTheoryBelts(){return distinctTheoryBelts([...appData.students.map(s=>s.belt),...theoryAdminFiles.flatMap(theoryFileBelts)]);}
    function selectedTheoryBelts(prefix){return prefix==='theoryEdit'?theoryEditBelts:theoryUploadBelts;}
    function setTheoryBelts(prefix,values){
      const unique=distinctTheoryBelts(values);
      if(unique.length>30||unique.some(v=>v.length>80||/[\x00-\x1f\x7f]/.test(v))){showToast('Chọn tối đa 30 cấp đai, mỗi tên không quá 80 ký tự.','warning');return false;}
      if(prefix==='theoryEdit')theoryEditBelts=unique;else theoryUploadBelts=unique;
      return true;
    }
    function theoryBeltChoicesMarkup(prefix){
      return '<fieldset class="space-y-2"><legend class="font-bold text-sm">Cấp đai áp dụng</legend><p class="text-xs text-slate-500">Tích chọn một hoặc nhiều cấp đai trong hồ sơ môn sinh.</p><div id="'+prefix+'BeltChoices" class="flex flex-wrap gap-2 max-h-44 overflow-auto"></div><p id="'+prefix+'BeltCount" aria-live="polite" class="text-xs font-bold text-vvnBlue dark:text-vvnYellow"></p><div class="flex gap-2"><input id="'+prefix+'Belt" maxlength="80" list="theoryBeltOptions" aria-label="Thêm cấp đai" placeholder="Thêm cấp đai khác" class="min-w-0 flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"><button type="button" id="'+prefix+'AddBelt" class="shrink-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold text-sm">Thêm</button></div></fieldset>';
    }
    function renderTheoryBeltChoices(prefix){
      const choices=document.getElementById(prefix+'BeltChoices'),count=document.getElementById(prefix+'BeltCount');
      if(!choices)return;
      const selected=selectedTheoryBelts(prefix),keys=new Set(selected.map(theoryUIKey));
      const values=distinctTheoryBelts([...availableTheoryBelts(),...selected]).sort((a,b)=>a.localeCompare(b,'vi'));
      choices.innerHTML=values.length?values.map(value=>'<label class="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm cursor-pointer"><input type="checkbox" data-theory-belt value="'+esc(value)+'" '+(keys.has(theoryUIKey(value))?'checked':'')+' class="accent-vvnBlue"> <span>'+esc(value)+'</span></label>').join(''):'<span class="text-xs text-slate-500">Chưa có cấp đai. Nhập tên cấp đai bên dưới.</span>';
      if(count)count.textContent='Đã chọn '+selected.length+' cấp đai';
    }
    function addTheoryBelt(prefix){
      const input=document.getElementById(prefix+'Belt'),value=input?.value.trim();
      if(!value)return true;
      if(!setTheoryBelts(prefix,[...selectedTheoryBelts(prefix),value]))return false;
      input.value='';renderTheoryBeltChoices(prefix);return true;
    }
    function bindTheoryBeltChoices(prefix){
      const choices=document.getElementById(prefix+'BeltChoices'),input=document.getElementById(prefix+'Belt');
      choices.onchange=e=>{
        const checkbox=e.target;if(!checkbox.matches('input[data-theory-belt]'))return;
        const current=selectedTheoryBelts(prefix);
        const next=checkbox.checked?[...current,checkbox.value]:current.filter(v=>theoryUIKey(v)!==theoryUIKey(checkbox.value));
        if(!setTheoryBelts(prefix,next))checkbox.checked=false;
        document.getElementById(prefix+'BeltCount').textContent='Đã chọn '+selectedTheoryBelts(prefix).length+' cấp đai';
      };
      document.getElementById(prefix+'AddBelt').onclick=()=>addTheoryBelt(prefix);
      input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTheoryBelt(prefix);}});
      renderTheoryBeltChoices(prefix);
    }
    function gatherTheoryBelts(prefix){
      const pending=document.getElementById(prefix+'Belt')?.value.trim();
      const values=distinctTheoryBelts([...selectedTheoryBelts(prefix),pending]);
      if(values.length<1||values.length>30||values.some(v=>v.length>80||/[\x00-\x1f\x7f]/.test(v))){showToast('Chọn từ 1 đến 30 cấp đai hợp lệ.','warning');return null;}
      return values;
    }
    function updateTheoryOptions(){
      const values=availableTheoryBelts().sort((a,b)=>a.localeCompare(b,'vi')).map(v=>[theoryUIKey(v),v]);
      const data=document.getElementById('theoryBeltOptions'),sel=document.getElementById('theoryFilterBelt');
      if(data)data.innerHTML=values.map(([,value])=>'<option value="'+esc(value)+'"></option>').join('');
      if(sel){const prev=sel.value;sel.innerHTML='<option value="">Tất cả cấp đai</option>'+values.map(([key,value])=>'<option value="'+esc(key)+'">'+esc(value)+'</option>').join('');if(values.some(([key])=>key===prev))sel.value=prev;}
      renderTheoryBeltChoices('theory');renderTheoryBeltChoices('theoryEdit');
    }
    function theoryRow(file,isAdmin){
      return '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap gap-3 items-center justify-between"><div class="min-w-0 flex-1 break-words"><p class="font-bold text-sm">'+esc(file.title)+'</p><p class="text-xs text-slate-500 mt-1">'+esc(theoryFileBelts(file).join(' · '))+' · '+esc(file.fileType.toUpperCase())+' · '+theorySize(file.size)+'</p><p class="text-xs text-slate-500 break-all">'+esc(file.filename)+'</p></div><div class="flex flex-wrap gap-2"><button type="button" data-theory-action="download" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-blue-50 text-blue-700 px-3 py-2 font-bold text-xs">Tải xuống</button>'+(isAdmin?'<button type="button" data-theory-action="edit" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-slate-100 dark:bg-slate-700 px-3 py-2 font-bold text-xs">Sửa</button><button type="button" data-theory-action="delete" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-rose-50 text-rose-700 px-3 py-2 font-bold text-xs">Xóa tệp</button>':'')+'</div></div>';
    }
    function renderTheoryAdminList(){
      if(!allowed('admin'))return;
      const list=document.getElementById('theoryAdminList'),key=document.getElementById('theoryFilterBelt')?.value||'';
      if(!list)return;
      const files=theoryAdminFiles.filter(f=>!key||theoryFileBelts(f).some(b=>theoryUIKey(b)===key));
      list.innerHTML=files.length?files.map(f=>theoryRow(f,true)).join(''):'<p class="text-sm text-slate-500">Chưa có tài liệu ở cấp đai này.</p>';
      document.getElementById('theorySpace').textContent=theoryAdminFiles.length+' / 200 tài liệu · '+theorySize(theoryAdminFiles.reduce((sum,f)=>sum+f.size,0))+' / 100 MB';
    }
    async function loadTheoryAdmin(){
      if(!allowed('admin'))return;
      const ticket=++theoryRequest,session=currentSession.id,list=document.getElementById('theoryAdminList');
      if(!list)return;
      updateTheoryOptions();list.textContent='Đang tải tài liệu…';
      try{
        const result=await api('theory_list');
        if(ticket!==theoryRequest||currentSession?.id!==session||!allowed('admin'))return;
        theoryAdminFiles=result.files;updateTheoryOptions();renderTheoryAdminList();
      }catch(e){if(ticket===theoryRequest&&currentSession?.id===session){list.textContent=e.message;if(e.status===401)clearLocalSession();}}
    }
    async function loadTheoryPortal(st,box){
      if(!box)return;
      const session=currentSession?.id;
      box.textContent='Đang tải tài liệu…';
      try{
        const {files}=await api('theory_list',{studentId:st.id});
        if(!box.isConnected||currentSession?.id!==session||getPortalStudent()?.id!==st.id)return;
        box.innerHTML=files.length?files.map(f=>theoryRow(f,false)).join(''):'<p class="text-sm text-slate-500">Chưa có tài liệu cho cấp đai này.</p>';
        box.onclick=e=>{const button=e.target.closest('button[data-theory-action="download"]');if(!button)return;const file=files.find(x=>x.id===button.dataset.theoryId);if(file)downloadTheoryFile(file,st.id,button);};
      }catch(e){if(box.isConnected&&currentSession?.id===session){box.textContent=e.message;if(e.status===401)clearLocalSession();}}
    }
    function arrayToTheoryBase64(buffer){
      const bytes=new Uint8Array(buffer),parts=[];for(let i=0;i<bytes.length;i+=16384)parts.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(parts.join(''));
    }
    async function uploadTheoryFile(e){
      e.preventDefault();if(!guard('admin')||busy||theoryUploadTask)return;
      const form=e.currentTarget,file=document.getElementById('theoryFile').files[0];
      const title=document.getElementById('theoryTitle').value.trim(),belts=gatherTheoryBelts('theory');
      if(!belts)return;
      if(!file||!title)return showToast('Nhập tên và chọn tài liệu.','warning');
      if(!/\.(pdf|docx|pptx|xlsx)$/i.test(file.name)||file.size<1||file.size>THEORY_MAX_SIZE)return showToast('Chỉ nhận PDF, DOCX, PPTX, XLSX tối đa 10 MB/tệp.','error');
      if(!confirm('Đăng tài liệu cho môn sinh thuộc '+belts.length+' cấp đai: '+belts.join(', ')+' và phụ huynh đã liên kết?'))return;
      let fileId='',published=false,beginAttempted=false;
      const task={session:currentSession.id,phase:'upload',cancelRequested:false};theoryUploadTask=task;
      const dialog=document.getElementById('theoryUploadDialog'),cancelButton=document.getElementById('theoryCancelUpload');
      setBusy(true);syncTheoryFileSelection();
      try{
        document.getElementById('theoryUploadDialogFile').textContent=file.name;
        cancelButton.disabled=false;theoryUploadStatus('Đang chuẩn bị tải lên…',0);dialog.showModal();
        checkTheoryUpload(task);beginAttempted=true;
        const start=await api('theory_begin',{title,belts,filename:file.name,size:file.size});fileId=start.fileId;
        checkTheoryUpload(task);
        for(let i=0;i<start.parts;i++){
          checkTheoryUpload(task);
          const bytes=await file.slice(i*THEORY_CHUNK_SIZE,(i+1)*THEORY_CHUNK_SIZE).arrayBuffer();
          checkTheoryUpload(task);
          const content=arrayToTheoryBase64(bytes);
          await api('theory_chunk',{fileId,index:i,content});
          checkTheoryUpload(task);
          const percent=Math.round((i+1)/start.parts*100);theoryUploadStatus('Đang tải lên '+percent+'%',percent);
        }
        // Once finish starts, never cancel/delete a possibly published document.
        checkTheoryUpload(task);task.phase='finish';cancelButton.disabled=true;
        theoryUploadStatus('Đang hoàn tất đăng tài liệu…',100);
        await api('theory_finish',{fileId});published=true;form.reset();theoryUploadBelts=[];renderTheoryBeltChoices('theory');syncTheoryFileSelection();
        theoryUploadStatus('Đã đăng tài liệu.',100);showToast('Đã đăng tài liệu theo cấp đai.');
        await loadTheoryAdmin();
      }catch(err){
        task.phase='cleanup';cancelButton.disabled=true;
        let removed=!beginAttempted;
        // A lost finish response may mean publication succeeded: theory_cancel refuses published files.
        if(fileId&&!published&&currentSession?.id===task.session){
          try{await api('theory_cancel',{fileId});removed=true;}catch(cleanupError){if(cleanupError.status===404)removed=true;}
        }
        if(task.cancelRequested){
          clearSelectedTheoryFile();
          if(removed){theoryUploadStatus('Đã hủy tải lên và xóa tệp.',0);showToast('Đã hủy tải lên.');}
          else{theoryUploadStatus('Đã dừng tải lên nhưng chưa xác nhận xóa phần tệp trên máy chủ. Tệp tải dở không hiện cho môn sinh.',0);showToast('Chưa xác nhận xóa trên máy chủ. Vui lòng kiểm tra kết nối.','warning');}
        }else{
          theoryUploadStatus('Không xác nhận được lượt đăng. Tải lại danh sách để kiểm tra.',0);showToast(err.message,'error');
        }
        if(err.status===401)clearLocalSession();
      }finally{
        theoryUploadTask=null;if(dialog.open)dialog.close();setBusy(false);syncTheoryFileSelection();
      }
    }
    async function downloadTheoryFile(file,studentId,button){
      if(busy||!currentSession)return;
      const session=currentSession.id;const valid=()=>currentSession?.id===session&&(allowed('admin')||getPortalStudent()?.id===studentId);
      const original=button?.textContent;let url,anchor;setBusy(true);
      try{
        const chunks=[];
        for(let i=0;i<file.parts;i++){
          if(!valid())throw Error('Đã đổi hồ sơ hoặc phiên đăng nhập.');
          if(button)button.textContent='Tải '+(i+1)+'/'+file.parts;
          const {content}=await api('theory_download',{fileId:file.id,studentId,index:i});
          const raw=atob(content),bytes=new Uint8Array(raw.length);for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j);
          chunks.push(bytes);
        }
        if(!valid()||chunks.reduce((sum,c)=>sum+c.length,0)!==file.size)throw Error('Tài liệu không còn khả dụng hoặc tải chưa đủ.');
        // Download only; never render uploaded active content in the application origin.
        url=URL.createObjectURL(new Blob(chunks,{type:'application/octet-stream'}));anchor=document.createElement('a');anchor.href=url;anchor.download=file.filename;document.body.appendChild(anchor);anchor.click();showToast('Đã tải tài liệu.');
      }catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{anchor?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);if(button)button.textContent=original;setBusy(false);}
    }
    async function deleteTheoryFile(file){
      if(!guard('admin')||busy||!confirm('Xóa vĩnh viễn tệp “'+file.title+'” khỏi kho tài liệu? Môn sinh sẽ không còn tải được. Thao tác không thể hoàn tác.'))return;
      setBusy(true);
      try{
        await api('theory_delete',{fileId:file.id});
        theoryAdminFiles=theoryAdminFiles.filter(item=>item.id!==file.id);
        updateTheoryOptions();renderTheoryAdminList();showToast('Đã xóa tệp khỏi kho tài liệu.');
        await loadTheoryAdmin();
      }catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();else if(e.status===404)await loadTheoryAdmin();}
      finally{setBusy(false);}
    }
    function configureTheoryEditDialog(){
      if(document.getElementById('theoryEditDialog'))return;
      const dialog=document.createElement('dialog');dialog.id='theoryEditDialog';
      dialog.className='rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xl p-5';
      dialog.style.cssText='width:min(94vw,38rem);max-height:90vh;margin:auto;overflow:auto;';
      dialog.setAttribute('aria-labelledby','theoryEditDialogTitle');
      dialog.innerHTML=`<h3 id="theoryEditDialogTitle" class="font-extrabold text-vvnBlue dark:text-vvnYellow text-lg mb-4">Sửa tài liệu lý thuyết</h3>
        <form id="theoryEditForm" class="space-y-4">
          <fieldset id="theoryEditFields" class="space-y-4">
            <div><label for="theoryEditTitle" class="block font-bold text-sm mb-1">Tên tài liệu</label><input id="theoryEditTitle" required maxlength="160" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></div>
            ${theoryBeltChoicesMarkup('theoryEdit')}
            <div class="flex justify-end gap-2"><button type="button" id="theoryEditCancel" class="rounded-xl bg-slate-100 dark:bg-slate-700 px-4 py-2 font-bold text-sm">Hủy</button><button type="submit" class="rounded-xl bg-vvnBlue text-vvnYellow px-4 py-2 font-bold text-sm">Lưu thay đổi</button></div>
          </fieldset>
        </form>`;
      document.body.appendChild(dialog);
      bindTheoryBeltChoices('theoryEdit');
      document.getElementById('theoryEditCancel').onclick=()=>{if(!busy)dialog.close();};
      document.getElementById('theoryEditForm').onsubmit=saveTheoryEdit;
      dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    }
    function editTheoryFile(file){
      if(!guard('admin')||busy)return;
      const dialog=document.getElementById('theoryEditDialog');if(!dialog)return;
      theoryEditingFile=file;theoryEditBelts=distinctTheoryBelts(theoryFileBelts(file));
      document.getElementById('theoryEditTitle').value=file.title;
      document.getElementById('theoryEditBelt').value='';
      renderTheoryBeltChoices('theoryEdit');dialog.showModal();
    }
    async function saveTheoryEdit(e){
      e.preventDefault();if(!guard('admin')||busy||!theoryEditingFile)return;
      const file=theoryEditingFile,title=document.getElementById('theoryEditTitle').value.trim(),belts=gatherTheoryBelts('theoryEdit');
      if(!belts)return;
      if(!title)return showToast('Tên tài liệu không được bỏ trống.','warning');
      const oldKeys=theoryFileBelts(file).map(theoryUIKey).sort(),newKeys=belts.map(theoryUIKey).sort();
      if(JSON.stringify(oldKeys)!==JSON.stringify(newKeys)&&!confirm('Cập nhật quyền xem tài liệu cho '+belts.length+' cấp đai: '+belts.join(', ')+'?'))return;
      const fields=document.getElementById('theoryEditFields'),dialog=document.getElementById('theoryEditDialog');
      fields.disabled=true;setBusy(true);
      try{
        await api('theory_edit',{fileId:file.id,title,belts});
        dialog.close();theoryEditingFile=null;theoryEditBelts=[];showToast('Đã cập nhật tài liệu.');await loadTheoryAdmin();
      }catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{fields.disabled=false;setBusy(false);}
    }

    function switchMainTab(tabId) {
      if(attendanceOwnsBusy&&tabId!=='attendance'){showToast('Hãy lưu điểm danh trước khi chuyển mục.','warning');return;}
      if(tabId!=='students'){selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();}
      if (!currentSession || isFamilyPortal() || (currentSession.role==='coach' && tabId!=='attendance') || !document.getElementById('tab-'+tabId)) return;
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`tab-${tabId}`)?.classList.remove('hidden');
      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        btn.className = active
          ? 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-vvnYellow text-vvnYellow'
          : 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-blue-100 hover:text-white';
      });
      document.querySelectorAll('.nav-tab-btn').forEach(b=>{b.classList.toggle('hidden',currentSession.role==='coach'&&b.dataset.tab!=='attendance');b.setAttribute('aria-current',b.dataset.tab===tabId?'page':'false');});
      document.getElementById('pageTitle').textContent=({dashboard:'Tổng quan',students:'Quản lý môn sinh',attendance:'Điểm danh',tuition:'Học phí',payroll:'HLV & chấm công',ledger:'Thu chi',settings:'Cấu hình hệ thống',theory:'Tài liệu lý thuyết'})[tabId];
      if (tabId === 'dashboard') renderDashboard();
      if (tabId === 'students') renderStudents();
      if (tabId === 'attendance') renderAttendanceTable();
      if (tabId === 'tuition') { renderTuitionTable(); if(!document.getElementById('tab-ledger'))renderLedger(); }
      if (tabId === 'payroll') renderCoachPayroll();
      if (tabId === 'ledger') renderLedger();
      if (tabId === 'settings') renderSettings();
      if (tabId === 'theory') loadTheoryAdmin();
      renderV8Panel(tabId);v7TagScrollTables();v7CloseMenu();
      if (window.lucide) lucide.createIcons();
    }

    function onGlobalMonthChange() {
      if(attendanceOwnsBusy){const picker=document.getElementById('globalMonthPicker');if(picker&&attendanceLockedMonth)picker.value=attendanceLockedMonth;return;}
      if (isFamilyPortal()) {
        renderStudentPortalCard();
        return;
      }
      const activePanel = Array.from(document.querySelectorAll('.tab-panel')).find(p => !p.classList.contains('hidden'));
      if (!activePanel) return;
      const tabId = activePanel.id.replace('tab-', '');
      switchMainTab(tabId);
    }

    // ==========================================
    // STUDENT PORTAL & SELF CHANGE PASSWORD
    // ==========================================
    function studentTransferNote(student,month){
      // Use the actual student's name (not the parent's login or student code).
      // Keep a bank-transfer-friendly uppercase, unaccented memo; preserve the existing month suffix.
      const name=normalizeVN(student?.name).toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
      const identifier=name||String(student?.name||student?.studentCode||'').trim().replace(/\s+/g,' ');
      return identifier+' HP '+formatMonthDisplay(month);
    }
    function renderStudentPortalCard() {
      const card = document.getElementById('studentPortalCard');
      if(!card||!isFamilyPortal())return;
      const s=getPortalStudent(),selector=document.getElementById('parentChildSelector'),picker=document.getElementById('parentChildPicker');
      if(selector)selector.classList.toggle('hidden',!allowed('parent')||appData.students.length<=1);
      if(picker&&allowed('parent')){
        picker.innerHTML=appData.students.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' · '+esc(x.studentCode)+'</option>').join('');
        picker.value=portalChildId;
      }
      if(!s){card.innerHTML='<div class="p-6 text-center text-slate-500">Chưa có môn sinh được liên kết. Vui lòng liên hệ Admin.</div>';return;}
      const m = getCurrentMonth();
      const mDisp = formatMonthDisplay(m);
      const f=feeInfo(s,m);const tInfo={...f.rec,amount:f.mustPay,exempt:f.isExempt,notEnrolled:f.notEnrolled};
      const fee = money(tInfo.amount);
      const b = appData.bankInfo || {};
      const transferNote = studentTransferNote(s,m);
      const showQr = b.showQr !== false && !!safeImage(b.qrImage) && !tInfo.paid && !tInfo.exempt;
      const stats={C:0,V:0,T:0,P:0,L:0}; Object.entries(appData.attendance[m]?.[s.id]||{}).forEach(([day,val])=>{if(day<=dateVN()&&(!s.enrollmentDate||day>=s.enrollmentDate)&&Object.hasOwn(stats,val))stats[val]++;});

      card.innerHTML = `
        <div class="bg-vvnBlue text-white p-5 flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-vvnYellow">${esc(s.name)}</h2>
            <p class="text-xs text-blue-200">${esc(s.studentCode || '')} • ${esc(s.clb)} • ${esc(s.belt)}</p>
            <p class="text-xs text-blue-100 mt-1">Ngày vào học: ${esc(displayEnrollmentDate(s))}</p>
            <p class="text-xs text-blue-100 mt-1">${esc(statusOn(s))}${(s.statusHistory||[]).find(e=>e.date>dateVN())?' · '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).status)+' từ '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).date.split('-').reverse().join('/')):''}</p>
          </div>
          <button type="button" onclick="openChangeStudentPwdModal()" ${rolePreview?'disabled title="Chỉ xem trước"':''} class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap">Đổi mật khẩu</button>
        </div>
        <div class="p-5 space-y-4">
          <div class="v7-portal-fee p-4 rounded-2xl border text-center ${tInfo.exempt||tInfo.notEnrolled?'v7-portal-fee-exempt':tInfo.paid ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
            <div class="text-xs font-bold uppercase ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">THÁNG ${mDisp}</div>
            <div class="text-xl font-extrabold mt-1 ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">${tInfo.notEnrolled?'CHƯA VÀO HỌC':tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}</div>
            <div class="text-sm font-bold text-slate-700 mt-1">${tInfo.notEnrolled?'Không phát sinh học phí trong tháng này':'Số tiền: '+formatVND(fee)}</div>
            ${tInfo.notEnrolled&&tInfo.paid?'<p class="text-xs text-amber-700 mt-1">Có khoản đã thu trước ngày vào học: '+formatVND(tInfo.amount===0?f.rec.amount:tInfo.amount)+'. Vui lòng liên hệ Admin để đối chiếu.</p>':''}
            ${tInfo.paid ? `<div class="text-xs font-semibold text-emerald-700 mt-1">Ngày thu: ${esc(displayTuitionPaidDate(tInfo))}</div>` : ''}
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700"><h3 class="font-bold mb-3">Điểm danh tháng ${mDisp}</h3><div class="grid grid-cols-2 gap-2 text-center"><div class="bg-emerald-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-emerald-600">${stats.C}</strong><p class="text-xs">Có mặt</p></div><div class="bg-rose-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-rose-600">${stats.V}</strong><p class="text-xs">Vắng</p></div><div class="bg-amber-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-amber-600">${stats.T}</strong><p class="text-xs">Đi trễ</p></div><div class="bg-blue-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-blue-600">${stats.P}</strong><p class="text-xs">Nghỉ có phép</p></div></div></div>
          ${tInfo.notEnrolled?'':!b.accountNo ? '<p class="text-sm text-slate-500">Thông tin thanh toán chưa được cấu hình. Liên hệ quản trị viên để được hướng dẫn thanh toán.</p>' : `<div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2.5 text-sm">
            <div class="flex justify-between"><span class="text-slate-500">Ngân hàng</span><strong>${esc(b.bankName || '---')}</strong></div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Số tài khoản</span>
              <div class="flex items-center gap-2"><strong class="text-vvnBlue dark:text-vvnYellow font-mono">${esc(b.accountNo || '---')}</strong><button type="button" onclick="copyText(appData.bankInfo.accountNo || '', 'số tài khoản')" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold">Sao chép</button></div>
            </div>
            <div class="flex justify-between"><span class="text-slate-500">Chủ tài khoản</span><strong>${esc(b.accountHolder || '---')}</strong></div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500 shrink-0">Nội dung CK</span>
              <div class="flex items-center gap-2 min-w-0"><strong class="text-emerald-700 dark:text-emerald-400 font-mono text-xs min-w-0 break-words">${esc(transferNote)}</strong><button type="button" onclick="copyStudentTransferNote()" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold shrink-0">Sao chép</button></div>
            </div>
            ${showQr ? `<div id="studentQrContainer" class="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col items-center">
              <div class="w-48 h-48 rounded-2xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
                <img src="${safeImage(b.qrImage)}" alt="QR thanh toán" class="w-full h-full" style="object-fit:${b.qrFit==='cover'?'cover':'contain'};transform:scale(${Math.min(200,Math.max(50,money(b.qrScale,100)))/100})" />
              </div>
              <p class="text-[11px] text-slate-500 mt-2">Quét mã QR bằng ứng dụng ngân hàng để thanh toán</p>
            </div>` : ''}
          </div>`}
        </div>
        <section class="px-5 pb-5">
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div class="flex items-center justify-between gap-2 mb-3"><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow">Tài liệu lý thuyết</h3><span class="text-xs font-bold text-slate-500">${esc(s.belt)}</span></div>
            <div id="theoryPortalList" class="space-y-2" aria-live="polite"></div>
          </div>
        </section>`;
      loadTheoryPortal(s,card.querySelector('#theoryPortalList'));
    }

    function openChangeStudentPwdModal() {
      if(rolePreview)return;
      document.getElementById('oldStuPwd').value = '';
      document.getElementById('newStuPwd').value = '';
      document.getElementById('confirmStuPwd').value = '';
      document.getElementById('studentPwdError')?.classList.add('hidden');
      document.getElementById('studentPwdModal')?.classList.remove('hidden');
    }

    function closeChangeStudentPwdModal() { if(currentSession?.mustChange){logout();return;}document.getElementById('studentPwdModal').classList.add('hidden'); }

    async function saveStudentOwnPassword(){
      if(rolePreview)return;
      const err=document.getElementById('studentPwdError'),oldPassword=document.getElementById('oldStuPwd').value,newPassword=document.getElementById('newStuPwd').value,confirm=document.getElementById('confirmStuPwd').value;
      if(!validPassword(newPassword)||newPassword!==confirm){err.textContent='Mật khẩu mới từ 8 ký tự và xác nhận phải khớp.';err.classList.remove('hidden');return;}
      const btn=document.querySelector('#studentPwdModal button[onclick="saveStudentOwnPassword()"]');btn.disabled=true;
      try{const result=await api('password',{oldPassword,newPassword});document.getElementById('studentPwdModal').classList.add('hidden');['oldStuPwd','newStuPwd','confirmStuPwd'].forEach(x=>document.getElementById(x).value='');showSession(result);showToast('Đã đổi mật khẩu.');}catch(e){err.textContent=e.message;err.classList.remove('hidden');}finally{btn.disabled=false;}
    }

    // ==========================================
    // DASHBOARD & CHARTS
    // ==========================================
    function renderDashboard() {
      const m = getCurrentMonth();
      const active = appData.students.filter(s => tuitionActiveInMonth(s,m));
      let paidCount = 0, paidAmt = 0, dueAmt = 0;
      const beltMap=Object.create(null), clbMap=Object.create(null);
      active.forEach(s=>beltMap[s.belt]=(beltMap[s.belt]||0)+1);
      appData.students.filter(s=>tuitionEnrolled(s,m)).forEach(s=>{
        const f=feeInfo(s,m);clbMap[s.clb] ||= {paid:0,due:0};
        if(f.rec.paid){paidCount++;paidAmt+=f.mustPay;clbMap[s.clb].paid+=f.mustPay;}
        else {dueAmt+=f.mustPay;clbMap[s.clb].due+=f.mustPay;}
      });
      const prior=priorEnrollmentPayments(m),priorAmt=prior.reduce((n,x)=>n+money(x.rec.amount),0);
      document.getElementById('dashSubtitle').textContent='Tháng '+formatMonthDisplay(m)+' · '+Object.keys(clbMap).length+' CLB / võ đường'+(prior.length?' · '+formatVND(priorAmt)+' đã thu trước tháng vào học (cần đối chiếu tại Học phí)':'');
      document.getElementById('dashboardClubs').innerHTML=Object.entries(clbMap).map(([clb,x])=>{const total=x.paid+x.due,pct=total?Math.round(x.paid/total*100):0;return `<div><div class="flex justify-between gap-2 text-sm mb-2"><strong>${esc(clb)}</strong><span class="text-slate-500">${formatVND(x.paid)} / ${formatVND(total)} · ${pct}%</span></div><div class="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${pct}%"></div></div></div>`;}).join('')||'<p class="text-slate-500">Chưa có dữ liệu.</p>';
      document.getElementById('kpiCards').innerHTML = `
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Tổng môn sinh</div><div class="text-2xl font-extrabold text-vvnBlue dark:text-vvnYellow mt-1">${appData.students.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đang học</div><div class="text-2xl font-extrabold text-emerald-600 mt-1">${active.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đã thu (${formatMonthDisplay(m)})</div><div class="text-xl font-extrabold text-vvnBlueLight dark:text-emerald-400 mt-1">${formatVND(paidAmt)}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Còn thiếu</div><div class="text-xl font-extrabold text-rose-600 mt-1">${formatVND(dueAmt)}</div></div>`;

      v7RenderDashboard();
      if(v8.enabled)renderV8Cash(m);
      if (window.Chart) {
        if (beltChartInstance) beltChartInstance.destroy();
        beltChartInstance = new Chart(document.getElementById('beltChart'), {
          type: 'doughnut',
          data: { labels: Object.keys(beltMap), datasets: [{ data: Object.values(beltMap), backgroundColor: ['#153d67','#357fbe','#f6c844','#149879','#7c67b9','#e27a58','#83b8e5'],borderWidth:2,borderColor:document.documentElement.classList.contains('dark')?'#152841':'#ffffff',hoverOffset:5 }] },
          options: { responsive:true,maintainAspectRatio:false,cutout:'67%',plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:12,color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f'}}}}
        });
        if (clbChartInstance) clbChartInstance.destroy();
        clbChartInstance = new Chart(document.getElementById('clbChart'), {
          type: 'bar',
          data: {
            labels: Object.keys(clbMap),
            datasets: [
              { label: 'Đã thu', data: Object.values(clbMap).map(x => x.paid), backgroundColor: '#159b79',borderRadius:6,maxBarThickness:38 },
              { label: 'Còn thiếu', data: Object.values(clbMap).map(x => x.due), backgroundColor: '#e47782',borderRadius:6,maxBarThickness:38 }
            ]
          },
          options: { responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{usePointStyle:true,color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f'}},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+formatVND(ctx.raw)}}},scales:{y:{beginAtZero:true,ticks:{callback:v=>Number(v).toLocaleString('vi-VN'),color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f'},grid:{color:document.documentElement.classList.contains('dark')?'#2b405b':'#e3eaf3'}},x:{ticks:{color:document.documentElement.classList.contains('dark')?'#cbd8ea':'#53677f',callback:function(v){const label=this.getLabelForValue(v);return label.length>22?label.slice(0,21)+'…':label;}},grid:{display:false}}}}
        });
      }
    }

    // ==========================================
    // STUDENTS VIEW MODE & FILTER
    // ==========================================
    function setStudentViewMode(mode) {
      studentViewMode = mode === 'grid' ? 'grid' : 'table';
      const tableWrap = document.getElementById('studentsTableWrap');
      const gridWrap = document.getElementById('studentsGridWrap');
      const btnTable = document.getElementById('btnViewTable');
      const btnGrid = document.getElementById('btnViewGrid');

      if (studentViewMode === 'grid') {
        tableWrap?.classList.add('hidden');
        gridWrap?.classList.remove('hidden');
        if (btnGrid) btnGrid.className = 'px-3 py-2 rounded-xl bg-vvnBlueLight text-white text-xs font-bold';
        if (btnTable) btnTable.className = 'px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold';
      } else {
        tableWrap?.classList.remove('hidden');
        gridWrap?.classList.add('hidden');
        if (btnTable) btnTable.className = 'px-3 py-2 rounded-xl bg-vvnBlueLight text-white text-xs font-bold';
        if (btnGrid) btnGrid.className = 'px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold';
      }
    }

    function populateStudentClubFilter() {
      const selClb = document.getElementById('stuClbFilter');
      if (selClb) {
        const prevClb = selClb.value || 'all';
        const clubs = Array.from(new Set(appData.students.map(s => (s.clb || '').trim()).filter(Boolean))).sort();
        selClb.innerHTML = `<option value="all">Tất cả CLB / Đơn vị</option>` +
          clubs.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        selClb.value = clubs.includes(prevClb) ? prevClb : 'all';
      }

      const selBelt = document.getElementById('stuBeltFilter');
      if (selBelt) {
        const prevBelt = selBelt.value || 'all';
        const belts = Array.from(new Set(appData.students.map(s => (s.belt || '').trim()).filter(Boolean))).sort();
        selBelt.innerHTML = `<option value="all">Tất cả cấp đai</option>` +
          belts.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
        selBelt.value = belts.includes(prevBelt) ? prevBelt : 'all';
      }
    }


    function statusBlocksStudentDeletion(st,today=dateVN()){
      return !!(st.statusHistory?.length&&(statusOn(st,today)!=='Nghỉ học'||st.statusHistory.some(e=>e.date>today)));
    }
    function studentDeletionBlockReason(st){
      const hasAttendance=Object.values(appData.attendance||{}).some(rows=>Object.values(rows[st.id]||{}).some(Boolean));
      const hasTuition=Object.values(appData.tuition||{}).some(rows=>Object.hasOwn(rows,st.id));
      if(hasAttendance||hasTuition)return 'Còn dữ liệu '+(hasAttendance&&hasTuition?'điểm danh và học phí':hasAttendance?'điểm danh':'học phí')+' ở một hoặc nhiều tháng. Nếu cần xóa, hãy sao lưu và Reset cá nhân > Toàn bộ thời gian, chọn Điểm danh và Học phí.';
      if(statusBlocksStudentDeletion(st))return 'Lịch sử trạng thái chưa kết thúc ở Nghỉ học hoặc còn lịch thay đổi trong tương lai. Hãy cập nhật Nghỉ học có hiệu lực trước.';
      return '';
    }
    function historyProtectedStudents(){
      const today=dateVN();
      const protectedIds=new Set(appData.students.filter(s=>statusBlocksStudentDeletion(s,today)).map(s=>s.id));
      for(const rows of Object.values(appData.attendance||{}))
        for(const [id,days] of Object.entries(rows||{}))
          if(Object.values(days||{}).some(Boolean))protectedIds.add(id);
      for(const rows of Object.values(appData.tuition||{}))
        for(const id of Object.keys(rows||{}))protectedIds.add(id);
      return protectedIds;
    }
    function studentSelectionCheckbox(st){
      if(!allowed('admin')||!safeId(st.id))return '';
      return `<input type="checkbox" class="w-4 h-4 cursor-pointer" style="accent-color:#0C2E52" data-student-select="${esc(st.id)}" aria-label="Chọn ${esc(st.name)} (${esc(st.studentCode)})" onchange="toggleStudentSelection(this.dataset.studentSelect,this.checked)" ${selectedStudentIds.has(st.id)?'checked':''}>`;
    }
    function setVisibleStudentSelection(list){
      visibleStudentIds=allowed('admin')?list.filter(s=>safeId(s.id)).map(s=>s.id):[];
      const visible=new Set(visibleStudentIds);
      for(const id of selectedStudentIds)if(!visible.has(id))selectedStudentIds.delete(id);
    }
    function updateStudentSelectionUI(){
      const isAdmin=allowed('admin'),count=isAdmin?selectedStudentIds.size:0;
      const toolbar=document.getElementById('studentSelectionToolbar');
      if(toolbar)toolbar.classList.toggle('hidden',!isAdmin);
      const head=document.getElementById('studentSelectionHeader');
      if(head)head.classList.toggle('hidden',!isAdmin);
      document.querySelectorAll('[data-select-visible-students]').forEach(el=>{
        el.checked=visibleStudentIds.length>0&&count===visibleStudentIds.length;
        el.indeterminate=count>0&&count<visibleStudentIds.length;
        el.disabled=!isAdmin||busy||!visibleStudentIds.length;
      });
      document.querySelectorAll('[data-student-select]').forEach(el=>{el.checked=selectedStudentIds.has(el.dataset.studentSelect);el.disabled=!isAdmin||busy;});
      document.querySelectorAll('[data-student-selection-row]').forEach(el=>{el.classList.toggle('bg-blue-50',selectedStudentIds.has(el.dataset.studentSelectionRow));el.classList.toggle('dark:bg-blue-900/40',selectedStudentIds.has(el.dataset.studentSelectionRow));});
      const countEl=document.getElementById('selectedStudentCount');if(countEl)countEl.textContent='Đã chọn: '+count+' môn sinh';
      const deleteBtn=document.getElementById('deleteSelectedStudentsBtn');if(deleteBtn){deleteBtn.disabled=!isAdmin||busy||count===0;deleteBtn.textContent=(v8.enabled?'Chuyển vào thùng rác (':'Xóa đã chọn (')+count+')';}
      const clearBtn=document.getElementById('clearStudentSelectionBtn');if(clearBtn)clearBtn.disabled=!isAdmin||busy||count===0;
    }
    function toggleStudentSelection(id,checked){
      if(!allowed('admin')||busy||!visibleStudentIds.includes(id))return;
      if(checked)selectedStudentIds.add(id);else selectedStudentIds.delete(id);
      updateStudentSelectionUI();
    }
    function toggleAllVisibleStudents(checked){
      if(!allowed('admin')||busy)return;
      selectedStudentIds.clear();
      if(checked)for(const id of visibleStudentIds)selectedStudentIds.add(id);
      updateStudentSelectionUI();
    }
    function clearStudentSelection(){
      if(busy)return;
      selectedStudentIds.clear();updateStudentSelectionUI();
    }
    function configureStudentSelectionUI(){
      const wrap=document.getElementById('studentsTableWrap');if(!wrap)return;
      const headRow=wrap.querySelector('thead tr');
      if(headRow&&!document.getElementById('studentSelectionHeader')){
        const th=document.createElement('th');th.id='studentSelectionHeader';
        th.className='px-3 py-3.5 text-center w-12 hidden';th.scope='col';
        th.innerHTML='<input type="checkbox" data-select-visible-students aria-label="Chọn tất cả môn sinh đang hiển thị" class="w-4 h-4 cursor-pointer" style="accent-color:#F5C518" onchange="toggleAllVisibleStudents(this.checked)">';
        headRow.prepend(th);
      }
      if(!document.getElementById('studentSelectionToolbar')){
        const bar=document.createElement('div');bar.id='studentSelectionToolbar';
        bar.className='hidden bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3';
        bar.innerHTML=`<div class="flex items-center flex-wrap gap-3"><label class="flex items-center gap-2 text-xs font-bold cursor-pointer"><input type="checkbox" data-select-visible-students aria-label="Chọn tất cả môn sinh đang hiển thị" class="w-4 h-4" style="accent-color:#0C2E52" onchange="toggleAllVisibleStudents(this.checked)"> Chọn tất cả đang hiển thị</label><span id="selectedStudentCount" class="text-sm font-extrabold text-vvnBlue dark:text-vvnYellow" aria-live="polite">Đã chọn: 0 môn sinh</span></div><div class="flex items-center gap-2"><button type="button" id="clearStudentSelectionBtn" onclick="clearStudentSelection()" disabled class="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-100">Bỏ chọn</button><button type="button" id="deleteSelectedStudentsBtn" onclick="permanentlyDeleteSelectedStudents()" disabled class="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm">Xóa đã chọn (0)</button></div>`;
        wrap.before(bar);
      }
      updateStudentSelectionUI();
    }
    // One request and one transaction for the selected eligible profiles.
    async function permanentlyDeleteSelectedStudents(){
      if(!guard('admin')||busy)return;
      const visible=new Set(visibleStudentIds);
      const selected=appData.students.filter(s=>selectedStudentIds.has(s.id)&&visible.has(s.id)&&safeId(s.id));
      if(!selected.length)return showToast('Hãy chọn môn sinh cần xóa.','warning');
      const protectedIds=v8.enabled?new Set():historyProtectedStudents();
      const eligible=selected.filter(s=>!protectedIds.has(s.id));
      const skipped=selected.length-eligible.length;
      if(!eligible.length)return showToast('Chưa có môn sinh đủ điều kiện xóa. '+studentDeletionBlockReason(selected[0]),'warning');
      const names=eligible.slice(0,5).map(s=>s.name+' ('+s.studentCode+')').join('\n');
      const more=eligible.length>5?'\n… và '+(eligible.length-5)+' môn sinh khác.':'';
      const note=skipped?'\n\nGiữ lại '+skipped+' môn sinh chưa đủ điều kiện (còn điểm danh, học phí hoặc lịch trạng thái chưa kết thúc).':'';
      if(v8.enabled?!confirm('Chuyển '+eligible.length+' môn sinh vào thùng rác? Hồ sơ, điểm danh và học phí sẽ tạm không xuất hiện trong báo cáo; tài khoản bị khóa. Có thể khôi phục hồ sơ và dữ liệu sau. Dữ liệu tháng đã khóa sẽ không được chuyển.\n\n'+names+more):!confirm('XÓA VĨNH VIỄN '+eligible.length+' môn sinh?\n\n'+names+more+note+'\n\nHồ sơ và lịch sử trạng thái của các môn sinh này sẽ bị xóa. Tài khoản liên quan sẽ bị khóa. Không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      updateStudentSelectionUI();
      try{
        const result=await api('students_delete',{studentIds:eligible.map(s=>s.id),revision,...(v8.enabled?{confirmed:true}:{})});
        acceptSnapshot(result);
        selectedStudentIds.clear();
        renderStudents();
        showToast('Đã xóa '+result.deletedCount+' môn sinh.'+(skipped?' Giữ lại '+skipped+' môn sinh có lịch sử.':''));
      }catch(e){
        if(e.status===401)clearLocalSession();
        else if(e.status===409){try{acceptSnapshot(await api('me'));renderStudents();}catch{}}
        showToast(e.message+' Chưa xác nhận được việc xóa hàng loạt.','error');
      }finally{setBusy(false);updateStudentSelectionUI();}
    }
    // Rewrite only the initial static labels, never imported student names or records.
    function normalizeStudentTerminology(){
      const rename=s=>String(s).replace(/học sinh/gi,m=>m===m.toUpperCase()?'MÔN SINH':m==='Học Sinh'?'Môn Sinh':m[0]===m[0].toUpperCase()?'Môn sinh':'môn sinh');
      document.title=rename(document.title);
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      let node;
      while((node=walker.nextNode()))if(!node.parentElement?.closest('script,style,textarea'))node.nodeValue=rename(node.nodeValue);
      document.querySelectorAll('[title],[placeholder],[aria-label],button[value],input[type=submit][value]').forEach(el=>{
        for(const a of ['title','placeholder','aria-label', 'value'])if(el.hasAttribute(a)&&(a!=='value'||el.matches('button[value],input[type=submit]')))el.setAttribute(a,rename(el.getAttribute(a)));
      });
    }

    function renderStudents() {
      populateStudentClubFilter();
      refreshStudentResetPicker();
      const q = normalizeVN(document.getElementById('searchStudentInput')?.value || '');
      const beltFilter = document.getElementById('stuBeltFilter')?.value || 'all';
      const clbFilter = document.getElementById('stuClbFilter')?.value || 'all';
      const statusFilter = document.getElementById('stuStatusFilter')?.value || 'all';
      const list = appData.students.filter(s => {
        if (beltFilter !== 'all' && (s.belt || '').trim() !== beltFilter) return false;
        if (clbFilter !== 'all' && (s.clb || '').trim() !== clbFilter) return false;
        if (statusFilter !== 'all' && statusOn(s) !== statusFilter) return false;
        if (!q) return true;
        return normalizeVN(`${esc(s.name)} ${esc(s.studentCode)} ${esc(s.phone)} ${esc(s.personalPhone || '')} ${esc(s.address || '')} ${esc(s.clb)} ${esc(s.belt)}`).includes(q);
      });

      setVisibleStudentSelection(list);
      document.getElementById('studentsTableBody').innerHTML = list.map((s, idx) => {
        const discountText = Number(s.discount || 0) > 0 ? `Giảm ${formatVND(s.discount)}` : 'Không giảm';
        return `<tr data-student-selection-row="${esc(s.id)}" class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30 transition-colors">
          ${allowed('admin')?`<td class="px-3 py-3.5 text-center">${studentSelectionCheckbox(s)}</td>`:''}
          <td class="px-4 py-3.5 text-xs font-bold text-slate-500 text-center">${idx + 1}</td>
          <td class="px-4 py-3.5">
            <div class="font-bold text-slate-800 dark:text-vvnYellow">${esc(s.name)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">NS: ${esc(s.dob || s.birthYear || '---')} • Mã: ${esc(s.studentCode || '---')}</div>
            ${enrollmentDateMarkup(s)}
          </td>
          <td class="px-4 py-3.5 text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">

            <div><span class="text-slate-400">PH:</span> <strong class="text-slate-800 dark:text-slate-100">${esc(s.phone || '---')}</strong></div>${s.personalPhone? `<div><span class="text-slate-400">CN:</span> ${esc(s.personalPhone)}</div>`: ''}${getZaloUrl(s.zaloPhone)? `<a href="${esc(getZaloUrl(s.zaloPhone))}" target="_blank" rel="noopener noreferrer" class="text-sky-700 font-bold">Mở Zalo</a>`: ''}
            <div class="flex items-center gap-1 text-slate-500">
              <i data-lucide="map-pin" class="w-3 h-3 shrink-0 text-slate-400"></i>
              <span class="truncate max-w-[200px]">Địa chỉ: <em>${esc(s.address || 'Chưa cập nhật')}</em></span>
            </div>
          </td>
          <td class="px-4 py-3.5 text-xs space-y-1">
            <div class="font-bold text-slate-800 dark:text-slate-100">${esc(s.clb)}</div>
            <span class="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200 border border-blue-200 dark:border-blue-700 font-bold text-[10px]">${esc(s.belt)}</span>
            <div class="text-[10px] text-slate-400 leading-tight">
              <div>Khóa thi: ${esc(s.examBatch || '---')}</div>
              <div>Ngày cấp: ${esc(s.beltDate || '---')}</div>
            </div>
          </td>
          <td class="px-4 py-3.5 text-right whitespace-nowrap">
            <div class="font-extrabold text-vvnBlue dark:text-vvnYellow">${formatVND(s.baseFee)}</div>
            <div class="text-[10px] font-bold ${Number(s.discount || 0) > 0 ? 'text-emerald-600' : 'text-amber-600'}">${discountText}</div>
          </td>
          <td class="px-4 py-3.5 text-center">
            <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold ${statusColor(s)}">${esc(statusOn(s))}</span>${statusNote(s)}
          </td>
          <td class="px-4 py-3.5 text-center whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              <button type="button" onclick="openStudentModal('${s.id}')" title="Chỉnh sửa" class="p-2 rounded-lg bg-slate-100 hover:bg-blue-100 dark:bg-slate-700 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-200 hover:text-vvnBlue transition">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="deleteStudent('${s.id}')" title="Tạm nghỉ / Học lại / Nghỉ học" class="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-900/30 text-rose-600 transition">
                <i data-lucide="user-minus" class="w-3.5 h-3.5"></i>
              </button>
              ${allowed('admin') ? `<button type="button" onclick="openStudentUpdateDialog('individual','${s.id}')" title="Reset cá nhân" aria-label="Reset cá nhân" class="p-2 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200"><i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i></button>` : ''}
              ${allowed('admin') ? `<button type="button" onclick="permanentlyDeleteStudent('${s.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 dark:hover:bg-red-900/70 text-red-700 dark:text-red-300 transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>` : ''}
            </div>
          </td>
        </tr>`;
      }).join('') || `<tr><td colspan="${allowed('admin')?8:7}" class="p-8 text-center text-slate-500">Không tìm thấy môn sinh nào phù hợp.</td></tr>`;

      document.getElementById('studentCount').textContent= list.length+' / '+appData.students.length+' môn sinh';
      document.getElementById('studentsGridWrap').innerHTML=list.map(st=>`<article data-student-selection-row="${esc(st.id)}" class="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3"><div class="flex items-center gap-3">${studentSelectionCheckbox(st)}<div><strong>${esc(st.name)}</strong><p class="text-xs text-slate-500">${esc(st.studentCode)} · ${esc(st.belt)}</p></div></div><p class="text-sm">${esc(st.clb)} • ${formatVND(st.baseFee)}</p>${enrollmentDateMarkup(st)}<div class="flex justify-between items-center"><span class="text-sm text-slate-500">${esc(statusOn(st))}${statusNote(st)}</span><div class="flex items-center gap-2"><button class="px-3 py-2 rounded-lg bg-blue-100 text-blue-800 text-xs font-bold" onclick="openStudentModal('${st.id}')">Chỉnh sửa</button><button type="button" class="p-2 rounded-lg bg-rose-50 text-rose-600" onclick="deleteStudent('${st.id}')" title="Tạm nghỉ / Học lại"><i data-lucide="user-minus" class="w-4 h-4"></i></button>${allowed('admin')?`<button type="button" class="p-2 rounded-lg bg-amber-100 text-amber-800" onclick="openStudentUpdateDialog('individual','${st.id}')" title="Reset cá nhân" aria-label="Reset cá nhân"><i data-lucide="rotate-ccw" class="w-4 h-4"></i></button>`:''}${allowed('admin')?`<button type="button" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 text-red-700 dark:text-red-300" onclick="permanentlyDeleteStudent('${st.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`:''}</div></div></article>`).join('');
      setStudentViewMode(studentViewMode);
      updateStudentSelectionUI();
      if (window.lucide) lucide.createIcons();
    }

    // Read ordinary .xlsx files in the browser, without external CDN scripts.
    // Limit ZIP records and decompressed XML, and never evaluate cell formulas.
    async function readStudentXlsx(file,requiredSheet='',optionalSheet=false) {
      const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer);
      const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
      const decoder=new TextDecoder('utf-8',{fatal:true});
      const invalid=()=>{throw Error('File Excel không hợp lệ hoặc không được hỗ trợ. Hãy lưu lại dạng .xlsx.');};
      let end=-1;
      for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){
        if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){end=p;break;}
      }
      if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))invalid();
      const count=u16(end+10),start=u32(end+16),size=u32(end+12);
      if(count>512||start+size>end)invalid();
      const entries=new Map();let p=start,total=0;
      for(let i=0;i<count;i++){
        if(p+46>start+size||u32(p)!==0x02014b50)invalid();
        const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),length=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),offset=u32(p+42);
        if(p+46+nl+xl+cl>start+size||flags&1||length>24*1024*1024||(total+=length)>48*1024*1024)invalid();
        const name=decoder.decode(bytes.subarray(p+46,p+46+nl));if(entries.has(name))invalid();
        entries.set(name,{method,compressed,length,offset});p+=46+nl+xl+cl;
      }
      async function xml(path,optional=false){
        const e=entries.get(path);if(!e){if(optional)return null;invalid();}
        const {method,compressed,length,offset}=e;
        if(offset+30>start||u32(offset)!==0x04034b50)invalid();
        const pos=offset+30+u16(offset+26)+u16(offset+28);
        if(pos+compressed>start||![0,8].includes(method))invalid();
        let data=bytes.subarray(pos,pos+compressed);
        if(method===8){
          if(typeof DecompressionStream!=='function')throw Error('Trình duyệt chưa hỗ trợ Excel. Hãy dùng Safari/Chrome mới hoặc nhập CSV.');
          let stream;try{stream=new DecompressionStream('deflate-raw');}catch{throw Error('Trình duyệt chưa hỗ trợ Excel. Hãy dùng Safari/Chrome mới hoặc nhập CSV.');}
          const reader=new Blob([data]).stream().pipeThrough(stream).getReader();
          const result=new Uint8Array(length);let n=0;
          try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>length){await reader.cancel();invalid();}result.set(value,n);n+=value.length;}} finally{reader.releaseLock();}
          if(n!==length)invalid();data=result;
        }else if(data.length!==length)invalid();
        const content=decoder.decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(content))invalid();
        const doc=new DOMParser().parseFromString(content,'application/xml');
        if(doc.getElementsByTagName('parsererror').length)invalid();
        return doc;
      }
      const all=(root,tag)=>Array.from(root.getElementsByTagNameNS('*',tag));
      const wb=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');
      const sheets=all(wb,'sheet'),chosen=requiredSheet?sheets.find(s=>normalizeVN(s.getAttribute('name'))===normalizeVN(requiredSheet)):(sheets.find(s=>normalizeVN(s.getAttribute('name'))==='mon sinh')||sheets[0]);
      if(!chosen){if(requiredSheet&&optionalSheet)return null;if(requiredSheet)throw Error('Thiếu sheet '+requiredSheet+'. Hãy dùng đúng file mẫu tổng hợp.');invalid();}
      const relId=chosen.getAttribute('r:id')||chosen.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
      const rel=all(rels,'Relationship').find(r=>r.getAttribute('Id')===relId&&r.getAttribute('Type')?.endsWith('/worksheet')&&r.getAttribute('TargetMode')!=='External');
      if(!rel)invalid();
      function pathFor(target){const path=target.startsWith('/')?target.slice(1):'xl/'+target; if(!/^xl\/[A-Za-z0-9_./-]+\.xml$/.test(path)||path.split('/').includes('..'))invalid();return path;}
      const stringsRel=all(rels,'Relationship').find(r=>r.getAttribute('Type')?.endsWith('/sharedStrings')&&r.getAttribute('TargetMode')!=='External');
      const stringsDoc=await xml(stringsRel?pathFor(stringsRel.getAttribute('Target')):'xl/sharedStrings.xml',true);
      const stringText=el=>all(el,'t').filter(t=>t.parentNode?.localName!=='rPh').map(t=>t.textContent.replace(/_x([0-9a-fA-F]{4})_/g,(_,h)=>String.fromCharCode(parseInt(h,16)))).join('');
      const strings=stringsDoc?all(stringsDoc,'si').map(stringText):[];
      const sheet=await xml(pathFor(rel.getAttribute('Target'))),date1904=['1','true'].includes(all(wb,'workbookPr')[0]?.getAttribute('date1904'));
      const rows=[];let last=0;
      for(const row of all(sheet,'row')){
        const rowNo=Number(row.getAttribute('r')||last+1);if(!Number.isInteger(rowNo)||rowNo<=last||rowNo>10001)throw Error('Chỉ hỗ trợ tối đa 10.000 dòng dữ liệu.');last=rowNo;
        const cells=[];let next=0;
        for(const c of all(row,'c')){
          const addr=c.getAttribute('r'),match=addr?.match(/^([A-Z]+)(\d+)$/);
          if(addr&&!match)invalid();
          const col=match?[...match[1]].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0)-1:next;
          if(col<next||col>255)invalid();next=col+1;
          const type=c.getAttribute('t'),v=all(c,'v')[0]?.textContent??'';
          let value='';
          if(all(c,'f').length||type==='e')value={bad:true};
          else if(type==='s'){if(!/^\d+$/.test(v)||+v>=strings.length)invalid();value=strings[+v];}
          else if(type==='inlineStr')value=stringText(c);
          else if(type==='str'||type==='d')value=v;
          else if(type==='b')value={bad:true};
          else if(v!==''){value=Number(v);if(!Number.isFinite(value))value={bad:true};}
          cells[col]=value;
        }
        if(cells.some(v=>v!==''&&v!=null))rows.push({rowNo,cells});
      }
      return {rows,date1904};
    }

    const STUDENT_HEADERS=['Mã số','Họ tên','Ngày sinh','Địa chỉ liên hệ','SĐT Phụ huynh','SĐT Cá nhân','Đơn vị','Cấp đai','Khóa thi','Ngày cấp','Trạng thái','Học phí gốc','Miễn giảm','Giới tính','Zalo','Ngày vào học'];
    function studentImportKey(value){
      return normalizeVN(value).replace(/[^a-z0-9]/g,'');
    }
    function studentImportDate(value,yearOnly=false,date1904=false){
      if(value==null||value==='')return '';
      let s=String(value).trim(),y,m,d;
      if(yearOnly&&/^(19|20)\d{2}$/.test(s)){
        if(+s>+dateVN().slice(0,4))throw Error('năm sinh không hợp lệ');
        return s;
      }
      if(typeof value==='number'){
        if(!Number.isInteger(value)||value<0||value>100000||(!date1904&&value<=60))throw Error('ngày Excel không hợp lệ');
        const t=new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:30)+value*86400000);
        s=t.toISOString().slice(0,10);
      }
      let match=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T00:00:00(?:\.000)?Z?)?$/);
      if(match){[,y,m,d]=match;}
      else if((match=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/))){[,d,m,y]=match;if(y.length===2)y=String(+y<30?2000+ +y:1900+ +y);}
      else throw Error('ngày không đúng định dạng (dd/mm/yyyy)');
      s=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');
      const t=new Date(s+'T00:00:00Z');
      if(!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(s)||isNaN(+t)||t.toISOString().slice(0,10)!==s||s>dateVN())throw Error('ngày không hợp lệ hoặc ở tương lai');
      return s;
    }
    function prepareStudentImport(rows,date1904=false,existing=appData.students){
      if(rows.length>10001)throw Error('Chỉ hỗ trợ tối đa 10.000 dòng dữ liệu.');
      if(!rows.length||rows[0].rowNo!==1)throw Error('Tiêu đề phải ở dòng 1 trong sheet Môn sinh.');
      const aliases=[
        ['maso','mahs','mamonsinh'],['hoten'],['ngaysinh','namsinh'],['diachilienhe','diachi'],
        ['sdtphuhuynh','sdt','sdtlienhe'],['sdtcanhan','sdtmonsinh'],['donvi','clb'],['capdai'],['khoathi'],['ngaycap','ngaycapdai'],['trangthai'],['hocphigoc','hocphi'],['miengiam'],['gioitinh'],['zalo','sdtzalo','sdtzalolinkzalo'],['ngayvaohoc','ngaynhaphoc','ngaybatdauhoc','ngaythamgia']
      ];
      const header=rows[0].cells.map(studentImportKey),cols=aliases.map(a=>header.findIndex(h=>a.includes(h)));
      if(cols[0]<0||cols[1]<0)throw Error('Thiếu cột Mã số hoặc Họ tên. Hãy dùng file mẫu.');
      for(const a of aliases)if(header.filter(h=>a.includes(h)).length>1)throw Error('Có cột tiêu đề trùng nhau. Hãy dùng file mẫu.');
      const codes=new Set(existing.map(s=>normalizeVN(s.studentCode))),added=[],errors=[];
      const clean=(v,max,label)=>{
        if(v&&typeof v==='object')throw Error(label+' không được chứa công thức hoặc lỗi Excel');
        let s=String(v??'').trim();if(s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw Error(label+' không hợp lệ');
        return s;
      };
      const fee=(v,fallback,label)=>{
        let s=clean(v,25,label);if(!s)return fallback;
        if(/^\d{1,3}([., ]\d{3})+$/.test(s))s=s.replace(/[., ]/g,'');
        if(!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s>1e9)throw Error(label+' phải là số tiền nguyên không âm');
        return +s;
      };
      for(const {rowNo,cells} of rows.slice(1)){
        if(!cells.some(x=>x!==''&&x!=null))continue;
        try{
          const v=i=>cols[i]<0?'':cells[cols[i]]??'';
          const read=(i,max)=>clean(v(i),max,STUDENT_HEADERS[i]);
          const studentCode=read(0,80),name=read(1,160),key=normalizeVN(studentCode);
          if(!/^[A-Za-z0-9@._+-]{1,80}$/.test(studentCode)||!name)throw Error('thiếu hoặc sai Mã số / Họ tên');
          if(codes.has(key))throw Error('trùng mã môn sinh');
          const birth=studentImportDate(v(2),true,date1904),beltDate=studentImportDate(v(9),false,date1904),enrollmentDate=studentImportDate(v(15),false,date1904);
          const baseFee=fee(v(11),300000,'Học phí gốc'),discount=fee(v(12),0,'Miễn giảm');
          if(discount>baseFee)throw Error('miễn giảm vượt học phí gốc');
          const rawStatus=read(10,30),status=rawStatus?['Đang học','Nghỉ học'].find(s=>normalizeVN(s)===normalizeVN(rawStatus)):'Đang học';
          if(!status)throw Error('trạng thái phải là Đang học hoặc Nghỉ học');
          const phone=read(4,30),personalPhone=read(5,30),zaloPhone=read(14,200);
          const st={id:crypto.randomUUID(),studentCode,name,dob:birth.length===4?'':birth,birthYear:birth.length===4?birth:'',address:read(3,500),phone,personalPhone,clb:read(6,150)||'Chưa phân CLB',belt:read(7,80)||'Lam đai',examBatch:read(8,120),beltDate,status,baseFee,discount,gender:read(13,30),zaloPhone,enrollmentDate};
          if(existing.length+added.length>=10000)throw Error('vượt giới hạn 10.000 môn sinh');
          codes.add(key);added.push(st);
        }catch(err){errors.push('Dòng '+rowNo+': '+err.message);}
      }
      return {added,errors};
    }

    // Embed the actual, validated OOXML workbook for reliable downloads.
    // No HTTP request: a Vercel rewrite or missing static file cannot return HTML as .xlsx.
    const STUDENT_SAMPLE_XLSX_BASE64 =
      'UEsDBBQAAAAIAMhxnl1Gx01IlQAAAM0AAAAQAAAAZG9jUHJvcHMvYXBwLnhtbE3PTQvCMAwG4L9SdreZih6kDkQ9ip68zy51hbYp'
      + 'bYT67+0EP255ecgboi6JIia2mEXxLuRtMzLHDUDWI/o+y8qhiqHke64x3YGMsRoPpB8eA8OibdeAhTEMOMzit7Dp1C5GZ3XPlkJ3'
      + 'sjpRJsPiWDQ6sScfq9wcChDneiU+ixNLOZcrBf+LU8sVU57mym/8ZAW/B7oXUEsDBBQAAAAIAMhxnl1Jpcgr7gAAACsCAAARAAAA'
      + 'ZG9jUHJvcHMvY29yZS54bWzNkstqwzAQRX+laG+PH8UL4WjT0lUChQZauhPSJBG1HkhT7Px9LTdxKO0HFLTRzNWZM6BeBa58xOfo'
      + 'A0YymO4mO7jEVdiwE1HgAEmd0MpUzgk3Nw8+WknzNR4hSPUhjwhNVXVgkaSWJCEDi7ASmei14iqiJB8veK1WfPiMwwLTCnBAi44S'
      + '1GUNTOSJ4TwNPdwAGUYYbfouoF6JS/VP7NIBdklOyaypcRzLsV1y8w41vO22L8u6hXGJpFM4v0qG0znghl0nv7YPj/snJpqq6Yq6'
      + 'KdpqX9/zfLr37PrD7yZsvTYH84+Nr4Kih1//QnwBUEsDBBQAAAAIAMhxnl3kJyftBgMAAOINAAATAAAAeGwvdGhlbWUvdGhlbWUx'
      + 'LnhtbLVX2VLjMBD8FZXfF/k+UgSKI1ke2KMWfkCx5WOR7ZSlEPj7lRUfsh1lAyShCiype7qtGY3C5fVbTsArrmhWFnPNuNA1gIuw'
      + 'jLIimWsbFn/zteurSzRjKc4xKFCO59pditj3388a4NyCztBcSxlbzyCkIUchelGuccHX4rLKEePDKoFRhbY8Zk6gqesuzFFWaF3c'
      + 'BeG/CkbriZBUT+EesXotejHqP/Sd3pEKvCIy13jQqNw+4zemAYIo4wtzTRcfDcCrS9ixCFOQJeJSfFpiw4heTEGsklXH1Bembxu9'
      + 'grlTmAIXfv3TRxQIFIb8dY0J2HBc3TdbsITaPe6JHniGNSJICtZUIXBvTXtIsHqCPX3RZbC4d4YEuyc4E8KNbt4G1pDg9AR3QrAX'
      + 'N565GBIEKiVZ8TKFu57vuy28w8QlediLD1xX9+5bfA+DUqntAhRsUHi/4jgLsai7HP0tqyUHiCwjlhWAva9xjEKOe8DkFbMsROAn'
      + '3mAhhGYYSYg7RLJVlYHHLElZAwjpQQAcieZZcQIHB7Q71V4IypsitihnyqMZZ4Q8sXeCH6nwSEuSRUs+KQaC1aVknfLHVnAATCrU'
      + 'P9MmVELBuqS8FDVlLNFJsoLt5lyvPf18rzb5jzJqit/Q+wWKWL+gO1K/6BTEKKGyB0dEONKHZyl89HJjH9aRPgz9I0Z848NGgoNG'
      + 'oJQefpwAqm8Lx27aLg0RwVGdsCbAIK0nSXFgq97I/OrWHpFimqIIt3F1lRNVsRn6CZMsWfH8/U6CQGHEPGzk00mG03ZAiuEIbGt9'
      + 'r327TzWLdUXZPaLpDieWunu2kGQCXuXnlzHrnTmfDBzvIY5jHDLFTD/ka02UvctfRdeDcsNw9ZRGW7Aim+oP4kXheAbfcxBllLUJ'
      + '4IOqL5/p94x+HpF1ippOPji0O7x47jQls8LO2Drct1OrZHmS6+r/rFHXUrVbT30Sz3A/BtK9JPWPQNE/1D3VObaTfejalH3I9pSN'
      + '1lLYs87UaF2V4Bkb6rhkofR1TIxG/0i1M1f/AFBLAwQUAAAACADIcZ5dCWuaqjAyAADhYAIAGAAAAHhsL3dvcmtzaGVldHMvc2hl'
      + 'ZXQxLnhtbL3dXW9dR3bm8a9CqIG+CiLt835atoGw3qt3VxXSmQwwd2ybtoSWRIWi2/F8+iEpnkrv3Wv9vXdfzE0i68daWtJ6JCQP'
      + 'JPKbX+7u//rl3e3tw9V/f/zw6cu3r949PHz+w+vXX75/d/vx5su/3n2+/fQoP97df7x5ePzP+59ef/l8f3vzw/Ojjx9eb968Obz+'
      + 'ePP+06vvvnn+vnb/3Td3Pz98eP/ptt1fffn548eb+1+vbz/c/fLtq+HV5Tv+/f1P7x6evuP1d998vvnp9s+3D//rc7t//K/XfcoP'
      + '7z/efvry/u7T1f3tj9+++rfhD2375vnF84f85/vbX7783bevvry7+yXcv/9hfPyhvzz/YE8/u7/c3f31idMP37568+rpR/t0e/Xr'
      + 'nz9/eP/841893H0eb398MLcfPjz+GJtXVzffP7z/2217/LBvX/3l7uHh7uOTP27+cPPw+F0/3t/939tPz1vcfrh9/NjH/b4+eRnx'
      + '9JP8r5eNX/Wf0NMKf//ty+b++Vf28VfqLzdfbs3dh//9/oeHd9++Or26+uH2x5ufPzz8+90v8fblV2v/NO/7uw9fnv/n1S9fP3bY'
      + 'vbr6/ucvj4u+PH7a4OHXD4/Lbt+8uvr4/tPzd328+e+XX/C/e7s5/fbbzcvbzezt4zq/+Xb78nY7e7s9/Pbb3cvb3fzHPf/22/3L'
      + '2/387YKf7+Hl7WH2dvfmt98eX94e5z/u8bffnl7enuY3Gn777fnl7fmfuNHw5hKON//M6x6tebaW/JyHS7iGfyZdwyVewzxfi15f'
      + 'AjbME7ZZsvklYsM/ZGzJj30J2fCcstdff1M//4lgbx5uvvvm/u6Xq/vnp0+/87c9ev3PgseZz9//+EM/feC/ff2Ox8Uf8f2npz9+'
      + '//xw/6jvH+c+fPen3/9uszm+vfry+98dT6fz229ePzz+qE/2+vuXCddfJ5yUCfH55f7t1cPjqO3u7SdhhOER5aenLXZvf7368v7T'
      + 'O+G95fePr4+bt897bN/eXH3/7vmbw9urD+9fdrp6/q6j+PNzPPzPX6f/x1V7mnF+c3579e7nX8U1/cJJ5umn+/gr9und0zcO4i9Z'
      + 'WPZT3g3Hx5/d315+7sKcyHPM08vd/u3nq6eJj79674UZiWf88emnsXv6lX94Jz3PS6///WUZYcgfech/3D+/Hd5++ulxi6+/vtIu'
      + '47Iwf3/1+WnI9vF3xk8vvzO+F6b9iaf96f1z6p4u9NPzNx9/kT4KYwqPCc9vz+e377/+HnucJ6Wvfp1yVqb8n5sPd8KrtvQ4f/v6'
      + 'jbuvv5Wefo2m014//snU/3jafP3jaTj85h9Pm6/fMTz/+E//x+L//Lmjk9HJ6uR08joFnaJOSaf8Qpt/pD/qr8YX2v4j/Umnog+s'
      + 'OjVxw8mBt4sPvNUPrJPRyerkdPI6BZ2iTkmnvNUPrL8at/qBdSr6wKpTEzecHHi3+MA7/cA6GZ2sTk4nr1PQKeqUdMo7/cD6q3Gn'
      + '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'
      + 'eG1sUEsFBgAAAAAKAAoAhAIAANxFAAAAAA==';
    function downloadStudentSampleCSV() {
      if(!guard('admin'))return;
      let url,anchor;
      try {
        const raw=atob(STUDENT_SAMPLE_XLSX_BASE64);
        const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
        if(bytes.length!==18550||bytes[0]!==0x50||bytes[1]!==0x4b||bytes[2]!==0x03||bytes[3]!==0x04)throw Error('File mẫu Excel không hợp lệ.');
        const blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
        url=URL.createObjectURL(blob);
        anchor=document.createElement('a');
        anchor.href=url;
        anchor.download='mau-nhap-mon-sinh-vovinam.xlsx';
        anchor.style.display='none';
        document.body.appendChild(anchor);
        anchor.click();
        showToast('Đã tạo file mẫu Excel. Kiểm tra thư mục Tải về.');
      }catch(err){
        showToast('Không tải được file mẫu: '+err.message,'error');
      }finally{
        if(anchor)anchor.remove();
        if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);
      }
    }

    async function importStudentsCSV(e) {
      if(!guard('admin'))return;
      const file=e.target.files?.[0];if(!file)return;
      try{
        const maxSize=/\.xlsx$/i.test(file.name)?25*1024*1024:2*1024*1024;
        if(file.size>maxSize)throw Error('File vượt quá '+(maxSize/(1024*1024))+' MB.');
        let input;
        if(/\.xlsx$/i.test(file.name))input=await readStudentXlsx(file);
        else if(/\.csv$/i.test(file.name))input={rows:parseCSV(await file.text()).map((cells,i)=>({rowNo:i+1,cells})),date1904:false};
        else throw Error('Chọn file .xlsx hoặc .csv (không hỗ trợ .xls cũ).');
        const {added,errors}=prepareStudentImport(input.rows,input.date1904);
        const details=errors.slice(0,12).join('\n')+(errors.length>12?'\n… và '+(errors.length-12)+' dòng lỗi nữa.':'');
        if(!added.length)throw Error('Không có dòng hợp lệ. '+(details||'File chưa có dữ liệu.'));
        if(!confirm('Nhập '+added.length+' môn sinh hợp lệ? '+(errors.length?'Bỏ qua '+errors.length+' dòng lỗi/trùng:\n'+details+'\n':'')+'Hệ thống chỉ thêm mới, không ghi đè hồ sơ đang có.'))return;
        if(!allowed('admin')||busy)throw Error('Phiên làm việc đã thay đổi hoặc đang bận. Hãy thử lại.');
        appData.students.push(...added);if(!await saveAppData())return;renderStudents();showToast('Đã nhập '+added.length+' môn sinh; bỏ qua '+errors.length+' dòng.');
      }catch(err){showToast(err.message,'error');}finally{e.target.value='';}
    }

    function exportStudentsCSV() {
      if(!guard('admin'))return;
      const r=appData.students.map(s=>[s.studentCode,s.name,s.dob||s.birthYear,s.address,s.phone,s.personalPhone,s.clb,s.belt,s.examBatch,s.beltDate,statusOn(s),money(s.baseFee,300000),money(s.discount),s.gender,s.zaloPhone,s.enrollmentDate||'',(s.statusHistory||[]).filter(e=>e.date>dateVN()).map(e=>e.date+" "+e.status).join("; ")]);
      downloadExcelTable('danh-sach-mon-sinh-'+getCurrentMonth()+'.xlsx',[[...STUDENT_HEADERS,'Lịch thay đổi sắp tới'],...r],{sheetName:'Môn sinh',widths:[15,30,16,38,20,20,36,18,22,16,18,17,17,14,26,18,38],dateCols:[2,9,15],moneyCols:[11,12],textCols:[0,4,5,14],freezeCols:2});
    }

    function configureStudentExcelUI(){
      const setLabel=(el,label)=>{if(!el)return;const text=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(text)text.textContent=' '+label+' ';};
      const sampleButton=document.querySelector('button[onclick="downloadStudentSampleCSV()"]');
      setLabel(sampleButton,'File mẫu Excel');
      const exportLabels={exportStudentsCSV:'Xuất Excel',exportAttendanceCSV:'Xuất điểm danh Excel',exportTuitionCSV:'Xuất Excel học phí',exportLedgerCSV:'Xuất Excel sổ quỹ',exportAuditCSV:'Xuất nhật ký Excel'};
      for(const [fn,label] of Object.entries(exportLabels))setLabel(document.querySelector('button[onclick="'+fn+'()"]'),label);
      const upload=document.querySelector('input[onchange="importStudentsCSV(event)"]');
      if(upload){upload.accept='.xlsx,.csv';setLabel(upload.parentElement,'Thêm mới Excel / CSV');}
      const addField=(after,id,label,type,placeholder)=>{
        if(document.getElementById(id))return;
        const original=document.getElementById(after);if(!original)return;
        const container=document.createElement('div'),caption=document.createElement('label'),input=document.createElement('input');
        caption.htmlFor=id;caption.className='block text-xs font-bold mb-1';caption.textContent=label;
        input.id=id;input.type=type;input.placeholder=placeholder;input.className=original.className;input.maxLength=type==='tel'?30:4;
        if(id==='stuBirthYear'){input.inputMode='numeric';input.pattern='[0-9]{4}';}
        container.append(caption,input);original.parentElement.after(container);
      };
      const phone=document.getElementById('stuPhone');if(phone){const label=phone.parentElement.querySelector('label');if(label)label.textContent='SĐT phụ huynh';}
      addField('stuPhone','stuPersonalPhone','SĐT cá nhân','tel','Không bắt buộc');
      addField('stuDob','stuBirthYear','Năm sinh (nếu chưa biết ngày)','text','VD: 2013');
      addField('stuBeltDate','stuEnrollmentDate','Ngày vào học','date','Không bắt buộc');
      const enrollment=document.getElementById('stuEnrollmentDate');if(enrollment){enrollment.min='1900-01-01';enrollment.max=dateVN();}
      const gender=document.getElementById('stuGender');if(gender&&!Array.from(gender.options).some(o=>o.value===''))gender.add(new Option('Chưa xác định',''),0);
    }


    // A two-sheet, data-free template. Format codes/phones as text before typing.
    const RESET_FEE_HEADERS=['Mã số','Tháng học','Học phí gốc','Miễn giảm','Số tiền đã thu','Ngày đóng','Trạng thái'];
    function makeStudentResetWorkbook(){
      const blank=(headers,count)=>[headers,...Array.from({length:count},()=>headers.map(()=>''))];
      const pupils=makeTableXlsx(blank(STUDENT_HEADERS,200),{sheetName:'Môn sinh',widths:[16,30,16,38,21,21,35,18,22,16,18,17,17,14,26,18],dateCols:[2,9,15],moneyCols:[11,12],textCols:[0,4,5,14],freezeCols:2,returnParts:true,templateMode:true});
      const fees=makeTableXlsx(blank(RESET_FEE_HEADERS,500),{sheetName:'Học phí',widths:[16,17,19,19,20,18,18],textCols:[0,1,6],dateCols:[5],moneyCols:[2,3,4],freezeCols:1,returnParts:true,templateMode:true});
      pupils['xl/worksheets/sheet2.xml']=fees['xl/worksheets/sheet1.xml'];
      pupils['[Content_Types].xml']=pupils['[Content_Types].xml'].replace('</Types>','<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
      pupils['xl/workbook.xml']=pupils['xl/workbook.xml'].replace('</sheets>','<sheet name="Học phí" sheetId="2" r:id="rId3"/></sheets>');
      pupils['xl/_rels/workbook.xml.rels']=pupils['xl/_rels/workbook.xml.rels'].replace('</Relationships>','<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>');
      return xlsxZip(pupils);
    }
    function downloadResetFile(blob,name){
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      try{a.href=url;a.download=name;a.style.display='none';document.body.append(a);a.click();}
      finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
    }
    function downloadStudentResetTemplate(){
      if(!guard('admin')||busy)return;
      try{downloadResetFile(makeStudentResetWorkbook(),'Mau_Nhap_Lai_Mon_Sinh_Va_Hoc_Phi.xlsx');showToast('Đã tạo file mẫu tổng hợp (2 sheet).');}
      catch(e){showToast(e.message,'error');}
    }
    function resetImportMonth(value,date1904){
      let s=String(value??'').trim(),m,y,match;
      if((match=s.match(/^(20\d{2})[-/](\d{1,2})$/))){[,y,m]=match;}
      else if((match=s.match(/^(\d{1,2})[-/](20\d{2})$/))){[,m,y]=match;}
      else if(typeof value==='number'||/^20\d{2}-\d{2}-\d{2}/.test(s)){
        // Excel sometimes stores MM/YYYY as a true date; do not reject future
        // months because an actual payment may have been made in advance.
        if(typeof value==='number'){
          if(!Number.isInteger(value)||value<=60||value>100000)throw Error('tháng học không hợp lệ');
          s=new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:30)+value*86400000).toISOString().slice(0,10);
        }else{s=s.slice(0,10);}
        const d=new Date(s+'T00:00:00Z');
        if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error('tháng học không hợp lệ');
        [y,m]=s.split('-');
      }else throw Error('tháng học phải là MM/YYYY');
      const key=y+'-'+m.padStart(2,'0');
      if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(key))throw Error('tháng học không hợp lệ');
      return key;
    }
    function prepareResetFees(rows,date1904,students){
      if(!rows.length||rows[0].rowNo!==1)throw Error('Sheet Học phí phải có tiêu đề ở dòng 1.');
      const aliases=[['maso','mamonsinh'],['thanghoc','thanghocphi'],['hocphigoc','hocphi'],['miengiam'],['sotiendathu','sotien','sotiendadong'],['ngaydong','ngaythu','ngaydonghocphi'],['trangthai','trangthaithu']];
      const headers=rows[0].cells.map(studentImportKey);
      const cols=aliases.map(a=>headers.findIndex(h=>a.includes(h)));
      if(cols.some(i=>i<0)||aliases.some(a=>headers.filter(h=>a.includes(h)).length!==1))throw Error('Sheet Học phí thiếu hoặc trùng tiêu đề. Dùng đúng file mẫu.');
      const byCode=new Map(students.map(st=>[st.studentCode.toLowerCase(),st])),seen=new Set(),fees=[],errors=[];
      const feeNum=(value,fallback)=>{
        if(value==null||value===''){if(fallback!==undefined)return fallback;throw Error('thiếu số tiền đã thu');}
        let s=String(value).trim();
        if(/^\d{1,3}([., ]\d{3})+$/.test(s))s=s.replace(/[., ]/g,'');
        if(!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s>1e9)throw Error('số tiền phải là số nguyên không âm');
        return +s;
      };
      for(const {rowNo,cells} of rows.slice(1)){
        if(!cells.some(v=>v!=null&&v!==''))continue;
        try{
          if(cells.some(v=>v&&typeof v==='object'))throw Error('không dùng công thức hoặc ô lỗi');
          const [code,monthValue,base,discountValue,received,dayValue,status]=cols.map(i=>cells[i]??'');
          const st=byCode.get(String(code).trim().toLowerCase());
          if(!st)throw Error('mã môn sinh không có trong sheet Môn sinh');
          const month=resetImportMonth(monthValue,date1904);
          if(st.enrollmentDate&&month<st.enrollmentDate.slice(0,7))throw Error('tháng học phí trước tháng vào học');
          const key=st.id+'|'+month;if(seen.has(key))throw Error('trùng mã môn sinh và tháng học phí');
          const state=normalizeVN(status),paid=['da thu','da dong'].includes(state);
          if(!paid&&!['chua thu','chua dong'].includes(state))throw Error('trạng thái phải là Đã thu hoặc Chưa thu');
          const baseFee=feeNum(base,st.baseFee),discount=feeNum(discountValue,st.discount),amount=baseFee-discount;
          if(amount<0)throw Error('miễn giảm vượt học phí gốc');
          const cash=feeNum(received,paid?undefined:0),paidAt=studentImportDate(dayValue,false,date1904);
          if(paid&&(!/^20\d{2}-/.test(paidAt)||cash<=0||cash!==amount))throw Error('Đã thu cần ngày đóng, số tiền dương khớp học phí gốc trừ miễn giảm');
          if(!paid&&(cash!==0||paidAt))throw Error('Chưa thu phải để trống ngày đóng, số tiền đã thu bằng 0 hoặc để trống');
          fees.push({studentCode:st.studentCode,month,baseFee,discount,amount,paid,paidAt});seen.add(key);
        }catch(e){errors.push('Học phí · dòng '+rowNo+': '+e.message);}
      }
      return {fees,errors};
    }
    async function readStudentResetWorkbook(file){
      if(!/\.xlsx$/i.test(file.name)||file.size>25*1024*1024)throw Error('Chọn file .xlsx tối đa 25 MB.');
      const a=await readStudentXlsx(file,'Môn sinh'),b=await readStudentXlsx(file,'Học phí');
      // Reject incomplete column sets rather than silently defaulting missing columns.
      const headers=a.rows[0]?.cells.map(studentImportKey)||[];
      if(STUDENT_HEADERS.some(h=>headers.filter(x=>x===studentImportKey(h)).length!==1))throw Error('Sheet Môn sinh thiếu hoặc trùng tiêu đề. Hãy dùng đúng file mẫu tổng hợp.');
      const students=prepareStudentImport(a.rows,a.date1904,[]);
      const fee=prepareResetFees(b.rows,b.date1904,students.added);
      const errors=[...students.errors.map(e=>'Môn sinh · '+e),...fee.errors];
      // Explicit replacement always uses a complete, non-empty workbook.
      if(!students.added.length)errors.unshift('Sheet Môn sinh chưa có dữ liệu hợp lệ.');
      return {students:students.added,fees:fee.fees,errors};
    }

    let studentResetDraft=null,studentResetSequence=0;
    const resetEl=id=>document.getElementById(id);
    function clearStudentResetDialog(){
      studentResetSequence++;studentResetDraft=null;
      const d=resetEl('studentResetDialog');if(d?.open)d.close();
      for(const id of ['studentResetPassword','studentResetConfirm','studentResetFile']){const el=resetEl(id);if(el)el.value='';}
      const ack=resetEl('studentResetAck');if(ack)ack.checked=false;
      for(const id of ['studentResetPreview','studentResetError','studentResetBackupStatus']){const el=resetEl(id);if(el)el.textContent='';}
    }
    function configureStudentResetUI(){
      const tab=resetEl('tab-students');if(!tab||resetEl('studentResetCard'))return;
      const card=document.createElement('section');card.id='studentResetCard';
      card.className='space-y-3';
      card.innerHTML=`<section id="studentExcelManagement" class="bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex-1 min-w-[240px]"><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow flex items-center gap-2"><i data-lucide="file-spreadsheet" class="w-5 h-5"></i> Nhập và cập nhật danh sách môn sinh</h3><p class="text-sm text-slate-500 mt-1">Thêm mới hoặc bổ sung thông tin theo mã số đã cấp. Ô trống giữ nguyên, không cần reset.</p></div>
          <div class="flex flex-wrap gap-2"><button type="button" onclick="downloadStudentResetTemplate()" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-white text-xs font-bold">Tải mẫu tổng hợp</button><button type="button" onclick="exportStudentsCSV()" class="px-3 py-2 rounded-xl bg-blue-50 text-blue-800 dark:bg-slate-700 dark:text-white text-xs font-bold">Tải danh sách hiện tại</button><button type="button" onclick="openStudentUpdateDialog('import')" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-xs font-extrabold">Nhập / cập nhật Excel</button></div>
        </div>
      </section>
      <section id="studentResetManagement" class="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div id="studentIndividualResetPanel" class="bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 border border-amber-200 dark:border-amber-800 shadow-sm flex flex-col gap-3">
          <div><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow flex items-center gap-2"><i data-lucide="user-round" class="w-5 h-5 text-amber-600"></i> Reset dữ liệu từng cá nhân</h3><p class="text-sm text-slate-500 mt-1">Xóa điểm danh, học phí theo tháng hoặc toàn thời gian của một môn sinh. Giữ mã số, hồ sơ và tài khoản.</p></div>
          <div class="flex flex-col sm:flex-row gap-2"><input id="studentIndividualResetSearch" aria-label="Tìm môn sinh cần reset" placeholder="Tìm tên, mã số, CLB…" oninput="refreshStudentResetPicker()" class="w-full sm:w-2/5 min-w-0 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:bg-slate-900 dark:border-slate-600"/><select id="studentIndividualResetSelect" aria-label="Chọn môn sinh cần reset" onchange="refreshStudentResetPickerButton()" class="w-full sm:flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-600"><option value="">Chọn môn sinh</option></select></div>
          <div class="mt-auto flex flex-wrap items-center justify-between gap-2"><span id="studentIndividualResetCount" class="text-xs text-slate-500" aria-live="polite"></span><button type="button" id="studentIndividualResetButton" onclick="resetIndividualFromPicker()" disabled class="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100 text-xs font-extrabold disabled:opacity-50">Reset cá nhân</button></div>
        </div>
        <div id="studentFullResetPanel" class="bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 border border-rose-200 dark:border-rose-800 shadow-sm flex flex-col gap-3">
          <div><h3 class="font-extrabold text-vvnBlue dark:text-vvnYellow flex items-center gap-2"><i data-lucide="database" class="w-5 h-5 text-rose-600"></i> Reset toàn bộ dữ liệu môn sinh</h3><p class="text-sm text-slate-500 mt-1">Xóa toàn bộ hồ sơ, điểm danh, học phí và khóa tài khoản môn sinh/phụ huynh cũ. Cần sao lưu trước khi thực hiện.</p></div>
          <div class="mt-auto flex flex-wrap gap-2 justify-end"><button type="button" onclick="openStudentResetDialog('replace')" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-xs font-extrabold">Reset + nhập Excel</button><button type="button" onclick="openStudentResetDialog('empty')" class="px-4 py-2 rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-100 text-xs font-extrabold">Reset trống</button></div>
        </div>
      </section>`;
      tab.firstElementChild.after(card);
      const d=document.createElement('dialog');d.id='studentResetDialog';d.className='rounded-2xl p-0 w-[min(96vw,720px)] max-w-full max-h-[90vh] overflow-auto bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-2xl border border-slate-200 dark:border-slate-700';
      d.innerHTML=`<div class="p-5 space-y-4"><div class="flex items-start justify-between gap-3"><div><h2 class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow" id="studentResetTitle"></h2><p id="studentResetExisting" class="mt-1 text-sm text-slate-500"></p></div><button type="button" id="studentResetClose" class="rounded-lg bg-slate-100 text-slate-700 px-3 py-2 font-bold" onclick="clearStudentResetDialog()" aria-label="Đóng">✕</button></div><div class="rounded-xl border border-rose-200 bg-rose-50 text-rose-800 p-3 text-sm"><b>Cảnh báo: không thể hoàn tác trực tiếp.</b> Xóa hồ sơ, điểm danh, lịch sử học phí và trạng thái của tất cả môn sinh; khóa tài khoản môn sinh/phụ huynh cũ. Giữ Admin, HLV, chấm công HLV, thu chi khác, tài liệu, logo và ngân hàng.</div><fieldset id="studentResetFields" class="space-y-3"><div id="studentResetFileSection" class="space-y-2"><label for="studentResetFile" class="block text-sm font-bold">1. Chọn file Excel tổng hợp</label><input type="file" id="studentResetFile" accept=".xlsx" class="block max-w-full text-sm" onchange="previewStudentResetFile(event)"/><p class="text-xs text-slate-500">Mã môn sinh phải khớp giữa 2 sheet. Mỗi mã/tháng chỉ có 1 dòng. Không nhập công thức. Nếu không có lịch sử học phí, giữ nguyên tiêu đề sheet Học phí.</p></div><div id="studentResetPreview" class="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-sm" aria-live="polite"></div><div id="studentResetError" class="text-sm text-rose-700 dark:text-rose-300 whitespace-pre-line max-h-48 overflow-auto" role="alert"></div><div class="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-2"><button type="button" id="studentResetBackup" onclick="backupStudentReset()" class="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold text-sm disabled:opacity-50">Tải sao lưu JSON trước khi reset</button><p id="studentResetBackupStatus" class="text-xs text-slate-500" aria-live="polite"></p><label class="flex items-start gap-2 text-sm"><input id="studentResetAck" type="checkbox" class="mt-1" onchange="updateStudentResetControls()"/> Tôi đã kiểm tra file sao lưu tải về và hiểu tài khoản cũ phải cấp lại. JSON không chứa mật khẩu; không thể khôi phục toàn bộ tài khoản từ file này.</label></div><label class="block text-sm font-bold" for="studentResetConfirm">Gõ đúng RESET MON SINH</label><input id="studentResetConfirm" type="text" autocomplete="off" oninput="updateStudentResetControls()" placeholder="RESET MON SINH" class="w-full rounded-xl px-3 py-2 border bg-white dark:bg-slate-900"/><label class="block text-sm font-bold" for="studentResetPassword">Mật khẩu Admin hiện tại</label><input id="studentResetPassword" type="password" autocomplete="current-password" maxlength="128" oninput="updateStudentResetControls()" class="w-full rounded-xl px-3 py-2 border bg-white dark:bg-slate-900"/><div class="flex justify-end gap-2"><button type="button" onclick="clearStudentResetDialog()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold">Hủy</button><button type="button" id="studentResetSubmit" onclick="commitStudentReset()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50" disabled>Xác nhận reset</button></div></fieldset></div>`;
      document.body.append(d);
      d.addEventListener('cancel',e=>{e.preventDefault();if(!studentResetDraft?.working)clearStudentResetDialog();});
    }
    function refreshStudentResetPickerButton(){
      const el=document.getElementById('studentIndividualResetSelect'),button=document.getElementById('studentIndividualResetButton');
      if(el&&button)button.disabled=!allowed('admin')||!el.value;
    }
    function refreshStudentResetPicker(){
      const input=document.getElementById('studentIndividualResetSearch'),el=document.getElementById('studentIndividualResetSelect'),count=document.getElementById('studentIndividualResetCount');
      if(!input||!el||!count)return;
      const selected=el.value,q=normalizeVN(input.value).trim();
      const matches=allowed('admin')?appData.students.filter(st=>!q||normalizeVN([st.studentCode,st.name,st.clb].join(' ')).includes(q)):[];
      el.replaceChildren(new Option(matches.length?'Chọn môn sinh':'Không tìm thấy môn sinh',''),...matches.map(st=>new Option(st.studentCode+' · '+st.name+' · '+st.clb,st.id)));
      el.value=matches.some(st=>st.id===selected)?selected:'';
      count.textContent=matches.length+' môn sinh phù hợp';
      refreshStudentResetPickerButton();
    }
    function resetIndividualFromPicker(){
      if(!guard('admin'))return;
      const id=document.getElementById('studentIndividualResetSelect')?.value;
      if(!id)return showToast('Chọn môn sinh cần reset.','warning');
      openStudentUpdateDialog('individual',id);
    }

    function updateStudentResetControls(){
      const d=studentResetDraft;if(!d)return;
      const ok=d.valid&&d.owner===currentSession?.id&&d.revision===revision;
      resetEl('studentResetFields').disabled=!!d.working;
      resetEl('studentResetClose').disabled=!!d.working;
      resetEl('studentResetBackup').disabled=!ok||d.working;
      resetEl('studentResetAck').disabled=d.backupRevision!==d.revision;
      resetEl('studentResetSubmit').disabled=!(ok&&!d.working&&d.backupRevision===d.revision&&resetEl('studentResetAck').checked&&resetEl('studentResetConfirm').value==='RESET MON SINH'&&resetEl('studentResetPassword').value.length);
    }
    function renderStudentResetPreview(){
      const d=studentResetDraft;if(!d)return;
      const paid=d.fees.filter(f=>f.paid);
      resetEl('studentResetPreview').innerHTML=d.valid?`<div class="grid grid-cols-2 sm:grid-cols-3 gap-2"><div><span class="block text-xs text-slate-500">Môn sinh mới</span><b class="text-lg">${d.students.length}</b></div><div><span class="block text-xs text-slate-500">Khoản đã thu</span><b class="text-lg">${paid.length}</b></div><div><span class="block text-xs text-slate-500">Tổng đã thu</span><b class="text-lg text-emerald-700">${formatVND(paid.reduce((n,f)=>n+f.amount,0))}</b></div></div><p class="text-xs mt-2">Khoản chưa thu: ${d.fees.length-paid.length} · Điểm danh sẽ bắt đầu trống.</p>`:(d.working?'Đang kiểm tra file…':'Chưa có file Excel hợp lệ.');
      if(d.valid&&d.mode==='replace'&&d.students.length){
        const preview=d.students.slice(0,4).map(st=>'<li>'+esc(st.studentCode+' · '+st.name+' · '+st.clb)+'</li>').join('');
        const feePreview=paid.slice(0,4).map(f=>'<li>'+esc(f.studentCode+' · '+f.month.split('-').reverse().join('/')+' · '+formatVND(f.amount)+' · Đóng '+f.paidAt.split('-').reverse().join('/'))+'</li>').join('');
        resetEl('studentResetPreview').insertAdjacentHTML('beforeend','<div class="border-t border-slate-200 dark:border-slate-700 mt-3 pt-2 space-y-2"><div><b class="text-xs">Ví dụ hồ sơ mới</b><ul class="text-xs space-y-1 mt-1">'+preview+'</ul></div>'+(feePreview?'<div><b class="text-xs">Ví dụ học phí đã đóng</b><ul class="text-xs space-y-1 mt-1">'+feePreview+'</ul></div>':'')+'</div>');
      }
      resetEl('studentResetError').textContent=(d.errors||[]).slice(0,30).join('\n')+((d.errors||[]).length>30?'\n… và '+(d.errors.length-30)+' lỗi khác.':'');
      updateStudentResetControls();
    }
    function openStudentResetDialog(mode){
      if(!guard('admin')||busy||attendanceHasPending())return showToast('Hãy lưu xong mọi thay đổi trước khi reset.','warning');
      if(!['empty','replace'].includes(mode))return;
      configureStudentResetUI();clearStudentResetDialog();
      studentResetDraft={mode,owner:currentSession.id,revision,students:[],fees:[],errors:[],valid:mode==='empty',backupRevision:null,working:false};
      resetEl('studentResetTitle').textContent=mode==='replace'?'Reset + nhập dữ liệu từ Excel':'Reset trống toàn bộ môn sinh';
      const previousPaid=Object.values(appData.tuition||{}).flatMap(Object.values).filter(f=>f.paid);
      resetEl('studentResetExisting').textContent='Hiện có '+appData.students.length+' môn sinh · '+previousPaid.length+' khoản đã thu ('+formatVND(previousPaid.reduce((n,f)=>n+money(f.amount),0))+'). Áp dụng tất cả CLB, không phụ thuộc bộ lọc.';
      resetEl('studentResetFileSection').classList.toggle('hidden',mode==='empty');
      resetEl('studentResetSubmit').textContent=mode==='replace'?'Xóa cũ và nhập dữ liệu mới':'Xóa toàn bộ môn sinh';
      renderStudentResetPreview();resetEl('studentResetDialog').showModal();
    }
    async function previewStudentResetFile(e){
      const d=studentResetDraft,file=e.target.files?.[0];if(!d||d.mode!=='replace'||d.working||!file)return;
      const seq=++studentResetSequence;
      d.valid=false;d.working=true;d.students=[];d.fees=[];d.errors=[];d.backupRevision=null;resetEl('studentResetAck').checked=false;resetEl('studentResetBackupStatus').textContent='';
      renderStudentResetPreview();
      try{
        const result=await readStudentResetWorkbook(file);
        if(studentResetDraft!==d||studentResetSequence!==seq)return;
        Object.assign(d,result);d.valid=!d.errors.length;
        // Match server request limits before any destructive request.
        if(new TextEncoder().encode(JSON.stringify({students:d.students,fees:d.fees})).length>2_600_000){d.valid=false;d.errors.push('File quá lớn cho phiên bản này. Chưa có dữ liệu nào bị xóa.');}
      }catch(err){if(studentResetDraft===d)d.errors=[err.message];}
      finally{if(studentResetDraft===d){d.working=false;renderStudentResetPreview();}}
    }
    async function backupStudentReset(){
      const d=studentResetDraft;if(!guard('admin')||busy||!d?.valid||d.working||d.revision!==revision)return;
      d.working=true;d.backupRevision=null;resetEl('studentResetAck').checked=false;updateStudentResetControls();
      try{
        const latest=await api('me');
        if(studentResetDraft!==d||latest.session.id!==d.owner)return;
        if(latest.revision!==d.revision){acceptSnapshot(latest);refreshVisible();throw Error('Dữ liệu đã thay đổi. Đóng cửa sổ, mở lại và kiểm tra file trước khi tiếp tục.');}
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=latest.data;
        downloadResetFile(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}),'vovinam-backup-truoc-reset-'+dateVN()+'-r'+latest.revision+'.json');
        d.backupRevision=latest.revision;resetEl('studentResetBackupStatus').textContent='Đã yêu cầu tải xuống bản sao lưu. Kiểm tra thư mục Tải về và mở file trước khi xác nhận.';
      }catch(err){if(studentResetDraft===d)resetEl('studentResetBackupStatus').textContent=err.message;}
      finally{if(studentResetDraft===d){d.working=false;updateStudentResetControls();}}
    }
    async function commitStudentReset(){
      const d=studentResetDraft;
      if(!guard('admin')||busy||attendanceHasPending()||!d?.valid||d.working||d.owner!==currentSession.id||d.revision!==revision||d.backupRevision!==revision||!resetEl('studentResetAck').checked||resetEl('studentResetConfirm').value!=='RESET MON SINH')return;
      const password=resetEl('studentResetPassword').value;if(!password)return;
      if(!confirm('Xác nhận xóa '+appData.students.length+' môn sinh cũ và nhập '+d.students.length+' môn sinh mới? Tất cả lịch sử điểm danh/học phí cũ và quyền đăng nhập gia đình sẽ bị reset.'))return;
      d.working=true;updateStudentResetControls();setBusy(true);resetEl('studentResetError').textContent='';
      try{
        const result=await api('students_reset',{revision:d.revision,backupRevision:d.backupRevision,backupConfirmed:true,confirmation:'RESET MON SINH',password,mode:d.mode,students:d.students,fees:d.fees});
        acceptSnapshot(result);clearStudentResetDialog();selectedStudentIds.clear();visibleStudentIds=[];currentReceiptCtx=null;setBulkDays('student',[]);attendanceStatsMonth='';
        for(const id of ['stuClbFilter','stuBeltFilter','stuStatusFilter']){const el=resetEl(id);if(el)el.value='all';}
        const search=resetEl('searchStudentInput');if(search)search.value='';
        refreshVisible();showToast('Đã reset '+result.resetSummary.removed+' môn sinh cũ. Đã nhập '+result.resetSummary.imported+' môn sinh và '+result.resetSummary.paid+' khoản đã thu.');
      }catch(err){
        if(err.status===401)clearLocalSession();
        else if(studentResetDraft===d){
          d.backupRevision=null;resetEl('studentResetAck').checked=false;
          resetEl('studentResetError').textContent=err.message+' Không tự thử lại. Hãy tải lại trang và kiểm tra dữ liệu trước khi thực hiện lại.';
          if(err.status===409){try{acceptSnapshot(await api('me'));refreshVisible();}catch{}}
        }
      }finally{
        setBusy(false);if(studentResetDraft===d){resetEl('studentResetPassword').value='';d.working=false;updateStudentResetControls();}
      }
    }


    // Sparse workbook: blank cells do not overwrite existing records. The server
    // resolves codes and monthly fees from the current locked state.
    function readUpdateRows(rows,headers,sheet,parse){
      if(rows.length>10001||!rows.length||rows[0].rowNo!==1)throw Error(sheet+': cần tiêu đề dòng 1 và tối đa 10.000 dòng.');
      const names=Array.from(rows[0].cells,studentImportKey),keys=headers.map(studentImportKey);
      const required=sheet==='Học phí'?keys.slice(0,2):keys.slice(0,1);
      const ignored=new Set(['stt',studentImportKey('Lịch thay đổi sắp tới')]);
      if(sheet==='Môn sinh'){ignored.add('socccd');ignored.add('cccd');}
      const recognized=new Set([...keys,...ignored]);
      if(required.some(k=>!names.includes(k)))throw Error(sheet+': thiếu cột '+(sheet==='Học phí'?'Mã số hoặc Tháng học':'Mã số')+'.');
      const nonblank=names.filter(Boolean);
      if(new Set(nonblank).size!==nonblank.length)throw Error(sheet+': trùng tiêu đề cột.');
      if(nonblank.some(k=>!recognized.has(k)))throw Error(sheet+': có tiêu đề không nhận diện được. Dùng đúng tên cột trong file mẫu.');
      const indexes=keys.map(k=>names.indexOf(k)),result=[],errors=[];
      for(const row of rows.slice(1)){
        if(!row.cells.some(v=>v!==null&&v!==undefined&&v!==''))continue;
        try{
          if(row.cells.some((v,i)=>!ignored.has(names[i])&&v&&typeof v==='object'))throw Error('Không sử dụng công thức hoặc ô lỗi Excel.');
          if(row.cells.some((v,i)=>!importCellBlank(v)&&!names[i]))throw Error('Có dữ liệu ở cột không có tiêu đề.');
          result.push(parse(indexes.map(i=>i<0?'':row.cells[i]??'')));
        }catch(e){errors.push(sheet+' · dòng '+row.rowNo+': '+e.message);}
      }
      return {result,errors};
    }
    const importCellBlank=v=>v==null||String(v).trim()==='';
    function updateCellMoney(v){
      let s=String(v).trim();if(/^\d{1,3}([., ]\d{3})+$/.test(s))s=s.replace(/[., ]/g,'');
      if(!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s>1e9)throw Error('Số tiền phải là số nguyên không âm.');
      return +s;
    }
    function updateCellCode(v){const s=String(v??'').trim();if(!/^[A-Za-z0-9@._+-]{1,80}$/.test(s))throw Error('Mã số thiếu hoặc không hợp lệ.');return s;}
    function prepareUpdateWorkbook(a,b){
      const profiles=a?readUpdateRows(a.rows,STUDENT_HEADERS,'Môn sinh',v=>{
        const studentCode=updateCellCode(v[0]),fields={};
        const textFields={1:'name',3:'address',4:'phone',5:'personalPhone',6:'clb',7:'belt',8:'examBatch',13:'gender',14:'zaloPhone'};
        for(const [i,key] of Object.entries(textFields))if(!importCellBlank(v[i]))fields[key]=String(v[i]).trim();
        if(!importCellBlank(v[2])){const birth=studentImportDate(v[2],true,a.date1904);fields[birth.length===4?'birthYear':'dob']=birth;}
        if(!importCellBlank(v[9]))fields.beltDate=studentImportDate(v[9],false,a.date1904);
        if(!importCellBlank(v[15]))fields.enrollmentDate=studentImportDate(v[15],false,a.date1904);
        if(!importCellBlank(v[10])){const raw=normalizeVN(v[10]);const status=['Đang học','Nghỉ học','Tạm nghỉ'].find(s=>normalizeVN(s)===raw);if(!status)throw Error('Trạng thái không hợp lệ.');fields.status=status;}
        if(!importCellBlank(v[11]))fields.baseFee=updateCellMoney(v[11]);
        if(!importCellBlank(v[12]))fields.discount=updateCellMoney(v[12]);
        return {studentCode,fields};
      }):{result:[],errors:[]};
      const fees=b?readUpdateRows(b.rows,RESET_FEE_HEADERS,'Học phí',v=>{
        const f={studentCode:updateCellCode(v[0]),month:resetImportMonth(v[1],b.date1904)};
        for(const [i,key] of [[2,'baseFee'],[3,'discount'],[4,'received']])if(!importCellBlank(v[i]))f[key]=updateCellMoney(v[i]);
        if(!importCellBlank(v[5]))f.paidAt=studentImportDate(v[5],false,b.date1904);
        if(!importCellBlank(v[6])){const state=normalizeVN(v[6]);if(['da thu','da dong'].includes(state))f.paid=true;else if(['chua thu','chua dong'].includes(state))f.paid=false;else throw Error('Trạng thái phải là Đã thu hoặc Chưa thu.');}
        return f;
      }):{result:[],errors:[]};
      const errors=[...profiles.errors,...fees.errors];
      if(!profiles.result.length&&!fees.result.length&&!errors.length)errors.push('File chưa có dữ liệu cần cập nhật.');
      return {profiles:profiles.result,fees:fees.result,errors};
    }
    async function readStudentUpdateWorkbook(file){
      if(!/\.xlsx$/i.test(file.name)||file.size>25*1024*1024)throw Error('Chọn file .xlsx tối đa 25 MB.');
      const a=await readStudentXlsx(file,'Môn sinh',true),b=await readStudentXlsx(file,'Học phí',true);
      if(!a&&!b)throw Error('Đặt tên sheet Môn sinh hoặc Học phí theo file mẫu.');
      return prepareUpdateWorkbook(a,b);
    }

    let studentUpdateDraft=null;
    const updEl=id=>document.getElementById(id);
    function clearStudentUpdateDialog(){
      studentUpdateDraft=null;
      const dialog=updEl('studentUpdateDialog');if(dialog?.open)dialog.close();
      for(const id of ['studentUpdatePassword','studentUpdateCode','studentUpdateFile']){const el=updEl(id);if(el)el.value='';}
    }
    function configureStudentUpdateUI(){
      if(updEl('studentUpdateDialog'))return;
      const d=document.createElement('dialog');d.id='studentUpdateDialog';d.className='rounded-2xl p-0 max-w-full max-h-[90vh] overflow-auto bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-2xl border border-slate-200 dark:border-slate-700';
      d.style.width='min(96vw,760px)';
      d.innerHTML=`<div class="p-5 space-y-4"><div class="flex items-start justify-between gap-3"><div><h2 id="studentUpdateTitle" class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow"></h2><p id="studentUpdateSubtitle" class="mt-1 text-sm text-slate-500"></p></div><button type="button" id="studentUpdateClose" onclick="clearStudentUpdateDialog()" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold" aria-label="Đóng">✕</button></div>
      <fieldset id="studentUpdateFields" class="space-y-4">
      <div id="studentUpdateImportSection" class="space-y-2"><label for="studentUpdateImportMode" class="block font-bold text-sm">Chế độ nhập</label><select id="studentUpdateImportMode" onchange="changeStudentUpdateImportMode()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"><option value="existing">Chỉ cập nhật mã số đã có</option><option value="merge">Thêm mới và cập nhật theo mã số</option></select><label for="studentUpdateFile" class="block font-bold text-sm">Chọn file Excel (.xlsx)</label><input id="studentUpdateFile" type="file" accept=".xlsx" onchange="previewStudentUpdateFile(event)" class="block max-w-full text-sm"/><p class="text-xs text-slate-500">Mã cũ: cập nhật ô có dữ liệu. Mã mới: thêm hồ sơ (cần họ tên). Ô trống giữ nguyên. Học phí khớp mã số + tháng. Có thể dùng 1 sheet Môn sinh hoặc Học phí; chỉ cần Mã số và các cột cần sửa (Học phí cần thêm Tháng học).</p></div>
      <div id="studentUpdateResetSection" class="space-y-3"><div class="rounded-xl border border-rose-200 bg-rose-50 text-rose-800 p-3 text-sm"><b>Chỉ reset môn sinh đang chọn.</b> Hồ sơ, mã số, tài khoản và lịch sử trạng thái vẫn giữ nguyên. Dữ liệu đã xóa cần khôi phục từ bản sao lưu.</div>
      <label class="block text-sm font-bold" for="studentUpdateScope">Phạm vi thời gian</label><select id="studentUpdateScope" onchange="renderIndividualResetSummary()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"></select>
      <div class="flex flex-wrap gap-5"><label class="flex items-center gap-2 text-sm"><input type="checkbox" id="studentUpdateAttendance" onchange="renderIndividualResetSummary()"/> Điểm danh</label><label class="flex items-center gap-2 text-sm"><input type="checkbox" id="studentUpdateTuition" onchange="renderIndividualResetSummary()"/> Học phí</label></div></div>
      <div id="studentUpdatePreview" class="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-sm" aria-live="polite"></div>
      <div id="studentUpdateError" class="text-rose-700 dark:text-rose-300 text-sm whitespace-pre-line max-h-48 overflow-auto" role="alert"></div>
      <div class="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3"><button type="button" id="studentUpdateBackup" onclick="backupStudentUpdate()" class="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold text-sm disabled:opacity-50">Tải sao lưu JSON</button><p id="studentUpdateBackupStatus" class="text-xs text-slate-500"></p><label class="flex items-start gap-2 text-sm"><input type="checkbox" id="studentUpdateAck" class="mt-1" onchange="updateStudentUpdateControls()"/> Tôi đã kiểm tra bản sao lưu và đối chiếu dữ liệu xem trước.</label></div>
      <label id="studentUpdatePaidAckWrap" class="flex items-start gap-2 text-sm text-rose-700 dark:text-rose-300"><input id="studentUpdatePaidAck" type="checkbox" class="mt-1" onchange="updateStudentUpdateControls()"/> Tôi xác nhận thay đổi các khoản học phí đã thu, kể cả hủy xác nhận thu nếu file yêu cầu.</label>
      <div id="studentUpdateAuth" class="space-y-2"><label for="studentUpdateCode" class="block text-sm font-bold">Gõ đúng mã môn sinh để xác nhận</label><input id="studentUpdateCode" type="text" autocomplete="off" maxlength="80" oninput="updateStudentUpdateControls()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"/><label for="studentUpdatePassword" class="block text-sm font-bold">Mật khẩu Admin hiện tại</label><input id="studentUpdatePassword" type="password" autocomplete="current-password" maxlength="128" oninput="updateStudentUpdateControls()" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"/></div>
      <div class="flex justify-end gap-2"><button type="button" onclick="clearStudentUpdateDialog()" class="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold">Hủy</button><button type="button" id="studentUpdateSubmit" onclick="commitStudentUpdate()" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold disabled:opacity-50" disabled></button></div></fieldset></div>`;
      document.body.append(d);
      d.addEventListener('cancel',e=>{e.preventDefault();if(!studentUpdateDraft?.working)clearStudentUpdateDialog();});
    }
    function updateStudentUpdateControls(){
      const d=studentUpdateDraft;if(!d)return;
      const own=d.owner===currentSession?.id&&d.revision===revision;
      const paidNeeded=d.mode==='import'&&!!d.summary?.changedPaid;
      const ok=own&&d.valid&&!d.working;
      updEl('studentUpdateFields').disabled=!!d.working;updEl('studentUpdateClose').disabled=!!d.working;
      updEl('studentUpdateBackup').disabled=!ok;
      updEl('studentUpdateAck').disabled=d.backupRevision!==d.revision;
      updEl('studentUpdatePaidAckWrap').classList.toggle('hidden',!paidNeeded);
      const auth=d.mode!=='individual'||(updEl('studentUpdateCode').value===d.studentCode&&updEl('studentUpdatePassword').value.length>0);
      updEl('studentUpdateSubmit').disabled=!(ok&&d.backupRevision===d.revision&&updEl('studentUpdateAck').checked&&(!paidNeeded||updEl('studentUpdatePaidAck').checked)&&auth);
    }
    function openStudentUpdateDialog(mode,id=''){
      if(!guard('admin')||busy||attendanceHasPending())return showToast('Hãy lưu xong các thay đổi trước khi tiếp tục.','warning');
      if(!['individual','import'].includes(mode))return;
      const st=mode==='individual'?appData.students.find(s=>s.id===id):null;
      if(mode==='individual'&&!st)return showToast('Không tìm thấy môn sinh.','warning');
      configureStudentUpdateUI();clearStudentUpdateDialog();
      studentUpdateDraft={mode,studentId:st?.id,studentCode:st?.studentCode,owner:currentSession.id,revision,valid:false,working:false,backupRevision:null,payload:null,summary:null};
      updEl('studentUpdateTitle').textContent=st?'Reset riêng môn sinh':'Nhập bổ sung / cập nhật Excel';
      updEl('studentUpdateSubtitle').textContent=st?st.studentCode+' · '+st.name:'Không xóa các hồ sơ, học phí hoặc điểm danh khác.';
      updEl('studentUpdateImportSection').classList.toggle('hidden',!!st);
      updEl('studentUpdateResetSection').classList.toggle('hidden',!st);
      updEl('studentUpdateAuth').classList.toggle('hidden',!st);
      updEl('studentUpdateSubmit').textContent=st?'Xác nhận reset cá nhân':'Xác nhận cập nhật';
      updEl('studentUpdateSubmit').className='px-4 py-2 rounded-xl font-bold disabled:opacity-50 '+(st?'bg-rose-600 text-white':'bg-vvnBlue text-vvnYellow');
      updEl('studentUpdateError').textContent='';updEl('studentUpdateBackupStatus').textContent='';
      updEl('studentUpdateAck').checked=false;updEl('studentUpdatePaidAck').checked=false;
      if(st){
        const months=new Set([getCurrentMonth(),...Object.keys(appData.attendance||{}).filter(m=>Object.hasOwn(appData.attendance[m],id)),...Object.keys(appData.tuition||{}).filter(m=>Object.hasOwn(appData.tuition[m],id))]);
        updEl('studentUpdateScope').replaceChildren(new Option('Toàn bộ thời gian','all'),...[...months].sort().reverse().map(m=>new Option(m.split('-').reverse().join('/'),m)));
        updEl('studentUpdateScope').value=getCurrentMonth();
        updEl('studentUpdateAttendance').checked=false;updEl('studentUpdateTuition').checked=false;
        updEl('studentUpdateCode').placeholder=st.studentCode;renderIndividualResetSummary();
      }else{updEl('studentUpdateImportMode').value=appData.students.length?'existing':'merge';updEl('studentUpdatePreview').textContent='Chưa chọn file Excel.';updateStudentUpdateControls();}
      updEl('studentUpdateDialog').showModal();
    }
    function renderIndividualResetSummary(){
      const d=studentUpdateDraft;if(!d||d.mode!=='individual')return;
      const id=d.studentId,scope=updEl('studentUpdateScope').value,kinds=[];
      if(updEl('studentUpdateAttendance').checked)kinds.push('attendance');
      if(updEl('studentUpdateTuition').checked)kinds.push('tuition');
      d.payload={studentId:id,scope,kinds};let cells=0,months=0,total=0;
      if(kinds.includes('attendance'))for(const [m,rows] of Object.entries(appData.attendance||{}))if(scope==='all'||scope===m)cells+=Object.values(rows[id]||{}).filter(Boolean).length;
      if(kinds.includes('tuition'))for(const [m,rows] of Object.entries(appData.tuition||{}))if((scope==='all'||scope===m)&&rows[id]){months++;if(rows[id].paid)total+=Number(rows[id].amount||0);}
      d.valid=kinds.length>0&&(cells>0||months>0);updEl('studentUpdateAck').checked=false;
      updEl('studentUpdatePreview').innerHTML=`<b>Dữ liệu sẽ xóa:</b><div class="mt-2 grid grid-cols-2 gap-2"><div>Ô điểm danh: <b>${cells}</b></div><div>Tháng học phí: <b>${months}</b></div><div class="col-span-2 text-rose-700">Tiền đã thu sẽ bỏ ghi nhận: <b>${formatVND(total)}</b></div></div>${d.valid?'':'<p class="mt-2 text-slate-500">Chọn loại dữ liệu và thời gian có bản ghi cần reset.</p>'}`;
      updateStudentUpdateControls();
    }
    function renderStudentUpdateSummary(){
      const d=studentUpdateDraft;if(!d||!d.summary)return;
      const s=d.summary,rows=s.profileExamples.map(r=>'<li>'+esc(r.code+' · '+(r.oldName&&r.oldName!==r.name?r.oldName+' → ':'')+r.name+' · '+r.kind)+'</li>').join('');
      const fees=s.feeExamples.map(r=>'<li>'+esc(r.code+' · '+r.month.split('-').reverse().join('/')+' · '+(r.paid?formatVND(r.amount)+' · '+r.paidAt:'Chưa thu')+' · '+r.kind)+'</li>').join('');
      const changed=s.paidExamples.map(r=>'<li>'+esc(r.code+' · '+r.month+' · '+formatVND(r.oldAmount)+' → '+formatVND(r.newAmount)+' · '+(r.oldDate||'—')+' → '+(r.newDate||'—'))+'</li>').join('');
      updEl('studentUpdatePreview').innerHTML=`<div class="grid grid-cols-2 sm:grid-cols-3 gap-3"><div>Thêm mới hồ sơ<br><b class="text-xl">${s.newStudents}</b></div><div>Cập nhật hồ sơ<br><b class="text-xl">${s.updatedStudents}</b></div><div>Hồ sơ không đổi<br><b class="text-xl">${s.unchangedStudents}</b></div><div>Thêm khoản phí<br><b class="text-xl">${s.newFees}</b></div><div>Cập nhật khoản phí<br><b class="text-xl">${s.updatedFees}</b></div><div>Khoản phí không đổi<br><b class="text-xl">${s.unchangedFees}</b></div></div><p class="my-2">Tổng tiền đã thu của các dòng trong file: <b>${formatVND(s.paidTotal)}</b> (không phải số thu tăng thêm).</p>${s.phoneChanges?'<p class="text-amber-700 font-bold">Có '+s.phoneChanges+' thay đổi SĐT phụ huynh. Liên kết cũ không còn khớp sẽ bị gỡ; Admin cần xác minh và liên kết lại.</p>':''}${rows?'<div class="mt-2 border-t pt-2"><b>Hồ sơ mẫu</b><ul class="text-xs space-y-1">'+rows+'</ul></div>':''}${fees?'<div class="mt-2 border-t pt-2"><b>Học phí mẫu</b><ul class="text-xs space-y-1">'+fees+'</ul></div>':''}${s.changedPaid?'<div class="mt-2 bg-rose-50 text-rose-800 rounded-lg p-2"><b>'+s.changedPaid+' khoản đã thu sẽ thay đổi ('+s.reversedPaid+' khoản thành Chưa thu).</b><ul class="text-xs space-y-1">'+changed+'</ul></div>':''}`;
    }
    function changeStudentUpdateImportMode(){
      const d=studentUpdateDraft;if(!d||d.mode!=='import'||d.working)return;
      updEl('studentUpdateFile').value='';d.valid=false;d.summary=null;d.payload=null;d.backupRevision=null;
      updEl('studentUpdateAck').checked=false;updEl('studentUpdatePaidAck').checked=false;
      updEl('studentUpdateError').textContent='';updEl('studentUpdateBackupStatus').textContent='';
      updEl('studentUpdatePreview').textContent='Chọn lại file Excel để kiểm tra theo chế độ mới.';
      updateStudentUpdateControls();
    }
    async function previewStudentUpdateFile(e){
      const d=studentUpdateDraft,file=e.target.files?.[0];if(!d||d.mode!=='import'||d.working||!file)return;
      d.valid=false;d.working=true;d.summary=null;d.payload=null;d.backupRevision=null;
      updEl('studentUpdateAck').checked=false;updEl('studentUpdatePaidAck').checked=false;updEl('studentUpdateError').textContent='';updEl('studentUpdateBackupStatus').textContent='';updEl('studentUpdatePreview').textContent='Đang kiểm tra file Excel…';updateStudentUpdateControls();
      try{
        const payload=await readStudentUpdateWorkbook(file);
        if(studentUpdateDraft!==d)return;
        if(payload.errors.length)throw Error(payload.errors.slice(0,30).join('\n')+(payload.errors.length>30?'\n… và '+(payload.errors.length-30)+' lỗi khác.':''));
        d.payload={profiles:payload.profiles,fees:payload.fees,existingOnly:updEl('studentUpdateImportMode').value==='existing'};
        if(new TextEncoder().encode(JSON.stringify(d.payload)).length>2_600_000)throw Error('File quá lớn. Hãy chia thành nhiều file bổ sung.');
        const r=await api('students_upsert_preview',{revision:d.revision,...d.payload});
        if(studentUpdateDraft!==d)return;
        d.summary=r.summary;d.valid=true;renderStudentUpdateSummary();
      }catch(err){if(studentUpdateDraft===d){updEl('studentUpdateError').textContent=err.message;updEl('studentUpdatePreview').textContent='Chưa có bản xem trước hợp lệ. Không có dữ liệu nào bị thay đổi.';if(err.status===401)clearLocalSession();}}
      finally{if(studentUpdateDraft===d){d.working=false;updateStudentUpdateControls();}}
    }
    async function backupStudentUpdate(){
      const d=studentUpdateDraft;if(!guard('admin')||busy||!d?.valid||d.working||d.revision!==revision)return;
      d.working=true;d.backupRevision=null;updEl('studentUpdateAck').checked=false;updateStudentUpdateControls();
      try{
        const latest=await api('me');
        if(studentUpdateDraft!==d||latest.session.id!==d.owner)return;
        if(latest.revision!==d.revision){acceptSnapshot(latest);refreshVisible();throw Error('Dữ liệu đã thay đổi. Đóng cửa sổ, mở lại và xem trước lại.');}
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=latest.data;
        downloadResetFile(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}),'vovinam-backup-truoc-cap-nhat-'+dateVN()+'-r'+latest.revision+'.json');
        d.backupRevision=latest.revision;updEl('studentUpdateBackupStatus').textContent='Đã yêu cầu tải sao lưu JSON. Kiểm tra file trên máy trước khi xác nhận.';
      }catch(err){if(studentUpdateDraft===d){updEl('studentUpdateBackupStatus').textContent=err.message;if(err.status===401)clearLocalSession();}}
      finally{if(studentUpdateDraft===d){d.working=false;updateStudentUpdateControls();}}
    }
    async function commitStudentUpdate(){
      const d=studentUpdateDraft;if(!guard('admin')||busy||attendanceHasPending()||!d?.valid||d.working||d.owner!==currentSession.id||d.revision!==revision||d.backupRevision!==revision||!updEl('studentUpdateAck').checked)return;
      const one=d.mode==='individual',paidConfirmed=updEl('studentUpdatePaidAck').checked;
      const password=updEl('studentUpdatePassword').value,confirmation=updEl('studentUpdateCode').value;
      if(one&&(!password||confirmation!==d.studentCode)||!one&&d.summary?.changedPaid&&!paidConfirmed)return;
      if(!confirm(one?'Xác nhận reset dữ liệu đã chọn của '+d.studentCode+'? Mã số và hồ sơ vẫn giữ nguyên.':'Xác nhận cập nhật file Excel theo mã số? Các dữ liệu ngoài file được giữ nguyên.'))return;
      d.working=true;updateStudentUpdateControls();setBusy(true);updEl('studentUpdateError').textContent='';
      try{
        const common={revision:d.revision,backupRevision:d.backupRevision,backupConfirmed:true,...d.payload};
        const r=await api(one?'student_reset_one':'students_upsert_commit',one?{...common,confirmation,password}:{...common,confirmed:true,confirmPaidChanges:paidConfirmed});
        acceptSnapshot(r);clearStudentUpdateDialog();currentReceiptCtx=null;refreshVisible();
        const s=one?r.resetSummary:r.importSummary;
        showToast(one?'Đã reset '+s.studentCode+' · '+s.attendanceCells+' ô điểm danh · '+s.tuitionMonths+' tháng học phí.':'Đã xử lý Excel: thêm '+s.newStudents+', cập nhật '+s.updatedStudents+' hồ sơ; thêm/cập nhật '+(s.newFees+s.updatedFees)+' khoản học phí.');
      }catch(err){
        if(err.status===401)clearLocalSession();
        else if(studentUpdateDraft===d){d.backupRevision=null;updEl('studentUpdateAck').checked=false;updEl('studentUpdateError').textContent=err.message+' Hãy kiểm tra dữ liệu trước khi thực hiện lại.';if(err.status===409){try{acceptSnapshot(await api('me'));refreshVisible();}catch{}}}
      }finally{setBusy(false);if(studentUpdateDraft===d){d.working=false;updEl('studentUpdatePassword').value='';updateStudentUpdateControls();}}
    }

    // Birth date is used only as an explicitly issued first-login password.
    function studentBirthDatePassword(dob){
      if(typeof dob!=='string'||!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(dob)||dob>dateVN())return '';
      const d=new Date(dob+'T00:00:00Z');
      if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==dob)return '';
      return dob.slice(8,10)+dob.slice(5,7)+dob.slice(0,4);
    }
    function configureStudentBirthPasswordUI(stuId){
      const input=document.getElementById('stuPasswordInput'),dob=document.getElementById('stuDob');
      if(!input||!dob)return;
      let choice=document.getElementById('stuUseBirthPassword');
      if(!choice){
        const row=document.createElement('div');
        row.className='mt-3 space-y-1';
        const label=document.createElement('label');label.className='flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200';
        choice=document.createElement('input');choice.type='checkbox';choice.id='stuUseBirthPassword';choice.className='h-4 w-4';
        label.append(choice,document.createTextNode('Tự tạo mật khẩu ban đầu từ ngày sinh (DDMMYYYY)'));
        const hint=document.createElement('p');hint.id='stuBirthPasswordHint';hint.className='text-xs text-slate-600 dark:text-slate-300';
        row.append(label,hint);
        input.parentElement.after(row);
        const refresh=()=>{
          const value=studentBirthDatePassword(dob.value);
          if(choice.disabled)return;
          if(choice.dataset.autoDob==='1'){
            choice.checked=!!value;
            if(!value){input.value='';hint.textContent='Nhập đủ ngày sinh để tự tạo mật khẩu 8 số, hoặc lưu hồ sơ chưa cấp tài khoản.';return;}
          }
          if(!choice.checked)return;
          input.type='password';input.value=value;
          hint.textContent=value?'Đã tự tạo mật khẩu tạm 8 số. Phải xác nhận cấp và đổi ngay ở lần đăng nhập đầu tiên.':'Cần nhập đúng ngày, tháng, năm sinh (không chỉ năm sinh).';
        };
        choice.addEventListener('change',()=>{
          choice.dataset.autoDob='0';
          if(choice.checked)refresh();
          else{input.value='';hint.textContent='Có thể cấp mật khẩu ngẫu nhiên thay cho ngày sinh.';}
        });
        dob.addEventListener('input',refresh);dob.addEventListener('change',refresh);
        input.addEventListener('input',()=>{choice.dataset.autoDob='0';if(choice.checked){choice.checked=false;hint.textContent='Đang sử dụng mật khẩu do quản trị viên nhập.';}});
      }
      choice.checked=false;
      choice.disabled=!!stuId&&studentHasAccount(stuId);
      choice.dataset.autoDob=stuId?'0':'1';
      document.getElementById('stuBirthPasswordHint').textContent=choice.disabled
        ?'Môn sinh đã có tài khoản; giữ nguyên hoặc cấp lại mật khẩu ngẫu nhiên.'
        :stuId?'Chỉ cấp khi xác minh môn sinh/phụ huynh và sẵn sàng đổi ngay. Ngày sinh dễ đoán.':'Nhập đủ ngày sinh để tự tạo mật khẩu tạm. Xác nhận cấp khi lưu; có thể bỏ tích.';
    }

    function openStudentModal(stuId = '') {
      if(!guard('admin'))return;
      const s = stuId ? appData.students.find(x => x.id === stuId) : null;
      document.getElementById('studentModalTitle').textContent = s ? 'Cập nhật môn sinh' : 'Thêm môn sinh mới';
      document.getElementById('stuEditId').value = s?.id || '';
      document.getElementById('stuCode').value = s?.studentCode || nextCode();
      document.getElementById('stuCode').readOnly=!!s&&v8.enabled;
      document.getElementById('stuName').value = s?.name || '';
      document.getElementById('stuDob').value = s?.dob || '';
      document.getElementById('stuBirthYear').value = s?.birthYear || '';
      document.getElementById('stuGender').value = s ? (s.gender || '') : 'Nam';
      document.getElementById('stuPhone').value = s?.phone || '';
      document.getElementById('stuPersonalPhone').value = s?.personalPhone || '';
      document.getElementById('stuZaloPhone').value = s?.zaloPhone || '';
      document.getElementById('stuClb').value = s?.clb || appData.students[0]?.clb || 'Chưa phân CLB';
      document.getElementById('stuBelt').value = s?.belt || 'Lam đai';
      document.getElementById('stuBaseFee').value = s?.baseFee ?? 300000;
      const sel=document.getElementById('stuStatus');
      sel.value=s?.status||'Đang học';sel.disabled=!!s;sel.classList.toggle('hidden',!!s);
      document.getElementById('leaveProfileButton').classList.toggle('hidden',!s);
      document.getElementById('leaveProfileButton').textContent=s?'Trạng thái: '+statusOn(s)+' · Quản lý nghỉ / học lại':'';
      
      document.getElementById('stuAddress').value = s?.address || '';
      document.getElementById('stuDiscount').value=s?.discount||0;
      document.getElementById('stuExamBatch').value=s?.examBatch||'';
      document.getElementById('stuBeltDate').value=s?.beltDate||'';
      const enrollment=document.getElementById('stuEnrollmentDate');if(enrollment){enrollment.max=dateVN();enrollment.value=s?s.enrollmentDate||'':dateVN();}
      document.getElementById('stuPasswordInput').type='password';document.getElementById('stuPasswordInput').value='';
      configureStudentBirthPasswordUI(stuId);
      document.getElementById('studentModal').classList.remove('hidden');
      if (window.lucide) lucide.createIcons();
    }

    function closeStudentModal() {
      document.getElementById('studentModal').classList.add('hidden');
    }

    function copyPhoneToZalo() {
      const phone = document.getElementById('stuPhone').value.replace(/\D/g, '');
      if (!phone) { showToast('Hãy nhập SĐT liên hệ trước!', 'warning'); return; }
      document.getElementById('stuZaloPhone').value = phone;
      showToast('Đã lấy SĐT Zalo từ SĐT liên hệ!');
    }

    function resetStudentPwdInForm() {
      if(!guard('admin'))return;
      const choice=document.getElementById('stuUseBirthPassword');
      if(choice){choice.checked=false;choice.dataset.autoDob='0';document.getElementById('stuBirthPasswordHint').textContent='Đang sử dụng mật khẩu tạm ngẫu nhiên.';}
      const p=crypto.randomUUID().replace(/-/g,'').slice(0,16);
      const input=document.getElementById('stuPasswordInput');input.type='text';input.value=p;
      showToast('Đã tạo mật khẩu tạm. Bấm lưu để áp dụng.');
    }

    function quickResetStudentPassword(stuId) {
      if(!guard('admin'))return; openStudentModal(stuId);resetStudentPwdInForm(); }

    async function saveStudent(e) {
      if(!guard('admin'))return;
      e.preventDefault();
      const id = document.getElementById('stuEditId').value;
      const obj = {
        id: id || crypto.randomUUID(),
        studentCode: document.getElementById('stuCode').value.trim(),
        name: document.getElementById('stuName').value.trim(),
        dob: document.getElementById('stuDob').value,
        birthYear: document.getElementById('stuDob').value ? '' : document.getElementById('stuBirthYear').value.trim(),
        enrollmentDate:document.getElementById('stuEnrollmentDate')?.value??(appData.students.find(s=>s.id===id)?.enrollmentDate||''),
        gender: document.getElementById('stuGender').value,
        phone: document.getElementById('stuPhone').value.trim(),
        personalPhone: document.getElementById('stuPersonalPhone').value.trim(),
        zaloPhone: document.getElementById('stuZaloPhone').value.trim(),
        clb: document.getElementById('stuClb').value.trim() || 'CLB Võ Đường Trung Tâm',
        belt: document.getElementById('stuBelt').value.trim() || 'Lam đai',
        baseFee: money(document.getElementById('stuBaseFee').value,300000),
        discount:money(document.getElementById('stuDiscount').value),
        examBatch:document.getElementById('stuExamBatch').value.trim(),
        beltDate:document.getElementById('stuBeltDate').value,
        status: appData.students.find(s=>s.id===id)?.status||document.getElementById('stuStatus').value,
        statusHistory:appData.students.find(s=>s.id===id)?.statusHistory||[],
        address: document.getElementById('stuAddress').value.trim(),
        
      };
      if(!validEnrollmentDate(obj.enrollmentDate))return showToast('Ngày vào học không hợp lệ hoặc sau ngày hiện tại.','error');
      if(obj.birthYear&&(!/^(19|20)\d{2}$/.test(obj.birthYear)||obj.birthYear>dateVN().slice(0,4)))return showToast('Năm sinh không hợp lệ.','error');
      if (!obj.name || !obj.studentCode) return showToast('Cần nhập họ tên và mã môn sinh.', 'error');
      if(appData.students.some(x=>x.id!==id&&normalizeVN(x.studentCode)===normalizeVN(obj.studentCode))) return showToast('Mã môn sinh đã tồn tại.', 'error');
      if(obj.discount>obj.baseFee) return showToast('Miễn giảm không được vượt học phí gốc.', 'error');
      const birthChoice=document.getElementById('stuUseBirthPassword');
      if(birthChoice?.dataset.autoDob==='1'&&!id){birthChoice.checked=!!studentBirthDatePassword(obj.dob);document.getElementById('stuPasswordInput').value=studentBirthDatePassword(obj.dob);}
      const password=document.getElementById('stuPasswordInput').value;
      if(password&&!validPassword(password))return showToast('Mật khẩu tạm cần từ 8 ký tự.','error');
      const useBirthDate=!!document.getElementById('stuUseBirthPassword')?.checked;
      if(useBirthDate){
        if(id&&studentHasAccount(id))return showToast('Môn sinh đã có tài khoản; không cấp lại bằng ngày sinh.','error');
        if(!studentBirthDatePassword(obj.dob))return showToast('Cần nhập đầy đủ ngày, tháng, năm sinh hợp lệ.','error');
        if(!confirm('Cấp mật khẩu tạm theo ngày sinh cho '+obj.name+'? Ngày sinh dễ đoán. Chỉ cấp khi đã xác minh người dùng và họ sẵn sàng đổi mật khẩu ngay.'))return;
      }
      if (id) {
        const idx = appData.students.findIndex(x => x.id === id);
        if (idx >= 0) appData.students[idx] = obj;

      } else {
        appData.students.push(obj);

      }
      if(!await saveAppData())return;
      document.getElementById('stuEditId').value=obj.id;
      if(obj.enrollmentDate&&(appData.students.find(s=>s.id===obj.id)?.enrollmentDate||'')!==obj.enrollmentDate){showToast('Hồ sơ đã lưu nhưng ngày vào học chưa được máy chủ ghi nhận. Kiểm tra phiên bản server/domain.mjs.','error');return;}
      if(password||useBirthDate){
        setBusy(true);
        try{acceptSnapshot(await api('student_password',useBirthDate?{studentId:obj.id,mode:'dob'}:{studentId:obj.id,password}));showToast('Đã lưu hồ sơ và cấp mật khẩu tạm. Cần đổi ở lần đăng nhập đầu tiên.');}
        catch(e){showToast('Hồ sơ đã lưu nhưng tài khoản chưa cấp được: '+e.message,'error');return;}
        finally{setBusy(false);}
      }else showToast('Đã lưu hồ sơ lên máy chủ.');
      document.getElementById('stuPasswordInput').value='';closeStudentModal();renderStudents();
    }

    function configureLeaveUI(){
      const filter=document.getElementById('stuStatusFilter');
      if(filter&&!Array.from(filter.options).some(x=>x.value==='Tạm nghỉ'))filter.add(new Option('Tạm nghỉ','Tạm nghỉ'));
      const sel=document.getElementById('stuStatus');
      if(sel&&!document.getElementById('leaveProfileButton')){
        const btn=document.createElement('button');btn.id='leaveProfileButton';btn.type='button';btn.className='hidden mt-2 text-sm font-bold text-blue-700 dark:text-blue-300 underline';
        btn.onclick=()=>{const id=document.getElementById('stuEditId').value;if(confirm('Mở quản lý trạng thái? Các thay đổi hồ sơ chưa lưu sẽ không được giữ.')){closeStudentModal();deleteStudent(id);}};
        sel.after(btn);
      }
      if(document.getElementById('leaveDialog'))return;
      const dlg=document.createElement('dialog');dlg.id='leaveDialog';dlg.className='rounded-2xl border border-slate-200 shadow-xl p-0 w-full max-w-lg bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100';
      dlg.style.cssText='margin:auto;max-height:90vh;max-width:min(94vw,32rem);overflow:auto;';
      dlg.innerHTML=`<form id="leaveForm" class="p-5 space-y-4">
        <h3 class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Quản lý trạng thái môn sinh</h3>
        <p id="leaveName" class="font-bold"></p>
        <div id="leaveHistory" class="text-xs bg-slate-100 dark:bg-slate-700 rounded-lg p-3 max-h-40 overflow-auto"></div>
        <label class="block text-sm font-bold">Thao tác<select id="leaveAction" class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"><option value="Tạm nghỉ">Tạm nghỉ có ngày trở lại</option><option value="Đang học">Đi học lại / hủy lịch nghỉ chưa bắt đầu</option><option value="Nghỉ học">Nghỉ học (chưa có ngày trở lại)</option></select></label>
        <label class="block text-sm font-bold">Ngày có hiệu lực<input id="leaveStart" type="date" required class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"></label>
        <label id="leaveReturnWrap" class="block text-sm font-bold">Ngày học lại (tự động)<input id="leaveReturn" type="date" class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"></label>
        <label class="block text-sm font-bold">Lý do / ghi chú (không bắt buộc)<textarea id="leaveReason" maxlength="250" rows="2" class="w-full mt-1 rounded-lg border border-slate-300 p-2 bg-white dark:bg-slate-700"></textarea></label>
        <p class="text-xs text-slate-500">Giữ nguyên mã, học phí đã thu và điểm danh đã ghi. Lưu sẽ thay lịch tương lai; mốc đã qua được giữ nguyên. Nghỉ trọn tháng: miễn thu nếu chưa đóng.</p>
        <div class="flex justify-end gap-2"><button id="leaveCancel" type="button" class="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold">Hủy</button><button id="leaveSave" type="submit" class="px-4 py-2 rounded-lg bg-vvnBlue text-white font-bold">Lưu thay đổi</button></div>
      </form>`;
      document.body.append(dlg);
      dlg.querySelector('#leaveCancel').onclick=()=>dlg.close();
      dlg.querySelector('#leaveAction').onchange=()=>updateLeaveForm();
      dlg.querySelector('#leaveStart').onchange=()=>updateLeaveForm();
      dlg.querySelector('#leaveForm').onsubmit=saveLeaveStatus;
    }
    let leaveStudentId='';
    function updateLeaveForm(){
      const temp=document.getElementById('leaveAction').value==='Tạm nghỉ', ret=document.getElementById('leaveReturn');
      document.getElementById('leaveReturnWrap').classList.toggle('hidden',!temp);
      ret.required=temp;ret.disabled=!temp;
      const start=document.getElementById('leaveStart').value;
      const d=new Date(start+'T00:00:00Z');if(!isNaN(d.getTime())){d.setUTCDate(d.getUTCDate()+1);ret.min=d.toISOString().slice(0,10);}
    }
    function deleteStudent(stuId){
      if(!guard('admin')||busy)return;
      const st=appData.students.find(s=>s.id===stuId);if(!st)return;
      configureLeaveUI();leaveStudentId=stuId;
      const today=dateVN(),h=st.statusHistory||[];
      document.getElementById('leaveName').textContent=st.name+' · '+st.studentCode+' · '+statusOn(st);
      document.getElementById('leaveHistory').innerHTML='<strong>Mốc trạng thái</strong><div>Ban đầu: '+esc(st.status)+'</div>'+h.map(e=>'<div class="mt-1">'+esc(e.date.split('-').reverse().join('/'))+' · '+esc(e.status)+(e.date>today?' (dự kiến)':'')+(e.reason?' · '+esc(e.reason):'')+'</div>').join('');
      const start=document.getElementById('leaveStart');
      const completed=h.filter(e=>e.date<today).at(-1)?.date;
      const min=today.slice(0,7)+'-01';
      if(completed&&completed>=min){const d=new Date(completed+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);start.min=d.toISOString().slice(0,10);}else start.min=min;
      start.value=today;
      document.getElementById('leaveAction').value=statusOn(st)==='Đang học'?'Tạm nghỉ':'Đang học';
      document.getElementById('leaveReturn').value=h.find(e=>e.date>today&&e.status==='Đang học')?.date||'';
      document.getElementById('leaveReason').value='';updateLeaveForm();
      document.getElementById('leaveDialog').showModal();
    }
    async function saveLeaveStatus(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const st=appData.students.find(s=>s.id===leaveStudentId);if(!st)return;
      const today=dateVN(),date=document.getElementById('leaveStart').value,action=document.getElementById('leaveAction').value,back=document.getElementById('leaveReturn').value,reason=document.getElementById('leaveReason').value.trim(),history=st.statusHistory||[];
      if(!date||date<today.slice(0,7)+'-01'||history.some(x=>x.date>=date&&x.date<today)||action==='Tạm nghỉ'&&(!back||back<=date))return showToast('Ngày không phù hợp hoặc trùng mốc đã qua.','error');
      const next=history.filter(x=>x.date<date&&x.date<=today);
      next.push({date,status:action,reason});
      if(action==='Tạm nghỉ')next.push({date:back,status:'Đang học',reason:'Học lại theo lịch'});
      if(next.length>240)return showToast('Đã đạt giới hạn mốc trạng thái.','error');
      if(!confirm('Lưu thay đổi trạng thái của '+st.name+' từ '+date+'? Lịch tương lai trước đó (nếu có) sẽ được thay thế.'))return;
      st.statusHistory=next;
      const dlg=document.getElementById('leaveDialog'),save=document.getElementById('leaveSave');save.disabled=true;
      try{if(await saveAppData()){dlg.close();refreshVisible();showToast('Đã lưu lịch trạng thái môn sinh.');}}finally{save.disabled=false;}
    }

    async function permanentlyDeleteStudent(stuId) {
      if(!guard('admin')||busy||!safeId(stuId))return;
      const st=appData.students.find(s=>s.id===stuId);if(!st)return showToast('Không tìm thấy môn sinh.','warning');
      // Inform the admin early; the server repeats these checks on locked, current data.
      const blocked=v8.enabled?'':studentDeletionBlockReason(st);
      if(blocked)return showToast(blocked,'warning');
      if(v8.enabled?!confirm('Chuyển '+st.name+' ('+st.studentCode+') vào thùng rác? Điểm danh và học phí của hồ sơ tạm không xuất hiện trong báo cáo; tài khoản bị khóa. Có thể khôi phục sau. Dữ liệu tháng đã khóa sẽ không được chuyển.'):!confirm('XÓA VĨNH VIỄN môn sinh '+st.name+' ('+st.studentCode+')? Hồ sơ và lịch sử trạng thái sẽ bị xóa khỏi danh sách, tài khoản môn sinh liên quan sẽ bị khóa. Thao tác này không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      try{
        acceptSnapshot(await api('student_delete',{studentId:stuId,revision,...(v8.enabled?{confirmed:true}:{})}));
        renderStudents();showToast('Đã xóa môn sinh khỏi danh sách.');
      }catch(e){
        if(e.status===401)clearLocalSession();
        else if(e.status===409){try{acceptSnapshot(await api('me'));renderStudents();}catch{}}
        showToast(e.message+' Chưa xác nhận được việc xóa.','error');
      }finally{setBusy(false);}
    }

    // ==========================================
    // ATTENDANCE (C / V / T / L) BY CLUB & SCHEDULE
    // ==========================================
    function setAttendanceSchedule(mode) {
      attendanceSchedule = mode === '357' ? '357' : '246';
      const btn246 = document.getElementById('attSchedule246');
      const btn357 = document.getElementById('attSchedule357');
      if (btn246 && btn357) {
        btn246.className = attendanceSchedule === '246'
          ? 'px-3 py-1 rounded-lg text-xs font-bold bg-vvnBlueLight text-white shadow'
          : 'px-3 py-1 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200';
        btn357.className = attendanceSchedule === '357'
          ? 'px-3 py-1 rounded-lg text-xs font-bold bg-vvnBlueLight text-white shadow'
          : 'px-3 py-1 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200';
      }
      renderAttendanceTable();
    }

    function populateAttendanceClubFilter() {
      const sel = document.getElementById('attClbFilter');
      if (!sel) return;
      const prev = sel.value || 'all';
      const clubs = Array.from(new Set(appData.students.filter(s=>attendanceMonthStudent(s,getCurrentMonth())).map(s => (s.clb || '').trim()).filter(Boolean))).sort();
      sel.innerHTML = `<option value="all">Tất cả CLB</option>` +
        clubs.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      sel.value = clubs.includes(prev) ? prev : 'all';
    }

    function getScheduleDatesForMonth(monthStr, scheduleMode) {
      const [yearStr, monStr] = String(monthStr || '').split('-');
      const year = Number(yearStr);
      const month = Number(monStr);
      if (!year || !month) return [];
      const daysInMonth = new Date(year, month, 0).getDate();
      // JS getDay(): 0=CN, 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7
      const targetDays = scheduleMode === '357' ? [2, 4, 6] : [1, 3, 5];
      const dayLabels = { 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7' };
      const results = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(year, month - 1, d);
        const dow = dt.getDay();
        if (targetDays.includes(dow)) {
          const dd = String(d).padStart(2, '0');
          const mm = String(month).padStart(2, '0');
          results.push({
            key: `${year}-${mm}-${dd}`,
            dayLabel: dayLabels[dow],
            dateLabel: `${dd}/${mm}`
          });
        }
      }
      return results;
    }

    function getFilteredAttendanceStudents() {
      const clb=document.getElementById('attClbFilter')?.value||'all';
      return appData.students.filter(s=>attendanceMonthStudent(s,getCurrentMonth())&&(clb==='all'||s.clb.trim()===clb));
    }

    // Attendance drafts are kept separate from the last server-confirmed snapshot.
    // The existing save API retains its transactional revision check and all role validation.
    const attendanceDrafts=new Map();
    let attendanceFlight=null,attendanceTimer=null,attendanceFirstEdit=0,attendanceError='',attendanceRecovering=false,attendanceEpoch=0,attendanceOwnsBusy=false,attendanceLockedMonth='',attendanceLockedNodes=[];
    const ATTENDANCE_ORDER=['','C','V','T','P','L'];
    const attendanceKey=(id,day)=>id+'|'+day;
    const attendanceConfirmed=(id,day)=>appData.attendance[day.slice(0,7)]?.[id]?.[day]||'';
    function attendanceValue(id,day){
      return attendanceDrafts.get(attendanceKey(id,day))?.value??attendanceConfirmed(id,day);
    }
    function attendanceCellClass(val){
      return val==='C'?'bg-emerald-500 text-white':val==='V'?'bg-rose-500 text-white':val==='T'?'bg-amber-400 text-vvnBlue':val==='P'?'bg-blue-500 text-white':val==='L'?'bg-purple-500 text-white':'bg-slate-100 dark:bg-slate-700 text-slate-400';
    }
    const attendanceStatusLabel=val=>({C:'Có mặt',V:'Vắng',T:'Đi trễ',P:'Nghỉ có phép',L:'Lễ/Tết'})[val]||'Chưa điểm danh';
    function attendanceHasPending(){return attendanceDrafts.size>0||!!attendanceFlight||attendanceRecovering;}
    function attendanceBeforeUnload(e){
      if(attendanceHasPending()){e.preventDefault();e.returnValue='';}
    }
    function attendanceLock(active){
      if(active&&!attendanceOwnsBusy){
        attendanceOwnsBusy=true;busy=true;attendanceLockedMonth=getCurrentMonth();
        // Keep only the attendance panel interactive; other mutation/navigation flows remain locked.
        const panel=document.getElementById('tab-attendance'),app=document.getElementById('mainApp');
        if(panel&&app&&app.contains(panel)){
          for(let node=panel;node&&node!==app;node=node.parentElement){
            for(const sibling of node.parentElement?.children||[]){
              if(sibling!==node&&!sibling.inert){sibling.inert=true;attendanceLockedNodes.push(sibling);}
            }
          }
        }
        window.addEventListener('beforeunload',attendanceBeforeUnload);
      }else if(!active&&attendanceOwnsBusy){
        for(const node of attendanceLockedNodes)node.inert=false;
        attendanceLockedNodes=[];attendanceOwnsBusy=false;attendanceLockedMonth='';busy=false;
        window.removeEventListener?.('beforeunload',attendanceBeforeUnload);
      }
    }
    function clearAttendanceTimer(){
      if(attendanceTimer!==null)clearTimeout(attendanceTimer);
      attendanceTimer=null;attendanceFirstEdit=0;
    }
    function resetAttendanceQueue(){
      attendanceEpoch++;clearAttendanceTimer();attendanceDrafts.clear();attendanceFlight=null;attendanceError='';attendanceRecovering=false;attendanceLock(false);
    }
    function updateAttendanceSyncUI(){
      const pending=attendanceHasPending(),count=attendanceDrafts.size,wasLocked=attendanceOwnsBusy;
      if(!pending)attendanceError='';
      attendanceLock(pending);
      const status=document.getElementById('attendanceSyncStatus'),save=document.getElementById('attendanceSyncSave'),discard=document.getElementById('attendanceSyncDiscard'),global=document.getElementById('saveState');
      const text=rolePreview?'Chế độ xem trước · không ghi dữ liệu':attendanceError?(count+' ô chưa xác nhận lưu. '+attendanceError):attendanceRecovering?'Đang kiểm tra dữ liệu máy chủ…':attendanceFlight?'Đang lưu điểm danh · '+count+' ô chờ xác nhận':count?'Đã chọn '+count+' ô · tự động lưu…':'Đã đồng bộ điểm danh';
      if(status){status.textContent=text;status.className='text-xs font-bold '+(attendanceError?'text-rose-600 dark:text-rose-400':pending?'text-amber-700 dark:text-amber-300':'text-emerald-700 dark:text-emerald-400');}
      if(save){save.disabled=!count||!!attendanceFlight||attendanceRecovering;save.textContent=attendanceError?'Thử lưu lại':'Lưu ngay';}
      if(discard){discard.disabled=!count||!!attendanceFlight||attendanceRecovering;discard.classList.toggle('hidden',!count);}
      if(global&&(pending||wasLocked))global.textContent=attendanceError?'Điểm danh chưa lưu':pending?'Đang đồng bộ điểm danh…':'Đã đồng bộ';
      renderDailyAttendanceStats();
    }
    // The single-date input remains a quick choice; chips allow arbitrary multiple dates.
    const bulkDateSets={student:new Set(),coach:new Set()};
    const bulkDateInputId=scope=>scope==='coach'?'coachPayBulkDate':'attDaySelect';
    function bulkDayOptions(scope){
      const m=getCurrentMonth(),today=dateVN();
      return scope==='coach'
        ?coachPayCalendar(m).filter(d=>d.date<=today).map(d=>({key:d.date,label:d.label+' '+d.date.slice(8,10)+'/'+d.date.slice(5,7)}))
        :getScheduleDatesForMonth(m,attendanceSchedule).filter(d=>d.key<=today).map(d=>({key:d.key,label:d.dayLabel+' '+d.dateLabel}));
    }
    function selectedBulkDays(scope){
      const picked=bulkDateSets[scope],input=document.getElementById(bulkDateInputId(scope));
      return picked.size?[...picked].sort():input?.value?[input.value]:[];
    }
    function validBulkDays(scope,days){
      const valid=new Set(bulkDayOptions(scope).map(d=>d.key));
      return days.length>0&&days.every(d=>valid.has(d));
    }
    function setBulkDays(scope,days){
      const set=bulkDateSets[scope];set.clear();for(const d of days)set.add(d);
      const input=document.getElementById(bulkDateInputId(scope));
      if(input)input.value=set.size===1?[...set][0]:'';
    }
    function bulkDateControls(scope){
      return `<div id="${scope}BulkDates" class="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 space-y-2">
        <div class="flex flex-wrap gap-2 justify-between items-center"><strong id="${scope}BulkDateCount" class="text-xs text-vvnBlue dark:text-vvnYellow" aria-live="polite">Chọn nhiều ngày</strong><div class="flex gap-2"><button type="button" onclick="selectBulkDates('${scope}',true)" class="px-2 py-1 rounded-md bg-blue-50 dark:bg-slate-700 text-blue-700 dark:text-blue-200 text-xs font-bold">Chọn tất cả ngày</button><button type="button" onclick="selectBulkDates('${scope}',false)" class="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-700 text-xs font-bold">Bỏ chọn ngày</button></div></div>
        <div id="${scope}BulkDateChips" class="flex gap-1.5 flex-wrap" role="group" aria-label="Chọn ngày điểm danh"></div></div>`;
    }
    function renderBulkDateControls(scope){
      const options=bulkDayOptions(scope),valid=new Set(options.map(d=>d.key)),raw=selectedBulkDays(scope),dates=raw.filter(d=>valid.has(d));
      if(dates.length!==raw.length)setBulkDays(scope,dates);
      const chosen=new Set(dates),box=document.getElementById(scope+'BulkDateChips'),label=document.getElementById(scope+'BulkDateCount');
      if(label)label.textContent='Đã chọn '+dates.length+'/'+options.length+' ngày';
      if(box)box.innerHTML=options.map(d=>`<button type="button" data-date="${d.key}" aria-pressed="${chosen.has(d.key)}" onclick="toggleBulkDate('${scope}','${d.key}')" class="px-2.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap ${chosen.has(d.key)?'bg-vvnBlue text-white border-vvnBlue dark:bg-blue-700':'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600'}">${chosen.has(d.key)?'✓ ':''}${esc(d.label)}</button>`).join('')||'<span class="text-xs text-slate-500">Chưa có ngày có thể điểm danh trong tháng/lịch này.</span>';
    }
    function bulkDateSelectionAllowed(scope){
      return !rolePreview&&(scope==='coach'?allowed('admin')&&!busy:scope==='student'&&(allowed('admin')||allowed('coach'))&&(!busy||attendanceOwnsBusy)&&!attendanceRecovering);
    }
    function notifyBulkDateChange(scope){
      renderBulkDateControls(scope);if(scope==='coach')updateCoachPayBulkUI();
      else{
        const days=selectedBulkDays('student'),input=document.getElementById('attendanceStatsDate');
        if(input&&days.length===1){attendanceStatsMonth=getCurrentMonth();input.value=days[0];}
        renderDailyAttendanceStats();
      }
    }
    function singleBulkDateChanged(scope){
      if(!bulkDateSelectionAllowed(scope))return;
      bulkDateSets[scope].clear();notifyBulkDateChange(scope);
    }
    function toggleBulkDate(scope,day){
      if(!bulkDateSelectionAllowed(scope)||!bulkDayOptions(scope).some(d=>d.key===day))return;
      const chosen=new Set(selectedBulkDays(scope));
      if(chosen.has(day))chosen.delete(day);else chosen.add(day);
      setBulkDays(scope,chosen);notifyBulkDateChange(scope);
    }
    function selectBulkDates(scope,all){
      if(!bulkDateSelectionAllowed(scope))return;
      setBulkDays(scope,all?bulkDayOptions(scope).map(d=>d.key):[]);notifyBulkDateChange(scope);
    }
    function bulkDaysLabel(days){return days.map(d=>d.split('-').reverse().join('/')).join(', ');}
    // Daily attendance summary follows the current month, CLB and selected day.
    let attendanceStatsMonth='';
    function coachDailyCount(day,club){
      if(allowed('admin')){
        const names=new Set(coachPayRows(day.slice(0,7)).filter(r=>(club==='all'||r.club===club)&&Number(r.days?.[day]||0)>0).map(r=>r.name.trim().normalize('NFC').toLocaleLowerCase('vi-VN')));
        return names.size;
      }
      if(!allowed('coach')||!appData.coachAttendanceStats)return null;
      const rec=appData.coachAttendanceStats[day.slice(0,7)]?.[day];
      return club==='all'?(rec?.total||0):(rec?.clubs?.find(x=>x[0]===club)?.[1]||0);
    }
    function getDailyAttendanceStats(day){
      const month=getCurrentMonth(),club=document.getElementById('attClbFilter')?.value||'all';
      if(!coachPayDateOK(day)||day.slice(0,7)!==month||!allowed('admin')&&!allowed('coach'))return null;
      const scheduled=getScheduleDatesForMonth(month,attendanceSchedule).some(d=>d.key===day);
      const counts={present:0,absent:0,excused:0,holiday:0,unmarked:0,late:0,coaches:coachDailyCount(day,club),scheduled};
      for(const st of getFilteredAttendanceStudents()){
        if(!canAttend(st,day))continue;
        const v=attendanceValue(st.id,day);
        if(v==='C'||v==='T'){counts.present++;if(v==='T')counts.late++;}
        else if(v==='V')counts.absent++;
        else if(v==='P')counts.excused++;
        else if(v==='L')counts.holiday++;
        else if(scheduled&&(!st.enrollmentDate||st.enrollmentDate<=day))counts.unmarked++;
      }
      return counts;
    }
    function configureAttendanceStats(){
      const panel=document.getElementById('tab-attendance');
      if(!panel||document.getElementById('attendanceDailyStats'))return;
      const box=document.createElement('section');box.id='attendanceDailyStats';
      box.className='bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3';
      box.innerHTML=`<div class="flex flex-wrap gap-2 items-center justify-between"><h3 class="text-sm font-extrabold text-vvnBlue dark:text-vvnYellow">Thống kê điểm danh theo ngày</h3><label class="text-xs font-bold flex items-center gap-2">Ngày thống kê <input id="attendanceStatsDate" type="date" onchange="renderDailyAttendanceStats()" class="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label></div><div id="attendanceStatsCards" class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2"></div><p id="attendanceStatsNote" class="text-xs text-slate-500" role="status"></p>`;
      (document.getElementById('attendanceSyncStatus')?.parentElement?.parentElement||panel.firstElementChild)?.after(box);
      if(!box.parentElement)panel.appendChild(box);
    }
    function renderDailyAttendanceStats(){
      const input=document.getElementById('attendanceStatsDate'),cards=document.getElementById('attendanceStatsCards'),note=document.getElementById('attendanceStatsNote');
      if(!input||!cards)return;
      const m=getCurrentMonth(),today=dateVN(),last=coachPayCalendar(m).at(-1)?.date||'',max=last<today?last:today,min=m+'-01';
      if(attendanceStatsMonth!==m||!input.value||input.value.slice(0,7)!==m||!coachPayDateOK(input.value)){
        attendanceStatsMonth=m;input.value=min<=max?max:'';
      }
      input.min=min;input.max=max;input.disabled=!last||min>max;
      const stats=getDailyAttendanceStats(input.value);
      if(!stats){cards.innerHTML='<p class="col-span-full text-xs text-slate-500">Chưa có ngày thống kê hợp lệ.</p>';if(note)note.textContent='';return;}
      const items=[['Môn sinh đi học',stats.present,'text-emerald-600'],['Môn sinh vắng',stats.absent,'text-rose-600'],['Nghỉ có phép',stats.excused,'text-blue-600'],['Nghỉ lễ',stats.holiday,'text-purple-600'],['Chưa điểm danh',stats.unmarked,'text-slate-500'],['HLV đã chấm công',stats.coaches===null?'—':stats.coaches,'text-vvnBlue dark:text-vvnYellow']];
      cards.innerHTML=items.map(([label,num,cls])=>`<div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3"><p class="text-xs font-bold text-slate-500">${label}</p><p class="text-xl font-extrabold ${cls}">${num}</p></div>`).join('');
      if(note)note.textContent='Đi học gồm cả '+stats.late+' môn sinh đi trễ. HLV được tính nếu đã chấm công ít nhất một buổi trong ngày. '+(!stats.scheduled?'Ngày không thuộc lịch đang chọn; chỉ đếm các ô đã ghi nhận. ':'')+(stats.coaches===null?'Chưa có số liệu HLV từ máy chủ. ':'')+(attendanceHasPending()?'Có điểm danh đang chờ đồng bộ.':'');
    }
    function configureExcusedAttendanceUI(){
      const label=document.getElementById('attMonthLabel');
      const info=label?.parentElement?.parentElement?.querySelector('p');
      if(info&&!info.dataset.attendanceLabels){info.dataset.attendanceLabels='1';info.innerHTML='Chạm từng ô: <strong>C</strong> Có mặt · <strong>V</strong> Vắng · <strong>T</strong> Đi trễ · <strong class="text-blue-600">P</strong> Nghỉ có phép · <strong>L</strong> Lễ/Tết. P, L không tính vào tỷ lệ vắng. N là tạm nghỉ hoặc nghỉ học. — là chưa vào học.';}
      const daySelect=document.getElementById('attDaySelect'),actions=daySelect?.parentElement;
      if(actions&&!document.getElementById('attendanceBulkClear')){
        const mark=actions.querySelector("button[onclick=\"markAllAttendance('C')\"]");
        if(mark){mark.textContent='Điểm danh đồng loạt (C)';mark.title='Có mặt đồng loạt cho các ngày đã chọn';}
        const clear=document.createElement('button');clear.id='attendanceBulkClear';clear.type='button';
        clear.className='px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200 text-xs font-bold';
        clear.textContent='Xóa điểm danh đồng loạt';clear.addEventListener('click',()=>markAllAttendance(''));
        if(mark)mark.after(clear);else actions.appendChild(clear);
        const wrap=document.createElement('div');wrap.className='w-full';wrap.innerHTML=bulkDateControls('student');actions.appendChild(wrap);
        daySelect.addEventListener('change',()=>singleBulkDateChanged('student'));
      }
      const panel=document.getElementById('tab-attendance');
      if(panel&&!document.getElementById('attendanceSyncStatus')){
        const box=document.createElement('div');
        box.className='flex flex-wrap gap-2 items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800';
        box.innerHTML='<div><p id="attendanceSyncStatus" role="status" aria-live="polite" class="text-xs font-bold text-emerald-700">Đã đồng bộ điểm danh</p><p class="text-xs text-slate-500 mt-1">Ô có viền vàng đang chờ xác nhận. Chờ lưu xong trước khi rời trang.</p></div><div class="flex gap-2"><button id="attendanceSyncSave" type="button" onclick="requestAttendanceSave()" class="px-3 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold text-xs disabled:opacity-40" disabled>Lưu ngay</button><button id="attendanceSyncDiscard" type="button" onclick="discardAttendanceDrafts()" class="hidden px-3 py-2 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs" disabled>Bỏ thay đổi chưa lưu</button></div>';
        panel.firstElementChild?.after(box);
        updateAttendanceSyncUI();
      }
      configureAttendanceStats();
    }
    function attendanceRate(s,sessions){
      let absent=0,total=0;
      for(const date of sessions){if(s.enrollmentDate&&date.key<s.enrollmentDate)continue;const val=attendanceValue(s.id,date.key);if(['C','V','T'].includes(val))total++;if(val==='V')absent++;}
      return total?Math.round(absent/total*100):0;
    }
    function attendanceCellProps(s,sess,today){
      const val=attendanceValue(s.id,sess.key),beforeEnrollment=!!s.enrollmentDate&&sess.key<s.enrollmentDate,status=beforeEnrollment?'Chưa vào học':statusOn(s,sess.key),off=status!=='Đang học',pending=attendanceDrafts.has(attendanceKey(s.id,sess.key));
      return {text:val||(beforeEnrollment?'—':off?'N':'-'),label:s.name+' - '+sess.dateLabel+': '+(!val&&off?status:attendanceStatusLabel(val))+(pending?' · Chưa xác nhận lưu':''),title:sess.dayLabel+' '+sess.dateLabel+(off?' · '+status:sess.key>today?' · Chưa đến ngày học':' · '+attendanceStatusLabel(val))+(pending?' · Chưa xác nhận lưu':''),disabled:!!rolePreview||monthLocked(sess.key.slice(0,7))||sess.key>today||off,cls:'w-8 h-8 rounded-lg font-extrabold '+attendanceCellClass(val)+(pending?' ring-2 ring-amber-400 ring-offset-1':'')};
    }
    function renderAttendanceTable() {
      configureExcusedAttendanceUI();
      populateAttendanceClubFilter();
      const m=getCurrentMonth(),today=dateVN();
      document.getElementById('attMonthLabel').textContent=formatMonthDisplay(m);
      const sessions=getScheduleDatesForMonth(m,attendanceSchedule),filteredStudents=getFilteredAttendanceStudents();
      const day=document.getElementById('attDaySelect');const prev=day.value;day.innerHTML='<option value="">Chọn buổi</option>'+sessions.filter(x=>x.key<=today).map(x=>`<option value="${x.key}">${x.dayLabel} ${x.dateLabel}</option>`).join('');day.value=sessions.some(x=>x.key===prev&&x.key<=today)?prev:'';renderBulkDateControls('student');
      document.getElementById('attendanceHeadRow').innerHTML=
        '<th class="px-3 py-3 min-w-[160px] sticky left-0 bg-vvnBlue z-10">Môn sinh</th>'+sessions.map(x=>`<th class="px-2 py-2 text-center whitespace-nowrap leading-tight min-w-[46px]"><div class="text-vvnYellow text-[11px] font-extrabold">${x.dayLabel}</div><div class="text-[10px] font-semibold text-blue-100">${x.dateLabel}</div></th>`).join('')+'<th class="px-3 py-3 text-center whitespace-nowrap">% Vắng</th>';
      document.getElementById('attendanceTableBody').innerHTML=filteredStudents.map(s=>{
        const cells=sessions.map(sess=>{
          const x=attendanceCellProps(s,sess,today);
          return `<td class="p-1 text-center"><button id="att-cell-${esc(s.id)}-${sess.key}" type="button" onclick="cycleAttendance('${esc(s.id)}', '${sess.key}')" aria-label="${esc(x.label)}" ${x.disabled?'disabled':''} title="${esc(x.title)}" class="${x.cls}">${esc(x.text)}</button></td>`;
        }).join('');
        const rate=attendanceRate(s,sessions);
        return `<tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30"><td class="px-3 py-2 font-bold sticky left-0 bg-white dark:bg-slate-800 z-10">${esc(s.name)}<div class="text-[10px] font-normal text-slate-500">${esc(s.clb)}</div></td>${cells}<td id="att-rate-${esc(s.id)}" class="px-3 py-2 text-center font-extrabold ${rate>=50?'text-rose-600':'text-emerald-600'}">${rate}%</td></tr>`;
      }).join('')||`<tr><td colspan="${sessions.length+2}" class="p-6 text-center text-slate-500">Không có môn sinh nào trong CLB đã chọn.</td></tr>`;
      renderDailyAttendanceStats();v7ApplyAttendanceMode();
    }
    function refreshAttendanceCells(entries){
      const m=getCurrentMonth(),today=dateVN(),sessions=getScheduleDatesForMonth(m,attendanceSchedule),byDay=new Map(sessions.map(x=>[x.key,x])),byId=new Map(appData.students.map(s=>[s.id,s])),rates=new Set();
      for(const entry of entries){
        const s=byId.get(entry.id),sess=byDay.get(entry.day),el=document.getElementById('att-cell-'+entry.id+'-'+entry.day);
        if(!s||!sess||!el)continue;
        const x=attendanceCellProps(s,sess,today);el.textContent=x.text;el.className=x.cls;el.title=x.title;el.disabled=x.disabled;el.setAttribute('aria-label',x.label);rates.add(s.id);
      }
      for(const id of rates){const el=document.getElementById('att-rate-'+id);if(el){const rate=attendanceRate(byId.get(id),sessions);el.textContent=rate+'%';el.className='px-3 py-2 text-center font-extrabold '+(rate>=50?'text-rose-600':'text-emerald-600');}}
    }
    function stageAttendance(id,day,value){
      if(rolePreview)return;
      const key=attendanceKey(id,day),base=attendanceConfirmed(id,day),old=attendanceDrafts.get(key);
      // While a write is in flight, even returning to the previous confirmed value is a new intent.
      if(value===base&&!attendanceFlight?.has(key))attendanceDrafts.delete(key);
      else attendanceDrafts.set(key,{id,day,value,base:old?.base??base});
    }
    function scheduleAttendanceSave(){
      if(!attendanceDrafts.size){clearAttendanceTimer();return;}
      if(attendanceFlight||attendanceRecovering||attendanceError)return;
      const now=Date.now();if(!attendanceFirstEdit)attendanceFirstEdit=now;
      if(attendanceTimer!==null)clearTimeout(attendanceTimer);
      const delay=Math.max(0,Math.min(650,1600-(now-attendanceFirstEdit)));
      attendanceTimer=setTimeout(()=>{attendanceTimer=null;void flushAttendance();},delay);
    }
    function withAttendanceDrafts(batch){
      const proposed=structuredClone(appData);
      for(const {id,day,value} of batch.values()){
        const m=day.slice(0,7);
        if(value){proposed.attendance[m]||={};proposed.attendance[m][id]||={};proposed.attendance[m][id][day]=value;}
        else if(proposed.attendance[m]?.[id])delete proposed.attendance[m][id][day];
      }
      return proposed;
    }
    async function flushAttendance(){
      if(rolePreview)return;
      if(!currentSession||!attendanceDrafts.size||attendanceFlight||attendanceRecovering||attendanceError||busy&&!attendanceOwnsBusy)return;
      clearAttendanceTimer();
      const owner=currentSession.id,epoch=attendanceEpoch,batch=new Map(attendanceDrafts);
      attendanceFlight=batch;updateAttendanceSyncUI();
      try{
        const usePatch=v8.enabled;
        const result=usePatch?await api('attendance_patch',{revision,edits:[...batch.values()].map(({id,day,value})=>({id,day,value}))}):await api('save',{revision,data:withAttendanceDrafts(batch)});
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(usePatch){appData=withAttendanceDrafts(batch);revision=result.revision;lastConfirmed=structuredClone(appData);}else acceptSnapshot(result);
        // New taps made during the request remain queued. Only server-confirmed values are removed.
        for(const [key,e] of attendanceDrafts){
          const confirmed=attendanceConfirmed(e.id,e.day);
          if(confirmed===e.value)attendanceDrafts.delete(key);else attendanceDrafts.set(key,{...e,base:confirmed});
        }
        refreshAttendanceCells([...batch.values(),...attendanceDrafts.values()]);
      }catch(e){
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(e.status===401){clearLocalSession();showToast('Phiên đăng nhập đã hết hạn. Điểm danh chưa xác nhận lưu; đăng nhập lại và kiểm tra.','error');return;}
        attendanceError=e.status===409?(v8.enabled?e.message:'Dữ liệu đã thay đổi ở thiết bị khác. Thử lưu lại để kiểm tra xung đột.'):'Không xác nhận được lượt lưu. Kiểm tra kết nối rồi thử lại.';
        showToast('Điểm danh còn thay đổi chưa xác nhận lưu.','warning');
      }finally{
        if(epoch===attendanceEpoch&&currentSession?.id===owner){
          attendanceFlight=null;updateAttendanceSyncUI();
          if(!attendanceError&&attendanceDrafts.size)scheduleAttendanceSave();
        }
      }
    }
    async function requestAttendanceSave(){
      if(!currentSession||!attendanceDrafts.size||attendanceFlight||attendanceRecovering)return;
      if(!attendanceError){await flushAttendance();return;}
      const owner=currentSession.id,epoch=attendanceEpoch;
      attendanceRecovering=true;updateAttendanceSyncUI();
      let conflicts=0;
      try{
        const result=await api('me');
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        acceptSnapshot(result);
        const students=new Map(appData.students.map(s=>[s.id,s]));
        for(const [key,e] of attendanceDrafts){
          const current=attendanceConfirmed(e.id,e.day),student=students.get(e.id);
          if(!student||monthLocked(e.day.slice(0,7))||!canAttend(student,e.day)||e.day>dateVN()||current!==e.base&&current!==e.value){conflicts++;continue;}
          if(current===e.value)attendanceDrafts.delete(key);
          else attendanceDrafts.set(key,{...e,base:current});
        }
        attendanceError=conflicts?conflicts+' ô xung đột hoặc không còn quyền sửa. Không tự ghi đè; hãy bỏ thay đổi chưa lưu và đối chiếu lại.':'';
        renderAttendanceTable();
      }catch(e){
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(e.status===401){clearLocalSession();showToast('Phiên đăng nhập đã hết hạn. Hãy kiểm tra lại điểm danh sau khi đăng nhập.','error');return;}
        attendanceError='Không tải được dữ liệu mới nhất. Kiểm tra kết nối rồi thử lại.';
      }finally{
        if(epoch===attendanceEpoch&&currentSession?.id===owner){attendanceRecovering=false;updateAttendanceSyncUI();}
      }
      if(epoch===attendanceEpoch&&currentSession?.id===owner&&!attendanceError&&attendanceDrafts.size)await flushAttendance();
    }
    async function discardAttendanceDrafts(){
      if(!attendanceDrafts.size||attendanceFlight||attendanceRecovering||!currentSession)return;
      if(!confirm('Bỏ '+attendanceDrafts.size+' ô chưa xác nhận lưu và tải lại dữ liệu từ máy chủ? Các ô đã lưu không bị xóa.'))return;
      const owner=currentSession.id,epoch=attendanceEpoch;clearAttendanceTimer();attendanceRecovering=true;updateAttendanceSyncUI();
      try{
        const result=await api('me');if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        attendanceDrafts.clear();attendanceError='';acceptSnapshot(result);renderAttendanceTable();showToast('Đã tải lại điểm danh trên máy chủ.');
      }catch(e){
        if(epoch!==attendanceEpoch||currentSession?.id!==owner)return;
        if(e.status===401){clearLocalSession();return;}
        attendanceError='Chưa tải được dữ liệu máy chủ; các ô đang chờ vẫn được giữ.';
      }finally{
        if(epoch===attendanceEpoch&&currentSession?.id===owner){attendanceRecovering=false;updateAttendanceSyncUI();}
      }
    }
    function cycleAttendance(stuId,dateKey){
      if(rolePreview||monthLocked(dateKey.slice(0,7)))return;
      if(busy&&!attendanceOwnsBusy||attendanceRecovering)return;
      if(!canAttend(appData.students.find(s=>s.id===stuId),dateKey)||dateKey>dateVN()||!getScheduleDatesForMonth(getCurrentMonth(),attendanceSchedule).some(x=>x.key===dateKey))return;
      const cur=attendanceValue(stuId,dateKey);
      stageAttendance(stuId,dateKey,ATTENDANCE_ORDER[(ATTENDANCE_ORDER.indexOf(cur)+1)%ATTENDANCE_ORDER.length]);
      refreshAttendanceCells([{id:stuId,day:dateKey}]);
      updateAttendanceSyncUI();scheduleAttendanceSave();
    }
    function markAllAttendance(val){
      if(rolePreview||blockLockedMonth(getCurrentMonth()))return;
      if(busy&&!attendanceOwnsBusy||attendanceRecovering||!['','C','L'].includes(val)||!allowed('admin')&&!allowed('coach'))return;
      const dates=selectedBulkDays('student');
      if(!validBulkDays('student',dates))return showToast('Chọn một hoặc nhiều buổi đã đến hạn trong lịch đang chọn.','warning');
      const students=getFilteredAttendanceStudents(),changed=[];
      for(const date of dates)for(const st of students)if(canAttend(st,date)&&attendanceValue(st.id,date)!==val)changed.push({id:st.id,day:date});
      if(!changed.length)return showToast(val?'Không có ô cần đổi trạng thái.':'Các ngày chọn chưa có điểm danh để xóa.','warning');
      const club=document.getElementById('attClbFilter')?.value||'all',scope=club==='all'?'các CLB đang được hiển thị':club,dayLabel=bulkDaysLabel(dates),people=new Set(changed.map(x=>x.id)).size;
      const overwrite=changed.filter(x=>attendanceValue(x.id,x.day)).length;
      const prompt=val?'Đánh dấu '+attendanceStatusLabel(val)+' cho '+people+' môn sinh ('+scope+'), '+dates.length+' ngày: '+dayLabel+'? '+changed.length+' ô sẽ thay đổi.'+(overwrite?' '+overwrite+' ô đã điểm danh sẽ được thay bằng trạng thái mới.':''):'Xóa điểm danh ngày '+dayLabel+' của '+people+' môn sinh ('+scope+')? '+changed.length+' ô về trạng thái chưa điểm danh; không xóa hồ sơ hay dữ liệu ngày khác.';
      if(!confirm(prompt))return;
      for(const x of changed)stageAttendance(x.id,x.day,val);
      refreshAttendanceCells(changed);
      updateAttendanceSyncUI();scheduleAttendanceSave();
    }

    // ==========================================
    // TUITION & RECEIPT
    // ==========================================
    function exportAttendanceCSV(){
      if(!allowed('admin')&&!allowed('coach'))return;
      if(attendanceHasPending())return showToast('Hãy lưu xong điểm danh trước khi xuất Excel.','warning');
      const m=getCurrentMonth(),days=getScheduleDatesForMonth(m,attendanceSchedule);
      const rows=getFilteredAttendanceStudents().map(st=>{const rec=appData.attendance[m]?.[st.id]||{};return [st.studentCode,st.name,st.clb,...days.map(x=>rec[x.key]||(st.enrollmentDate&&x.key<st.enrollmentDate?'Chưa vào học':statusOn(st,x.key)!=='Đang học'?'Nghỉ':'')),days.filter(x=>rec[x.key]==='P').length,getStudentAbsenceRate(st.id,m)];});
      downloadExcelTable('diem-danh-'+m+'.xlsx',[['Mã số','Họ tên','Đơn vị',...days.map(x=>x.dateLabel+'/'+m.slice(0,4)),'Số buổi nghỉ có phép','Tỷ lệ vắng (%)'],...rows],{sheetName:'Điểm danh',widths:[15,30,35,...days.map(()=>14),23,17],textCols:[0],centerCols:days.map((_,i)=>i+3),percentCols:[days.length+4],freezeCols:3});
    }
    function onTuitionMonthChange(val) {
      if (!val) return;
      const gp = document.getElementById('globalMonthPicker');
      if (gp) gp.value = val;
      renderTuitionTable();renderLedger();
    }

    function setTuitionPillFilter(val) {
      tuitionPillFilter = val;
      renderTuitionTable();
    }

    function populateTuitionClubFilter() {
      const sel = document.getElementById('tuitionClbFilter');
      if (!sel) return;
      const prev = sel.value || 'all';
      const clubs = Array.from(new Set(appData.students.map(s => (s.clb || '').trim()).filter(Boolean))).sort();
      sel.innerHTML = `<option value="all">Tất cả CLB</option>` +
        clubs.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      sel.value = clubs.includes(prev) ? prev : 'all';
    }

    function getStudentAbsenceRate(stuId, monthStr) {
      const rec = appData.attendance[monthStr]?.[stuId] || {};
      const enrollment=appData.students.find(s=>s.id===stuId)?.enrollmentDate||'';
      let absent = 0, validTotal = 0;
      Object.entries(rec).forEach(([date,val]) => {
        if(date>dateVN()||!date.startsWith(monthStr)||(enrollment&&date<enrollment))return;
        if (['C','V','T'].includes(val)) validTotal++;
        if (val === 'V') absent++;
      });
      return validTotal > 0 ? Math.round((absent / validTotal) * 100) : 0;
    }

    async function updateStudentFeeField(stuId, field, value) {
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);if(f.notEnrolled){showToast('Tháng này trước ngày vào học, không phát sinh học phí.','warning');renderTuitionTable();return;}if(f.rec.paid){showToast('Học phí đã thu. Hủy xác nhận trước khi điều chỉnh.','warning');renderTuitionTable();return;}
      const num=money(value);const baseFee=field==='baseFee'?num:f.baseFee;const discount=field==='discount'?num:f.discount;
      if(discount>baseFee){showToast('Miễn giảm không được vượt học phí gốc.','error');renderTuitionTable();return;}
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={...f.rec,paid:false,baseFee,discount,amount:baseFee-discount};
      if(!await saveAppData())return;renderTuitionTable();
    }

    // Reuse the existing paidAt field. Older versions stored a Vietnamese
    // local date/time; edited dates use an unambiguous ISO calendar date.
    function validEnrollmentDate(value){
      if(value==='')return true;
      if(typeof value!=='string'||!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(value)||value>dateVN())return false;
      const date=new Date(value+'T00:00:00Z');
      return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
    }
    function displayEnrollmentDate(s){
      const value=s?.enrollmentDate;
      return value&&validEnrollmentDate(value)?value.split('-').reverse().join('/'):'Chưa cập nhật';
    }
    function enrollmentDateMarkup(s,quickEdit=false){
      const date=displayEnrollmentDate(s);
      return '<div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-300"><span>Ngày vào học: <strong>'+esc(date)+'</strong></span>'+
        (quickEdit&&allowed('admin')&&safeId(s.id)?'<button type="button" onclick="openEnrollmentDateDialog(\''+esc(s.id)+'\')" title="Chỉnh sửa ngày vào học" aria-label="Chỉnh sửa ngày vào học" class="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700"><i data-lucide="pencil" class="w-3 h-3"></i> Sửa</button>':'')+'</div>';
    }

    function tuitionPaidDate(value){
      if(typeof value!=='string')return '';
      const text=value.trim();
      if(/^\d{4}-\d{2}-\d{2}$/.test(text))return xlsxDateSerial(text)!==null?text:'';
      const local=text.match(/^(?:\d{1,2}:\d{2}(?::\d{2})?[,\s]+)?(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+\d{1,2}:\d{2}(?::\d{2})?)?$/);
      if(local){
        const iso=local[3]+'-'+local[2].padStart(2,'0')+'-'+local[1].padStart(2,'0');
        return xlsxDateSerial(iso)!==null?iso:'';
      }
      // If a previous import supplied a timezone-qualified ISO timestamp,
      // display the calendar day in Vietnam rather than the UTC day.
      if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(text)&&xlsxDateSerial(text.slice(0,10))!==null){
        const date=new Date(text);
        if(Number.isFinite(date.getTime())){
          const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
          const d=Object.fromEntries(parts.map(p=>[p.type,p.value]));
          return d.year+'-'+d.month+'-'+d.day;
        }
      }
      return '';
    }
    function displayTuitionPaidDate(rec){
      const day=tuitionPaidDate(rec?.paidAt);
      return day?day.split('-').reverse().join('/'):'Chưa xác định';
    }
    function tuitionDateStatusMarkup(stuId,month,rec){
      if(!rec?.paid)return '';
      const date=displayTuitionPaidDate(rec);
      return '<div class="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 whitespace-nowrap"><span class="text-[11px] text-slate-600 dark:text-slate-300">Ngày thu: <strong>'+esc(date)+'</strong></span>'+
        (allowed('admin')&&safeId(stuId)&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)?'<button type="button" onclick="openTuitionDateDialog(\''+esc(stuId)+'\',\''+month+'\')" title="Chỉnh sửa ngày thu" aria-label="Chỉnh sửa ngày thu: '+esc(date)+'" class="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700"><i data-lucide="pencil" class="w-3 h-3"></i> Sửa</button>':'')+'</div>';
    }

    let tuitionDateEdit=null,tuitionDateSaving=false;
    function ensureTuitionDateDialog(){
      let dialog=document.getElementById('tuitionDateDialog');
      if(dialog)return dialog;
      dialog=document.createElement('dialog');
      dialog.id='tuitionDateDialog';
      dialog.setAttribute('aria-labelledby','tuitionDateTitle');
      dialog.className='rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-2xl border border-slate-200 dark:border-slate-700';
      dialog.style.cssText='width:min(92vw,420px);max-width:420px;margin:auto;padding:0;max-height:90vh;overflow:auto;';
      dialog.innerHTML='<form id="tuitionDateForm" class="p-5 space-y-4"><div><h3 id="tuitionDateTitle" class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Chỉnh sửa ngày thu</h3><p id="tuitionDateStudent" class="text-xs font-semibold text-slate-500 mt-1"></p></div><div><label id="tuitionDateLabel" class="block text-sm font-bold mb-2" for="tuitionDateInput">Ngày thực tế thu học phí</label><input id="tuitionDateInput" type="date" required min="1900-03-01" class="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold"><p id="tuitionDateHint" class="text-xs text-slate-500 mt-2">Chỉ thay đổi ngày thu, không thay đổi số tiền hoặc tháng học phí.</p></div><p id="tuitionDateError" role="alert" class="text-xs font-bold text-rose-600 dark:text-rose-400 hidden"></p><div class="flex justify-end gap-2"><button id="tuitionDateCancel" type="button" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-sm font-bold">Hủy</button><button id="tuitionDateSave" type="submit" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-sm font-bold disabled:opacity-50">Lưu ngày thu</button></div></form>';
      document.body.appendChild(dialog);
      document.getElementById('tuitionDateForm').addEventListener('submit',saveTuitionDateDialog);
      document.getElementById('tuitionDateCancel').addEventListener('click',()=>{if(!tuitionDateSaving)dialog.close();});
      dialog.addEventListener('cancel',event=>{if(tuitionDateSaving)event.preventDefault();});
      dialog.addEventListener('close',()=>{tuitionDateEdit=null;document.getElementById('tuitionDateStudent').textContent='';document.getElementById('tuitionDateInput').value='';});
      return dialog;
    }
    function tuitionDateError(message=''){
      const el=document.getElementById('tuitionDateError');
      if(el){el.textContent=message;el.classList.toggle('hidden',!message);}
    }
    function openTuitionDateDialog(stuId,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||tuitionDateSaving||!safeId(stuId)||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return;
      const s=appData.students.find(x=>x.id===stuId),rec=appData.tuition[month]?.[stuId];
      if(!s||!rec?.paid)return showToast('Chỉ được chỉnh ngày của khoản học phí đã thu.','warning');
      const dialog=ensureTuitionDateDialog(),input=document.getElementById('tuitionDateInput');
      tuitionDateEdit={kind:'paid',id:stuId,month,original:rec.paidAt,owner:currentSession.id};
      document.getElementById('tuitionDateTitle').textContent='Chỉnh sửa ngày thu';
      document.getElementById('tuitionDateLabel').textContent='Ngày thực tế thu học phí';
      document.getElementById('tuitionDateHint').textContent='Chỉ thay đổi ngày thu, không thay đổi số tiền hoặc tháng học phí.';
      document.getElementById('tuitionDateSave').textContent='Lưu ngày thu';
      input.required=true;input.min='1900-03-01';
      document.getElementById('tuitionDateStudent').textContent=s.name+' · Tháng '+formatMonthDisplay(month)+' · '+formatVND(rec.amount);
      input.max=dateVN();input.value=tuitionPaidDate(rec.paidAt);
      tuitionDateError('');
      if(!dialog.open)dialog.showModal();
      input.focus();
    }
    function openEnrollmentDateDialog(stuId){
      if(!guard('admin')||busy||tuitionDateSaving||!safeId(stuId))return;
      const s=appData.students.find(x=>x.id===stuId);
      if(!s)return showToast('Không tìm thấy môn sinh.','warning');
      const dialog=ensureTuitionDateDialog(),input=document.getElementById('tuitionDateInput');
      tuitionDateEdit={kind:'enrollment',id:stuId,original:s.enrollmentDate||'',owner:currentSession.id};
      document.getElementById('tuitionDateTitle').textContent='Chỉnh sửa ngày vào học';
      document.getElementById('tuitionDateStudent').textContent=s.name+' · '+s.studentCode+' · '+s.clb;
      document.getElementById('tuitionDateLabel').textContent='Ngày bắt đầu học';
      document.getElementById('tuitionDateHint').textContent='Chỉ hiển thị thu học phí từ tháng vào học. Không xóa dữ liệu cũ; khoản đã thu trước đó được giữ để đối chiếu. Để trống nếu chưa rõ.';
      document.getElementById('tuitionDateSave').textContent='Lưu ngày vào học';
      input.required=false;input.min='1900-01-01';input.max=dateVN();input.value=s.enrollmentDate||'';
      tuitionDateError('');
      if(!dialog.open)dialog.showModal();
      input.focus();
    }
    async function updateEnrollmentDate(stuId,value,original){
      if(!guard('admin')||busy||!safeId(stuId))return false;
      if(!validEnrollmentDate(value)){tuitionDateError('Chọn ngày hợp lệ, không sau ngày hôm nay.');return false;}
      const index=appData.students.findIndex(s=>s.id===stuId),record=appData.students[index];
      if(!record||(record.enrollmentDate||'')!==original){tuitionDateError('Hồ sơ đã thay đổi. Hãy đóng và mở lại để kiểm tra.');return false;}
      if((record.enrollmentDate||'')===value)return true;
      appData.students[index]={...record,enrollmentDate:value};
      if(!await saveAppData()){tuitionDateError('Chưa lưu được ngày vào học. Kiểm tra kết nối hoặc mở lại sau khi tải dữ liệu mới.');return false;}
      if(value&&(appData.students.find(s=>s.id===stuId)?.enrollmentDate||'')!==value){tuitionDateError('Máy chủ chưa lưu được ngày vào học. Kiểm tra đã cập nhật server/domain.mjs cùng phiên bản chưa.');return false;}
      renderTuitionTable();showToast('Đã cập nhật ngày vào học.');
      return true;
    }

    async function updateTuitionPaidDate(stuId,month,value,original){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy)return false;
      if(!safeId(stuId)||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||typeof value!=='string'||xlsxDateSerial(value)===null||value>dateVN()){
        tuitionDateError('Chọn ngày hợp lệ, không sau ngày hôm nay.');return false;
      }
      const rec=appData.tuition[month]?.[stuId];
      if(!appData.students.some(s=>s.id===stuId)||!rec?.paid||rec.paidAt!==original){
        tuitionDateError('Khoản thu đã thay đổi. Hãy đóng cửa sổ và mở lại để kiểm tra.');return false;
      }
      if(tuitionPaidDate(rec.paidAt)===value)return true; // Do not lose a legacy timestamp unnecessarily.
      appData.tuition[month][stuId]={...rec,paidAt:value};
      if(!await saveAppData()){
        tuitionDateError('Chưa lưu được ngày thu. Kiểm tra kết nối hoặc đóng và mở lại sau khi tải dữ liệu mới.');return false;
      }
      if(currentReceiptCtx?.s.id===stuId&&currentReceiptCtx.monthStr===month)currentReceiptCtx.tInfo.paidAt=appData.tuition[month]?.[stuId]?.paidAt;
      renderTuitionTable();showToast('Đã cập nhật ngày thu.');
      return true;
    }
    async function saveTuitionDateDialog(event){
      event.preventDefault();
      if(!tuitionDateEdit||tuitionDateSaving||busy||!allowed('admin')||currentSession.id!==tuitionDateEdit.owner)return;
      const ctx=tuitionDateEdit,dialog=document.getElementById('tuitionDateDialog'),input=document.getElementById('tuitionDateInput'),save=document.getElementById('tuitionDateSave'),cancel=document.getElementById('tuitionDateCancel');
      const value=input.value;tuitionDateError('');tuitionDateSaving=true;input.disabled=save.disabled=cancel.disabled=true;save.textContent='Đang lưu…';
      try{
        const saved=ctx.kind==='enrollment'?await updateEnrollmentDate(ctx.id,value,ctx.original):await updateTuitionPaidDate(ctx.id,ctx.month,value,ctx.original);
        if(saved&&dialog.open)dialog.close();
      }finally{
        tuitionDateSaving=false;input.disabled=save.disabled=cancel.disabled=false;save.textContent=ctx.kind==='enrollment'?'Lưu ngày vào học':'Lưu ngày thu';
      }
    }

    function renderPriorEnrollmentPayments(m,club){
      const body=document.getElementById('tuitionTableBody'),table=body?.closest?.('table');
      if(!table)return;
      let box=document.getElementById('priorEnrollmentPayments');
      if(!box){
        box=document.createElement('details');box.id='priorEnrollmentPayments';
        box.className='mt-3 rounded-xl border border-amber-200 dark:border-amber-700 p-3 text-xs bg-amber-50 dark:bg-slate-800';
        table.parentElement.after(box);
      }
      const records=priorEnrollmentPayments(m,club);
      box.hidden=!records.length;
      if(!records.length){box.replaceChildren();box.open=false;return;}
      const total=records.reduce((n,x)=>n+money(x.rec.amount),0);
      box.innerHTML=`<summary class="cursor-pointer font-bold text-amber-800 dark:text-amber-300">Đối chiếu khoản đã thu trước tháng vào học: ${records.length} khoản · ${formatVND(total)}</summary><p class="mt-2 text-slate-600 dark:text-slate-300">Các khoản cũ vẫn được lưu, không nằm trong danh sách phải thu và tổng chỉ tiêu học phí tháng. Hủy xác nhận chỉ khi ghi nhận nhầm.</p><div class="mt-2 divide-y divide-amber-100 dark:divide-slate-700">${records.map(({s,rec})=>`<div class="py-2 flex flex-wrap justify-between gap-2 items-center"><div><strong>${esc(s.name)}</strong> · ${esc(s.studentCode)} <span class="text-slate-500">· Vào học ${esc(displayEnrollmentDate(s))}</span><div>${formatVND(rec.amount)} · Ngày thu ${esc(displayTuitionPaidDate(rec))}</div></div><div class="flex flex-wrap gap-2"><button type="button" onclick="openReceiptModal('${esc(s.id)}')" class="font-bold text-blue-700 dark:text-blue-300">Phiếu thu cũ</button><button type="button" onclick="togglePaid('${esc(s.id)}')" class="font-bold text-rose-600">Hủy xác nhận</button></div></div>`).join('')}</div>`;
    }
    function renderTuitionTable() {
      populateTuitionClubFilter();
      const m = getCurrentMonth();
      const mDisp = formatMonthDisplay(m);
      const mirror = document.getElementById('tuitionMonthMirror');
      if (mirror) mirror.value = m;
      const clbLabel = document.getElementById('tuitionClbMonthLabel');
      if (clbLabel) clbLabel.textContent = `Tháng ${mDisp}`;

      const clbFilter = document.getElementById('tuitionClbFilter')?.value || 'all';
      const q = normalizeVN(document.getElementById('tuitionSearchInput')?.value || '');

      let totalPaid = 0, paidCount = 0;
      let totalDue = 0, unpaidCount = 0;
      let exemptCount = 0;

      const clbStats = Object.create(null);
      const eligibleStudents=appData.students.filter(s=>tuitionEnrolled(s,m));
      eligibleStudents.forEach(s => {
        const clubName = (s.clb || 'Chưa phân CLB').trim();
        clbStats[clubName] = clbStats[clubName] || { count: 0, shouldPay: 0, paid: 0, due: 0 };
        const {baseFee,discount,mustPay,absRate,isExempt,rec}=feeInfo(s,m);

        if (!isExempt) {
          clbStats[clubName].count++;
          clbStats[clubName].shouldPay += mustPay;
          if (rec.paid) clbStats[clubName].paid += Number(rec.amount ?? mustPay);
          else clbStats[clubName].due += mustPay;
        }
      });

      const scopedStudents = eligibleStudents.filter(s => clbFilter === 'all' || (s.clb || '').trim() === clbFilter);
      let countAll = 0, countPaid = 0, countUnpaid = 0, countExempt = 0;

      const rows = scopedStudents.map(s => {
        const {baseFee,discount,mustPay,absRate,isExempt,rec}=feeInfo(s,m);

        countAll++;
        if (isExempt) {
          exemptCount++;
          countExempt++;
        } else if (rec.paid) {
          totalPaid += Number(rec.amount ?? mustPay);
          paidCount++;
          countPaid++;
        } else {
          totalDue += mustPay;
          unpaidCount++;
          countUnpaid++;
        }

        if (tuitionPillFilter === 'paid' && (isExempt || !rec.paid)) return null;
        if (tuitionPillFilter === 'unpaid' && (isExempt || rec.paid)) return null;
        if (tuitionPillFilter === 'exempt' && !isExempt) return null;
        if (q && !normalizeVN(`${esc(s.name)} ${esc(s.clb)} ${esc(s.belt)} ${esc(s.studentCode || '')}`).includes(q)) return null;

        return { s, baseFee, discount, mustPay, absRate, isExempt, rec };
      }).filter(Boolean);

      const kpiEl = document.getElementById('tuitionKpiCards');
      if (kpiEl) {
        kpiEl.innerHTML = `
          <div class="rounded-2xl p-5 bg-vvnBlue text-white shadow-sm">
            <div class="text-[11px] font-bold uppercase tracking-wider text-blue-200">Học phí đã thu trong tháng</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-vvnYellow mt-1">${formatVND(totalPaid)}</div>
            <div class="text-xs text-blue-200 mt-1">${paidCount} môn sinh đã đóng</div>
          </div>
          <div class="rounded-2xl p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Học phí còn thiếu</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-rose-600 mt-1">${formatVND(totalDue)}</div>
            <div class="text-xs text-slate-500 mt-1">${unpaidCount} môn sinh chưa đóng</div>
          </div>
          <div class="rounded-2xl p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Miễn thu (Nghỉ trọn tháng / ≥80% vắng)</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white mt-1">${exemptCount}</div>
            <div class="text-xs text-slate-500 mt-1">Không tính nợ học phí</div>
          </div>`;
      }

      document.getElementById('clbProgressWrap').innerHTML = Object.entries(clbStats).map(([clb, st]) => `
        <div class="rounded-xl p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">${esc(clb)}</span>
            <span class="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-[10px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">${st.count} HS</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-[11px]">
            <div><div class="text-slate-400">Phải thu</div><div class="font-bold text-slate-800 dark:text-slate-100">${formatVND(st.shouldPay)}</div></div>
            <div><div class="text-slate-400">Đã thu</div><div class="font-bold text-emerald-600">${formatVND(st.paid)}</div></div>
            <div><div class="text-slate-400">Còn thiếu</div><div class="font-bold text-rose-600">${formatVND(st.due)}</div></div>
          </div>
        </div>`).join('') || '<div class="text-xs text-slate-400">Chưa có dữ liệu CLB.</div>';

      const pillsEl = document.getElementById('tuitionFilterPills');
      if (pillsEl) {
        const pills = [
          { key: 'all', label: `Tất cả (${countAll})`, active: 'bg-vvnBlue text-white', idle: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200' },
          { key: 'paid', label: `Đã thu (${countPaid})`, active: 'bg-emerald-600 text-white', idle: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
          { key: 'unpaid', label: `Chưa thu (${countUnpaid})`, active: 'bg-rose-600 text-white', idle: 'bg-rose-50 text-rose-700 border border-rose-200' },
          { key: 'exempt', label: `Nghỉ trọn tháng / Miễn thu (${countExempt})`, active: 'bg-slate-700 text-white', idle: 'bg-slate-100 text-slate-600 border border-slate-200' }
        ];
        pillsEl.innerHTML = pills.map(p =>
          `<button type="button" onclick="setTuitionPillFilter('${p.key}')" class="px-3 py-1.5 rounded-full text-[11px] font-bold transition ${tuitionPillFilter === p.key ? p.active : p.idle}">${p.label}</button>`
        ).join('');
      }

      document.getElementById('tuitionTableBody').innerHTML = rows.map(({ s, baseFee, discount, mustPay, absRate, isExempt, rec }, idx) => `
        <tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30">
          <td class="px-4 py-3 text-xs font-bold text-slate-500 text-center">${idx + 1}</td>
          <td class="px-4 py-3">
            <div class="font-bold text-slate-800 dark:text-vvnYellow">${esc(s.name)}</div>
            <div class="text-[11px] text-slate-500">${esc(s.clb)} • ${esc(s.belt)}</div>
            ${enrollmentDateMarkup(s,true)}
          </td>
          <td class="px-4 py-3 text-right">
            <input type="number" min="0" value="${baseFee}" ${rec.paid?'disabled':''} onchange="updateStudentFeeField('${s.id}', 'baseFee', this.value)"
              class="w-28 text-right px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold outline-none" />
          </td>
          <td class="px-4 py-3 text-right">
            <input type="number" min="0" value="${discount}" ${rec.paid?'disabled':''} onchange="updateStudentFeeField('${s.id}', 'discount', this.value)"
              class="w-24 text-right px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-amber-700 dark:text-amber-300 outline-none" />
          </td>
          <td class="px-4 py-3 text-right font-extrabold text-vvnBlue dark:text-vvnYellow whitespace-nowrap">
            ${isExempt ? '<span class="text-slate-400 line-through">' + formatVND(mustPay) + '</span>' : formatVND(mustPay)}
          </td>
          <td class="px-4 py-3 text-center">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${absRate >= 80 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}">${absRate}%</span>
          </td>
          <td class="px-4 py-3 text-center">
            ${isExempt
              ? '<span class="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">Miễn thu</span>'
              : `<button type="button" onclick="togglePaid('${s.id}')" class="px-3 py-1 rounded-full text-[11px] font-bold transition ${rec.paid ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${rec.paid ? 'Đã thu' : 'Chưa thu'}</button>`}
            ${tuitionDateStatusMarkup(s.id,m,rec)}
          </td>
          <td class="px-4 py-3 text-center">
            <button type="button" onclick="openReceiptModal('${s.id}')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-vvnBlue hover:text-vvnYellow dark:bg-slate-700 text-xs font-bold transition">
              <i data-lucide="receipt" class="w-3.5 h-3.5"></i> Phiếu thu
            </button>
          </td>
        </tr>`).join('') || '<tr><td colspan="8" class="p-8 text-center text-slate-500">Không có dữ liệu phù hợp.</td></tr>';

      renderPriorEnrollmentPayments(m,clbFilter);
      if (window.lucide) lucide.createIcons();
    }

    function exportTuitionCSV() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>tuitionEnrolled(s,m)&&(clb==='all'||s.clb===clb)).map(s=>{const f=feeInfo(s,m);return [s.studentCode,s.name,s.clb,s.belt,f.baseFee,f.discount,f.mustPay,f.absRate,f.isExempt?'Miễn thu':f.rec.paid?'Đã thu':'Chưa thu',f.rec.paid?(tuitionPaidDate(f.rec.paidAt)||f.rec.paidAt||''):'',s.enrollmentDate||''];});
      downloadExcelTable('hoc-phi-'+m+'.xlsx',[['Mã số','Họ tên','Đơn vị','Cấp đai','Học phí gốc','Miễn giảm','Số tiền','Tỷ lệ vắng (%)','Trạng thái','Ngày thu','Ngày vào học'],...rows],{sheetName:'Học phí',widths:[15,30,35,18,18,18,18,17,18,24,18],textCols:[0],moneyCols:[4,5,6],percentCols:[7],dateCols:[9,10],freezeCols:2});
    }

    function exportLedgerCSV() {
      if(!guard('admin'))return;
      const rows=appData.ledger.filter(x=>x.date.startsWith(getCurrentMonth())).map(l=>[l.date,l.category==='coach_pay'?'Chi huấn luyện viên':l.category,l.note,l.qty,l.price,l.amount]);
      downloadExcelTable('so-quy-'+getCurrentMonth()+'.xlsx',[['Ngày','Nhóm','Nội dung','SL','Đơn giá','Thành tiền'],...rows],{sheetName:'Sổ quỹ',widths:[16,24,45,12,18,20],dateCols:[0],moneyCols:[3,4,5]});
    }

    function notifyUnpaidViaZalo() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>{const f=feeInfo(s,m);return tuitionEnrolled(s,m)&&(clb==='all'||s.clb===clb)&&!f.rec.paid&&!f.isExempt;});
      if(!rows.length)return showToast('Không có khoản học phí chưa thu.');copyText(['NHẮC HỌC PHÍ THÁNG '+formatMonthDisplay(m),...rows.map(s=>s.name+' ('+s.studentCode+'): '+formatVND(feeInfo(s,m).mustPay))].join('\n'),'danh sách nhắc học phí');
    }

    async function togglePaid(stuId) {
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);
      if(f.notEnrolled&&!f.rec.paid)return showToast('Tháng này trước ngày vào học, không được thu học phí.','warning');
      if(f.isExempt&&!f.rec.paid)return;
      if(!confirm(f.rec.paid?'Hủy xác nhận khoản thu này?':'Xác nhận đã nhận '+formatVND(f.mustPay)+' từ '+s.name+'?'))return;
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={paid:!f.rec.paid,paidAt:f.rec.paid?'':new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),amount:f.rec.paid?f.rec.amount:f.mustPay,baseFee:f.baseFee,discount:f.discount};
      if(!await saveAppData())return;renderTuitionTable();
    }

    function buildReceiptMessage(s, monthStr, tInfo) {
      return [
        tInfo.paid ? 'PHIẾU THU HỌC PHÍ VOVINAM' : 'THÔNG BÁO HỌC PHÍ VOVINAM',
        `Môn sinh: ${s.name} (${s.studentCode || ''})`,
        `CLB: ${s.clb} | Đai: ${s.belt}`,
        `Tháng: ${formatMonthDisplay(monthStr)}`,
        `Số tiền: ${formatVND(tInfo.amount ?? s.baseFee)}`,
        `Trạng thái: ${tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}`,
        tInfo.paid ? `Ngày thu: ${displayTuitionPaidDate(tInfo)}` : ''
      ].filter(Boolean).join('\n');
    }

    function openReceiptModal(stuId) {
      if(!guard('admin'))return;
      const s = appData.students.find(x => x.id === stuId);
      if (!s) return;
      const m = getCurrentMonth();
      const f=feeInfo(s,m);
      if(f.notEnrolled&&!f.rec.paid)return showToast('Chưa vào học trong tháng này. Không có phiếu thu học phí.','warning');
      const tInfo={...f.rec,amount:f.rec.paid?f.rec.amount:f.mustPay,exempt:f.notEnrolled?false:f.isExempt};
      currentReceiptCtx = { s, monthStr: m, tInfo };

      document.getElementById('receiptContent').innerHTML = `
        <div class="text-center border-b-2 border-vvnBlue pb-3 mb-3">
          <h2 class="text-lg font-extrabold text-vvnBlue uppercase">${tInfo.paid ? 'PHIẾU THU HỌC PHÍ VOVINAM' : 'THÔNG BÁO HỌC PHÍ VOVINAM'}</h2>
          <p class="text-xs text-slate-500">Tháng ${formatMonthDisplay(m)}</p>
        </div>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between"><span class="text-slate-500">Họ tên:</span><strong>${esc(s.name)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-500">Mã HS:</span><strong class="font-mono">${esc(s.studentCode || '---')}</strong></div>
          <div class="flex justify-between"><span class="text-slate-500">CLB / Cấp đai:</span><strong>${esc(s.clb)} • ${esc(s.belt)}</strong></div>
          ${getZaloUrl(s.zaloPhone) ? `<div class="flex justify-between"><span class="text-slate-500">Zalo liên kết:</span><a href="${esc(getZaloUrl(s.zaloPhone))}" target="_blank" rel="noopener" class="font-semibold text-sky-600 hover:underline truncate max-w-[220px]">${esc(getZaloLabel(s.zaloPhone))}</a></div>` : ''}
          <div class="flex justify-between"><span class="text-slate-500">Số tiền:</span><strong class="text-vvnBlue">${formatVND(tInfo.amount ?? s.baseFee)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-500">Trạng thái:</span><strong class="${tInfo.paid ? 'text-emerald-600' : 'text-rose-600'}">${tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ THU' : 'CHƯA THU'}</strong></div>
          ${tInfo.paid ? `<div class="flex justify-between"><span class="text-slate-500">Ngày thu:</span><strong>${esc(displayTuitionPaidDate(tInfo))}</strong></div>` : ''}
        </div>`;

      const zaloDisplay = document.getElementById('receiptZaloDisplay');
      const zaloCheck = document.getElementById('receiptSendZaloCheck');
      const zaloBtn = document.getElementById('receiptSendZaloBtn');
      const zaloUrl = getZaloUrl(s.zaloPhone);
      if (zaloUrl) {
        zaloDisplay.textContent = getZaloLabel(s.zaloPhone);
        zaloCheck.disabled = false;
        zaloCheck.checked = !!document.getElementById('autoZaloOnReceipt')?.checked;
        zaloBtn.classList.remove('opacity-50', 'pointer-events-none');
      } else {
        zaloDisplay.textContent = 'Chưa có SĐT / link Zalo';
        zaloCheck.checked = false;
        zaloCheck.disabled = true;
        zaloBtn.classList.add('opacity-50', 'pointer-events-none');
      }
      document.getElementById('receiptModal').classList.remove('hidden');
    }

    function closeReceiptModal() {
      document.getElementById('receiptModal').classList.add('hidden');
    }

    function copyCurrentReceipt() {
      if (!currentReceiptCtx) return;
      copyText(buildReceiptMessage(currentReceiptCtx.s, currentReceiptCtx.monthStr, currentReceiptCtx.tInfo), 'nội dung phiếu thu');
    }

    function sendCurrentReceiptToZalo() {
      if (!currentReceiptCtx) return;
      const { s, monthStr, tInfo } = currentReceiptCtx;
      const zaloUrl = getZaloUrl(s.zaloPhone);
      copyText(buildReceiptMessage(s, monthStr, tInfo), 'nội dung phiếu thu');
      if (!zaloUrl) { showToast('Môn sinh chưa có SĐT hoặc link Zalo!', 'warning'); return; }
      window.open(zaloUrl, '_blank', 'noopener');
    }

    function exportReceiptWithZalo() {
      if (document.getElementById('receiptSendZaloCheck')?.checked) sendCurrentReceiptToZalo();
      window.print();
    }

    // ==========================================
    // LEDGER & GEAR PROFIT
    // ==========================================
    // ==========================================
    // COACH ATTENDANCE AND MONTHLY PAYROLL (ADMIN)
    // ==========================================
    let coachPayDraft=null,coachPaySaving=false;
    const coachPayMonthValid=m=>typeof m==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(m);
    const coachPayRows=m=>Array.isArray(appData.coachPayroll?.[m])?appData.coachPayroll[m]:[];
    const coachPayRow=(m,id)=>coachPayRows(m).find(r=>r.id===id);
    const coachPayTotals=r=>{const sessions=Object.values(r.days||{}).reduce((n,v)=>n+Number(v||0),0),workPay=sessions*Number(r.rate||0);return {sessions,workPay,total:workPay+Number(r.bonus||0)};};
    const coachPayKey=r=>JSON.stringify([r.name,r.club||''].map(v=>String(v).trim().normalize('NFC').toLocaleLowerCase('vi-VN')));
    const coachPayFingerprint=r=>JSON.stringify([r.id,r.name,r.club||'',Number(r.rate),Number(r.bonus),r.paidDate||'',Object.entries(r.days||{}).sort((a,b)=>a[0].localeCompare(b[0]))]);
    function coachPayCalendar(month){
      if(!coachPayMonthValid(month))return [];
      const [y,m]=month.split('-').map(Number),n=new Date(Date.UTC(y,m,0)).getUTCDate(),labels=['CN','T2','T3','T4','T5','T6','T7'];
      return Array.from({length:n},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0');return {date,day:i+1,label:labels[new Date(date+'T00:00:00Z').getUTCDay()]};});
    }
    function coachPayNumber(v,max=1e9){
      if(typeof v==='string'&&!/^\d+$/.test(v.trim()))return null;
      if(typeof v!=='string'&&typeof v!=='number')return null;
      const n=Number(v);return Number.isSafeInteger(n)&&n>=0&&n<=max?n:null;
    }
    function coachPayDateOK(date){
      return typeof date==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(date)&&xlsxDateSerial(date)!==null&&date<=dateVN();
    }
    // Bulk actions apply only to a selected date and explicitly selected unpaid HLV rows.
    const coachPayBulkSelection=new Set();
    let coachPayBulkMonth='';
    function resetCoachPayBulk(){
      coachPayBulkSelection.clear();coachPayBulkMonth='';setBulkDays('coach',[]);
    }
    function prepareCoachPayBulk(month,rows){
      const date=document.getElementById('coachPayBulkDate'),qty=document.getElementById('coachPayBulkQty');
      if(coachPayBulkMonth!==month){
        coachPayBulkSelection.clear();coachPayBulkMonth=month;setBulkDays('coach',[]);
        if(date)date.value=dateVN().startsWith(month)?dateVN():'';
        if(qty)qty.value='1';
      }
      const selectable=new Set(rows.filter(r=>!r.paidDate).map(r=>r.id));
      for(const id of coachPayBulkSelection)if(!selectable.has(id))coachPayBulkSelection.delete(id);
      if(date){
        const end=coachPayCalendar(month).at(-1)?.date||'';
        date.min=month+'-01';date.max=end<dateVN()?end:dateVN();
        date.disabled=!selectable.size||!end||date.min>date.max;
        if(date.value&&(!coachPayDateOK(date.value)||!date.value.startsWith(month)))date.value='';
      }
    }
    function updateCoachPayBulkUI(){
      const rows=coachPayRows(coachPayBulkMonth).filter(r=>!r.paidDate),ids=new Set(rows.map(r=>r.id));
      for(const id of coachPayBulkSelection)if(!ids.has(id))coachPayBulkSelection.delete(id);
      const count=coachPayBulkSelection.size,head=document.getElementById('coachPayBulkAll'),label=document.getElementById('coachPayBulkCount');
      if(head){head.checked=!!rows.length&&count===rows.length;head.indeterminate=count>0&&count<rows.length;head.disabled=!rows.length;}
      if(label)label.textContent='Đã chọn '+count+'/'+rows.length+' HLV chưa chi';
      for(const r of rows){
        const input=document.getElementById('coach-pay-select-'+r.id);
        if(input)input.checked=coachPayBulkSelection.has(r.id);
      }
      const dates=selectedBulkDays('coach'),validDay=coachPayBulkMonth===getCurrentMonth()&&validBulkDays('coach',dates),ready=allowed('admin')&&count>0&&validDay;
      const dayHeading=document.getElementById('coachPaySelectedDayHeading');
      if(dayHeading)dayHeading.textContent=validDay?(dates.length===1?'Buổi ngày '+dates[0].slice(8,10)+'/'+dates[0].slice(5,7):'Buổi trong '+dates.length+' ngày chọn'):'Buổi ngày chọn';
      for(const r of coachPayRows(coachPayBulkMonth)){
        const cell=document.getElementById('coach-pay-selected-day-'+r.id);
        if(cell){const n=validDay?dates.reduce((sum,d)=>sum+Number(r.days?.[d]||0),0):0;cell.textContent=validDay?String(n):'—';cell.className='px-3 py-3 text-center font-bold whitespace-nowrap '+(n?'text-emerald-600 dark:text-emerald-400':'text-slate-400');}
      }
      for(const id of ['coachPayBulkMark','coachPayBulkClear']){
        const btn=document.getElementById(id);if(btn)btn.disabled=!ready;
      }
      const clearMonth=document.getElementById('coachPayBulkClearMonth');
      if(clearMonth)clearMonth.disabled=!allowed('admin')||coachPayBulkMonth!==getCurrentMonth()||!rows.some(r=>coachPayBulkSelection.has(r.id)&&coachPayTotals(r).sessions>0);
    }
    function selectCoachPayBulk(id,checked){
      if(!allowed('admin')||busy||coachPayBulkMonth!==getCurrentMonth())return;
      const r=coachPayRow(coachPayBulkMonth,id);if(!r||r.paidDate)return;
      if(checked)coachPayBulkSelection.add(id);else coachPayBulkSelection.delete(id);
      updateCoachPayBulkUI();
    }
    function selectAllCoachPayBulk(checked){
      if(!allowed('admin')||busy||coachPayBulkMonth!==getCurrentMonth())return;
      coachPayBulkSelection.clear();
      if(checked)for(const r of coachPayRows(coachPayBulkMonth))if(!r.paidDate)coachPayBulkSelection.add(r.id);
      updateCoachPayBulkUI();
    }
    async function applyCoachPayBulk(mode){
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin')||busy||!['mark','clear'].includes(mode))return false;
      const month=getCurrentMonth(),dates=selectedBulkDays('coach');
      if(month!==coachPayBulkMonth||!coachPayMonthValid(month)||!validBulkDays('coach',dates)){
        showToast('Chọn một hoặc nhiều ngày chấm công hợp lệ trong tháng đang xem.','warning');return false;
      }
      const count=mode==='clear'?0:coachPayNumber(document.getElementById('coachPayBulkQty')?.value,20);
      if(count===null||(mode==='mark'&&count<1)){
        showToast('Số buổi phải là số nguyên từ 1 đến 20.','warning');return false;
      }
      const rows=coachPayRows(month),selected=rows.filter(r=>!r.paidDate&&coachPayBulkSelection.has(r.id));
      if(!selected.length){showToast('Chọn ít nhất một HLV chưa chi.','warning');return false;}
      const changed=selected.filter(r=>dates.some(day=>(r.days?.[day]||0)!==count));
      if(!changed.length){showToast(mode==='clear'?'Ngày chọn chưa có buổi chấm công để xóa.':'Các HLV đã có đúng số buổi này.','warning');return false;}
      const dateLabel=bulkDaysLabel(dates),oldCount=changed.reduce((n,r)=>n+dates.filter(day=>r.days?.[day]>0&&r.days[day]!==count).length,0),changedCells=changed.reduce((n,r)=>n+dates.filter(day=>(r.days?.[day]||0)!==count).length,0);
      const prompt=mode==='clear'
        ?'Xóa điểm danh ngày '+dateLabel+' của '+changed.length+' HLV đã chọn? '+changedCells+' ô sẽ về 0; không xóa hồ sơ, đơn giá hoặc chuyên cần.'
        :'Đặt '+count+' buổi/ngày cho '+changed.length+' HLV trong '+dates.length+' ngày: '+dateLabel+'? '+changedCells+' ô sẽ thay đổi.'+(oldCount?' '+oldCount+' ô đã có chấm công sẽ được thay bằng số buổi mới (không cộng dồn).':'')+' Chỉ áp dụng các ngày đã chọn.';
      if(!confirm(prompt))return false;
      const updates=new Map(changed.map(r=>{
        const days={...r.days};
        for(const day of dates){if(count)days[day]=count;else delete days[day];}
        return [r.id,{...r,days}];
      }));
      appData.coachPayroll[month]=rows.map(r=>updates.get(r.id)||r);
      if(!await saveAppData())return false;
      if(![...updates].every(([id,expected])=>{const persisted=coachPayRow(month,id);return persisted&&coachPayFingerprint(persisted)===coachPayFingerprint(expected);})){
        showToast('Chưa xác nhận được chấm công trên máy chủ. Kiểm tra đã cập nhật domain.mjs chưa.','error');return false;
      }
      renderLedger();renderDailyAttendanceStats();
      showToast((mode==='clear'?'Đã xóa điểm danh ':'Đã điểm danh ')+changed.length+' HLV trong '+dates.length+' ngày đã chọn.');
      return true;
    }
    function configureCoachPayrollUI(){
      if(!allowed('admin'))return;
      const tab=document.getElementById('tab-payroll')||document.getElementById('tab-tuition');
      if(!tab||document.getElementById('coachPayrollSection'))return;
      const section=document.createElement('section');section.id='coachPayrollSection';
      section.className='bg-white dark:bg-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4';
      section.innerHTML=`
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div><h3 class="text-base font-extrabold text-vvnBlue dark:text-vvnYellow">Chấm công &amp; chi tiền huấn luyện viên</h3><p id="coachPayMonthLabel" class="text-xs text-slate-500 mt-1"></p></div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="openCoachPayEditor()" class="px-3 py-2 rounded-xl bg-vvnBlue text-vvnYellow text-xs font-bold">+ Thêm HLV</button>
            <button type="button" onclick="copyPreviousCoachPay()" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold">Lấy danh sách tháng trước</button>
            <button type="button" onclick="exportCoachPayExcel()" class="px-3 py-2 rounded-xl bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100 text-xs font-bold">Xuất Excel HLV</button>
          </div>
        </div>
        <div id="coachPaySummary" class="grid grid-cols-1 sm:grid-cols-3 gap-3"></div>
        <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3 flex flex-wrap gap-3 items-end">
          <label class="text-xs font-bold">Ngày chấm công<input id="coachPayBulkDate" type="date" onchange="singleBulkDateChanged('coach')" class="block mt-1 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"></label>
          <label class="text-xs font-bold">Số buổi / ngày<input id="coachPayBulkQty" type="number" min="1" max="20" step="1" value="1" class="block mt-1 w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"></label>
          <button id="coachPayBulkMark" type="button" disabled onclick="applyCoachPayBulk('mark')" class="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold disabled:opacity-40">Điểm danh đồng loạt</button>
          <button id="coachPayBulkClear" type="button" disabled onclick="applyCoachPayBulk('clear')" class="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-900/40 text-rose-700 dark:text-rose-200 text-xs font-bold disabled:opacity-40">Xóa ngày đã chọn</button>
          <button id="coachPayBulkClearMonth" type="button" disabled onclick="clearCoachPayMonth()" class="px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 text-xs font-bold disabled:opacity-40" title="Xóa toàn bộ buổi trong tháng của các HLV chưa chi đã tích chọn">Xóa cả tháng (HLV đã chọn)</button>
          <span id="coachPayBulkCount" role="status" aria-live="polite" class="text-xs font-bold text-slate-600 dark:text-slate-300"></span>
          ${bulkDateControls('coach')}
          <p class="w-full text-xs text-slate-500">Tích chọn HLV chưa chi. Có thể xóa những ngày đã chọn hoặc xóa toàn bộ chấm công trong tháng của HLV đã chọn. Cả hai thao tác giữ nguyên tên HLV, CLB, đơn giá và chuyên cần.</p>
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table class="w-full text-left border-collapse text-xs"><thead><tr class="bg-vvnBlue text-white whitespace-nowrap">
            <th class="px-3 py-3 text-center"><input id="coachPayBulkAll" type="checkbox" aria-label="Chọn tất cả HLV chưa chi" onchange="selectAllCoachPayBulk(this.checked)" class="w-4 h-4 accent-emerald-600"></th><th class="px-3 py-3">Huấn luyện viên / CLB</th><th id="coachPaySelectedDayHeading" class="px-3 py-3 text-center">Buổi ngày chọn</th><th class="px-3 py-3 text-center">Tổng số buổi</th><th class="px-3 py-3 text-right">Tiền / buổi</th><th class="px-3 py-3 text-right">Tiền công</th><th class="px-3 py-3 text-right">Chuyên cần</th><th class="px-3 py-3 text-right">Tổng phải chi</th><th class="px-3 py-3 text-center">Trạng thái chi</th><th class="px-3 py-3 text-center">Thao tác</th>
          </tr></thead><tbody id="coachPayTableBody" class="divide-y divide-slate-100 dark:divide-slate-700"></tbody></table>
        </div>
        <p id="coachPayCashNote" class="text-xs text-slate-500"></p>
        <p class="text-xs text-slate-500">Tiền công = số buổi × đơn giá. Tổng phải chi = tiền công + chuyên cần. Chỉ ghi sổ quỹ sau khi xác nhận đã chi.</p>`;
      const ledgerCard=document.getElementById('ledgerBalanceText')?.parentElement?.parentElement;
      if(ledgerCard&&tab.contains(ledgerCard))ledgerCard.before(section);else tab.appendChild(section);
    }
    function renderCoachPayroll(){
      if(!allowed('admin'))return;
      configureCoachPayrollUI();
      const body=document.getElementById('coachPayTableBody'),summary=document.getElementById('coachPaySummary');
      if(!body||!summary)return;
      const month=getCurrentMonth(),rows=coachPayRows(month),today=dateVN();
      prepareCoachPayBulk(month,rows);
      const label=document.getElementById('coachPayMonthLabel');if(label)label.textContent='Tháng '+formatMonthDisplay(month)+' · '+rows.length+' HLV / CLB';
      let total=0,paid=0;
      const workCash=appData.ledger.filter(l=>l.category==='coach_pay'&&l.date.startsWith(month)).reduce((n,l)=>n+money(l.amount),0);
      body.innerHTML=rows.map(r=>{
        const {sessions,workPay,total:amount}=coachPayTotals(r);total+=amount;if(r.paidDate)paid+=amount;
        const last=Object.keys(r.days||{}).filter(d=>r.days[d]>0).sort().at(-1)||'2000-01-01';
        return `<tr class="hover:bg-slate-50 dark:hover:bg-slate-700/30">
          <td class="px-3 py-3 text-center"><input id="coach-pay-select-${esc(r.id)}" type="checkbox" aria-label="Chọn ${esc(r.name)}" onchange="selectCoachPayBulk('${esc(r.id)}',this.checked)" ${r.paidDate?'disabled title="Đã chi, không thể sửa chấm công"':''} ${coachPayBulkSelection.has(r.id)&&!r.paidDate?'checked':''} class="w-4 h-4 accent-emerald-600 disabled:opacity-40"></td>
          <td class="px-3 py-3 min-w-[170px]"><strong class="text-sm">${esc(r.name)}</strong><div class="text-slate-500 mt-1">${esc(r.club||'Chưa phân CLB')}</div></td>
          <td id="coach-pay-selected-day-${esc(r.id)}" class="px-3 py-3 text-center font-bold text-slate-400">—</td>
          <td class="px-3 py-3 text-center font-extrabold text-vvnBlue dark:text-vvnYellow">${sessions}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap">${formatVND(r.rate)}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap">${formatVND(workPay)}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap text-amber-700 dark:text-amber-300 font-bold">${formatVND(r.bonus)}</td>
          <td class="px-3 py-3 text-right whitespace-nowrap text-vvnBlue dark:text-vvnYellow font-extrabold">${formatVND(amount)}</td>
          <td class="px-3 py-3 text-center min-w-[150px]">${r.paidDate?`<span class="rounded-full bg-emerald-100 text-emerald-700 px-3 py-1 font-bold">Đã chi</span><div class="mt-2 text-slate-500">Ngày chi: ${esc(r.paidDate.split('-').reverse().join('/'))}</div>`:`<span class="rounded-full bg-rose-100 text-rose-700 px-3 py-1 font-bold">Chưa chi</span><div class="mt-2"><label class="sr-only" for="coach-pay-date-${esc(r.id)}">Ngày chi</label><input id="coach-pay-date-${esc(r.id)}" type="date" value="${today}" min="${last}" max="${today}" class="w-full rounded-lg px-2 py-1 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"></div>`}</td>
          <td class="px-3 py-3"><div class="flex flex-wrap justify-center gap-1.5 min-w-[150px]"><button type="button" class="px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 font-bold whitespace-nowrap" onclick="openCoachPayEditor('${esc(r.id)}','${month}')">${r.paidDate?'Xem chấm công':'Chấm công / Sửa'}</button>
          ${r.paidDate?`<button type="button" onclick="cancelCoachPay('${esc(r.id)}','${month}')" class="px-2.5 py-2 rounded-lg bg-rose-50 text-rose-700 font-bold">Hủy xác nhận</button>`:`<button type="button" ${amount<=0?'disabled':''} onclick="confirmCoachPay('${esc(r.id)}','${month}')" class="px-2.5 py-2 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-40">Xác nhận chi</button>${sessions>0?`<button type="button" onclick="clearCoachPayMonth('${esc(r.id)}','${month}')" title="Xóa toàn bộ buổi chấm công của HLV này trong tháng đang xem" class="px-2.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-900/40 text-rose-700 dark:text-rose-200 font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Xóa chấm công</button>`:`<button type="button" onclick="deleteCoachPay('${esc(r.id)}','${month}')" class="px-2.5 py-2 rounded-lg text-rose-700 dark:text-rose-300 font-bold whitespace-nowrap">Xóa dòng HLV</button>`}`}</div></td>
        </tr>`;
      }).join('')||'<tr><td colspan="10" class="p-6 text-center text-slate-500">Chưa có HLV trong tháng này. Bấm Thêm HLV để bắt đầu chấm công.</td></tr>';
      summary.innerHTML=[['Tổng phải chi',total,'text-vvnBlue dark:text-vvnYellow'],['Đã chi',paid,'text-emerald-600'],['Còn phải chi',total-paid,'text-rose-600']].map(([name,amount,cls])=>`<div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3"><p class="text-xs text-slate-500 font-bold">${name}</p><p class="text-lg font-extrabold ${cls}">${formatVND(amount)}</p></div>`).join('');
      renderBulkDateControls('coach');updateCoachPayBulkUI();v7TagScrollTables();
      const cash=document.getElementById('coachPayCashNote');if(cash)cash.textContent='Chi HLV ghi sổ theo ngày chi trong tháng đang xem: '+formatVND(workCash)+'. Nếu trả công ở tháng sau, sổ quỹ ghi vào tháng thực tế chi.';
    }
    function ensureCoachPayDialog(){
      let d=document.getElementById('coachPayDialog');if(d)return d;
      d=document.createElement('dialog');d.id='coachPayDialog';d.setAttribute('aria-labelledby','coachPayDialogTitle');d.className='rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-2xl border border-slate-200 dark:border-slate-700';
      d.style.cssText='width:min(94vw,780px);max-width:780px;margin:auto;padding:0;max-height:90vh;overflow:auto;';
      d.innerHTML=`<form id="coachPayForm" class="p-4 sm:p-5 space-y-4">
        <div><h3 id="coachPayDialogTitle" class="text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Chấm công HLV</h3><p id="coachPayEditMonth" class="text-xs text-slate-500"></p></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="block text-sm font-bold">Họ và tên HLV<input id="coachPayName" required maxlength="160" list="coachPayNameOptions" class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900" autocomplete="off"><datalist id="coachPayNameOptions"></datalist></label>
          <label class="block text-sm font-bold">CLB / Đơn vị<input id="coachPayClub" maxlength="150" list="coachPayClubOptions" class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900" placeholder="Không bắt buộc"><datalist id="coachPayClubOptions"></datalist></label>
          <label class="block text-sm font-bold">Tiền mỗi buổi (đ)<input id="coachPayRate" type="number" min="0" max="1000000000" step="1" required class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label>
          <label class="block text-sm font-bold">Tiền chuyên cần (đ)<input id="coachPayBonus" type="number" min="0" max="1000000000" step="1" required class="mt-1 w-full rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label>
        </div>
        <div><h4 class="font-extrabold text-vvnBlue dark:text-vvnYellow">Điểm danh ngày dạy</h4><p class="text-xs text-slate-500 mt-1">Chạm ngày để chấm 1 buổi. Nhập số buổi nếu dạy nhiều hơn trong ngày. Ngày tương lai chưa được chấm.</p></div>
        <div id="coachPayCalendar" class="grid grid-cols-4 sm:grid-cols-7 gap-2"></div>
        <div id="coachPayDraftTotal" class="rounded-xl p-3 border border-blue-200 dark:border-slate-600 bg-blue-50 dark:bg-slate-900"></div>
        <p id="coachPayError" role="alert" class="hidden text-sm font-bold text-rose-600 dark:text-rose-400"></p>
        <div class="flex justify-end gap-2"><button id="coachPayCancel" type="button" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold">Đóng</button><button id="coachPaySave" type="submit" class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold disabled:opacity-40">Lưu chấm công</button></div>
      </form>`;
      document.body.appendChild(d);
      document.getElementById('coachPayForm').addEventListener('submit',saveCoachPayEditor);
      document.getElementById('coachPayCancel').addEventListener('click',()=>{if(!coachPaySaving)d.close();});
      d.addEventListener('cancel',event=>{if(coachPaySaving)event.preventDefault();});
      d.addEventListener('close',()=>{coachPayDraft=null;for(const id of ['coachPayName','coachPayClub','coachPayRate','coachPayBonus'])document.getElementById(id).value='';document.getElementById('coachPayCalendar').replaceChildren();document.getElementById('coachPayDraftTotal').replaceChildren();});
      for(const id of ['coachPayRate','coachPayBonus'])document.getElementById(id).addEventListener('input',updateCoachPayDraftTotal);
      return d;
    }
    function coachPayError(message=''){
      const el=document.getElementById('coachPayError');if(el){el.textContent=message;el.classList.toggle('hidden',!message);}
    }
    function openCoachPayEditor(id='',month=getCurrentMonth()){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||coachPaySaving||!coachPayMonthValid(month))return;
      const existing=id?coachPayRow(month,id):null;if(id&&!existing)return showToast('Không tìm thấy HLV.','warning');
      const d=ensureCoachPayDialog();
      coachPayDraft={month,row:existing?structuredClone(existing):{id:crypto.randomUUID(),name:'',club:'',days:{},rate:0,bonus:0,paidDate:''},original:existing?coachPayFingerprint(existing):null,owner:currentSession.id,readOnly:!!existing?.paidDate};
      const r=coachPayDraft.row;
      const titles=document.getElementById('coachPayDialogTitle');titles.textContent=existing?(coachPayDraft.readOnly?'Chấm công HLV đã chi':'Chỉnh sửa chấm công HLV'):'Thêm HLV / chấm công';
      document.getElementById('coachPayEditMonth').textContent='Tháng '+formatMonthDisplay(month)+(coachPayDraft.readOnly?' · Đã xác nhận chi; chỉ xem.':'');
      const names=[...new Set([...appData.coachAccounts.map(c=>c.name||c.email),...Object.values(appData.coachPayroll||{}).flat().map(c=>c.name)].filter(Boolean))].sort();
      const clubs=[...new Set([...appData.students.map(s=>s.clb),...appData.coachAccounts.flatMap(c=>c.clubs||[]),...Object.values(appData.coachPayroll||{}).flat().map(c=>c.club)].filter(Boolean))].sort();
      document.getElementById('coachPayNameOptions').innerHTML=names.map(x=>`<option value="${esc(x)}"></option>`).join('');
      document.getElementById('coachPayClubOptions').innerHTML=clubs.map(x=>`<option value="${esc(x)}"></option>`).join('');
      for(const [field,id] of [['name','coachPayName'],['club','coachPayClub'],['rate','coachPayRate'],['bonus','coachPayBonus']]){const e=document.getElementById(id);e.value=r[field]??'';e.disabled=coachPayDraft.readOnly;}
      document.getElementById('coachPaySave').classList.toggle('hidden',coachPayDraft.readOnly);
      document.getElementById('coachPaySave').disabled=coachPayDraft.readOnly;document.getElementById('coachPayCancel').disabled=false;
      renderCoachPayCalendar();coachPayError('');updateCoachPayDraftTotal();if(!d.open)d.showModal();
    }
    function renderCoachPayCalendar(){
      const ctx=coachPayDraft;if(!ctx)return;
      const today=dateVN();
      document.getElementById('coachPayCalendar').innerHTML=coachPayCalendar(ctx.month).map(({date,day,label})=>{
        const n=ctx.row.days[date]||0,disabled=ctx.readOnly||date>today;
        return `<div class="rounded-xl border border-slate-200 dark:border-slate-700 p-1.5 text-center ${date>today?'opacity-40':''}">
          <button type="button" id="coach-pay-day-${date}" ${disabled?'disabled':''} onclick="toggleCoachPayDay('${date}')" aria-pressed="${!!n}" class="w-full rounded-lg py-1.5 text-xs font-bold ${n?'bg-emerald-600 text-white':'bg-slate-100 dark:bg-slate-700'}">${label} ${String(day).padStart(2,'0')}/${ctx.month.slice(5)}</button>
          <input type="number" id="coach-pay-count-${date}" value="${n}" min="0" max="20" step="1" ${disabled?'disabled':''} onchange="setCoachPayDay('${date}',this.value)" aria-label="Số buổi dạy ngày ${date}" class="mt-1 w-full text-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1 py-1 text-xs font-bold">
        </div>`;
      }).join('');
    }
    function setCoachPayDay(date,value){
      const ctx=coachPayDraft;if(!ctx||ctx.readOnly||coachPaySaving||!coachPayDateOK(date)||date.slice(0,7)!==ctx.month)return;
      const n=coachPayNumber(value,20),input=document.getElementById('coach-pay-count-'+date),btn=document.getElementById('coach-pay-day-'+date);
      if(n===null){if(input)input.value=ctx.row.days[date]||0;return coachPayError('Số buổi mỗi ngày phải là số nguyên từ 0 đến 20.');}
      if(n)ctx.row.days[date]=n;else delete ctx.row.days[date];
      if(input)input.value=n;
      if(btn){btn.setAttribute('aria-pressed',String(!!n));btn.className='w-full rounded-lg py-1.5 text-xs font-bold '+(n?'bg-emerald-600 text-white':'bg-slate-100 dark:bg-slate-700');}
      coachPayError('');updateCoachPayDraftTotal();
    }
    function toggleCoachPayDay(date){if(coachPayDraft)setCoachPayDay(date,coachPayDraft.row.days[date]?0:1);}
    function updateCoachPayDraftTotal(){
      if(!coachPayDraft)return;
      const r={...coachPayDraft.row,rate:coachPayNumber(document.getElementById('coachPayRate').value)??0,bonus:coachPayNumber(document.getElementById('coachPayBonus').value)??0};
      const {sessions,workPay,total}=coachPayTotals(r),el=document.getElementById('coachPayDraftTotal');
      if(el)el.innerHTML=`<div class="text-xs text-slate-600 dark:text-slate-300">${sessions} buổi × ${formatVND(r.rate)} = ${formatVND(workPay)} · Chuyên cần ${formatVND(r.bonus)}</div><div class="mt-1 text-lg font-extrabold text-vvnBlue dark:text-vvnYellow">Tổng phải chi: ${formatVND(total)}</div>`;
    }
    function validateCoachPayRow(row,month,original){
      if(!coachPayMonthValid(month)||!safeId(row.id)||row.id.length>80||typeof row.name!=='string'||!row.name.trim()||row.name.length>160||typeof row.club!=='string'||row.club.length>150||coachPayNumber(row.rate)===null||coachPayNumber(row.bonus)===null)return 'Nhập họ tên, đơn giá và chuyên cần hợp lệ.';
      if(Object.entries(row.days||{}).some(([d,n])=>!coachPayDateOK(d)||d.slice(0,7)!==month||coachPayNumber(n,20)===null))return 'Ngày chấm công hoặc số buổi không hợp lệ.';
      if(coachPayTotals(row).total>1e12)return 'Tổng chi vượt giới hạn.';
      if(coachPayRows(month).some(r=>r.id!==row.id&&coachPayKey(r)===coachPayKey(row)))return 'HLV và CLB này đã có trong tháng.';
      const current=coachPayRow(month,row.id);
      if(original===null?!!current:!current||coachPayFingerprint(current)!==original)return 'Dữ liệu đã thay đổi. Đóng và mở lại để kiểm tra.';
      if(current?.paidDate)return 'Khoản đã chi bị khóa. Hủy xác nhận chi trước khi sửa.';
      return '';
    }
    async function persistCoachPayRow(month,row,original){
      if(!guard('admin')||busy)return false;
      const error=validateCoachPayRow(row,month,original);if(error){coachPayError(error);return false;}
      appData.coachPayroll||={};const rows=coachPayRows(month),idx=rows.findIndex(x=>x.id===row.id);
      appData.coachPayroll[month]=idx<0?[...rows,row]:rows.map(x=>x.id===row.id?row:x);
      if(!await saveAppData()){coachPayError('Chưa lưu được chấm công. Kiểm tra kết nối và thử lại.');return false;}
      const persisted=coachPayRow(month,row.id);
      if(!persisted||coachPayFingerprint(persisted)!==coachPayFingerprint(row)){
        coachPayError('Máy chủ chưa ghi nhận bảng chấm công. Kiểm tra đã cập nhật server/domain.mjs chưa.');return false;
      }
      renderLedger();showToast('Đã lưu chấm công HLV.');return true;
    }
    async function saveCoachPayEditor(event){
      event.preventDefault();
      const ctx=coachPayDraft;if(!ctx||ctx.readOnly||coachPaySaving||busy||!allowed('admin')||currentSession.id!==ctx.owner)return;
      const rate=coachPayNumber(document.getElementById('coachPayRate').value),bonus=coachPayNumber(document.getElementById('coachPayBonus').value);
      if(rate===null||bonus===null)return coachPayError('Tiền công và chuyên cần phải là số nguyên không âm.');
      const row={...ctx.row,name:document.getElementById('coachPayName').value.trim(),club:document.getElementById('coachPayClub').value.trim(),rate,bonus,paidDate:''};
      const problem=validateCoachPayRow(row,ctx.month,ctx.original);if(problem)return coachPayError(problem);
      const form=document.getElementById('coachPayForm'),save=document.getElementById('coachPaySave'),dialog=document.getElementById('coachPayDialog');
      const controls=[...form.querySelectorAll('button,input')].map(el=>[el,el.disabled]);coachPaySaving=true;coachPayError('');controls.forEach(([el])=>el.disabled=true);save.textContent='Đang lưu…';
      try{if(await persistCoachPayRow(ctx.month,row,ctx.original)&&dialog.open)dialog.close();}
      finally{coachPaySaving=false;controls.forEach(([el,disabled])=>el.disabled=disabled);save.textContent='Lưu chấm công';}
    }
    async function confirmCoachPay(id,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||!coachPayMonthValid(month))return;
      const row=coachPayRow(month,id);if(!row||row.paidDate)return;
      const date=document.getElementById('coach-pay-date-'+id)?.value||'',{total}=coachPayTotals(row);
      if(!coachPayDateOK(date)||total<=0||Object.keys(row.days||{}).some(d=>d>date))return showToast('Chọn ngày chi từ ngày dạy cuối cùng đến hôm nay và số tiền dương.','warning');
      if(!confirm('Xác nhận đã chi '+formatVND(total)+' cho '+row.name+' ngày '+date.split('-').reverse().join('/')+'? Khoản này sẽ được ghi một lần vào sổ quỹ.'))return;
      row.paidDate=date;
      if(!await saveAppData())return;
      if(coachPayRow(month,id)?.paidDate!==date||!appData.ledger.some(l=>l.id==='coach_pay_'+id&&l.amount===total&&l.date===date&&l.category==='coach_pay'))return showToast('Máy chủ chưa ghi nhận chi HLV. Kiểm tra bản cập nhật máy chủ.','error');
      renderLedger();showToast('Đã ghi nhận chi HLV vào sổ quỹ.');
    }
    async function cancelCoachPay(id,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy)return;
      const row=coachPayRow(month,id);if(!row?.paidDate)return;
      if(!confirm('Hủy xác nhận chi cho '+row.name+'? Khoản ghi sổ sẽ được bỏ; thao tác này không hoàn tiền hoặc hủy chuyển khoản ngân hàng.'))return;
      row.paidDate='';
      if(!await saveAppData())return;
      if(coachPayRow(month,id)?.paidDate!==''||appData.ledger.some(l=>l.id==='coach_pay_'+id))return showToast('Chưa hủy xác nhận chi. Kiểm tra dữ liệu.','error');
      renderLedger();showToast('Đã hủy xác nhận; có thể chỉnh sửa chấm công.');
    }
    async function clearCoachPayMonth(id=null,month=getCurrentMonth()){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy||!coachPayMonthValid(month)||month!==getCurrentMonth())return false;
      const rows=coachPayRows(month);
      let selected;
      if(id!==null){
        const row=coachPayRow(month,id);
        if(!row||row.paidDate){showToast('Chỉ được xóa chấm công của HLV chưa chi.','warning');return false;}
        selected=[row];
      }else{
        if(coachPayBulkMonth!==month){showToast('Chọn HLV trong tháng đang xem.','warning');return false;}
        selected=rows.filter(r=>!r.paidDate&&coachPayBulkSelection.has(r.id));
      }
      const changed=selected.filter(r=>coachPayTotals(r).sessions>0);
      if(!changed.length){showToast('Không có buổi chấm công của HLV đã chọn để xóa.','warning');return false;}
      const sessions=changed.reduce((sum,r)=>sum+coachPayTotals(r).sessions,0);
      const workPay=changed.reduce((sum,r)=>sum+coachPayTotals(r).workPay,0);
      const names=changed.slice(0,3).map(r=>r.name+(r.club?' / '+r.club:'')).join('; ')+(changed.length>3?' và '+(changed.length-3)+' HLV khác':'');
      if(!confirm('XÓA TOÀN BỘ CHẤM CÔNG THÁNG '+formatMonthDisplay(month)+'?\n'+names+'\n'+changed.length+' dòng HLV / CLB · '+sessions+' buổi · giảm tiền công '+formatVND(workPay)+'.\nSố buổi sẽ về 0. Giữ nguyên HLV, CLB, đơn giá, tiền chuyên cần và dữ liệu các tháng khác. Không xóa các khoản đã xác nhận chi.'))return false;
      const updates=new Map(changed.map(r=>[r.id,{...r,days:{}}]));
      appData.coachPayroll[month]=rows.map(r=>updates.get(r.id)||r);
      if(!await saveAppData())return false;
      if(![...updates].every(([key,expected])=>{
        const persisted=coachPayRow(month,key);
        return persisted&&coachPayFingerprint(persisted)===coachPayFingerprint(expected);
      })){
        showToast('Máy chủ chưa xác nhận xóa chấm công. Vui lòng kiểm tra lại dữ liệu.','error');
        renderLedger();renderDailyAttendanceStats();return false;
      }
      renderLedger();renderDailyAttendanceStats();
      showToast('Đã xóa '+sessions+' buổi chấm công của '+changed.length+' dòng HLV / CLB trong tháng '+formatMonthDisplay(month)+'.');
      return true;
    }
    async function deleteCoachPay(id,month){
      if(blockLockedMonth(month))return;
      if(!guard('admin')||busy)return;
      const row=coachPayRow(month,id);if(!row||row.paidDate||coachPayTotals(row).sessions)return showToast('Chỉ xóa dòng chưa chi và chưa có buổi chấm công.','warning');
      if(!confirm('Xóa dòng chấm công '+row.name+' khỏi tháng '+formatMonthDisplay(month)+'?'))return;
      appData.coachPayroll[month]=coachPayRows(month).filter(r=>r.id!==id);
      if(!await saveAppData())return;
      renderLedger();
    }
    async function copyPreviousCoachPay(){
      if(blockLockedMonth(getCurrentMonth()))return;
      if(!guard('admin')||busy)return;
      const month=getCurrentMonth();if(!coachPayMonthValid(month))return;
      const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);
      const prev=d.toISOString().slice(0,7),rows=coachPayRows(month),keys=new Set(rows.map(coachPayKey));
      const add=coachPayRows(prev).filter(r=>!keys.has(coachPayKey(r))).map(r=>({id:crypto.randomUUID(),name:r.name,club:r.club,days:{},rate:r.rate,bonus:0,paidDate:''}));
      if(!add.length)return showToast('Không có HLV mới từ tháng trước.','warning');
      if(!confirm('Lấy '+add.length+' HLV / CLB và đơn giá từ tháng trước? Số buổi, chuyên cần và ngày chi sẽ để mới.'))return;
      appData.coachPayroll||={};appData.coachPayroll[month]=[...rows,...add];
      if(!await saveAppData())return;
      if(!add.every(r=>coachPayRow(month,r.id)))return showToast('Máy chủ chưa lưu được danh sách HLV. Kiểm tra domain.mjs.','error');
      renderLedger();showToast('Đã thêm danh sách HLV tháng trước.');
    }
    function exportCoachPayExcel(){
      if(!guard('admin')||busy)return;
      const month=getCurrentMonth(),days=coachPayCalendar(month);
      const rows=coachPayRows(month).map(r=>{const t=coachPayTotals(r);return [r.name,r.club,...days.map(d=>r.days[d.date]||''),t.sessions,r.rate,t.workPay,r.bonus,t.total,r.paidDate?'Đã chi':'Chưa chi',r.paidDate||''];});
      const n=days.length+2;
      downloadExcelTable('cham-cong-thu-lao-hlv-'+month+'.xlsx',[['Huấn luyện viên','CLB / Đơn vị',...days.map(d=>d.date.split('-').reverse().join('/')),'Tổng buổi','Đơn giá/buổi','Tiền công','Chuyên cần','Tổng phải chi','Trạng thái','Ngày chi'],...rows],{sheetName:'Chấm công HLV',widths:[30,32,...days.map(()=>13),13,18,18,18,18,16,18],moneyCols:[n+1,n+2,n+3,n+4],dateCols:[n+6],freezeCols:2});
    }

    function onLedgerCategoryChange() {
      const cat = document.getElementById('ledgerCategory').value;
      const qty = document.getElementById('ledgerQty');
      qty.disabled = !(cat === 'gear_sale' || cat === 'gear_buy');
      if (qty.disabled) qty.value = 1;
    }

    async function addLedgerEntry(e) {
      if(!guard('admin'))return;
      e.preventDefault();if(blockLockedMonth(getCurrentMonth()))return;
      const category = document.getElementById('ledgerCategory').value;
      if(category==='coach_pay')return showToast('Ghi chi HLV bằng mục Chấm công & chi tiền huấn luyện viên.','warning');
      const note = document.getElementById('ledgerNote').value.trim();
      const qty = Math.max(1, Number(document.getElementById('ledgerQty').value) || 1);
      const price = Math.max(0, Number(document.getElementById('ledgerPrice').value) || 0);
      if(!note||price<=0||!Number.isInteger(qty)) return showToast('Nhập nội dung, số lượng nguyên và số tiền dương.','warning');
      if(!document.getElementById('ledgerDate').value.startsWith(getCurrentMonth())) return showToast('Ngày giao dịch phải thuộc tháng đang chọn.','warning');
      appData.ledger.unshift({
        id: crypto.randomUUID(),
        date: document.getElementById('ledgerDate').value || dateVN(),
        category, note, qty, price, amount: qty * price
      });
      document.getElementById('ledgerNote').value = '';
      document.getElementById('ledgerPrice').value = '';
      if(!await saveAppData())return;
      renderLedger();
      showToast('Đã thêm giao dịch vào sổ quỹ!');
    }

    async function deleteLedger(id) {
      if(!guard('admin'))return;
      if(blockLockedMonth(appData.ledger.find(l=>l.id===id)?.date?.slice(0,7)))return;
      if(appData.ledger.some(l=>l.id===id&&l.category==='coach_pay'))return showToast('Hủy xác nhận chi ở bảng HLV, không xóa trực tiếp sổ quỹ.','warning');
      if(!confirm('Xóa giao dịch khỏi sổ quỹ?'))return;
      appData.ledger = appData.ledger.filter(x => x.id !== id);
      if(!await saveAppData())return;
      renderLedger();
    }

    function renderLedger() {
      let balance = 0, gearBuy = 0, gearSale = 0, gearCost = 0;
      const labelMap = {
        gear_sale: ['Bán đồ võ (+)', 'text-emerald-600'],
        gear_buy: ['Nhập đồ võ (-)', 'text-rose-600'],
        gear_cost: ['Chi phí khác (-)', 'text-amber-600'],
        other_in: ['Thu khác (+)', 'text-emerald-600'],
        other_out: ['Chi khác (-)', 'text-rose-600'],
        coach_pay: ['Chi huấn luyện viên (-)', 'text-rose-600']
      };

      const dateInput=document.getElementById('ledgerDate');const m=getCurrentMonth(); if(!dateInput.value.startsWith(m))dateInput.value=dateVN().startsWith(m)?dateVN():m+'-01';
      document.getElementById('ledgerTableBody').innerHTML = appData.ledger.filter(l=>l.date.startsWith(m)).map(item => {
        const isIn = item.category === 'gear_sale' || item.category === 'other_in';
        balance += isIn ? money(item.amount) : -money(item.amount);
        if (item.category === 'gear_buy') gearBuy += money(item.amount);
        if (item.category === 'gear_sale') gearSale += money(item.amount);
        if (item.category === 'gear_cost') gearCost += money(item.amount);
        const [lbl, cls] = labelMap[item.category] || ['Khác', 'text-slate-600'];
        return `<tr>
          <td class="px-3 py-2.5">${esc(item.date)}</td>
          <td class="px-3 py-2.5 font-bold ${cls}">${lbl}</td>
          <td class="px-3 py-2.5 font-semibold">${esc(item.note)}</td>
          <td class="px-3 py-2.5 text-center">${item.qty} × ${formatVND(item.price)}</td>
          <td class="px-3 py-2.5 text-right font-extrabold ${cls}">${isIn ? '+' : '-'}${formatVND(item.amount)}</td>
          <td class="px-3 py-2.5 text-center">${item.category==='coach_pay'?'<span class="text-slate-500 font-bold">Từ chấm công HLV</span>':`<button onclick="deleteLedger('${esc(item.id)}')" class="text-rose-600 font-bold hover:underline">Xóa</button>`}</td>
        </tr>`;
      }).join('');

      renderCoachPayroll();
      const netProfit = gearSale - gearBuy - gearCost;
      document.getElementById('ledgerBalanceText').textContent = `Thu chi ròng trong tháng: ${formatVND(balance)}`;
      document.getElementById('gearProfitCards').innerHTML = `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">TỔNG VỐN NHẬP HÀNG</div><div class="text-sm font-extrabold text-rose-600">${formatVND(gearBuy)}</div></div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">TỔNG DOANH THU BÁN</div><div class="text-sm font-extrabold text-emerald-600">${formatVND(gearSale)}</div></div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">CHI PHÍ KHÁC</div><div class="text-sm font-extrabold text-amber-600">${formatVND(gearCost)}</div></div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"><div class="text-[10px] font-bold text-slate-500">LỢI NHUẬN RÒNG</div><div class="text-sm font-extrabold ${netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}">${formatVND(netProfit)}</div></div>`;
    }

    // ==========================================
    // SETTINGS (ADMIN)
    // ==========================================
    function configureParentSettingsUI(){
      const settings=document.getElementById('tab-settings');
      if(!settings||document.getElementById('parentAdminSection'))return;
      const section=document.createElement('section');section.id='parentAdminSection';section.className='bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4';
      section.innerHTML=`<h3 class="text-base font-extrabold text-vvnBlue dark:text-vvnYellow">Quản lý tài khoản phụ huynh</h3>
        <form id="parentAdminForm" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="block text-sm font-bold">SĐT phụ huynh<input type="tel" id="parentPhoneInput" required autocomplete="off" class="mt-1 w-full p-2 rounded-lg border border-slate-300 bg-white dark:bg-slate-900" placeholder="Nhập SĐT trong hồ sơ môn sinh"></label>
            <label class="block text-sm font-bold">Tên phụ huynh<input id="parentNameInput" required maxlength="160" autocomplete="off" class="mt-1 w-full p-2 rounded-lg border border-slate-300 bg-white dark:bg-slate-900" placeholder="Họ tên phụ huynh"></label>
          </div>
          <div id="parentPasswordWrap"><label for="parentPasswordInput" class="block text-sm font-bold">Mật khẩu tạm</label><div class="flex gap-2 mt-1"><input id="parentPasswordInput" type="password" minlength="8" maxlength="128" required autocomplete="new-password" class="min-w-0 flex-1 p-2 rounded-lg border border-slate-300 bg-white dark:bg-slate-900" placeholder="Tối thiểu 8 ký tự"><button type="button" id="parentGeneratePassword" class="px-3 py-2 rounded-lg font-bold text-xs bg-slate-100 text-slate-700">Tạo mã tạm</button></div></div>
          <p class="text-xs text-slate-500">Xác minh phụ huynh trước khi cấp tài khoản. Chỉ chọn những môn sinh thuộc gia đình, có đúng SĐT phụ huynh đã đăng ký.</p>
          <div id="parentCandidates" class="max-h-56 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-900 space-y-2"></div>
          <div class="flex flex-wrap gap-2"><button type="submit" id="parentSaveBtn" class="px-4 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold">Cấp tài khoản phụ huynh</button><button type="button" id="parentCancelEdit" class="hidden px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold">Hủy chỉnh sửa</button></div>
        </form>
        <h4 class="text-sm font-bold">Tài khoản đã cấp</h4><div id="parentListWrap" class="divide-y divide-slate-200 dark:divide-slate-700 text-sm"></div>`;
      settings.prepend(section);
      document.getElementById('parentPhoneInput').oninput=()=>renderParentCandidates();
      document.getElementById('parentAdminForm').onsubmit=saveParentAccount;
      document.getElementById('parentCancelEdit').onclick=()=>resetParentForm();
      document.getElementById('parentGeneratePassword').onclick=()=>{
        const pwd=document.getElementById('parentPasswordInput');pwd.value=crypto.randomUUID().replace(/-/g,'').slice(0,18);pwd.type='text';
      };
    }
    function selectedParentIds(){
      return [...document.querySelectorAll('#parentCandidates input[type=checkbox]:checked')].map(el=>el.value);
    }
    function renderParentCandidates(preselected){
      const list=document.getElementById('parentCandidates'),input=document.getElementById('parentPhoneInput');
      if(!list||!input)return;
      const phone=normalizeMobile(input.value),keep=new Set(preselected||((candidatePhone===phone)?selectedParentIds():[]));candidatePhone=phone;
      const matching=phone?appData.students.filter(s=>normalizeMobile(s.phone)===phone):[];
      list.innerHTML=!phone?'<p class="text-sm text-slate-500">Nhập số điện thoại phụ huynh để tìm môn sinh.</p>':!matching.length?'<p class="text-sm text-slate-500">Không tìm thấy môn sinh có SĐT này. Kiểm tra lại hồ sơ môn sinh.</p>':matching.map(s=>`<label class="flex gap-2 items-center p-2 rounded-lg bg-white dark:bg-slate-800"><input type="checkbox" value="${esc(s.id)}" ${keep.has(s.id)?'checked':''} class="w-4 h-4"><span><strong>${esc(s.name)}</strong><span class="block text-xs text-slate-500">${esc(s.studentCode)} · ${esc(s.clb)}</span></span></label>`).join('');
    }
    function resetParentForm(){
      parentEditingPhone='';candidatePhone='';
      const form=document.getElementById('parentAdminForm');if(!form)return;form.reset();
      const phone=document.getElementById('parentPhoneInput'),pwd=document.getElementById('parentPasswordInput');
      phone.disabled=false;pwd.disabled=false;pwd.required=true;pwd.type='password';pwd.value='';
      document.getElementById('parentPasswordWrap').classList.remove('hidden');
      document.getElementById('parentSaveBtn').textContent='Cấp tài khoản phụ huynh';
      document.getElementById('parentCancelEdit').classList.add('hidden');
      renderParentCandidates([]);
    }
    function editParentLinks(phone){
      if(!guard('admin')||busy)return;
      const a=appData.parentAccounts.find(x=>x.email===phone);if(!a)return;
      parentEditingPhone=phone;
      const input=document.getElementById('parentPhoneInput'),pwd=document.getElementById('parentPasswordInput');
      input.value=phone;input.disabled=true;document.getElementById('parentNameInput').value=a.name;
      pwd.value='';pwd.disabled=true;pwd.required=false;pwd.type='password';
      document.getElementById('parentPasswordWrap').classList.add('hidden');
      document.getElementById('parentSaveBtn').textContent='Lưu liên kết môn sinh';
      document.getElementById('parentCancelEdit').classList.remove('hidden');
      renderParentCandidates(a.studentIds||[]);document.getElementById('parentAdminForm').scrollIntoView({block:'start',behavior:'smooth'});
    }
    function renderParentSettings(){
      configureParentSettingsUI();
      const list=document.getElementById('parentListWrap');if(!list)return;
      list.innerHTML=appData.parentAccounts.map(a=>{
        const linked=(a.studentIds||[]).map(id=>appData.students.find(s=>s.id===id)).filter(s=>s&&normalizeMobile(s.phone)===a.email);
        return `<div class="py-3 flex flex-wrap items-center justify-between gap-3"><div class="min-w-0"><strong>${esc(a.name)}</strong> · ${esc(a.email)}<div class="text-xs text-slate-500">${esc(linked.map(s=>s.name+' ('+s.studentCode+')').join(', ')||'Chưa liên kết môn sinh')} · ${a.active?'Đang hoạt động':'Đã khóa'}</div></div><div class="flex flex-wrap gap-2"><button type="button" onclick="editParentLinks('${esc(a.email)}')" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold">Liên kết</button><button type="button" onclick="resetStaffAccount('parent','${esc(a.email)}')" class="px-2 py-1 rounded-lg bg-blue-100 text-blue-700 font-bold">${a.active?'Cấp lại mật khẩu':'Kích hoạt / cấp lại'}</button>${a.active?`<button type="button" onclick="disableAccount('parent','${esc(a.email)}')" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold">Khóa</button>`:''}</div></div>`;
      }).join('')||'<p class="py-2 text-slate-500">Chưa có tài khoản phụ huynh.</p>';
      renderParentCandidates();
    }
    async function saveParentAccount(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const username=normalizeMobile(document.getElementById('parentPhoneInput').value),name=document.getElementById('parentNameInput').value.trim(),password=document.getElementById('parentPasswordInput').value,studentIds=selectedParentIds();
      if(!username||!name||!studentIds.length||!parentEditingPhone&&!validPassword(password))return showToast('Nhập đúng SĐT, họ tên, chọn ít nhất một môn sinh và mật khẩu tạm từ 8 ký tự.','warning');
      if(!confirm('Xác nhận bạn đã kiểm tra đúng phụ huynh và '+studentIds.length+' môn sinh được liên kết?'))return;
      setBusy(true);
      try{acceptSnapshot(await api(parentEditingPhone?'parent_links':'parent_create',{username,name,password:parentEditingPhone?undefined:password,studentIds}));resetParentForm();renderSettings();showToast('Đã lưu tài khoản phụ huynh.');}
      catch(err){showToast(err.message,'error');}finally{setBusy(false);}
    }
    function renderSettings() {
      if(!guard('admin'))return;
      renderParentSettings();
      renderLogos();
      document.getElementById('logoScaleRange').value = appData.logoScale || 100;
      document.getElementById('logoScaleVal').textContent = `${appData.logoScale || 100}%`;

      document.getElementById('adminListWrap').innerHTML = appData.adminAccounts.map(a => `
        <div class="py-2 flex items-center justify-between">
          <div><strong>${esc(a.email)}</strong> <span class="text-slate-400">Quản trị viên</span></div>
          ${appData.adminAccounts.length > 1 ? `<button onclick="removeAdmin('${esc(a.email)}')" class="text-rose-600 font-bold hover:underline">Xóa</button>` : '<span class="text-[10px] text-slate-400">Mặc định</span>'}
        </div>`).join('');

      document.getElementById('coachListWrap').innerHTML = appData.coachAccounts.map(c => `
        <div class="py-2 flex items-center justify-between">
          <div><strong>${esc(c.email)}</strong> <span class="text-slate-400">· ${esc((c.clubs||[]).join(", ")||"Chưa phân CLB")}</span></div>
          <button onclick="removeCoach('${esc(c.email)}')" class="text-rose-600 font-bold hover:underline">Xóa</button>
        </div>`).join('');

      document.getElementById('coachClubInput').innerHTML=[...new Set(appData.students.map(s=>s.clb))].map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
      const b = appData.bankInfo || {};
      document.getElementById('bankNameInput').value = b.bankName || '';
      document.getElementById('bankAccountInput').value = b.accountNo || '';
      document.getElementById('bankHolderInput').value = b.accountHolder || '';
      document.getElementById('showQrToggle').checked = b.showQr !== false;
      document.getElementById('qrScaleRange').value = b.qrScale || 100;
      renderAdminQrPreview();
    }

    async function addAdminAccount(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const username=document.getElementById('adminUserInput').value.trim(),password=document.getElementById('adminPassInput').value;
      if(!validPassword(password))return showToast('Cần mật khẩu tạm ít nhất 8 ký tự.','warning');
      setBusy(true);
      try{acceptSnapshot(await api('account_create',{role:'admin',username,password}));document.getElementById('adminUserInput').value='';document.getElementById('adminPassInput').value='';renderSettings();showToast('Đã cấp tài khoản Admin.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }

    async function removeAdmin(email){await disableAccount('admin',email);}
    async function disableAccount(role,username){
      if(!guard('admin')||busy||!confirm('Vô hiệu hóa tài khoản này?'))return;
      setBusy(true);try{acceptSnapshot(await api('account_disable',{role,username}));renderSettings();showToast('Đã vô hiệu hóa tài khoản.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }
    async function resetStaffAccount(role,username) {
      if(!guard('admin')||busy)return;
      document.getElementById('staffResetRole').value=role;document.getElementById('staffResetAccount').value=username||'';document.getElementById('staffResetPwd').value='';document.getElementById('staffResetModal').classList.remove('hidden');
    }
    async function saveStaffReset(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const role=document.getElementById('staffResetRole').value,username=document.getElementById('staffResetAccount').value,password=document.getElementById('staffResetPwd').value;
      if(!validPassword(password))return showToast('Mật khẩu tạm từ 8 ký tự.','warning');
      setBusy(true);try{acceptSnapshot(await api('account_reset',{role,username,password}));document.getElementById('staffResetPwd').value='';document.getElementById('staffResetModal').classList.add('hidden');renderSettings();showToast('Đã cấp lại mật khẩu và thu hồi phiên đăng nhập cũ.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }

    function renderAdminQrPreview() {
      const b = appData.bankInfo || {};
      const badge = document.getElementById('qrStatusBadge');
      const box = document.getElementById('adminQrPreviewBox');
      const visible = b.showQr !== false;
      badge.textContent = visible ? 'Đang hiển thị' : 'Đang ẩn';
      badge.className = visible ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700' : 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-200 text-slate-600';
      if (!b.qrImage) {
        box.innerHTML = '<span class="text-[11px] text-slate-400">Chưa có ảnh QR</span>';
      } else {
        box.innerHTML = `<img src="${safeImage(b.qrImage)}" class="w-full h-full ${visible ? '' : 'opacity-30'}" style="object-fit:${b.qrFit==='cover'?'cover':'contain'};transform:scale(${Math.min(200,Math.max(50,money(b.qrScale,100)))/100})" />` +
          (visible ? '' : '<span class="absolute text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">Đã ẩn trên trang Môn sinh</span>');
      }
    }

    function configureClubLogoUI(){
      const preview=document.getElementById('settingsLogoPreview');
      const input=preview?.parentElement?.querySelector('input[type=file]');
      if(!input||document.getElementById('removeClubLogoBtn'))return;
      input.id='clubLogoFileInput';
      const row=document.createElement('div');row.className='flex flex-wrap items-center gap-2';
      input.before(row);row.append(input);input.classList.remove('w-full');input.classList.add('flex-1','min-w-0');input.style.maxWidth='100%';
      const btn=document.createElement('button');btn.id='removeClubLogoBtn';btn.className='px-3 py-2 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold whitespace-nowrap';btn.type='button';btn.innerHTML='<i data-lucide="trash-2" class="w-4 h-4 inline-block mr-1"></i>Xóa logo';btn.onclick=removeClubLogo;row.append(btn);
      renderLogos();
    }
    async function removeClubLogo(){
      if(!guard('admin')||busy||!appData.logo)return;
      if(!confirm('Xóa logo tròn CLB hiện tại? Hệ thống sẽ trở về hình VVN mặc định.'))return;
      logoReadVersion++;appData.logo='';appData.logoScale=100;
      if(!await saveAppData())return;
      const input=document.getElementById('clubLogoFileInput');if(input)input.value='';
      const scale=document.getElementById('logoScaleRange'),label=document.getElementById('logoScaleVal');
      if(scale)scale.value=100;if(label)label.textContent='100%';
      renderLogos();showToast('Đã xóa logo CLB.');
    }
    function uploadLogo(e) {
      if(!guard('admin')||busy)return;
      const file = e.target.files?.[0];
      if (!file) return;
      if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>450*1024)return showToast("Chọn PNG, JPEG hoặc WebP dưới 450 KB.","error");
      const r = new FileReader(),readVersion=++logoReadVersion,owner=currentSession?.id;
      r.onload = async () => { if(readVersion!==logoReadVersion||!allowed('admin')||currentSession?.id!==owner||busy)return;const img=safeImage(r.result);if(!img)return showToast('Tệp ảnh không hợp lệ.','error');appData.logo=img;if(!await saveAppData())return;renderLogos();showToast('Đã cập nhật Logo!'); };
      r.onerror=()=>showToast('Không đọc được tệp ảnh.','error');
      r.readAsDataURL(file);
    }

    async function updateLogoScale(v) {
      if(!guard('admin'))return;
      appData.logoScale = Number(v);
      document.getElementById('logoScaleVal').textContent = `${v}%`;
      if(!await saveAppData())return;
      renderLogos();
    }

    async function addCoachAccount(e){
      e.preventDefault();if(!guard('admin')||busy)return;
      const username=document.getElementById('coachEmailInput').value.trim(),password=document.getElementById('coachPassInput').value,club=document.getElementById('coachClubInput').value;
      if(!validPassword(password)||!club)return showToast('Chọn CLB và mật khẩu tạm từ 8 ký tự.','warning');
      setBusy(true);
      try{acceptSnapshot(await api('account_create',{role:'coach',username,password,clubs:[club]}));document.getElementById('coachEmailInput').value='';document.getElementById('coachPassInput').value='';renderSettings();showToast('Đã cấp tài khoản HLV.');}catch(e){showToast(e.message,'error');}finally{setBusy(false);}
    }

    async function removeCoach(email){await disableAccount("coach",email);}

    async function saveBankInfo() {
      if(!guard('admin'))return;
      appData.bankInfo.bankName = document.getElementById('bankNameInput').value.trim();
      appData.bankInfo.accountNo = document.getElementById('bankAccountInput').value.trim();
      appData.bankInfo.accountHolder = document.getElementById('bankHolderInput').value.trim();
      if(!await saveAppData())return;
      showToast('Đã lưu thông tin ngân hàng!');
    }

    async function toggleQrVisibility(checked) {
      if(!guard('admin'))return;
      appData.bankInfo.showQr = checked;
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    function uploadQrImage(e) {
      if(!guard('admin'))return;
      const file = e.target.files?.[0];
      if (!file) return;
      if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>450*1024)return showToast("Chọn PNG, JPEG hoặc WebP dưới 450 KB.","error");
      const r = new FileReader();
      r.onload = async () => { appData.bankInfo.qrImage = safeImage(r.result); if(!await saveAppData())return; renderAdminQrPreview(); showToast('Đã tải ảnh QR lên!'); };
      r.readAsDataURL(file);
    }

    async function clearQrImage() {
      if(!guard('admin'))return;
      appData.bankInfo.qrImage = '';
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    async function setQrScale(val) {
      if(!guard('admin'))return;
      appData.bankInfo.qrScale = Math.min(200, Math.max(50, Number(val) || 100));
      document.getElementById('qrScaleRange').value = appData.bankInfo.qrScale;
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    function adjustQrScale(delta) {
      setQrScale((appData.bankInfo.qrScale || 100) + delta);
    }

    async function setQrFit(mode) {
      if(!guard('admin'))return;
      appData.bankInfo.qrFit = mode;
      if(!await saveAppData())return;
      renderAdminQrPreview();
    }

    function exportBackupJSON(){
      if(!guard('admin')||busy)return;
      if(!confirm('File sao lưu chứa hồ sơ môn sinh và dữ liệu tài chính. Chỉ lưu ở nơi được bảo vệ. Tiếp tục?'))return;
      const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=appData;
      const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));a.href=url;a.download='vovinam-backup-'+dateVN()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    async function importBackupJSON(e){
      if(!guard('admin')||busy)return;const file=e.target.files?.[0];if(!file)return;
      try{
        if(file.size>2_700_000)throw Error('File quá lớn.');
        const data=JSON.parse(await file.text());if(!validBackup(data))throw Error('File sao lưu không hợp lệ.');
        if(v8.enabled){if(!confirm('Khôi phục '+data.students.length+' hồ sơ cùng dữ liệu nghiệp vụ từ file JSON? Dữ liệu hiện tại sẽ được sao lưu trước. Không nhập tài khoản/mật khẩu.'))return;const d=ensureV8Dialog();if(!d.open)d.showModal();d.querySelector('#v8Body').textContent='Khôi phục từ '+file.name+' · '+data.students.length+' hồ sơ môn sinh';d.querySelector('#v8Error').textContent='';v8Pending={action:'v8_restore_file',params:{data:{...data,coachPayroll:data.coachPayroll??appData.coachPayroll},confirmation:'KHOI PHUC'},tab:'data'};d.querySelector('#v8AuthNote').textContent='Nhập mật khẩu Admin để xác nhận khôi phục file JSON. Dữ liệu tháng khóa sổ không được sửa.';d.querySelector('#v8Auth').classList.remove('hidden');d.querySelector('#v8Password').focus();return;}
        if(!confirm('Khôi phục hồ sơ, điểm danh, học phí và sổ quỹ trên máy chủ? Tài khoản và mật khẩu cũ không được nhập.'))return;
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=data;
        appData={...emptyData(),coachPayroll:appData.coachPayroll||{},...records,students:records.students.map(({password,pass,...st})=>st)};
        if(await saveAppData()){refreshVisible();showToast('Đã khôi phục dữ liệu từ sao lưu lên máy chủ.');}
      }catch(e){showToast(e.message,'error');}finally{e.target.value='';}
    }
    async function exportAuditCSV(){
      if(!guard('admin'))return;
      try{const {rows}=await api('audit');downloadExcelTable('nhat-ky-'+dateVN()+'.xlsx',[['Thời gian','Tài khoản','Thao tác','Phiên bản'],...rows.map(x=>[x.created_at,x.display_name,x.event,x.revision])],{sheetName:'Nhật ký',widths:[30,30,46,16],centerCols:[3]});}catch(e){showToast(e.message,'error');}
    }


    function monthLocked(m){return v8.enabled&&v8.lockedMonths.includes(m);}
    function blockLockedMonth(m){if(monthLocked(m)){showToast('Tháng '+formatMonthDisplay(m)+' đã khóa sổ. Admin cần mở khóa trước khi sửa.','warning');return true;}return false;}
    function renderV8Cash(m){
      const el=document.getElementById('kpiCards');if(!el)return;
      let fees=0,other=0,expense=0,coach=0;
      for(const rows of Object.values(appData.tuition))for(const f of Object.values(rows))if(f.paid&&tuitionPaidDate(f.paidAt).slice(0,7)===m)fees+=money(f.amount);
      for(const r of appData.ledger)if(r.date?.slice(0,7)===m){if(['gear_sale','other_in'].includes(r.category))other+=money(r.amount);else {expense+=money(r.amount);if(r.category==='coach_pay')coach+=money(r.amount);}}
      const today=dateVN(),paused=appData.students.filter(s=>statusOn(s,today)==='Tạm nghỉ').length,retired=appData.students.filter(s=>statusOn(s,today)==='Nghỉ học').length;
      el.insertAdjacentHTML('beforeend','<div class="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700"><div class="text-xs font-bold text-slate-500">Tạm nghỉ / Nghỉ học (hôm nay)</div><div class="text-xl font-extrabold text-amber-600 mt-1">'+paused+' / '+retired+'</div></div>');
      const cards=[['Thực thu học phí (ngày đóng)',fees],['Tổng thu thực tế',fees+other],['Tổng chi thực tế',expense],['Trong đó chi HLV',coach],['Chênh lệch thu – chi',fees+other-expense]];
      el.insertAdjacentHTML('beforeend',cards.map(([name,val])=>'<div class="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700"><div class="text-xs font-bold text-slate-500">'+name+'</div><div class="text-xl font-extrabold '+(val<0?'text-rose-600':'text-emerald-600')+' mt-1">'+formatVND(val)+'</div></div>').join(''));
    }
    function renderV8Panel(tab){
      const panel=document.getElementById('tab-'+tab);if(!panel)return;
      panel.querySelector?.('.v8-panel')?.remove();
      if(rolePreview||!currentSession)return;
      const admin=allowed('admin'),locked=monthLocked(getCurrentMonth());
      if(!v8.enabled){if(admin&&tab==='settings'){const box=document.createElement('div');box.className='v8-panel rounded-xl bg-amber-50 text-amber-900 p-4';box.textContent='V8 chưa được kích hoạt. Chạy SQL 005_v8_stability.sql trong Supabase rồi tải lại.';panel.prepend(box);}return;}
      if(tab==='students'){
        const sample=document.querySelector('button[onclick="downloadStudentSampleCSV()"]');if(sample)sample.classList.add('hidden');
        const upload=document.querySelector('input[onchange="importStudentsCSV(event)"]');if(upload){upload.accept='.csv';const label=[...upload.parentElement.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(label)label.textContent=' Nhập CSV cũ (thêm mới) ';}
      }
      if(!['students','settings','attendance','tuition','payroll','ledger'].includes(tab))return;
      const control=admin&&(tab==='settings'||tab==='students');
      if(!control&&!locked&&tab!=='attendance')return;
      const box=document.createElement('div');box.className='v8-panel rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 mb-4 flex flex-wrap gap-3 items-center justify-between';
      const btn=(label,action,cls='bg-slate-100 text-slate-800')=>'<button type="button" class="px-3 py-2 text-sm font-bold rounded-xl '+cls+'" onclick="'+action+'">'+label+'</button>';
      if(control)box.innerHTML='<div><b class="text-vvnBlue dark:text-vvnYellow">An toàn dữ liệu V8</b><p class="text-xs text-slate-500">Giữ mã số · Khôi phục hồ sơ · Khóa sổ</p></div><div class="flex flex-wrap gap-2">'+btn('Thùng rác / Sao lưu',"openV8Dialog('data')",'bg-vvnBlue text-vvnYellow')+(tab==='settings'?btn('Khóa sổ / Nhật ký',"openV8Dialog('lock')")+btn('Đăng xuất thiết bị khác','v8RevokeSessions()'):'')+'</div>';
      else box.innerHTML='<div class="font-bold '+(locked?'text-amber-700':'text-emerald-700')+'">'+(locked?'Tháng '+formatMonthDisplay(getCurrentMonth())+' đã khóa sổ · Chỉ xem dữ liệu':'Điểm danh nhanh · Chỉ gửi các ô thay đổi')+'</div>'+(admin&&locked?btn('Quản lý khóa sổ',"openV8Dialog('lock')"):'');
      panel.prepend(box);
    }
    function ensureV8Dialog(){
      let d=document.getElementById('v8Dialog');if(d)return d;
      d=document.createElement('dialog');d.id='v8Dialog';d.className='rounded-2xl p-0 max-w-full max-h-[90vh] overflow-auto bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-2xl border border-slate-200';d.style.width='min(94vw,800px)';
      d.innerHTML='<div class="p-5 space-y-4"><div class="flex justify-between gap-2 items-center"><h2 class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow">Quản lý an toàn dữ liệu</h2><button type="button" onclick="document.getElementById(\'v8Dialog\').close()" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-800">Đóng</button></div><div class="flex flex-wrap gap-2"><button class="px-3 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold" onclick="loadV8Dialog(\'data\')">Thùng rác / Sao lưu</button><button class="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 font-bold" onclick="loadV8Dialog(\'lock\')">Khóa sổ</button><button class="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 font-bold" onclick="loadV8Dialog(\'audit\')">Nhật ký</button></div><p id="v8Error" class="text-rose-600 text-sm" role="alert"></p><div id="v8Body" class="space-y-4"></div><div id="v8Auth" class="hidden space-y-2 border-t pt-3"><label class="block font-bold" for="v8Password">Mật khẩu Admin</label><input id="v8Password" type="password" autocomplete="current-password" class="w-full border rounded-xl p-3 dark:bg-slate-900"><p id="v8AuthNote" class="text-sm text-amber-700"></p><button class="bg-rose-600 text-white rounded-xl px-4 py-2 font-bold" onclick="v8SubmitAuth()">Xác nhận</button></div></div>';
      document.body.append(d);d.addEventListener('close',()=>{v8Pending=null;d.querySelector('#v8Password').value='';});return d;
    }
    let v8Pending=null,v8Loading=false;
    function openV8Dialog(tab){if(!allowed('admin')||rolePreview||busy||!v8.enabled)return;const d=ensureV8Dialog();if(!d.open)d.showModal();void loadV8Dialog(tab);}
    async function loadV8Dialog(tab){
      if(v8Loading||!allowed('admin')||rolePreview)return;
      const d=ensureV8Dialog(),body=d.querySelector('#v8Body'),error=d.querySelector('#v8Error');error.textContent='';d.querySelector('#v8Auth').classList.add('hidden');d.querySelector('#v8Password').value='';v8Pending=null;v8Loading=true;
      body.textContent='Đang tải…';
      try{
        if(tab==='lock'){
          body.innerHTML='<h3 class="font-bold text-lg">Khóa sổ theo tháng</h3><p class="text-sm text-slate-500">Khóa điểm danh, các khoản học phí đã ghi, chấm công, sổ quỹ và giao dịch theo ngày thu/chi. Dự tính học phí vẫn có thể thay đổi khi sửa hồ sơ.</p><input id="v8Month" type="month" value="'+esc(getCurrentMonth())+'" max="'+currentMonthVN()+'" class="border rounded-lg p-2 dark:bg-slate-900"><div class="flex gap-2"><button class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold" onclick="v8MonthAction(true)">Khóa tháng</button><button class="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold" onclick="v8MonthAction(false)">Mở khóa</button></div><p class="text-sm">Đang khóa: '+(v8.lockedMonths.map(esc).join(', ')||'Chưa có tháng nào')+'</p>';
        }else if(tab==='audit'){
          const {rows}=await api('audit');
          body.innerHTML='<h3 class="font-bold text-lg">Nhật ký thao tác gần đây</h3><input id="v8AuditFilter" placeholder="Tìm tài khoản hoặc thao tác…" class="w-full border rounded-xl p-2 dark:bg-slate-900" oninput="filterV8Audit(this.value)"><div class="max-h-96 overflow-auto space-y-2">'+rows.map(r=>'<div class="v8-audit-row border-b py-2 text-sm"><b>'+esc(r.display_name||'—')+'</b> · '+esc(r.event)+'<div class="text-xs text-slate-500">'+esc(v8Time(r.created_at))+' · Phiên bản '+esc(r.revision??'—')+'</div></div>').join('')+'</div><button class="px-3 py-2 rounded-xl bg-slate-100 text-slate-800" onclick="exportAuditCSV()">Xuất nhật ký Excel</button>';
        }else{
          const {backups,trash}=await api('v8_list');
          body.innerHTML='<h3 class="font-bold text-lg">Sao lưu trên máy chủ</h3><p class="text-sm text-slate-500">Giữ 8 bản gần nhất; không gồm tài khoản, mật khẩu hoặc tệp lý thuyết. Vẫn nên tải JSON và sao lưu cơ sở dữ liệu riêng.</p><button class="px-4 py-2 rounded-xl bg-vvnBlue text-vvnYellow font-bold" onclick="v8Checkpoint()">Tạo bản sao lưu</button><button class="ml-2 px-3 py-2 rounded-xl bg-slate-100 text-slate-800" onclick="exportBackupJSON()">Tải JSON</button><div class="space-y-2">'+(backups.map(b=>'<div class="border rounded-xl p-3 flex justify-between gap-2 flex-wrap items-center"><div><b>'+esc(b.label)+'</b><div class="text-xs text-slate-500">'+esc(v8Time(b.created_at))+' · Phiên bản '+esc(b.revision)+'</div></div><button class="text-amber-700 font-bold" data-v8-id="'+esc(b.id)+'" onclick="v8PrepareRestore(this.dataset.v8Id)">Khôi phục</button></div>').join('')||'<p class="text-sm text-slate-500">Chưa có bản sao lưu.</p>')+'</div><h3 class="font-bold text-lg border-t pt-4">Thùng rác môn sinh</h3><p class="text-sm text-slate-500">Khôi phục dữ liệu giữ nguyên mã số. Cấp lại mật khẩu và liên kết phụ huynh nếu cần.</p><div class="max-h-80 overflow-auto space-y-2">'+(trash.map(t=>'<div class="border rounded-xl p-3 flex justify-between flex-wrap gap-2"><div><b>'+esc(t.code)+' · '+esc(t.name)+'</b><div class="text-xs text-slate-500">'+esc(t.club)+' · '+esc(v8Time(t.deleted_at))+'</div></div><button data-v8-id="'+esc(t.student_id)+'" class="font-bold text-emerald-700" onclick="v8RestoreStudent(this.dataset.v8Id)">Khôi phục hồ sơ</button></div>').join('')||'<p class="text-sm text-slate-500">Thùng rác trống.</p>')+'</div>';
        }
      }catch(e){error.textContent=e.message;body.textContent='';}finally{v8Loading=false;}
    }
    function v8Time(v){const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'';}
    function filterV8Audit(q){document.querySelectorAll('.v8-audit-row').forEach(el=>el.hidden=!normalizeVN(el.textContent).includes(normalizeVN(q)));}
    async function v8Mutation(action,params,tab='data'){
      if(v8Loading||!allowed('admin')||rolePreview||busy)return;
      v8Loading=true;const d=ensureV8Dialog(),error=d.querySelector('#v8Error');error.textContent='';
      try{const r=await api(action,{revision,...params});if(r.session){acceptSnapshot(r);refreshVisible();}showToast('Đã thực hiện thành công.');v8Pending=null;}
      catch(e){error.textContent=e.message;return;}
      finally{v8Loading=false;d.querySelector('#v8Password').value='';}
      await loadV8Dialog(tab);
    }
    function v8Checkpoint(){if(confirm('Tạo sao lưu dữ liệu hiện tại? Hệ thống giữ 8 bản gần nhất.'))void v8Mutation('v8_checkpoint',{});}
    function v8RestoreStudent(id){if(confirm('Khôi phục hồ sơ và dữ liệu đã lưu trong thùng rác? Tài khoản không tự mở lại.'))void v8Mutation('v8_trash_restore',{studentId:id,confirmed:true});}
    function v8PrepareRestore(id){if(!confirm('Khôi phục toàn bộ dữ liệu nghiệp vụ về bản này? Các thay đổi sau bản sao lưu sẽ bị thay thế. Hệ thống tạo bản sao lưu trước khi khôi phục.'))return;v8Pending={action:'v8_restore',params:{backupId:id,confirmation:'KHOI PHUC'},tab:'data'};const d=ensureV8Dialog();d.querySelector('#v8AuthNote').textContent='Xác nhận khôi phục toàn bộ hồ sơ, điểm danh, học phí, chấm công và sổ quỹ.';d.querySelector('#v8Auth').classList.remove('hidden');d.querySelector('#v8Password').focus();}
    function v8MonthAction(locked){const d=ensureV8Dialog(),month=d.querySelector('#v8Month').value;if(!month)return;if(!confirm((locked?'Khóa':'Mở khóa')+' tháng '+formatMonthDisplay(month)+'?'))return;if(locked){void v8Mutation('v8_month_lock',{month,locked,confirmed:true},'lock');return;}v8Pending={action:'v8_month_lock',params:{month,locked,confirmed:true},tab:'lock'};d.querySelector('#v8AuthNote').textContent='Mở khóa sẽ cho phép thay đổi dữ liệu đã chốt.';d.querySelector('#v8Auth').classList.remove('hidden');d.querySelector('#v8Password').focus();}
    function v8SubmitAuth(){const d=ensureV8Dialog(),password=d.querySelector('#v8Password').value;if(!v8Pending||!password)return;const {action,params,tab}=v8Pending;void v8Mutation(action,{...params,password},tab);}
    async function v8RevokeSessions(){if(!allowed('admin')||rolePreview||busy||!confirm('Đăng xuất tài khoản này khỏi tất cả thiết bị khác? Thiết bị hiện tại vẫn sử dụng được.'))return;try{const r=await api('sessions_revoke_others');showToast('Đã thu hồi '+r.revoked+' phiên đăng nhập khác.');}catch(e){showToast(e.message,'error');}}
    function nextCode(){let i=1;const codes=new Set([...appData.students.map(s=>normalizeVN(s.studentCode)),...(v8.reservedCodes||[]).map(normalizeVN)]);if(v8.enabled)for(const c of codes){const n=/^vvn-(\d+)$/.exec(c);if(n&&Number(n[1])<1e12)i=Math.max(i,Number(n[1])+1);}while(codes.has(normalizeVN('VVN-'+String(i).padStart(3,'0'))))i++;return 'VVN-'+String(i).padStart(3,'0');}
    async function createFirstAdmin(e){
      e.preventDefault();const btn=e.currentTarget.querySelector('button[type=submit]');btn.disabled=true;
      try{
        const result=await api('setup',{setupToken:document.getElementById('setupToken').value,username:document.getElementById('setupUsername').value,name:document.getElementById('setupName').value,password:document.getElementById('setupPassword').value});
        document.getElementById('setupForm').reset();document.getElementById('setupPanel').classList.add('hidden');showSession(result);showToast('Đã tạo tài khoản quản trị đầu tiên.');
      }catch(e){document.getElementById('setupError').textContent=e.message;}finally{btn.disabled=false;}
    }

    function copyStudentTransferNote(){
      const st=getPortalStudent();if(st)copyText(studentTransferNote(st,getCurrentMonth()),'nội dung CK');
    }
    function closeStaffReset(){document.getElementById("staffResetModal").classList.add("hidden");}

    // ADMIN: inspect the existing HLV/family views using the server's real
    // row/field scopes. No impersonation cookie, no target password, no writes.
    const rolePreviewLabels={coach:'Huấn luyện viên',student:'Môn sinh',parent:'Phụ huynh'};
    let rolePreviewReturnTab='dashboard';
    function rolePreviewCandidates(role){
      if(role==='coach')return appData.coachAccounts.map(a=>({key:a.email,label:(a.name||a.email)+' · '+a.email,detail:(a.clubs||[]).join(', ')}));
      if(role==='student')return appData.students.map(s=>({key:s.id,label:s.name+' · '+s.studentCode,detail:s.clb+(studentHasAccount(s.id)?'':' · Chưa cấp tài khoản')}));
      if(role==='parent')return appData.parentAccounts.filter(a=>a.active).map(a=>({key:a.email,label:(a.name||a.email)+' · '+a.email,detail:(a.studentIds||[]).length+' môn sinh liên kết'}));
      return [];
    }
    function renderRolePreviewCandidates(){
      const role=document.getElementById('adminPreviewRole'),search=document.getElementById('adminPreviewSearch'),select=document.getElementById('adminPreviewTarget'),note=document.getElementById('adminPreviewHelp'),submit=document.getElementById('adminPreviewSubmit');
      if(!role||!search||!select||!note||!submit)return;
      const all=rolePreviewCandidates(role.value),q=normalizeVN(search.value).trim(),options=all.filter(x=>!q||normalizeVN(x.label+' '+x.detail).includes(q)),old=select.value;
      select.innerHTML='<option value="">Chọn '+esc(rolePreviewLabels[role.value]||'tài khoản')+'</option>'+options.map(x=>'<option value="'+esc(x.key)+'">'+esc(x.label+(x.detail?' · '+x.detail:''))+'</option>').join('');
      select.value=options.some(x=>x.key===old)?old:'';
      note.textContent=!all.length?(role.value==='student'?'Chưa có hồ sơ môn sinh.':'Chưa có tài khoản '+(rolePreviewLabels[role.value]||'')+' đang hoạt động. Hãy cấp tài khoản trong Cấu hình.'):!options.length?'Không tìm thấy kết quả phù hợp.':options.length+' / '+all.length+' kết quả. '+(role.value==='student'?'Có thể xem cả hồ sơ chưa được cấp tài khoản.':'Chỉ xem tài khoản đang hoạt động.');
      submit.disabled=!select.value;
    }
    function configureRolePreviewUI(){
      const app=document.getElementById('mainApp'),main=app?.querySelector?.('main');
      if(!main||document.getElementById('adminPreviewControl'))return;
      const control=document.createElement('section');control.id='adminPreviewControl';control.className='hidden';
      control.innerHTML='<div id="adminPreviewLaunch" class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-blue-200 bg-blue-50 dark:bg-slate-800 dark:border-slate-600 mb-3"><div><p class="font-bold text-sm text-vvnBlue dark:text-vvnYellow">Kiểm tra giao diện người dùng</p><p class="text-xs text-slate-600 dark:text-slate-300">Xem theo quyền HLV, môn sinh và phụ huynh.</p></div><button id="adminPreviewOpen" type="button" class="px-3 py-2 rounded-lg bg-vvnBlue text-white font-bold text-xs">Xem giao diện</button></div><div id="adminPreviewBanner" class="hidden flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 dark:bg-amber-900/40 dark:text-amber-100 mb-3" role="status"><div class="min-w-0"><p id="adminPreviewIdentity" class="font-extrabold text-sm break-words"></p><p id="adminPreviewNotice" class="text-xs mt-1"></p></div><button id="adminPreviewExit" type="button" class="px-3 py-2 rounded-lg bg-vvnBlue text-white font-bold text-xs">Về giao diện Admin</button></div>';
      main.prepend(control);
      const dialog=document.createElement('dialog');dialog.id='adminPreviewDialog';dialog.className='w-full max-w-lg rounded-2xl p-0 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-xl border border-slate-200 dark:border-slate-600';
      dialog.innerHTML='<form id="adminPreviewForm" class="p-5 space-y-4"><div class="flex gap-3 justify-between items-start"><div><h2 class="text-xl font-extrabold text-vvnBlue dark:text-vvnYellow">Xem giao diện theo vai trò</h2><p class="text-sm text-slate-500 dark:text-slate-300 mt-1">Chỉ xem, không đăng nhập thay và không thay đổi dữ liệu.</p></div><button id="adminPreviewClose" type="button" aria-label="Đóng" class="text-xl px-2">×</button></div><label class="block text-sm font-bold">Vai trò<select id="adminPreviewRole" class="mt-1 w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"><option value="coach">Huấn luyện viên</option><option value="student">Môn sinh</option><option value="parent">Phụ huynh</option></select></label><label class="block text-sm font-bold">Tìm theo tên, mã, số điện thoại hoặc CLB<input id="adminPreviewSearch" type="search" autocomplete="off" placeholder="Nhập từ khóa" class="mt-1 w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></label><label class="block text-sm font-bold">Chọn đối tượng<select id="adminPreviewTarget" required class="mt-1 w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"></select></label><p id="adminPreviewHelp" class="text-xs text-slate-500 dark:text-slate-300"></p><p id="adminPreviewError" class="hidden text-sm font-bold text-rose-600" role="alert"></p><div class="flex justify-end gap-2"><button id="adminPreviewCancel" type="button" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold text-sm">Hủy</button><button id="adminPreviewSubmit" type="submit" disabled class="px-4 py-2 rounded-lg bg-vvnBlue text-vvnYellow font-bold text-sm disabled:opacity-40">Mở giao diện</button></div></form>';
      document.body.append(dialog);
      document.getElementById('adminPreviewOpen').onclick=openRolePreviewDialog;
      document.getElementById('adminPreviewExit').onclick=exitRolePreview;
      document.getElementById('adminPreviewClose').onclick=document.getElementById('adminPreviewCancel').onclick=()=>{if(!busy)dialog.close();};
      dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
      document.getElementById('adminPreviewRole').onchange=()=>{document.getElementById('adminPreviewSearch').value='';document.getElementById('adminPreviewTarget').value='';renderRolePreviewCandidates();};
      document.getElementById('adminPreviewSearch').oninput=renderRolePreviewCandidates;
      document.getElementById('adminPreviewTarget').onchange=e=>{document.getElementById('adminPreviewSubmit').disabled=!e.target.value;};
      document.getElementById('adminPreviewForm').onsubmit=startRolePreview;
      const style=document.createElement('style');style.id='adminPreviewStyles';style.textContent=
        '#adminPreviewDialog::backdrop{background:#071d35a6}#mainApp[data-role-preview="true"] #attDaySelect,#mainApp[data-role-preview="true"] #studentBulkDates,#mainApp[data-role-preview="true"] button[onclick^="markAllAttendance"],#mainApp[data-role-preview="true"] #attendanceBulkClear,#mainApp[data-role-preview="true"] #attendanceSyncSave,#mainApp[data-role-preview="true"] #attendanceSyncDiscard,#mainApp[data-role-preview="true"] #attendanceSyncStatus+p{display:none!important}#mainApp[data-role-preview="true"] #attendanceTableBody button:disabled{opacity:1;cursor:default}#mainApp[data-role-preview="true"] #studentPortalCard button:disabled{opacity:.55;cursor:not-allowed}';
      document.head.append(style);
      syncRolePreviewUI();
    }
    function syncRolePreviewUI(){
      const app=document.getElementById('mainApp'),control=document.getElementById('adminPreviewControl');
      if(!app||!control)return;
      const visible=!!rolePreview||allowed('admin')&&!currentSession?.mustChange;
      control.classList.toggle('hidden',!visible);
      app.dataset.rolePreview=rolePreview?'true':'false';
      document.getElementById('adminPreviewLaunch').classList.toggle('hidden',!!rolePreview);
      document.getElementById('adminPreviewBanner').classList.toggle('hidden',!rolePreview);
      const logoutButton=app.querySelector('button[onclick="logout()"]');
      if(logoutButton){logoutButton.title=rolePreview?'Về giao diện Admin':'Đăng xuất';logoutButton.setAttribute('aria-label',logoutButton.title);}
      const badge=document.getElementById('headerRoleBadge');
      if(rolePreview){
        document.getElementById('adminPreviewIdentity').textContent='ĐANG XEM TRƯỚC · '+rolePreviewLabels[rolePreview.role]+' · '+(currentSession?.name||'');
        document.getElementById('adminPreviewNotice').textContent='Chỉ đọc. Không thể chỉnh sửa hoặc đổi mật khẩu.'+(rolePreview.mustChange?' Tài khoản thực tế cần đổi mật khẩu tạm trước khi truy cập.':rolePreview.role==='student'&&!rolePreview.accountActive?' Hồ sơ chưa có tài khoản hoạt động.':'');
        if(badge)badge.textContent='Xem: '+rolePreviewLabels[rolePreview.role];
        const status=document.getElementById('attendanceSyncStatus');if(status)status.textContent='Chế độ xem trước · không ghi dữ liệu';
      }else{
        const status=document.getElementById('attendanceSyncStatus');if(status)status.textContent='Đã đồng bộ điểm danh';
      }
    }
    function openRolePreviewDialog(){
      if(!allowed('admin')||currentSession.mustChange||busy||attendanceHasPending()||rolePreview)return;
      const d=document.getElementById('adminPreviewDialog');if(!d)return;
      document.getElementById('adminPreviewSearch').value='';
      document.getElementById('adminPreviewTarget').value='';
      document.getElementById('adminPreviewError').classList.add('hidden');
      renderRolePreviewCandidates();d.showModal();
    }
    async function startRolePreview(e){
      e?.preventDefault?.();
      if(!allowed('admin')||currentSession.mustChange||busy||attendanceHasPending()||rolePreview)return;
      const role=document.getElementById('adminPreviewRole').value,target=document.getElementById('adminPreviewTarget').value;
      if(!rolePreviewCandidates(role).some(x=>x.key===target))return;
      const dialog=document.getElementById('adminPreviewDialog'),form=document.getElementById('adminPreviewForm'),error=document.getElementById('adminPreviewError');
      const owner=currentSession.id;
      rolePreviewReturnTab=document.querySelector('.nav-tab-btn[aria-current="page"]')?.dataset.tab||'dashboard';
      setBusy(true);form.inert=true;error.classList.add('hidden');
      try{
        const result=await requestApi('admin_preview',{role,target,operation:'open'});
        if(currentSession?.id!==owner)return;
        if(!result.preview||result.session?.role!==role||result.preview.target!==target||!result.data)throw Error('Máy chủ chưa hỗ trợ bản xem trước này. Kiểm tra phiên bản triển khai.');
        rolePreview=result.preview;portalChildId='';theoryRequest++;setBulkDays('student',[]);
        dialog.close();acceptSnapshot(result);renderLogos();enterApp();
      }catch(err){
        if(err.status===401)clearLocalSession();
        else if(rolePreview){showToast('Không thể hiển thị đầy đủ. Hãy quay về Admin hoặc tải lại trang.','error');syncRolePreviewUI();}
        else{error.textContent=err.message;error.classList.remove('hidden');}
      }finally{form.inert=false;setBusy(false);}
    }
    async function exitRolePreview(){
      if(!rolePreview||busy)return;
      setBusy(true);
      try{
        // Fetch the authenticated admin again, rather than restoring a stale
        // mutable copy. The browser's cookie has always remained the admin's.
        const result=await requestApi('me');
        if(result.session?.role!=='admin')throw Error('Phiên Admin không còn hợp lệ. Hãy tải lại trang.');
        rolePreview=null;portalChildId='';theoryRequest++;setBulkDays('student',[]);
        acceptSnapshot(result);renderLogos();enterApp();
        if(rolePreviewReturnTab!=='dashboard')switchMainTab(rolePreviewReturnTab);
      }catch(err){if(err.status===401)clearLocalSession();else showToast(err.message+' Có thể tải lại trang để trở về Admin.','error');}
      finally{setBusy(false);}
    }

    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    window.addEventListener('DOMContentLoaded',async()=>{
      try{if(localStorage.getItem(THEME_KEY)==='dark')document.documentElement.classList.add('dark');}catch{}
      normalizeStudentTerminology();
      configureStudentExcelUI();
      configureLeaveUI();
      configureLoginFamilyUI();
      configurePasswordMinimumUI();
      configureClubLogoUI();
      configureExcusedAttendanceUI();
      configureStudentSelectionUI();
      configureStudentResetUI();
      configureStudentUpdateUI();
      document.getElementById('globalMonthPicker').value=currentMonthVN();
      document.getElementById('stuDob').max=dateVN();document.getElementById('stuBeltDate').max=dateVN();
      renderLogos();switchLoginTab(readRememberedLogin()?.role||'admin');
      // A failure in optional theory controls must never block authentication.
      try{configureTheoryUI();}
      catch(e){
        console.error('Vovinam: không thể khởi tạo giao diện lý thuyết.',e);
        for(const id of ['tab-theory','theoryUploadDialog','theoryEditDialog'])document.getElementById(id)?.remove();
        document.querySelector('.nav-tab-btn[data-tab="theory"]')?.remove();
        showToast('Chưa thể mở mục Lý thuyết. Các chức năng đăng nhập vẫn hoạt động.','warning');
      }
      try{configureV7UI();}catch(e){console.error('Vovinam: V7 presentation unavailable',e);}
      try{configureRolePreviewUI();}catch(e){console.error('Vovinam: role preview unavailable',e);}
      try{
        const result=await api('me');showSession(result);
      }catch(e){
        if(e.status!==401){const el=document.getElementById('loginError');el.textContent=e.message;el.classList.remove('hidden');}
        try{const status=await api('status');if(!status.configured&&status.setupEnabled)document.getElementById('setupPanel').classList.remove('hidden');}catch{}
      }
      if(window.lucide)lucide.createIcons();
      document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.getElementById('coachPayDialog')?.open||document.getElementById('theoryUploadDialog')?.open||document.getElementById('theoryEditDialog')?.open)return;closeStudentModal();if(!currentSession?.mustChange)closeChangeStudentPwdModal();closeReceiptModal();closeStaffReset();}});
      // Text-only labels for controls missing a connected label.
      document.querySelectorAll('input:not([aria-label]),select:not([aria-label])').forEach(el=>{if(!el.id||el.type==='hidden')return;const label=el.parentElement.querySelector('label');if(label&&!label.htmlFor)label.htmlFor=el.id;else if(!label)el.setAttribute('aria-label',el.placeholder||el.id);});
    });

    const V7_STYLES="/* Vovinam V7 — visual layer, no changes to persisted data. */\n:root{--v7-navy:#092744;--v7-deep:#071d35;--v7-blue:#18518a;--v7-gold:#f6c844;--v7-paper:#fff;--v7-bg:#f1f5fa;--v7-line:#e0e8f2;--v7-muted:#64748b;--v7-ink:#142d48;--v7-side:232px;--v7-header:74px}\nhtml.dark{--v7-paper:#152841;--v7-bg:#0a1729;--v7-line:#2b405b;--v7-muted:#a7b9d0;--v7-ink:#eaf2fc}\nbody.v7-ready{background:var(--v7-bg)!important;color:var(--v7-ink);font-family:Inter,-apple-system,BlinkMacSystemFont,\"Segoe UI\",Arial,sans-serif}\nbody.v7-ready #mainApp:not(.hidden){min-height:100dvh;overflow:clip}\nbody.v7-ready #mainApp header{background:var(--v7-deep)!important;border:0!important;box-shadow:0 3px 16px #071d3518;z-index:40;position:sticky;top:0}\nbody.v7-ready #mainApp header>div:first-child{height:var(--v7-header);min-height:var(--v7-header);max-width:none;padding:12px 24px;gap:16px}\n#v7Brand{gap:12px;min-width:0}\nbody.v7-ready #headerLogoWrap{height:44px;width:44px;border-color:var(--v7-gold);box-shadow:0 0 0 4px #f6c84414}\nbody.v7-ready #mainApp header h1{color:#fff!important;font-size:16px;letter-spacing:1px;font-weight:800;line-height:1.3}\nbody.v7-ready #headerRoleBadge{background:#f6c844!important;color:#102b49!important;border-radius:6px;padding:2px 7px;line-height:1.4}\n#v7HeaderActions{display:flex;align-items:center;gap:9px}\n#v7HeaderActions button{border:1px solid #ffffff19;background:#ffffff09;color:#d9e6f5;border-radius:10px;height:37px;width:37px;display:grid;place-items:center}\n#v7HeaderActions button:hover{background:#ffffff20;color:#fff}\n#v7HeaderActions button[title=\"Đăng xuất\"]:hover{background:#b91c1c}\nbody.v7-ready #globalMonthPicker{color:#eaf3fc!important;background:#ffffff0c!important;border:1px solid #ffffff27;border-radius:10px;padding:8px 10px;color-scheme:dark;min-height:37px;max-width:155px}\n#v7MenuButton{display:grid;place-items:center;background:#ffffff0d;color:#f6c844;border:1px solid #ffffff25;border-radius:9px;width:38px;height:38px;flex-shrink:0}\n#v7MenuButton svg{width:20px;height:20px}\n#v7MenuShade{position:fixed;inset:var(--v7-header) 0 0;background:#06162b8a;z-index:39;display:none}\nbody.v7-ready #mainApp #mainNav{position:fixed;left:0;top:var(--v7-header);bottom:0;width:var(--v7-side);height:auto;max-width:90vw;overflow-y:auto;overflow-x:hidden;background:linear-gradient(160deg,#0b2948,#0b223c)!important;border-top:1px solid #ffffff0c;box-shadow:1px 0 0 #071d3514;padding:17px 12px 24px;z-index:41}\nbody.v7-ready #mainApp .nav-inner{max-width:none!important;display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:0!important;overflow:visible}\nbody.v7-ready #mainApp .nav-inner:before{content:none!important}\nbody.v7-ready #mainApp .nav-tab-btn:not(.hidden){display:flex;width:100%;min-width:0;min-height:46px;gap:12px;align-items:center;padding:12px!important;border:1px solid transparent!important;box-shadow:none;text-align:left;border-radius:11px;color:#b6cbe1;font-size:13px!important;line-height:1.3;background:transparent;font-weight:660!important}\nbody.v7-ready #mainApp .nav-tab-btn svg{width:19px;height:19px;flex:none;stroke-width:1.8}\nbody.v7-ready #mainApp .nav-tab-btn:hover{background:#ffffff0b;color:#fff}\nbody.v7-ready #mainApp .nav-tab-btn[aria-current=\"page\"]:not(.hidden){color:#ffdc70!important;background:linear-gradient(90deg,#f6c8441f,#ffffff0c)!important;border-color:#f6c84431!important;box-shadow:inset 3px 0 0 var(--v7-gold)!important;font-weight:780!important}\n.v7-nav-group{padding:17px 12px 5px;font-size:10px;font-weight:800;letter-spacing:1.4px;color:#7995b3}\n.v7-nav-group:first-child{padding-top:8px}\nbody.v7-ready #mainApp[data-role=\"coach\"] .v7-nav-group:not([data-v7-group=\"work\"]){display:none}\nbody.v7-ready #mainApp:not([data-role=\"student\"]) main{width:calc(100% - var(--v7-side));max-width:1800px;margin:0 0 0 var(--v7-side);padding:27px 32px 40px;min-width:0;flex:1}\nbody.v7-ready #mainApp:not([data-role=\"student\"]) footer{margin-left:var(--v7-side)}\nbody.v7-ready #mainApp[data-role=\"student\"] main{max-width:840px;width:100%;margin-inline:auto;padding:25px 24px 36px}\nbody.v7-ready #mainApp[data-role=\"student\"] #studentPortalSection{max-width:740px}\nbody.v7-ready #mainApp[data-role=\"student\"] #v7MenuButton{display:none}\nbody.v7-ready #mainApp[data-role=\"student\"] #mainNav{display:none!important}\nbody.v7-ready #mainApp[data-role=\"student\"] footer{margin-left:0}\nbody.v7-ready #mainApp footer{background:transparent!important;border-color:var(--v7-line);color:var(--v7-muted)!important;padding:14px}\nbody.v7-ready #mainApp.v7-collapsed{--v7-side:74px}\nbody.v7-ready #mainApp.v7-collapsed #mainNav{padding-inline:10px}\nbody.v7-ready #mainApp.v7-collapsed .v7-nav-group{font-size:0;padding:9px 8px;border-top:1px solid #ffffff10;margin-top:5px}\nbody.v7-ready #mainApp.v7-collapsed .nav-tab-btn:not(.hidden){justify-content:center;padding:12px!important;width:54px;gap:0}\nbody.v7-ready #mainApp.v7-collapsed .v7-nav-label{display:none}\nbody.v7-ready .workspace-heading{gap:10px;min-width:0}\nbody.v7-ready .workspace-eyebrow{display:none}\nbody.v7-ready .workspace-heading h2{font-size:29px;font-weight:800;letter-spacing:-.9px;color:var(--v7-ink);line-height:1.2}\nbody.v7-ready .workspace-status{background:var(--v7-paper);border:1px solid var(--v7-line);padding:8px 12px;border-radius:99px;color:var(--v7-muted);white-space:normal;font-size:11px;box-shadow:none}\nbody.v7-ready #saveState::before{background:#159b72}\nbody.v7-ready #saveState[data-v7-sync=\"pending\"]::before{background:#d99b18}\nbody.v7-ready #saveState[data-v7-sync=\"error\"]::before{background:#d33c57}\nbody.v7-ready .demo-banner{background:transparent;border:0;padding:0!important;color:var(--v7-muted);font-size:12px;margin-top:9px!important}\nbody.v7-ready .demo-banner button{color:#2467a5;text-decoration:none}\n.dark body.v7-ready .demo-banner button{color:#9ac7fd}\nbody.v7-ready #mainApp main>.tab-panel,body.v7-ready #studentPortalSection{margin-top:22px!important;min-width:0}\nbody.v7-ready .tab-panel>div:not(.dashboard-hero):not(.grid),body.v7-ready .tab-panel>section:not(.hidden),body.v7-ready #studentPortalCard{border-color:var(--v7-line);border-radius:16px;box-shadow:0 2px 7px #15365808}\nbody.v7-ready .tab-panel>div.bg-white,body.v7-ready .tab-panel>section.bg-white{background:var(--v7-paper)!important}\nbody.v7-ready .dashboard-hero{background:linear-gradient(118deg,#092744 0%,#124a7c 68%,#1c5e8d 100%);min-height:136px;border-radius:18px;padding:26px 28px;position:relative;overflow:hidden;box-shadow:0 7px 20px #09274418;isolation:isolate}\nbody.v7-ready .dashboard-hero:after{width:270px;height:270px;opacity:.22;background:linear-gradient(135deg,#f6c844,transparent 75%);border-radius:46px;right:-60px;top:-130px;transform:rotate(32deg)}\nbody.v7-ready .dashboard-hero h2{font-size:25px;color:white;letter-spacing:-.45px}\nbody.v7-ready .dashboard-hero p{font-size:13px;color:#cddff1}\nbody.v7-ready .dashboard-hero button{border-radius:10px;background:var(--v7-gold);color:#0b2948;box-shadow:0 4px 12px #061b3230}\nbody.v7-ready .dashboard-hero button:hover{background:#ffda63}\n.v7-quick{display:flex;flex-wrap:wrap;gap:9px;align-items:center}\nbody.v7-ready .dashboard-hero .v7-quick button.v7-secondary{color:#e7f0fa;background:#ffffff13;border:1px solid #ffffff35;box-shadow:none}\nbody.v7-ready #kpiCards{gap:14px;grid-template-columns:repeat(4,minmax(0,1fr))}\nbody.v7-ready #kpiCards>div{border:1px solid var(--v7-line);border-radius:15px!important;background:var(--v7-paper);box-shadow:0 3px 12px #15365809!important;padding:16px!important;min-height:132px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}\nbody.v7-ready #kpiCards>div>div:first-child{font-size:12px!important;color:var(--v7-muted);display:flex;align-items:center;justify-content:space-between;gap:5px;text-transform:none;letter-spacing:0;line-height:1.35}\nbody.v7-ready #kpiCards>div>div:nth-child(2){font-size:clamp(18px,2vw,27px)!important;font-weight:800;line-height:1.15;overflow-wrap:anywhere;margin-top:9px!important;letter-spacing:-.8px}\n.v7-kpi-icon{width:34px;height:34px;flex:none;border-radius:10px;display:grid;place-items:center;color:var(--v7-accent);background:var(--v7-tint)}\n.v7-kpi-icon svg{height:18px;width:18px}\n.v7-kpi-hint{color:var(--v7-muted);font-size:11px;margin-top:7px}\n.v7-kpi-blue{--v7-accent:#1c61a3;--v7-tint:#e6f1fd}\n.v7-kpi-green{--v7-accent:#037b60;--v7-tint:#d9f6eb}\n.v7-kpi-gold{--v7-accent:#9b6506;--v7-tint:#fff3cb}\n.v7-kpi-red{--v7-accent:#bc3454;--v7-tint:#ffe6ed}\n.v7-kpi-purple{--v7-accent:#7346c3;--v7-tint:#eee8ff}\n.dark .v7-kpi-icon{background:#ffffff13;color:#bcd8f4}\n.v7-today{border:1px solid var(--v7-line);border-radius:16px;background:var(--v7-paper);padding:19px 20px;box-shadow:0 2px 10px #15365808}\n.v7-section-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:13px}\n.v7-section-heading h3{font-size:16px;font-weight:800;color:var(--v7-ink)}\n.v7-section-heading p{font-size:11px;color:var(--v7-muted);margin-top:3px}\n.v7-text-link{font-size:12px;font-weight:750;color:#1c61a3;white-space:nowrap;display:flex;align-items:center;gap:5px}\n.dark .v7-text-link{color:#aaccf5}\n.v7-text-link svg{width:15px;height:15px}\n#v7TodayCards{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}\n.v7-day-metric{padding:12px;border:1px solid var(--v7-line);border-radius:12px;min-width:0;display:flex;flex-direction:column;gap:7px;background:var(--v7-bg)}\n.v7-day-metric .v7-kpi-icon{width:27px;height:27px;border-radius:8px}\n.v7-day-metric .v7-kpi-icon svg{width:15px;height:15px}\n.v7-day-metric strong{font-size:23px;line-height:1.15;font-weight:800;color:var(--v7-accent)}\n.dark .v7-day-metric strong{color:var(--v7-ink)}\n.v7-day-metric span:last-child{font-size:11px;font-weight:600;color:var(--v7-muted);line-height:1.3}\n.v7-note{font-size:11px;color:var(--v7-muted);margin-top:10px}\nbody.v7-ready #tab-dashboard>.grid:not(#kpiCards){grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}\nbody.v7-ready #tab-dashboard .grid>div.bg-white{border:1px solid var(--v7-line);background:var(--v7-paper)!important}\nbody.v7-ready #tab-dashboard .h-64{height:236px}\nbody.v7-ready #tuitionKpiCards>div:first-child{background:linear-gradient(125deg,#092744,#18558b)!important}\nbody.v7-ready #tuitionKpiCards>div:not(:first-child),body.v7-ready #coachPaySummary>div,body.v7-ready #gearProfitCards>div{border-color:var(--v7-line);border-radius:14px;background:var(--v7-paper)!important}\nbody.v7-ready #tuitionKpiCards>div,body.v7-ready #coachPaySummary>div{min-height:105px;min-width:0;overflow-wrap:anywhere}\nbody.v7-ready #mainApp input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not(#globalMonthPicker),body.v7-ready #mainApp select{border-color:#cbd7e5;border-radius:9px;min-height:34px;max-width:100%}\n.dark body.v7-ready #mainApp input:not([type=file]),.dark body.v7-ready #mainApp select{border-color:#39536f}\nbody.v7-ready #mainApp input[type=checkbox]{accent-color:#2467a5}\nbody.v7-ready #mainApp button:not(.nav-tab-btn){transition:background-color .12s,box-shadow .12s}\nbody.v7-ready #mainApp button:focus-visible,body.v7-ready #loginScreen button:focus-visible{outline:2px solid #4a96df;outline-offset:2px}\nbody.v7-ready #mainApp table{font-variant-numeric:tabular-nums;border-collapse:separate;border-spacing:0}\nbody.v7-ready #mainApp table thead th{font-size:11px!important;letter-spacing:.25px;font-weight:800;white-space:nowrap;background:#11395e!important;color:#f4f8ff!important;padding-top:12px!important;padding-bottom:12px!important}\nbody.v7-ready #mainApp table tbody td{font-size:12.5px!important;border-bottom:1px solid var(--v7-line);padding-top:11px!important;padding-bottom:11px!important}\nbody.v7-ready #mainApp table tbody tr:nth-child(even){background:#f7f9fc}\n.dark body.v7-ready #mainApp table tbody tr:nth-child(even){background:#1b304a}\nbody.v7-ready #mainApp table tbody tr:hover{background:#eaf2fc}\n.dark body.v7-ready #mainApp table tbody tr:hover{background:#263e5a}\nbody.v7-ready #mainApp .v7-table-scroll{overflow:auto;max-height:66vh;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#9eb4ca transparent}\nbody.v7-ready #mainApp .v7-table-scroll thead th{position:sticky;top:0;z-index:12}\nbody.v7-ready #mainApp #attendanceHeadRow th:first-child{z-index:15;left:0}\nbody.v7-ready #attendanceTableBody td:first-child{min-width:165px;max-width:245px;background:var(--v7-paper)!important;box-shadow:1px 0 0 var(--v7-line)}\nbody.v7-ready #attendanceTableBody button{height:35px;width:35px;border-radius:9px;font-size:13px;font-weight:800}\nbody.v7-ready #attendanceTableBody td{padding:5px!important}\nbody.v7-ready #attendanceTableBody td:first-child{padding:10px 12px!important}\nbody.v7-ready #attendanceTableBody button:not(:disabled):hover{box-shadow:0 0 0 2px #4a96df}\nbody.v7-ready #attendanceTableBody button:disabled{opacity:.42;cursor:not-allowed}\n#v7AttendanceMode{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--v7-line);background:var(--v7-paper);border-radius:13px}\n.v7-segment{display:flex;gap:3px;border-radius:10px;background:var(--v7-bg);padding:4px;max-width:100%}\n.v7-segment button{border-radius:8px;padding:8px 12px;color:var(--v7-muted);font-size:12px;font-weight:750;white-space:nowrap}\n.v7-segment button[aria-pressed=\"true\"]{background:#164e83;color:white;box-shadow:0 2px 5px #0c2c4d20}\n#v7AttendanceMode select{padding:6px 9px;font-size:12px;background:var(--v7-paper);border:1px solid var(--v7-line);color:var(--v7-ink)}\n#v7AttendanceMode label{font-size:12px;color:var(--v7-muted);font-weight:650;display:flex;align-items:center;gap:8px}\n#v7AttendanceMode .hidden{display:none!important}\n#attendanceHeadRow th.v7-day-hidden,#attendanceTableBody td.v7-day-hidden{display:none!important}\n#tab-attendance.v7-daily-mode #attendanceTableBody button{height:40px;width:46px;font-size:14px}\n#tab-attendance.v7-daily-mode #attendanceTableBody td:first-child{width:65%;max-width:none}\n#tab-attendance.v7-daily-mode #attendanceHeadRow th:first-child{width:65%}\n#tab-attendance.v7-daily-mode #attendanceTableBody td{min-width:68px}\nbody.v7-ready #studentPortalCard{border-radius:20px;overflow:hidden}\nbody.v7-ready #studentPortalCard>div:first-child{background:linear-gradient(125deg,#092744,#14548a)!important;padding:23px!important}\nbody.v7-ready #studentPortalCard>div:first-child h2{color:#ffda63;font-size:23px;letter-spacing:-.4px}\nbody.v7-ready #studentPortalCard>div:nth-child(2){padding:20px}\nbody.v7-ready #studentPortalCard>div:nth-child(2)>div{border-radius:15px}\n.v7-portal-fee{border-width:1px!important}\n.v7-portal-fee-exempt{background:#eef3fa!important;border-color:#d3deeb!important}\n.v7-portal-fee-exempt>div{color:#315473!important}\n.dark .v7-portal-fee-exempt{background:#263c56!important;border-color:#3a536e!important}\n.dark .v7-portal-fee-exempt>div{color:#d8e8f8!important}\nbody.v7-ready #loginScreen{background:radial-gradient(ellipse at 85% 16%,#23629966,transparent 44%),radial-gradient(ellipse at 15% 95%,#d7a82c20,transparent 40%),#071d35!important;padding:24px;min-height:100dvh}\nbody.v7-ready #loginScreen>div{max-width:850px;width:100%;background:var(--v7-paper);border-radius:24px;border:1px solid #ffffff22;border-top:0;box-shadow:0 30px 90px #0005;display:grid;grid-template-columns:42% 58%;overflow:hidden}\nbody.v7-ready #loginScreen>div>div:first-child{position:relative;isolation:isolate;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;text-align:left;min-height:450px;background:linear-gradient(145deg,#0c335c,#09213b)!important;padding:38px 30px!important;overflow:hidden;border-right:5px solid var(--v7-gold)}\nbody.v7-ready #loginScreen>div>div:first-child:after{content:\"\";position:absolute;border:1px solid #f6c84460;background:linear-gradient(140deg,#f6c84419,transparent 65%);width:230px;height:230px;transform:rotate(30deg);border-radius:56px;right:-145px;bottom:-60px;z-index:-1}\nbody.v7-ready #loginLogoWrap{margin:0 0 23px!important;box-shadow:0 0 0 6px #f6c84416;width:76px;height:76px;border-color:var(--v7-gold)}\nbody.v7-ready #loginScreen h1{color:#ffda63;font-size:25px!important;line-height:1.24;text-transform:none;letter-spacing:-.5px}\nbody.v7-ready #loginScreen h1+p{color:#c8dcef;max-width:270px;line-height:1.6}\nbody.v7-ready #loginScreen>div>div:nth-child(2){padding:35px 34px!important;align-self:center;min-width:0}\nbody.v7-ready #loginScreen input{min-height:44px;font-size:14px!important}\nbody.v7-ready #loginScreen button[type=submit]{background:var(--v7-gold);color:#0c2949;font-weight:850;letter-spacing:.2px;border-radius:10px;min-height:45px}\nbody.v7-ready #loginScreen button[type=submit]:hover{background:#ffd85f}\nbody.v7-ready #loginTabAdmin,body.v7-ready #loginTabCoach,body.v7-ready #loginTabStudent{min-height:42px;font-size:12px!important;white-space:normal;line-height:1.2;padding-inline:5px}\n#v7LoginHeading{font-size:23px;letter-spacing:-.5px;font-weight:820;color:var(--v7-ink)}\nbody.v7-ready #loginHintBox{line-height:1.5}\n@media(max-width:1200px) and (min-width:1000px){body.v7-ready #kpiCards{grid-template-columns:repeat(2,minmax(0,1fr))}#v7TodayCards{grid-template-columns:repeat(3,minmax(0,1fr))}}\n@media(max-width:999px){\n body.v7-ready #mainApp:not([data-role=\"student\"]) main{width:100%;margin:0;padding:21px 16px 32px;max-width:none}\n body.v7-ready #mainApp:not([data-role=\"student\"]) footer{margin-left:0}\n body.v7-ready #mainApp #mainNav{width:248px;transform:translateX(-105%);transition:transform .2s ease}\n body.v7-ready #mainApp.v7-menu-open #mainNav{transform:translateX(0)}\n body.v7-ready #mainApp.v7-menu-open #v7MenuShade{display:block}\n body.v7-ready #mainApp.v7-collapsed .v7-nav-group{font-size:10px;border-top:0;padding:17px 12px 5px;margin-top:0}\n body.v7-ready #mainApp.v7-collapsed .nav-tab-btn:not(.hidden){width:100%;justify-content:flex-start;gap:12px}\n body.v7-ready #mainApp.v7-collapsed .v7-nav-label{display:inline}\n body.v7-ready #mainApp header>div:first-child{padding:10px 16px}\n body.v7-ready #kpiCards{grid-template-columns:repeat(2,minmax(0,1fr))}\n #v7TodayCards{grid-template-columns:repeat(3,minmax(0,1fr))}\n body.v7-ready #tab-dashboard>.grid:not(#kpiCards){grid-template-columns:1fr}\n body.v7-ready #mainApp .v7-table-scroll{max-height:64vh}\n}\n@media(max-width:600px){\n :root{--v7-header:106px}\n body.v7-ready #mainApp header>div:first-child{height:var(--v7-header);min-height:var(--v7-header);flex-wrap:wrap;gap:5px;padding:10px 13px;align-content:center}\n #v7Brand{width:100%;gap:9px}\n body.v7-ready #headerLogoWrap{width:36px;height:36px}\n body.v7-ready #mainApp header h1{font-size:13px;letter-spacing:.4px}\n #v7MenuButton{width:33px;height:33px}\n #v7HeaderActions{width:100%;justify-content:flex-end;gap:7px}\n body.v7-ready #globalMonthPicker{margin-right:auto;min-height:34px;max-width:150px;font-size:12px}\n #v7HeaderActions button{height:33px;width:33px}\n body.v7-ready #mainApp main,body.v7-ready #mainApp[data-role=\"student\"] main{padding:16px 12px 26px}\n body.v7-ready .workspace-heading h2{font-size:23px}\n body.v7-ready .workspace-status{padding:6px 8px;font-size:10px;max-width:42%;line-height:1.2}\n body.v7-ready .dashboard-hero{padding:20px;min-height:0;flex-direction:column;align-items:flex-start;gap:15px}\n body.v7-ready .dashboard-hero h2{font-size:21px}\n body.v7-ready .dashboard-hero button{padding:9px 11px;font-size:11px}\n .v7-quick{gap:6px}\n body.v7-ready #kpiCards{gap:9px}\n body.v7-ready #kpiCards>div{min-height:110px;padding:12px!important}\n body.v7-ready #kpiCards>div>div:first-child{font-size:11px!important}\n body.v7-ready #kpiCards>div>div:nth-child(2){font-size:20px!important}\n .v7-kpi-icon{height:29px;width:29px}\n .v7-kpi-hint{font-size:10px}\n .v7-today{padding:13px}\n #v7TodayCards{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}\n .v7-day-metric{padding:10px}\n .v7-section-heading h3{font-size:15px}\n body.v7-ready #mainApp #attendanceTableBody td:first-child{min-width:130px;max-width:170px}\n body.v7-ready #tab-attendance.v7-daily-mode #attendanceTableBody td:first-child{width:60%;max-width:none}\n #v7AttendanceMode{padding:10px;gap:8px}\n #v7AttendanceMode label{flex-wrap:wrap}\n body.v7-ready #studentPortalCard>div:first-child{padding:16px!important;align-items:flex-start;flex-wrap:wrap}\n body.v7-ready #studentPortalCard>div:first-child h2{font-size:20px}\n body.v7-ready #studentPortalCard>div:nth-child(2){padding:12px}\n body.v7-ready #loginScreen{padding:14px}\n body.v7-ready #loginScreen>div{grid-template-columns:1fr;border-radius:20px}\n body.v7-ready #loginScreen>div>div:first-child{min-height:auto;padding:23px!important;align-items:center;justify-content:center;text-align:center;border-right:0;border-bottom:4px solid var(--v7-gold)}\n body.v7-ready #loginLogoWrap{width:60px;height:60px;margin:0 0 13px!important}\n body.v7-ready #loginScreen h1{font-size:20px!important}\n body.v7-ready #loginScreen>div>div:nth-child(2){padding:21px!important}\n #v7LoginHeading{font-size:20px}\n body.v7-ready #mainApp main .tab-panel{margin-top:16px!important}\n}\n@media(prefers-reduced-motion:reduce){body.v7-ready *{scroll-behavior:auto!important;animation-duration:0s!important;transition-duration:0s!important}}\n@media print{body.v7-ready #mainApp,body.v7-ready #loginScreen{display:none!important}}\n";
    // V7 presentation helpers. All data and actions still use the V6 domain/API.
    let v7AttendanceMode='',v7AttendanceDay='';
    const v7NavMeta={
      dashboard:['Tổng quan','layout-dashboard','work'],students:['Môn sinh','users','work'],
      attendance:['Điểm danh','calendar-check','work'],tuition:['Học phí','wallet','finance'],
      payroll:['HLV & chấm công','contact-round','finance'],ledger:['Thu chi','book-open','finance'],
      theory:['Tài liệu','folder-open','manage'],settings:['Cài đặt','settings','manage']
    };
    function v7SyncMenu(){
      const app=document.getElementById('mainApp'),button=document.getElementById('v7MenuButton'),nav=document.getElementById('mainNav');
      if(!app?.classList?.contains?.('v7-ready-app')||!button||!nav)return;
      const desktop=window.matchMedia('(min-width:1000px)').matches,open=app.classList.contains('v7-menu-open'),family=app.dataset.role==='student';
      nav.inert=family||(!desktop&&!open);nav.setAttribute('aria-hidden',String(nav.inert));
      button.setAttribute('aria-expanded',String(!family&&(desktop?!app.classList.contains('v7-collapsed'):open)));
    }
    function v7CloseMenu(){
      const app=document.getElementById('mainApp');
      if(!app?.classList?.contains?.('v7-ready-app'))return;
      const wasOpen=app.classList.contains('v7-menu-open');app.classList.remove('v7-menu-open');v7SyncMenu();
      if(wasOpen&&app.contains(document.activeElement)&&document.getElementById('mainNav')?.contains(document.activeElement))document.getElementById('v7MenuButton')?.focus();
    }
    function v7ToggleMenu(){
      if(busy)return;
      const app=document.getElementById('mainApp'),button=document.getElementById('v7MenuButton');
      if(!app||!button)return;
      if(window.matchMedia('(min-width:1000px)').matches){
        const collapsed=app.classList.toggle('v7-collapsed');
        v7SyncMenu();try{localStorage.setItem('vvn_v7_sidebar',collapsed?'collapsed':'expanded');}catch{}
      }else{
        const open=app.classList.toggle('v7-menu-open');v7SyncMenu();
        if(open)document.querySelector('#mainNav .nav-tab-btn[aria-current="page"]')?.focus();
      }
    }
    function v7Panel(id){
      const old=document.getElementById('tab-'+id);if(old)return old;
      const panel=document.createElement('section');panel.id='tab-'+id;
      panel.className='tab-panel hidden space-y-4 tab-animate';return panel;
    }
    function v7ConfigureFinance(){
      const tuition=document.getElementById('tab-tuition'),nav=document.querySelector('#mainNav .nav-inner');
      const ledger=document.getElementById('ledgerBalanceText')?.parentElement?.parentElement;
      if(!tuition||!nav||!ledger||!tuition.contains(ledger))return;
      const payroll=v7Panel('payroll'),ledgerPanel=v7Panel('ledger');
      tuition.after(payroll,ledgerPanel);
      const existing=document.getElementById('coachPayrollSection');if(existing)payroll.append(existing);
      ledgerPanel.append(ledger);
      const exportButton=tuition.querySelector('button[onclick="exportLedgerCSV()"]');
      if(exportButton){exportButton.innerHTML='<i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Xuất Excel sổ quỹ';ledger.firstElementChild?.append(exportButton);}
      const heading=tuition.querySelector('h2');if(heading)heading.innerHTML='<i data-lucide="wallet" class="w-5 h-5"></i> Quản lý học phí theo tháng';
      let after=nav.querySelector('[data-tab="tuition"]');
      for(const id of ['payroll','ledger']){
        if(nav.querySelector('[data-tab="'+id+'"]'))continue;
        const btn=document.createElement('button');btn.type='button';btn.dataset.tab=id;btn.className='nav-tab-btn';
        btn.onclick=()=>switchMainTab(id);after?.after(btn);after=btn;
      }
    }
    function v7ConfigureNav(){
      const app=document.getElementById('mainApp'),nav=document.querySelector('#mainNav .nav-inner'),header=app?.querySelector('header>div:first-child');
      if(!app||!nav||!header)return;
      const brand=header.firstElementChild,actions=header.lastElementChild;
      if(!brand||!actions||brand===actions)return;
      brand.id='v7Brand';actions.id='v7HeaderActions';
      const menu=document.createElement('button');menu.id='v7MenuButton';menu.type='button';menu.title='Thu gọn / mở menu';menu.setAttribute('aria-label','Mở hoặc thu gọn menu');menu.setAttribute('aria-controls','mainNav');menu.innerHTML='<i data-lucide="menu"></i>';menu.onclick=v7ToggleMenu;brand.prepend(menu);
      const shade=document.createElement('div');shade.id='v7MenuShade';shade.setAttribute('aria-hidden','true');shade.onclick=()=>{v7CloseMenu();menu.focus();};app.append(shade);
      try{if(localStorage.getItem('vvn_v7_sidebar')==='collapsed')app.classList.add('v7-collapsed');}catch{}
      const groups={work:'QUẢN LÝ LỚP',finance:'TÀI CHÍNH',manage:'HỆ THỐNG'};
      let last='';
      for(const [id,[name,icon,group]] of Object.entries(v7NavMeta)){
        const btn=nav.querySelector('[data-tab="'+id+'"]');if(!btn)continue;
        if(group!==last){const label=document.createElement('p');label.className='v7-nav-group';label.dataset.v7Group=group;label.textContent=groups[group];nav.append(label);last=group;}
        btn.innerHTML='<i data-lucide="'+icon+'"></i><span class="v7-nav-label">'+name+'</span>';btn.title=name;btn.setAttribute('aria-label',name);nav.append(btn);
      }
      app.classList.add('v7-ready-app');v7CloseMenu();
      const media=window.matchMedia('(min-width:1000px)');if(media.addEventListener)media.addEventListener('change',v7CloseMenu);else media.addListener?.(v7CloseMenu);
      document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.classList.contains('v7-menu-open')){e.stopPropagation();v7CloseMenu();menu.focus();}},true);
      const save=document.getElementById('saveState');
      if(save&&typeof MutationObserver!=='undefined'){
        const update=()=>{const text=save.textContent.toLowerCase();save.dataset.v7Sync=/chưa lưu|lỗi|không/.test(text)?'error':/đang|chờ/.test(text)?'pending':'ok';};
        new MutationObserver(update).observe(save,{childList:true,characterData:true,subtree:true});update();
      }
    }
    function v7ConfigureDashboard(){
      const hero=document.querySelector('#tab-dashboard .dashboard-hero'),cards=document.getElementById('kpiCards');if(!hero||!cards)return;
      const add=hero.querySelector('button');if(add){const actions=document.createElement('div');actions.className='v7-quick';add.before(actions);actions.append(add);
        for(const [tab,icon,label] of [['attendance','calendar-check','Điểm danh'],['tuition','wallet','Học phí']]){
          const b=document.createElement('button');b.className='v7-secondary';b.type='button';b.innerHTML='<i data-lucide="'+icon+'" class="w-4 h-4"></i> '+label;b.onclick=()=>switchMainTab(tab);actions.append(b);
        }
      }
      const today=document.createElement('section');today.id='v7Today';today.className='v7-today';
      today.innerHTML='<div class="v7-section-heading"><div><h3>Tình hình tập luyện hôm nay</h3><p id="v7TodayDate"></p></div><button type="button" class="v7-text-link" onclick="switchMainTab(\'attendance\')">Điểm danh <i data-lucide="arrow-right"></i></button></div><div id="v7TodayCards"></div><p class="v7-note">Thống kê toàn bộ CLB từ các lượt điểm danh đã ghi nhận. HLV có ít nhất một buổi chấm công trong ngày.</p>';
      cards.after(today);
    }
    function v7DailyCounts(day){
      // The dashboard shows actual recorded status only, not assumed attendance or a planned headcount.
      const counts={present:0,absent:0,excused:0,holiday:0,coaches:0};
      if(!allowed('admin'))return counts;
      for(const st of appData.students){
        if(!canAttend(st,day)||(st.enrollmentDate&&st.enrollmentDate>day))continue;
        const v=attendanceValue(st.id,day);
        if(v==='C'||v==='T')counts.present++;else if(v==='V')counts.absent++;else if(v==='P')counts.excused++;else if(v==='L')counts.holiday++;
      }
      counts.coaches=coachDailyCount(day,'all');return counts;
    }
    function v7RenderDashboard(){
      const wrap=document.getElementById('v7TodayCards');if(!wrap||!allowed('admin'))return;
      const labels=document.getElementById('v7TodayDate'),day=dateVN(),c=v7DailyCounts(day);
      if(labels)labels.textContent=new Date(day+'T12:00:00+07:00').toLocaleDateString('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'})+' · Tất cả CLB';
      const cards=[['Có mặt',c.present,'user-check','green'],['Vắng mặt',c.absent,'user-x','red'],['Nghỉ có phép',c.excused,'calendar-heart','blue'],['Nghỉ lễ',c.holiday,'calendar-days','purple'],['HLV có mặt',c.coaches,'contact-round','gold']];
      wrap.innerHTML=cards.map(([label,n,icon,tint])=>'<div class="v7-day-metric v7-kpi-'+tint+'"><span class="v7-kpi-icon"><i data-lucide="'+icon+'"></i></span><strong>'+n+'</strong><span>'+label+'</span></div>').join('');
      const meta=[['users','blue','Toàn bộ hồ sơ'],['user-check','green','Trong tháng đang xem'],['wallet','gold','Đã xác nhận thu'],['circle-alert','red','Chưa thu trong tháng']];
      const kpis=document.getElementById('kpiCards');if(kpis?.children)Array.from(kpis.children).forEach((el,i)=>{
        const [icon,tint,hint]=meta[i]||meta[0];el.classList.add('v7-kpi-'+tint);
        const label=el.firstElementChild;if(label)label.insertAdjacentHTML('beforeend','<span class="v7-kpi-icon"><i data-lucide="'+icon+'"></i></span>');
        el.insertAdjacentHTML('beforeend','<p class="v7-kpi-hint">'+hint+'</p>');
      });
    }
    function v7TagScrollTables(){
      for(const id of ['studentsTableBody','attendanceTableBody','tuitionTableBody','coachPayTableBody','ledgerTableBody']){
        const body=document.getElementById(id),wrap=body?.closest?.('table')?.parentElement;wrap?.classList?.add('v7-table-scroll');
      }
    }
    function v7ConfigureAttendance(){
      const body=document.getElementById('attendanceTableBody'),table=body?.closest('table'),wrap=table?.parentElement;if(!wrap)return;
      const control=document.createElement('div');control.id='v7AttendanceMode';
      control.innerHTML='<div class="v7-segment" aria-label="Kiểu xem điểm danh"><button type="button" id="v7DailyView" aria-pressed="false">Theo ngày</button><button type="button" id="v7MonthView" aria-pressed="true">Cả tháng</button></div><label id="v7DayLabel" class="hidden">Ngày hiển thị <select id="v7DayPick" aria-label="Ngày hiển thị điểm danh"></select></label>';
      wrap.before(control);
      document.getElementById('v7DailyView').onclick=()=>{v7AttendanceMode='day';v7ApplyAttendanceMode();};
      document.getElementById('v7MonthView').onclick=()=>{v7AttendanceMode='month';v7ApplyAttendanceMode();};
      document.getElementById('v7DayPick').onchange=e=>{v7AttendanceDay=e.target.value;v7ApplyAttendanceMode();};
    }
    function v7ApplyAttendanceMode(){
      const pick=document.getElementById('v7DayPick'),head=document.getElementById('attendanceHeadRow'),body=document.getElementById('attendanceTableBody'),panel=document.getElementById('tab-attendance');
      if(!pick||!head?.children||!body?.rows||!panel)return;
      if(!v7AttendanceMode)v7AttendanceMode=window.matchMedia('(max-width:700px)').matches?'day':'month';
      const sessions=getScheduleDatesForMonth(getCurrentMonth(),attendanceSchedule),available=sessions.filter(s=>s.key<=dateVN());
      if(!available.some(s=>s.key===v7AttendanceDay))v7AttendanceDay=available.at(-1)?.key||'';
      const daily=v7AttendanceMode==='day'&&!!v7AttendanceDay,index=sessions.findIndex(s=>s.key===v7AttendanceDay)+1;
      pick.innerHTML=available.map(s=>'<option value="'+s.key+'">'+s.dayLabel+' '+s.dateLabel+'</option>').join('')||'<option value="">Chưa đến ngày học</option>';pick.value=v7AttendanceDay;
      document.getElementById('v7DayLabel').classList.toggle('hidden',v7AttendanceMode!=='day');
      document.getElementById('v7DailyView').setAttribute('aria-pressed',String(v7AttendanceMode==='day'));
      document.getElementById('v7MonthView').setAttribute('aria-pressed',String(v7AttendanceMode==='month'));
      panel.classList.toggle('v7-daily-mode',daily);
      Array.from(head.children).forEach((cell,i)=>cell.classList.toggle('v7-day-hidden',daily&&i>0&&i<=sessions.length&&i!==index));
      for(const row of body.rows)if(row.cells.length===sessions.length+2)Array.from(row.cells).forEach((cell,i)=>cell.classList.toggle('v7-day-hidden',daily&&i>0&&i<=sessions.length&&i!==index));
      // The day picker is visual only: it never changes bulk selections or attendance statuses.
    }
    function configureV7UI(){
      if(document.getElementById('v7Styles'))return;
      const style=document.createElement('style');style.id='v7Styles';style.textContent=V7_STYLES;document.head.append(style);
      document.body.classList.add('v7-ready');
      const login=document.getElementById('loginScreen'),title=login?.querySelector('h1');
      if(title)title.textContent='Hệ thống quản lý môn sinh Vovinam';
      if(login?.firstElementChild?.children[1]){
        const h=document.createElement('h2');h.id='v7LoginHeading';h.textContent='Đăng nhập';login.firstElementChild.children[1].prepend(h);
      }
      v7ConfigureFinance();v7ConfigureNav();v7ConfigureDashboard();v7ConfigureAttendance();v7TagScrollTables();
      const month=document.getElementById('globalMonthPicker');if(month)month.setAttribute('aria-label','Tháng quản lý');
      document.title='Vovinam Manager | Quản lý võ đường';
    }


// V9 PRO — independent tools; legacy navigation and session APIs stay unchanged.
const V9_SECTIONS={
 leave:{label:'Xin nghỉ có phép',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['from','Từ ngày','date'],['to','Đến ngày','date'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối'],['note','Lý do / ghi chú','area']],help:'Duyệt đơn tại đây; sau đó đánh dấu P tại Điểm danh. Không tự thay đổi dữ liệu điểm danh đã khóa.'},
 registration:{label:'Đăng ký học',roles:'admin student parent',fields:[['name','Họ tên môn sinh mới','text'],['club','CLB','clubOnly'],['phone','Điện thoại liên hệ','text'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối'],['note','Ghi chú','area']],help:'Tiếp nhận yêu cầu từ tài khoản đang đăng nhập. Sau khi duyệt, Admin thêm môn sinh trong Quản lý môn sinh để cấp mã và tài khoản.'},
 schedule:{label:'Lịch học / học bù',roles:'admin coach student parent',fields:[['title','Tên buổi học','text'],['club','CLB','club'],['date','Ngày','date'],['time','Giờ học','text'],['type','Loại buổi','select','Buổi thường|Học bù|Hủy buổi'],['note','Ghi chú','area']],help:'Lịch thông báo bổ sung; chưa thay thế lịch điểm danh 2–4–6 / 3–5–7.'},
 exam:{label:'Kỳ thi thăng đai',roles:'admin coach student parent',fields:[['title','Tên kỳ thi','text'],['club','CLB','club'],['date','Ngày thi','date'],['belt','Cấp đai dự thi','text'],['criteria','Điều kiện dự thi','area'],['note','Ghi chú','area']],help:'Admin thiết lập kỳ thi, cấp đai và điều kiện. Kiểm tra điều kiện thực tế trước khi duyệt đăng ký.'},
 exam_result:{label:'Đăng ký / kết quả thi',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['examId','Kỳ thi','exam'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối|Đạt|Chưa đạt'],['note','Ghi chú','area']],help:'Lưu kết quả và lịch sử thi. Khi đạt, Admin sửa cấp đai tại hồ sơ môn sinh để đồng bộ tài liệu theo đai.'},
 evaluation:{label:'Nhận xét tập luyện',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['date','Ngày nhận xét','date'],['score','Đánh giá','select','Tốt|Khá|Đạt|Cần cố gắng'],['note','Nhận xét','area']],help:'HLV tạo nhận xét cho môn sinh thuộc CLB được giao. Gia đình chỉ xem nhận xét của môn sinh được liên kết.'},
 lesson:{label:'Giáo án',roles:'admin coach student parent',fields:[['title','Tên bài tập','text'],['club','CLB','club'],['belt','Cấp đai','text'],['date','Ngày','date'],['note','Nội dung bài học','area']]},
 event:{label:'Sự kiện / hoạt động',roles:'admin coach student parent',fields:[['title','Tên hoạt động','text'],['club','CLB','club'],['date','Ngày tổ chức','date'],['note','Thông tin hoạt động','area']]},
 achievement:{label:'Thành tích môn sinh',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['title','Thành tích','text'],['date','Ngày','date'],['note','Ghi chú','area']]},
 notice:{label:'Thông báo',roles:'admin coach student parent',fields:[['title','Tiêu đề','text'],['club','CLB','club'],['date','Ngày thông báo','date'],['note','Nội dung','area']],help:'Thông báo nội bộ khi người dùng đăng nhập; không gửi SMS hoặc Zalo tự động.'},
 transfer:{label:'Hồ sơ chuyển CLB',roles:'admin coach student parent',fields:[['studentId','Môn sinh','student'],['date','Ngày chuyển','date'],['toClub','CLB đến','clubOnly'],['status','Trạng thái','select','Chờ duyệt|Đã duyệt|Từ chối'],['note','Lý do','area']],help:'Ghi nhận lịch sử chuyển CLB; Admin cập nhật CLB trong hồ sơ sau khi duyệt.'},
 coach_profile:{label:'Hồ sơ HLV',roles:'admin',fields:[['login','Tài khoản HLV','coach'],['qualification','Trình độ / bằng cấp','text'],['phone','Điện thoại','text'],['note','Ghi chú','area']]},
 product:{label:'Danh mục dụng cụ',roles:'admin',fields:[['sku','Mã hàng','text'],['title','Tên sản phẩm','text'],['size','Kích cỡ','text'],['cost','Giá nhập (đ)','number'],['price','Giá bán (đ)','number'],['note','Ghi chú','area']],help:'Tồn kho được tính từ các phiếu nhập/xuất. Không tự tạo thêm khoản thu/chi để tránh ghi trùng sổ quỹ.'},
 stock_move:{label:'Nhập / xuất kho',roles:'admin',fields:[['productId','Sản phẩm','product'],['direction','Loại giao dịch','select','Nhập|Xuất'],['date','Ngày','date'],['qty','Số lượng','number'],['price','Đơn giá thực tế (đ)','number'],['note','Nội dung / lý do','area']],help:'Không xóa giao dịch kho. Nhập/xuất điều chỉnh khi cần; ghi khoản tiền thực tế tại Thu chi.'},
 report:{label:'Báo cáo tài chính',roles:'admin'},
 export:{label:'Sao lưu V9',roles:'admin'}
};
let v9Generation=0;
const v9El=id=>document.getElementById(id);
function v9Can(k){return !!currentSession&&V9_SECTIONS[k]?.roles.split(' ').includes(currentSession.role);}
function v9Clear(){v9Generation++;v9El('v9Dialog')?.remove?.();v9El('v9Launch')?.remove?.();}
const V9_CSS=`
#v9Launch{display:flex;justify-content:flex-end;align-items:center;flex:none}
#v9Launch button{background:#123c60;color:#fff;border:0;border-radius:9px;padding:9px 16px;font-weight:800;cursor:pointer}
#v7HeaderActions #v9Launch button{width:auto;padding:0 9px;white-space:nowrap;background:#f6c844;color:#092744;font-size:11px;line-height:1.1}
#v7HeaderActions #v9Launch button:hover{background:#ffda70;color:#092744}
#v9Dialog{border:1px solid #d7e1eb;border-radius:18px;padding:0;background:#f3f7fb;color:#17324d;max-width:calc(100vw - 24px);width:1050px;max-height:90vh;box-shadow:0 25px 100px #02132766;overflow:auto}
#v9Dialog::backdrop{background:#071e36b0}
#v9Dialog .v9-head{position:sticky;top:0;z-index:2;background:#0d2e50;color:white;padding:17px 20px;display:flex;gap:12px;justify-content:space-between;align-items:center;border-bottom:4px solid #f7c844}
#v9Dialog h2{font-size:21px;font-weight:850;margin:0}#v9Dialog h3{font-size:18px;font-weight:800;margin:4px 0 13px}
#v9Dialog .v9-content{padding:18px;display:grid;grid-template-columns:210px minmax(0,1fr);gap:16px}
#v9Dialog .v9-nav{display:flex;flex-direction:column;gap:6px;align-self:start}
#v9Dialog button,#v9Dialog input,#v9Dialog select,#v9Dialog textarea{font:inherit}
#v9Dialog button{cursor:pointer;padding:9px 12px;border-radius:9px;background:#e3ebf3;color:#17324d;font-size:13px;font-weight:750;border:0}
#v9Dialog .v9-nav button{text-align:left;background:transparent}
#v9Dialog button.v9-active,#v9Dialog button.v9-primary{background:#123c60;color:#fff}
#v9Dialog button.v9-danger{background:#fee4e5;color:#a51628}
#v9Dialog button:disabled{opacity:.5;cursor:not-allowed}
#v9Dialog .v9-pane{min-width:0}
#v9Dialog .v9-box{background:#fff;padding:16px;border-radius:13px;border:1px solid #dbe4ee;margin-bottom:12px}
#v9Dialog .v9-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px}
#v9Dialog label{display:block;font-size:13px;font-weight:700}
#v9Dialog input:not([type=file]),#v9Dialog select,#v9Dialog textarea{background:#fff;color:#17324d;width:100%;border:1px solid #b8c8da;padding:9px 10px;border-radius:8px;box-sizing:border-box;min-width:0}
#v9Dialog textarea{min-height:85px;resize:vertical}
#v9Dialog .v9-field{display:grid;gap:5px}
#v9Dialog .v9-help{font-size:13px;color:#52667c;line-height:1.5;margin:0 0 12px}
#v9Dialog .v9-message{padding:10px;border-radius:9px;background:#fff5d9;color:#7a4a05;white-space:pre-wrap;margin-bottom:10px}
#v9Dialog .v9-row{display:flex;align-items:start;justify-content:space-between;gap:8px;border-top:1px solid #e3ebf3;padding:12px 0}
#v9Dialog .v9-row:first-child{border:0}
#v9Dialog .v9-row strong{font-size:15px}
#v9Dialog .v9-row p{font-size:13px;color:#536980;white-space:pre-wrap;overflow-wrap:anywhere}
#v9Dialog .v9-actions{display:flex;flex-wrap:wrap;gap:7px}
#v9Dialog .v9-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#v9Dialog .v9-kpi{padding:14px;border-radius:10px;background:#ebf2f9;font-size:13px;overflow-wrap:anywhere}
#v9Dialog .v9-kpi b{display:block;font-size:19px;margin-top:4px}
@media(max-width:700px){#v9Dialog .v9-content{grid-template-columns:minmax(0,1fr);padding:12px}#v9Dialog .v9-nav{flex-direction:row;overflow:auto;max-width:100%;padding-bottom:7px}#v9Dialog .v9-nav button{white-space:nowrap}#v9Dialog .v9-fields{grid-template-columns:minmax(0,1fr)}#v9Dialog .v9-row{flex-direction:column}}
`;
function v9InstallUI(){
 if(!currentSession||!document.createElement)return;
 if(!v9El('v9Styles')){const style=document.createElement('style');style.id='v9Styles';style.textContent=V9_CSS;document.head.append(style);}
 if(!v9El('v9Launch')){
  const bar=document.createElement('div');bar.id='v9Launch';
  const btn=document.createElement('button');btn.type='button';btn.textContent='V9 PRO';btn.title='Tiện ích V9 PRO';btn.onclick=()=>v9Open();
  bar.append(btn);const anchor=v9El('v7HeaderActions')||v9El('mainApp');anchor?.append(bar);
 }
}
function v9Message(message){const node=v9El('v9Message');if(node){node.textContent=message||'';node.hidden=!message;}}
async function v9Open(preferred='notice'){
 if(!currentSession||currentSession.mustChange||busy||attendanceHasPending())return showToast('Hãy lưu thao tác đang thực hiện trước.','warning');
 v9InstallUI();
 v9El('v9Dialog')?.remove?.();
 const d=document.createElement('dialog');d.id='v9Dialog';
 d.innerHTML='<div class="v9-head"><div><h2>V9 PRO</h2><small>'+esc(rolePreview?'Chế độ xem trước · chỉ đọc':currentSession.name||'Quản lý võ đường')+'</small></div><button type="button" id="v9Close">Đóng</button></div><div class="v9-content"><div class="v9-nav" id="v9Nav"></div><div class="v9-pane"><div id="v9Message" class="v9-message" hidden></div><div id="v9Body"><p>Đang kiểm tra phiên bản…</p></div></div></div>';
 document.body.append(d);v9El('v9Close').onclick=()=>d.close();d.addEventListener('close',()=>{v9Generation++;d.remove();});d.showModal();
 const g=++v9Generation;
 try{
  const status=await api('v9_status');if(g!==v9Generation)return;
  if(!status.enabled){v9El('v9Body').textContent='V9 chưa kích hoạt. Admin cần chạy 006_v9_pro.sql trên Supabase sau V8.';return;}
  const list=Object.keys(V9_SECTIONS).filter(v9Can);
  for(const k of list){const b=document.createElement('button');b.type='button';b.dataset.kind=k;b.textContent=V9_SECTIONS[k].label;b.onclick=()=>v9Load(k);v9El('v9Nav').append(b);}
  await v9Load(list.includes(preferred)?preferred:list[0]);
 }catch(e){if(g===v9Generation){v9El('v9Body').textContent='Chưa tải được V9 PRO.';v9Message(e.message);}}
}
function v9Opts(entries,chosen=''){return entries.map(([v,label])=>'<option value="'+esc(v)+'" '+(v===chosen?'selected':'')+'>'+esc(label)+'</option>').join('');}
function v9Choices(k){
 const c=[...new Set(appData.students.map(s=>s.clb).filter(Boolean))].sort();
 if(k==='student')return appData.students.map(s=>[s.id,s.studentCode+' · '+s.name+' · '+s.clb]);
 if(k==='club'||k==='clubOnly')return [...(k==='club'?[['all','Tất cả CLB']]:[]),...c.map(x=>[x,x])];
 if(k==='coach')return (appData.coachAccounts||[]).map(a=>[a.email,a.name||a.email]);
 return [];
}
async function v9ReadRefs(kind){
 if(!['exam_result','stock_move'].includes(kind))return [];
 const k=kind==='exam_result'?'exam':'product',all=[];let offset=0;
 do{const r=await api('v9_list',{kind:k,offset});all.push(...r.rows);offset=r.next;}while(offset!==null&&all.length<10000);
 return all.map(r=>[r.id,(r.payload.sku?r.payload.sku+' · ':'')+r.payload.title+(r.payload.date?' · '+r.payload.date:'')]);
}
function v9Form(kind,row,refs){
 const def=V9_SECTIONS[kind],p=row?.payload||{},fields=def.fields.filter(f=>f[0]!=='status'||allowed('admin'));
 return '<form id="v9Form"><div class="v9-fields">'+fields.map(([key,label,type,opts])=>{
  const v=p[key]??(type==='date'?dateVN():type==='number'?key==='qty'?1:0:'');
  const required=['note','phone','criteria','belt','qualification','size','time'].includes(key)?'':' required';
  let control;
  if(type==='area')control='<textarea name="'+key+'" maxlength="1200"'+required+'>'+esc(v)+'</textarea>';
  else if(type==='select'||['student','club','clubOnly','coach','exam','product'].includes(type)){
   const list=type==='select'?opts.split('|').map(x=>[x,x]):['exam','product'].includes(type)?refs:v9Choices(type);
   control='<select name="'+key+'"'+required+'><option value="">Chọn '+esc(label.toLowerCase())+'</option>'+v9Opts(list,v|| (type==='select'?list[0]?.[0]:type==='student'&&isFamilyPortal()?getPortalStudent()?.id:''))+'</select>';
  }else control='<input name="'+key+'" type="'+(type==='number'?'number':type==='date'?'date':'text')+'" '+(type==='number'?'min="0" max="1000000000" step="1"':'maxlength="200"')+' value="'+esc(v)+'"'+required+'>';
  return '<label class="v9-field">'+esc(label)+control+'</label>';
 }).join('')+'</div><div class="v9-actions"><button class="v9-primary" type="submit">'+(row?'Lưu chỉnh sửa':'Lưu bản ghi')+'</button>'+(row?'<button type="button" id="v9CancelEdit">Hủy</button>':'')+'</div></form>';
}
function v9RowText(kind,r){
 const p=r.payload,labels=V9_SECTIONS[kind].fields;
 const heading=p.studentName||p.title||p.name||p.sku||p.login||V9_SECTIONS[kind].label;
 const parts=[...(p.studentCode?[p.studentCode]:[]),...(p.examTitle?[p.examTitle]:[]),...(p.club?['CLB: '+(p.club==='all'?'Tất cả':p.club)]:[])];
 for(const [key,label,type] of labels){if(['name','title','studentId','examId','productId','club'].includes(key)||!Object.hasOwn(p,key)||p[key]==='')continue;parts.push(label+': '+(type==='date'?p[key].split('-').reverse().join('/'):p[key]));}
 if(kind==='product')parts.push('Tồn kho: '+r.stock);
 return {heading,details:parts.join('\n')};
}
async function v9Load(kind,offset=0){
 if(!v9Can(kind)||!v9El('v9Body'))return;
 const g=++v9Generation,body=v9El('v9Body');v9Message('');
 for(const b of v9El('v9Nav').children)b.classList.toggle('v9-active',b.dataset.kind===kind);
 body.textContent='Đang tải…';
 try{
  if(kind==='report'){v9Report(body);return;}
  if(kind==='export'){v9Export(body,g);return;}
  const r=await api('v9_list',{kind,offset});if(g!==v9Generation)return;
  const editable=!rolePreview&&r.canEdit,creatable=!rolePreview&&r.canCreate,refs=creatable?await v9ReadRefs(kind):[];
  if(g!==v9Generation)return;
  const def=V9_SECTIONS[kind];
  body.innerHTML='<h3>'+esc(def.label)+'</h3>'+(def.help?'<p class="v9-help">'+esc(def.help)+'</p>':'')+(creatable?'<div class="v9-box"><h3 id="v9FormTitle">Thêm mới</h3><div id="v9FormWrap"></div></div>':'')+'<div class="v9-box"><div id="v9Rows"></div><div class="v9-actions" id="v9Pages"></div></div>';
  const bindForm=row=>{
   const wrap=v9El('v9FormWrap');if(!wrap)return;v9El('v9FormTitle').textContent=row?'Chỉnh sửa':'Thêm mới';wrap.innerHTML=v9Form(kind,row,refs);
   v9El('v9CancelEdit')?.addEventListener('click',()=>bindForm(null));
   const form=v9El('v9Form');form.onsubmit=async e=>{e.preventDefault();if(g!==v9Generation||form.inert)return;const payload=Object.fromEntries(new FormData(form));form.inert=true;
    try{await api('v9_save',{kind,payload,...(row?{id:row.id,version:row.version}:{})});if(g===v9Generation){await v9Load(kind);v9Message('Đã lưu bản ghi.');}}
    catch(e){if(g===v9Generation)v9Message(e.message);}finally{form.inert=false;}
   };
  };
  if(creatable)bindForm(null);
  const rows=v9El('v9Rows');
  if(!r.rows.length)rows.textContent='Chưa có dữ liệu.';
  for(const item of r.rows){
   const row=document.createElement('div');row.className='v9-row';const display=v9RowText(kind,item);
   const desc=document.createElement('div');const strong=document.createElement('strong'),p=document.createElement('p');strong.textContent=display.heading;p.textContent=display.details;desc.append(strong,p);row.append(desc);
   if(editable){
    const tools=document.createElement('div');tools.className='v9-actions';
    const edit=document.createElement('button');edit.type='button';edit.textContent='Sửa';edit.onclick=()=>{bindForm(item);v9El('v9FormWrap')?.scrollIntoView({block:'nearest'});};
    const del=document.createElement('button');del.type='button';del.className='v9-danger';del.textContent='Xóa';del.onclick=async()=>{if(!confirm('Xóa bản ghi này? Hành động không thể hoàn tác từ V8.'))return;del.disabled=true;try{await api('v9_delete',{kind,id:item.id,version:item.version,confirmed:true});if(g===v9Generation)await v9Load(kind,offset);}catch(e){if(g===v9Generation)v9Message(e.message);}finally{del.disabled=false;}};
    tools.append(edit,del);row.append(tools);
   }
   rows.append(row);
  }
  for(const [name,next] of [['Trang trước',offset>0?Math.max(offset-100,0):null],['Trang sau',r.next]])if(next!==null){const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=()=>v9Load(kind,next);v9El('v9Pages').append(b);}
 }catch(e){if(g===v9Generation){body.textContent='Không tải được dữ liệu.';v9Message(e.message);}}
}
function v9Finance(period){
 let fees=0,other=0,expense=0,coach=0,unknown=0,owed=0,count=0;
 for(const rows of Object.values(appData.tuition||{}))for(const f of Object.values(rows||{}))if(f.paid){const d=tuitionPaidDate(f.paidAt);if(!d)unknown+=money(f.amount);else if(d.startsWith(period))fees+=money(f.amount);}
 for(const r of appData.ledger||[])if(r.date?.startsWith(period)){if(['gear_sale','other_in'].includes(r.category))other+=money(r.amount);else{expense+=money(r.amount);if(r.category==='coach_pay')coach+=money(r.amount);}}
 if(period.length===7)for(const s of appData.students){const f=feeInfo(s,period);if(!f.notEnrolled&&!f.isExempt&&!f.rec.paid){owed+=f.mustPay;count++;}}
 return {fees,other,expense,coach,unknown,owed,count};
}
function v9Report(body){
 body.innerHTML='<h3>Báo cáo tài chính</h3><p class="v9-help">Tính theo ngày thu thực tế và sổ quỹ hiện có. Không ghi thêm giao dịch.</p><div class="v9-box"><div class="v9-fields"><label>Kỳ báo cáo<select id="v9ReportMode"><option value="month">Theo tháng</option><option value="year">Theo năm</option></select></label><label>Tháng / năm<input type="month" id="v9ReportMonth" value="'+esc(getCurrentMonth())+'"></label></div><div class="v9-kpis" id="v9ReportKpis"></div><div id="v9ReportNote" class="v9-help"></div><button type="button" id="v9ReportXlsx" class="v9-primary">Xuất Excel</button></div>';
 const month=v9El('v9ReportMonth'),mode=v9El('v9ReportMode');
 const values=()=>{const period=mode.value==='year'?month.value.slice(0,4):month.value;if(!/^20\d\d(?:-\d\d)?$/.test(period))throw Error('Chọn kỳ báo cáo.');const x=v9Finance(period);return {period,x,rows:[['Học phí thực thu',x.fees],['Thu khác',x.other],['Tổng thu',x.fees+x.other],['Tổng chi',x.expense],['Chi HLV',x.coach],['Chênh lệch',x.fees+x.other-x.expense],...(mode.value==='month'?[['Học phí chưa thu trong tháng',x.owed],['Số môn sinh chưa thu',x.count]]:[])]};};
 const render=()=>{try{const {x,rows}=values();v9El('v9ReportKpis').innerHTML=rows.map(([name,v])=>'<div class="v9-kpi">'+esc(name)+'<b>'+esc(name.startsWith('Số môn sinh')?String(v):formatVND(v))+'</b></div>').join('');v9El('v9ReportNote').textContent=x.unknown?'Lưu ý: '+formatVND(x.unknown)+' học phí đã thu chưa có ngày hợp lệ trên toàn bộ dữ liệu; chưa tính vào thực thu kỳ báo cáo.':'';}catch(e){v9Message(e.message);}};
 mode.onchange=month.onchange=render;v9El('v9ReportXlsx').onclick=()=>{try{const {period,rows,x}=values();downloadExcelTable('Bao_cao_V9_'+period+'.xlsx',[['Chỉ tiêu','Giá trị'],...rows,['Khoản chưa xác định ngày thu (toàn bộ)',x.unknown]]);}catch(e){v9Message(e.message);}};render();
}
function v9Export(body,g){
 body.innerHTML='<h3>Sao lưu dữ liệu V9</h3><div class="v9-box"><p class="v9-help">Xuất các bản ghi V9 thành JSON để lưu riêng. Không chứa ảnh, mật khẩu hoặc dữ liệu V8. V8 có sao lưu riêng trong Cấu hình; ảnh tải từ Supabase Storage. Trong lúc xuất, không nên chỉnh sửa dữ liệu.</p><button type="button" class="v9-primary" id="v9ExportBtn">Tải JSON V9</button></div>';
 const btn=v9El('v9ExportBtn');if(rolePreview){btn.disabled=true;return;}
 btn.onclick=async()=>{btn.disabled=true;try{const rows=[];let offset=0;do{const r=await api('v9_export',{offset});if(g!==v9Generation)return;rows.push(...r.rows);offset=r.next;}while(offset!==null);const blob=new Blob([JSON.stringify({version:'9.0',exportedAt:new Date().toISOString(),records:rows},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Vovinam_V9_'+dateVN()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);v9Message('Đã tạo tệp JSON. Giữ tệp ở nơi an toàn.');}catch(e){if(g===v9Generation)v9Message(e.message);}finally{btn.disabled=false;}};
}
