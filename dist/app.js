const THEME_KEY='vvn_theme_v6';
    const REMEMBER_LOGIN_KEY='vvn_saved_username_v6';
    let portalChildId='',loginInFlight=false,parentEditingPhone='',candidatePhone='',logoReadVersion=0;
    function normalizeMobile(value){
      if(typeof value!=='string'||value.length>40)return '';
      let s=value.trim().replace(/[\s.()-]/g,'');
      if(/^(?:\+?84)[35789]\d{8}$/.test(s))s='0'+s.replace(/^\+?84/,'');
      else if(/^[35789]\d{8}$/.test(s))s='0'+s;
      return /^0[35789]\d{8}$/.test(s)?s:'';
    }const THEME_KEY='vvn_theme_v6';
    const REMEMBER_LOGIN_KEY='vvn_saved_username_v6';
    let portalChildId='',loginInFlight=false,parentEditingPhone='',candidatePhone='',logoReadVersion=0;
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
    const DEFAULT_DATA={logo:'',logoScale:100,bankInfo:{bankName:'',accountNo:'',accountHolder:'',qrImage:'',qrScale:100,qrFit:'contain',showQr:false},adminAccounts:[],coachAccounts:[],studentAccounts:[],parentAccounts:[],students:[],attendance:{},tuition:{},ledger:[]};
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
      for(let i=1;i<=n;i++)if(statusOn(st,m+'-'+String(i).padStart(2,'0'))==='Đang học')return true;
      return false;
    }
    function attendanceClubAllowed(st){return !!st&&(allowed('admin')||(allowed('coach')&&currentSession.clubs?.includes(st.clb)));}
    function canAttend(st,day=dateVN()){return attendanceClubAllowed(st)&&statusOn(st,day)==='Đang học';}
    function attendanceMonthStudent(st,m){return attendanceClubAllowed(st)&&(activeInMonth(st,m)||!!Object.keys(appData.attendance[m]?.[st.id]||{}).length);}
    function statusColor(st){const status=statusOn(st);return status==='Đang học'?'bg-emerald-100 text-emerald-700':status==='Tạm nghỉ'?'bg-amber-100 text-amber-800':'bg-rose-100 text-rose-700';}
    function statusNote(st){
      const event=(st.statusHistory||[]).find(e=>e.date>dateVN());
      return event?'<span class="block text-[10px] text-slate-500 mt-1">'+esc(event.status)+' từ '+esc(event.date.split('-').reverse().join('/'))+'</span>':'';
    }
    function feeInfo(st,m) {
      const rec=appData.tuition[m]?.[st.id] || {};
      const baseFee=money(rec.baseFee, money(st.baseFee,300000)), discount=Math.min(baseFee,money(rec.discount,money(st.discount)));
      const absRate=getStudentAbsenceRate(st.id,m);
      const isExempt=!rec.paid && (!activeInMonth(st,m)||absRate>=80||baseFee-discount===0);
      return {rec,baseFee,discount,absRate,isExempt,mustPay:isExempt?0:money(rec.paid?rec.amount:null,baseFee-discount)};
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
    function makeTableXlsx(rows,{sheetName='Dữ liệu',widths=[],dateCols=[],moneyCols=[],percentCols=[],centerCols=[],textCols=[],freezeCols=0}={}){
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
          if(value===undefined||value===null||value==='')return '';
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
      return xlsxZip({
        '[Content_Types].xml':decl+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
        '_rels/.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml':decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><workbookPr date1904="0"/><bookViews><workbookView/></bookViews><sheets><sheet name="'+xlsxText(safeName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
        'xl/styles.xml':styles,'xl/worksheets/sheet1.xml':sheet
      });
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
      const res=await fetch('/api/vovinam',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),cache:'no-store'});
      const body=await res.json().catch(()=>({error:'API không phản hồi đúng. Kiểm tra triển khai máy chủ Vercel.'}));
      if(!res.ok){const e=new Error((body.error||'Không thực hiện được.').replace(/học sinh/gi,m=>m[0]===m[0].toUpperCase()?'Môn sinh':'môn sinh'));e.status=res.status;throw e;}return body;
    }
    function acceptSnapshot(result){
      currentSession=result.session;
      revision=result.revision;appData={...emptyData(),...(result.data||{})};lastConfirmed=structuredClone(appData);
      document.getElementById('saveState').textContent='Đã đồng bộ';
    }
    function setBusy(on){
      busy=on;['mainApp','studentModal','receiptModal'].forEach(id=>{document.getElementById(id).inert=on;});
      document.getElementById('saveState').textContent=on?'Đang xử lý…':'Đã đồng bộ';
    }
    function refreshVisible(){
      if(!currentSession)return;
      if(isFamilyPortal()){renderStudentPortalCard();return;}
      const active=document.querySelector('.nav-tab-btn[aria-current="page"]')?.dataset.tab|| (currentSession.role==='coach'?'attendance':'dashboard');switchMainTab(active);
    }
    async function refreshData(){
      if(busy)return;setBusy(true);
      try{acceptSnapshot(await api('me'));refreshVisible();showToast('Đã tải dữ liệu mới nhất.');}catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{setBusy(false);}
    }
    function lockPasswordScreen(){
      document.getElementById('loginScreen').classList.add('hidden');document.getElementById('mainApp').classList.add('hidden');
      openChangeStudentPwdModal();document.getElementById('studentPwdError').textContent='Bạn cần đặt mật khẩu mới trước khi sử dụng.';document.getElementById('studentPwdError').classList.remove('hidden');
    }
    function showSession(result){acceptSnapshot(result);renderLogos();if(currentSession.mustChange)lockPasswordScreen();else enterApp();}
    function clearLocalSession(){
      document.getElementById('leaveDialog')?.close();
      theoryRequest++;theoryAdminFiles=[];theoryUploadBelts=[];theoryEditBelts=[];theoryEditingFile=null;document.getElementById('theoryEditForm')?.reset();if(document.getElementById('theoryEditDialog')?.open)document.getElementById('theoryEditDialog').close();document.getElementById('theoryUploadForm')?.reset();syncTheoryFileSelection();for(const id of ['theoryAdminList','theorySpace','theoryUploadProgress','theoryBeltOptions','theoryBeltChoices','theoryEditBeltChoices','theoryBeltCount','theoryEditBeltCount']){const el=document.getElementById(id);if(el)el.textContent='';}
      logoReadVersion++;currentSession=null;appData=emptyData();lastConfirmed=emptyData();revision=0;portalChildId='';parentEditingPhone='';candidatePhone='';
      selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();
      currentReceiptCtx=null;
      ['studentsTableBody','studentsGridWrap','attendanceTableBody','attendanceHeadRow','tuitionTableBody','ledgerTableBody','kpiCards','dashboardClubs','tuitionKpiCards','clbProgressWrap','gearProfitCards','studentPortalCard','receiptContent','coachListWrap','adminListWrap','parentListWrap','parentCandidates','parentChildPicker'].forEach(id=>{const el=document.getElementById(id);if(el)el.replaceChildren();});
      document.querySelectorAll('#studentModal input,#tab-settings input:not([type=file]),#tab-tuition input[type=text]').forEach(el=>{if(['text','password','email','tel','date','hidden'].includes(el.type))el.value='';});
      resetParentForm();
      if(beltChartInstance){beltChartInstance.destroy();beltChartInstance=null;}if(clbChartInstance){clbChartInstance.destroy();clbChartInstance=null;}
      renderLogos();
      ['mainApp','studentModal','receiptModal','studentPwdModal','staffResetModal'].forEach(id=>document.getElementById(id).classList.add('hidden'));
      document.getElementById('loginScreen').classList.remove('hidden');switchLoginTab(readRememberedLogin()?.role||loginMode);['loginPassInput','stuPasswordInput','adminPassInput','coachPassInput','staffResetPwd','oldStuPwd','newStuPwd','confirmStuPwd'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    }

    async function saveAppData() {
      if(!currentSession||busy)return false;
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
      if (window.lucide) lucide.createIcons();
    }

    async function logout() {
      if(busy)return;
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
      if(tabId!=='students'){selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();}
      if (!currentSession || isFamilyPortal() || (currentSession.role==='coach' && tabId!=='attendance')) return;
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`tab-${tabId}`)?.classList.remove('hidden');
      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        btn.className = active
          ? 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-vvnYellow text-vvnYellow'
          : 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-blue-100 hover:text-white';
      });
      document.querySelectorAll('.nav-tab-btn').forEach(b=>{b.classList.toggle('hidden',currentSession.role==='coach'&&b.dataset.tab!=='attendance');b.setAttribute('aria-current',b.dataset.tab===tabId?'page':'false');});
      document.getElementById('pageTitle').textContent=({dashboard:'Tổng quan',students:'Quản lý môn sinh',attendance:'Điểm danh',tuition:'Học phí & sổ quỹ',settings:'Cấu hình hệ thống',theory:'Tài liệu lý thuyết'})[tabId];
      if (tabId === 'dashboard') renderDashboard();
      if (tabId === 'students') renderStudents();
      if (tabId === 'attendance') renderAttendanceTable();
      if (tabId === 'tuition') { renderTuitionTable(); renderLedger(); }
      if (tabId === 'settings') renderSettings();
      if (tabId === 'theory') loadTheoryAdmin();
      if (window.lucide) lucide.createIcons();
    }

    function onGlobalMonthChange() {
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
      const f=feeInfo(s,m);const tInfo={...f.rec,amount:f.mustPay,exempt:f.isExempt};
      const fee = money(tInfo.amount);
      const b = appData.bankInfo || {};
      const transferNote = studentTransferNote(s,m);
      const showQr = b.showQr !== false && !!safeImage(b.qrImage) && !tInfo.paid && !tInfo.exempt;
      const stats={C:0,V:0,T:0,P:0,L:0}; Object.entries(appData.attendance[m]?.[s.id]||{}).forEach(([day,val])=>{if(day<=dateVN()&&Object.hasOwn(stats,val))stats[val]++;});

      card.innerHTML = `
        <div class="bg-vvnBlue text-white p-5 flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-vvnYellow">${esc(s.name)}</h2>
            <p class="text-xs text-blue-200">${esc(s.studentCode || '')} • ${esc(s.clb)} • ${esc(s.belt)}</p>
            <p class="text-xs text-blue-100 mt-1">${esc(statusOn(s))}${(s.statusHistory||[]).find(e=>e.date>dateVN())?' · '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).status)+' từ '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).date.split('-').reverse().join('/')):''}</p>
          </div>
          <button type="button" onclick="openChangeStudentPwdModal()" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap">Đổi mật khẩu</button>
        </div>
        <div class="p-5 space-y-4">
          <div class="p-4 rounded-2xl border text-center ${tInfo.paid ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
            <div class="text-xs font-bold uppercase ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">THÁNG ${mDisp}</div>
            <div class="text-xl font-extrabold mt-1 ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">${tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}</div>
            <div class="text-sm font-bold text-slate-700 mt-1">Số tiền: ${formatVND(fee)}</div>
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700"><h3 class="font-bold mb-3">Điểm danh tháng ${mDisp}</h3><div class="grid grid-cols-2 gap-2 text-center"><div class="bg-emerald-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-emerald-600">${stats.C}</strong><p class="text-xs">Có mặt</p></div><div class="bg-rose-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-rose-600">${stats.V}</strong><p class="text-xs">Vắng</p></div><div class="bg-amber-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-amber-600">${stats.T}</strong><p class="text-xs">Đi trễ</p></div><div class="bg-blue-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-blue-600">${stats.P}</strong><p class="text-xs">Nghỉ có phép</p></div></div></div>
          ${!b.accountNo ? '<p class="text-sm text-slate-500">Thông tin thanh toán chưa được cấu hình. Liên hệ quản trị viên để được hướng dẫn thanh toán.</p>' : `<div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2.5 text-sm">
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
      document.getElementById('oldStuPwd').value = '';
      document.getElementById('newStuPwd').value = '';
      document.getElementById('confirmStuPwd').value = '';
      document.getElementById('studentPwdError')?.classList.add('hidden');
      document.getElementById('studentPwdModal')?.classList.remove('hidden');
    }

    function closeChangeStudentPwdModal() { if(currentSession?.mustChange){logout();return;}document.getElementById('studentPwdModal').classList.add('hidden'); }

    async function saveStudentOwnPassword(){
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
      const active = appData.students.filter(s => activeInMonth(s,m));
      let paidCount = 0, paidAmt = 0, dueAmt = 0;
      const beltMap=Object.create(null), clbMap=Object.create(null);
      active.forEach(s=>beltMap[s.belt]=(beltMap[s.belt]||0)+1);
      appData.students.forEach(s=>{
        const f=feeInfo(s,m);clbMap[s.clb] ||= {paid:0,due:0};
        if(f.rec.paid){paidCount++;paidAmt+=f.mustPay;clbMap[s.clb].paid+=f.mustPay;}
        else {dueAmt+=f.mustPay;clbMap[s.clb].due+=f.mustPay;}
      });
      document.getElementById('dashSubtitle').textContent='Tháng '+formatMonthDisplay(m)+' · '+Object.keys(clbMap).length+' CLB / võ đường';
      document.getElementById('dashboardClubs').innerHTML=Object.entries(clbMap).map(([clb,x])=>{const total=x.paid+x.due,pct=total?Math.round(x.paid/total*100):0;return `<div><div class="flex justify-between gap-2 text-sm mb-2"><strong>${esc(clb)}</strong><span class="text-slate-500">${formatVND(x.paid)} / ${formatVND(total)} · ${pct}%</span></div><div class="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${pct}%"></div></div></div>`;}).join('')||'<p class="text-slate-500">Chưa có dữ liệu.</p>';
      document.getElementById('kpiCards').innerHTML = `
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Tổng môn sinh</div><div class="text-2xl font-extrabold text-vvnBlue dark:text-vvnYellow mt-1">${appData.students.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đang học</div><div class="text-2xl font-extrabold text-emerald-600 mt-1">${active.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đã thu (${formatMonthDisplay(m)})</div><div class="text-xl font-extrabold text-vvnBlueLight dark:text-emerald-400 mt-1">${formatVND(paidAmt)}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Còn thiếu</div><div class="text-xl font-extrabold text-rose-600 mt-1">${formatVND(dueAmt)}</div></div>`;

      if (window.Chart) {
        if (beltChartInstance) beltChartInstance.destroy();
        beltChartInstance = new Chart(document.getElementById('beltChart'), {
          type: 'doughnut',
          data: { labels: Object.keys(beltMap), datasets: [{ data: Object.values(beltMap), backgroundColor: ['#002855', '#0052A3', '#FACC15', '#10B981', '#EF4444'] }] },
          options: { responsive: true, maintainAspectRatio: false }
        });
        if (clbChartInstance) clbChartInstance.destroy();
        clbChartInstance = new Chart(document.getElementById('clbChart'), {
          type: 'bar',
          data: {
            labels: Object.keys(clbMap),
            datasets: [
              { label: 'Đã thu', data: Object.values(clbMap).map(x => x.paid), backgroundColor: '#10B981' },
              { label: 'Còn thiếu', data: Object.values(clbMap).map(x => x.due), backgroundColor: '#EF4444' }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false }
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


    function historyProtectedStudents(){
      const protectedIds=new Set(appData.students.filter(s=>s.statusHistory?.length).map(s=>s.id));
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
      const deleteBtn=document.getElementById('deleteSelectedStudentsBtn');if(deleteBtn){deleteBtn.disabled=!isAdmin||busy||count===0;deleteBtn.textContent='Xóa đã chọn ('+count+')';}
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
      const protectedIds=historyProtectedStudents();
      const eligible=selected.filter(s=>!protectedIds.has(s.id));
      const skipped=selected.length-eligible.length;
      if(!eligible.length)return showToast('Các môn sinh được chọn đều có lịch sử trạng thái, điểm danh hoặc học phí. Hãy chuyển sang Nghỉ học.','warning');
      const names=eligible.slice(0,5).map(s=>s.name+' ('+s.studentCode+')').join('\n');
      const more=eligible.length>5?'\n… và '+(eligible.length-5)+' môn sinh khác.':'';
      const note=skipped?'\n\nGiữ lại '+skipped+' môn sinh đã có lịch sử trạng thái, điểm danh hoặc học phí.':'';
      if(!confirm('XÓA VĨNH VIỄN '+eligible.length+' môn sinh?\n\n'+names+more+note+'\n\nTài khoản liên quan sẽ bị khóa. Không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      updateStudentSelectionUI();
      try{
        const result=await api('students_delete',{studentIds:eligible.map(s=>s.id),revision});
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
      const q = normalizeVN(document.getElementById('searchStudentInput')?.value || '');
      const beltFilter = document.getElementById('stuBeltFilter')?.value || 'all';
      const clbFilter = document.getElementById('stuClbFilter')?.value || 'all';
      const statusFilter = document.getElementById('stuStatusFilter')?.value || 'all';
      const list = appData.students.filter(s => {
        if (beltFilter !== 'all' && (s.belt || '').trim() !== beltFilter) return false;
        if (clbFilter !== 'all' && (s.clb || '').trim() !== clbFilter) return false;
        if (statusFilter !== 'all' && statusOn(s) !== statusFilter) return false;
        if (!q) return true;
        return normalizeVN(`${esc(s.name)} ${esc(s.studentCode)} ${esc(s.phone)} ${esc(s.personalPhone || '')} ${esc(s.cccd || '')} ${esc(s.address || '')} ${esc(s.clb)} ${esc(s.belt)}`).includes(q);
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
          </td>
          <td class="px-4 py-3.5 text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
            <div><span class="text-slate-400">CCCD:</span> ${esc(s.cccd || '---')}</div>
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
              ${allowed('admin') ? `<button type="button" onclick="permanentlyDeleteStudent('${s.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 dark:hover:bg-red-900/70 text-red-700 dark:text-red-300 transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>` : ''}
            </div>
          </td>
        </tr>`;
      }).join('') || `<tr><td colspan="${allowed('admin')?8:7}" class="p-8 text-center text-slate-500">Không tìm thấy môn sinh nào phù hợp.</td></tr>`;

      document.getElementById('studentCount').textContent= list.length+' / '+appData.students.length+' môn sinh';
      document.getElementById('studentsGridWrap').innerHTML=list.map(st=>`<article data-student-selection-row="${esc(st.id)}" class="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3"><div class="flex items-center gap-3">${studentSelectionCheckbox(st)}<span class="avatar">${esc(st.name.slice(0,1))}</span><div><strong>${esc(st.name)}</strong><p class="text-xs text-slate-500">${esc(st.studentCode)} · ${esc(st.belt)}</p></div></div><p class="text-sm">${esc(st.clb)} • ${formatVND(st.baseFee)}</p><div class="flex justify-between items-center"><span class="text-sm text-slate-500">${esc(statusOn(st))}${statusNote(st)}</span><div class="flex items-center gap-2"><button class="px-3 py-2 rounded-lg bg-blue-100 text-blue-800 text-xs font-bold" onclick="openStudentModal('${st.id}')">Chỉnh sửa</button><button type="button" class="p-2 rounded-lg bg-rose-50 text-rose-600" onclick="deleteStudent('${st.id}')" title="Tạm nghỉ / Học lại"><i data-lucide="user-minus" class="w-4 h-4"></i></button>${allowed('admin')?`<button type="button" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 text-red-700 dark:text-red-300" onclick="permanentlyDeleteStudent('${st.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`:''}</div></div></article>`).join('');
      setStudentViewMode(studentViewMode);
      updateStudentSelectionUI();
      if (window.lucide) lucide.createIcons();
    }

    // Read ordinary .xlsx files in the browser, without external CDN scripts.
    // Limit ZIP records and decompressed XML, and never evaluate cell formulas.
    async function readStudentXlsx(file) {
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
      const sheets=all(wb,'sheet'),chosen=sheets.find(s=>normalizeVN(s.getAttribute('name'))==='mon sinh')||sheets[0];
      if(!chosen)invalid();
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

    const STUDENT_HEADERS=['Mã số','Họ tên','Ngày sinh','Số CCCD','Địa chỉ liên hệ','SĐT Phụ huynh','SĐT Cá nhân','Đơn vị','Cấp đai','Khóa thi','Ngày cấp','Trạng thái','Học phí gốc','Miễn giảm','Giới tính','Zalo'];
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
        ['maso','mahs','mamonsinh'],['hoten'],['ngaysinh','namsinh'],['socccd','cccd'],['diachilienhe','diachi'],
        ['sdtphuhuynh','sdt','sdtlienhe'],['sdtcanhan','sdtmonsinh'],['donvi','clb'],['capdai'],['khoathi'],['ngaycap','ngaycapdai'],['trangthai'],['hocphigoc','hocphi'],['miengiam'],['gioitinh'],['zalo','sdtzalo','sdtzalolinkzalo']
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
          const birth=studentImportDate(v(2),true,date1904),beltDate=studentImportDate(v(10),false,date1904);
          const baseFee=fee(v(12),300000,'Học phí gốc'),discount=fee(v(13),0,'Miễn giảm');
          if(discount>baseFee)throw Error('miễn giảm vượt học phí gốc');
          const rawStatus=read(11,30),status=rawStatus?['Đang học','Nghỉ học'].find(s=>normalizeVN(s)===normalizeVN(rawStatus)):'Đang học';
          if(!status)throw Error('trạng thái phải là Đang học hoặc Nghỉ học');
          const phone=read(5,30),personalPhone=read(6,30),zaloPhone=read(15,200);
          const st={id:crypto.randomUUID(),studentCode,name,dob:birth.length===4?'':birth,birthYear:birth.length===4?birth:'',cccd:read(3,30),address:read(4,500),phone,personalPhone,clb:read(7,150)||'Chưa phân CLB',belt:read(8,80)||'Lam đai',examBatch:read(9,120),beltDate,status,baseFee,discount,gender:read(14,30),zaloPhone};
          if(existing.length+added.length>=10000)throw Error('vượt giới hạn 10.000 môn sinh');
          codes.add(key);added.push(st);
        }catch(err){errors.push('Dòng '+rowNo+': '+err.message);}
      }
      return {added,errors};
    }

    // Embed the actual, validated OOXML workbook for reliable downloads.
    // No HTTP request: a Vercel rewrite or missing static file cannot return HTML as .xlsx.
    const STUDENT_SAMPLE_XLSX_BASE64 =
      
      
      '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'
      + 'NltS3hD2gClH3VjUqVIBtoUIoQkncyknIUxWa67XPP1oQXf59yKum99qbQEtBJLdBdPR/KJlULNU6BpK3NE6vNmEjo5uqGN2pA51'
      + 'J0cL8a13CwneFGJo5aGEAVSeFs68tl0RIYrjsmB1gl5ZT1LiYD51R/ZHt/aIEosMxbjJa04pmWq2rgtPUGRNiucfVhIEE0LKrTpH'
      + 'kY2xHVDWn4F9ye81d/dfZrHlQt4hkVU4dak9Z5lGE5jOJ9DY5c6cj8YY7iFOEhzJiZVuei9kneXg5Y+iy0mxk5g/ZPEebOiO/0Zx'
      + 'CB3PckwIYiJkUwAQE961z/g9o1tHdJuh2sl7D22FV+OWUxOr5Ayl9+e14k26Pslx9e+ogWtN2a03/SSe4XwMtHNJ84/Af6+nVlZ5'
      + '6mNT16HLmzTa2YS82ZmMtuvKzzPUYcuWHtu8jqnZ4I9Us3L1F1BLAwQUAAAACACAUpldDR656GUAAABzAAAAFAAAAHhsL3NoYXJl'
      + 'ZFN0cmluZ3MueG1sBcFRCsMgDADQq0j+Z9w+xpDankXatAomFpMNj7/3lm1ycz8aWrskePoAjmTvR5UrwdfOxwe2dZlR1dzkJhpn'
      + 'gmJ2R0TdC3FW32+Sye3sg7Op7+NCvQflQwuRccNXCG/kXAUcrn9QSwMEFAAAAAgAgFKZXS7UsXUKMAAAGusBABgAAAB4bC93b3Jr'
      + 'c2hlZXRzL3NoZWV0MS54bWyd3cuOXdl2HuhXCbDtUt5vB8pjuGKueVlTcWKiZLiA6lGZzCQhJplFxrmo+gXDMAxIbXdKZbhjwHDD'
      + 'PWUzhXqPfJPCisy5UnvsT6l5To/8OPYIcv8kgfFHxN5//q//8M3Lm989e/P2xetXnz9578/efXLz7NUXr7988errz5/89uGr/+XT'
      + 'J//613/+h1/9/vWbv377/Nmzh5s/fPPy1dtf/eHzJ88fHr791TvvvP3i+bNvnr79s9ffPnv1h29efvX6zTdPH97+2es3X7/z9ts3'
      + 'z55++fiwb16+8/677378zjdPX7x6cix81H/34tnv31787Obt89e/L29efPkXL149e/v5k/ee3Bwf+q9ev/7r45fbl58/effx8d8+'
      + 'ffXs5m/+8tuXLx4epx5ef/sXz756uH328uXnT/7N+09unn7x8OJ3z8bTV88+f/JXrx8eXn9z/PqTm7cPTx+eff7kqzev/69nr57c'
      + 'vPPrP3/nn3z8y5/9/HvLj3+s8ebmy2dfPf3ty4f/7fXv67MXXz8/PvhHj1v+8KsvXr98fMAXr1/efPPieDqf3Hzz9A8//iFefPnw'
      + '/PMn73345Ob5iy+/fPbq+HPcfPHbtw+vv/nff/q1n9f8+PD3f3r4++fD3//0j3j4Bz89/IOfP/pHf8TDP/zp4R/+/PA/5qN/9NPD'
      + 'Pzof/sHHf8TDP/7p4R///NE/+yMe/slPD//kT/vNf/rTwz89H/7hu3/Ewz/76eGf/fzRP/kjHv7eu/Pvzbs/J//eH7Pg/Iv33p+W'
      + '/Xvzr97xgz9pwfzLd/zgT3oO5l+/4wd/0u9g/gU8fvAnLZh/BY8fzBT+xT/COz//N/D4/0Z6+vD0+Mmb17+/efM4dPyX8cH54PM/'
      + 'kcf/1L44Zv7Ne09u3j7+1X34/MnbhzePv/K7X999/19u3v7w3d8dH+J3P36g8yH/648P+TQ8pP7w3X+6efj+v73SY279mN98/f3/'
      + '8zc3b1+8eq4HJT/oL3/47u9ubm9vkx6z+TH/+Lc/fPcfn9588fyH7/7DzcsX3/+3VzfPf/ju32tD/mc+6j/+7b+9Gc9/+O6/3jz/'
      + '7d/4N1x+4aG33//9zavn3/+/fHrqP/e7/v/+/tXN73747j/qQc0Puv3hH/7rtzf/+HdPX+hBux/Un3//P5/ePDznY/ovhffF8eH0'
      + 'qL/wo/7tmx/+4e9ffX3z8Pz7v+dHu/vn/3p9cfPt8+//+83XP3z3d1/oob/xQ+9e/PDd//3q5usXP/zDf/lGj7v348qLH777zy9u'
      + 'Hr7/7457/Piwz8LD/o+nL19fjL/z+C/yn/zDfP/Hf5jHv/V//h/m+4/Lj/8E3vn5n57wVpiEmzALi7AKm3AX9p/w03+Kf6HJu5/w'
      + 's3+KvxHe6+HjAq+e/Q9Wnv0P9OwLb4VJuAmzsAirsAl3Yf9Az74m7z7Qsy+818PHB7/47H+48ux/qGdfeCtMwk2YhUVYhU24C/uH'
      + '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'
      + 'fzA55uP+gEtGYOSz1h8cY8rH/QE5mTdzNhdzNTfzbu4nx3zcH0yO+bg/4JIRGPms9QfHmPJxf0BO5s2czcVczc28m/vJMR/3B5Nj'
      + 'Pu4PuGQERj5r/cExpnzcH5CTeTNnczFXczPv5n5yzMf9weSYj/sDLhmBr/L54N2l/uBx7Dof8605mTdzNhdzNTfzbu4nX+bj6buT'
      + 'L/Mx33vJCIx8lvqDxzHlw/7AnMybOZuLuZqbeTf3k2M+7A9OjvmwP/CSEXjm884ffvX2+bNnD+npw9Nj+MunD0//3dOXL758+vDi'
      + '9au3N1+8/u2rh8+fvP/k+hdvHv7m22efP3n54u3Dk5u3/+ebZ18d/wX86vFPcUx/9frNN799+fS9Xz/5x799+urrm+c/fPefvvhX'
      + 'v/n6+Q/f/Ycff/Lk+PDn2PGTy4+w9jHv3//V4x/68mP+5uk3/+o3P3z3P/7lj3FFb49N3z79+tnd0zdfv3j19ubls68ePn/y7p8d'
      + 'b2H+5se/sz/+5OH1t/OHf/X64eH1N/Nnz589/fLZm8+fvPvk5qvXrx9++uFjHMfiv3z28Ntvb16/efHs1cPjh/z8ycunr758+8XT'
      + 'b5/NeH7/+s1fP0bz6/8fUEsDBBQAAAAIAIBSmV06SxlwkQUAAG8PAAAYAAAAeGwvd29ya3NoZWV0cy9zaGVldDIueG1slZdbb9s2'
      + 'FMe/yoGeNsyRL7kndbrG2eKiiVEsQQbsZZAlWSIiUa5E+fJYBENRBMFibMOwFQPqGUWBdEG7rcAw6aEPMvI9+E2GQ0q5uErs+cWi'
      + 'xEP+f+cc8pD37vdcBzqmHxCPVpWyWlLApLpnEGpVlZC15laU+xv3emtdzz8MbNNk0HMdGqz1qorNWHutWAx023S1QPXaJu25Tsvz'
      + 'XY0FqudbxaDtm5ohzFynWCmVloquRqiCA4q3B8TsBjdaENhed9snxg6hZlBVSgrg1E3PO8TPDw3xqrhxr5g7xJdi9sc+GGZLCx32'
      + 'ldetm8SyWVUpLwq73pruOcJA9xxwCVIr4Go98d8lBrOrSmVVAZsYhknFdHoYMM/9Wn4rXw0jzSupeeXSvFxanGZfvNIhhG9pTMOG'
      + '73XBF51QM+qQxpcUwnk69nlQViCQXKyqBMwXnzob9Yu3PP61sQ1bPDprQKPOoz8ew9aDRh32kqe1OuwmPzZg72Gjjio6UsvlqJtX'
      + 'o0qZvte9Jqxybf6K7Jn5Q1hff/eR8XxKVbqLal6OsDxBte9fvOPxb9TKFX2LUS0Z6jZQm0fn7Rt2H0lbSKWt3CVtQcxSKU/MspuM'
      + 'IODxoAB1Hp8AS85orsjUvDJhvsmjtwyaIY9/0VXIBoNDO3lPLWB+8i+11sHAP9BtHr+FHY0RmnUwePQqLEgb2+PRPzqo8C18BnPw'
      + 'uXo39OIs0ItS9fyE6oaVvOxDQKidy5paLUxaiVCAYRRdt9jv9/uZZHyec905w1gHyqMPoUB9Dk3Cow8M6PjILaSBFH1VeJT6h8d/'
      + 'AuPR0AN6KWkK99Is3Et3ces8etXOBV+6E1xILDI7GVKriFAwHvDodR//4tcq1JK/gdk8PkrjLZG+6OmmM4VpeRam5XymWq22VYC9'
      + '8el+LtJyPtL4NBkJ3cfUxiwcUgsOxkcUmjwaUfHlCCyCCSuSsyRZQxUeER4fucB8DRweDQkc2gSMZEgxmm+gRRwTs3uoT2FemYV5'
      + 'JZ95fHoxpNDh8XEBahhNGA80ksu/cmdIx4MkwjxMzijUdjahk7yU6SEGVKEhsrnJ4++B+TweUGsNavbFOw3advK7sCnAjoaZoJEp'
      + 'wKuzAK/mA+/7MkSYfPmcq/mcNZvHJxTGpxq1AJ/1bNE2LLFGxTsVxqcY8JQRXNEjS49rxlMQy6VZGLFXHiRuwDo69hwsHg/0/ApX'
      + 'ygfdwyxlhMdPKVAr7GNEDxrjU/ikk5yDweNXMF/C36cq7Odiys/rWb53ePQGFwJWrpEu18I0/PJM+OV8/F3C4+8oThSN3Hz28v9j'
      + 'L2RlpiMgWJoAVx6+zRWlaaCVmUAr+aDbhMcvCLDknNoF+EZzvHzaSj5tXSPAsgMFrs2fIAiplbE2b1Rk3BdBT4ZAxXq9DKdz8S4E'
      + 'nyRn6B0hR/Rs25godtinttgLUNw0X8zP5Iv5W3ZvcchhPBoRcG47e2TGt2xiYt81kr+oBRVRTQnI0/5u8p6KklqQvGrPCXrg8/gH'
      + 'Iir0CYV0CFGkoAi1vQM8tJxR6JpNOFjCDXKEOyKWP+zKpnljprMY9srzxrXaIiP8QhflBdXne2bhlhzh8TNRizG3D69GlV6Sx7JC'
      + 'WqAxzrgk1kX6n+i4yYpESoYeODz+mdwU00uGunQGneaMmc5o2AsZJq8Cmzwaebgwz1k+e2q3NOlEKR9TXZPlWARxPJAbhIE13SE8'
      + 'fhaCmyWIyD3YJqweNkEX9oc2FkCsH8/T/HwSYliwFjwJxSkBy8Vxvg+yG152NXJN3zJrpiNvTZct8M0WumANby7y1nGzZ1uzzF3N'
      + 'twgNwDFbrKqUVPSUL/0oG8xrZ49NjzHPzVq2qRmmL65xLc9j6aO48eDAeyYL2+D5xKRMY+IS7WjUCHStbWZyLu/OG/8BUEsDBBQA'
      + 'AAAAAIBSmV3RvllPKAEAACgBAAALAAAAX3JlbHMvLnJlbHPvu788P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJ1dGYtOCI/'
      + 'PjxSZWxhdGlvbnNoaXBzIHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvcGFja2FnZS8yMDA2L3JlbGF0'
      + 'aW9uc2hpcHMiPjxSZWxhdGlvbnNoaXAgVHlwZT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3Vt'
      + 'ZW50LzIwMDYvcmVsYXRpb25zaGlwcy9vZmZpY2VEb2N1bWVudCIgVGFyZ2V0PSIveGwvd29ya2Jvb2sueG1sIiBJZD0iUjMwOTQ2'
      + 'N2I5YjNiNDQzOGIiIC8+PC9SZWxhdGlvbnNoaXBzPlBLAwQUAAAACACAUpldl4TjTCIBAACRAwAAGgAAAHhsL19yZWxzL3dvcmti'
      + 'b29rLnhtbC5yZWxzzdM9TsMwHAXwq0TeiZ3YsQNq2oWFtfQCjvN3EtUfke1CejYGjsQVEBShBDGwVGLx8Cw9/fwkv728bnazNdkT'
      + 'hDh616AiJygDp3w3ur5Bp6RvarTbbvZgZBq9i8M4xWy2xsUGDSlNdxhHNYCVMfcTuNka7YOVKeY+9HiS6ih7wCUhHIdlB1p3Zofz'
      + 'BH9p9FqPCu69Ollw6ZdiHNPZQETZQYYeUoPwbL6yfLYGZQ9dg/aaKFHzWrWal6yiEmX4aqA0gIW15zO6nMVCxVsiVFfxilLCuBTX'
      + 'VMVBBugeUxhd/3Ot5dWCRwpOb0GQ24IxVpdX5T37cIwDQFrTvuOPBwCk5XqkoGWpW95VQjFOyT/glQseVYTXQnStrjgr2st6ePWx'
      + 'tu9QSwMEFAAAAAgAgFKZXaE7z04bAQAA3AMAABMAAABbQ29udGVudF9UeXBlc10ueG1stZNBTsMwEEWvEnmLYrddIISSdgFsAQku'
      + 'YDmTxKo9tjyTkp6NBUfiCqguqgAhRVXbjWczfu//xXy+f1Sr0btiA4lswFrM5UwUgCY0FrtaDNyWN2K1rF63EagYvUOqRc8cb5Ui'
      + '04PXJEMEHL1rQ/KaSYbUqajNWnegFrPZtTIBGZBL3jHEsrqHVg+Oi4eRAffa0TtR3O33dqpa6BidNZptQLXB5o+kDG1rDTTBDB6Q'
      + 'JcUEuqEegL2TeUqvLV5lsPrXmcDRcdLvVjKByzvU20gHxdMGUrINFM868aP2UAs1OkW8dUDyzA0zdErNPXjYv/OTA2TMZNleJ2he'
      + 'OFnszt75J3sqyFtI6/yRVB6n9/8d5sA/Nsji4kFUvtXlF1BLAQIUAxQAAAAIAIBSmV2Tv/cLWAEAAIsCAAAPAAAAAAAAAAAAAACk'
      + 'gQAAAAB4bC93b3JrYm9vay54bWxQSwECFAMUAAAACACAUpldeGp1pNUCAADSHwAADQAAAAAAAAAAAAAApIGFAQAAeGwvc3R5bGVz'
      + 'LnhtbFBLAQIUAxQAAAAIAIBSmV3kJyftDQMAAOINAAATAAAAAAAAAAAAAACkgYUEAAB4bC90aGVtZS90aGVtZTEueG1sUEsBAhQD'
      + 'FAAAAAgAgFKZXQ0euehlAAAAcwAAABQAAAAAAAAAAAAAAKSBwwcAAHhsL3NoYXJlZFN0cmluZ3MueG1sUEsBAhQDFAAAAAgAgFKZ'
      + 'XS7UsXUKMAAAGusBABgAAAAAAAAAAAAAAKSBWggAAHhsL3dvcmtzaGVldHMvc2hlZXQxLnhtbFBLAQIUAxQAAAAIAIBSmV06Sxlw'
      + 'kQUAAG8PAAAYAAAAAAAAAAAAAACkgZo4AAB4bC93b3Jrc2hlZXRzL3NoZWV0Mi54bWxQSwECFAMUAAAAAACAUpld0b5ZTygBAAAo'
      + 'AQAACwAAAAAAAAAAAAAApIFhPgAAX3JlbHMvLnJlbHNQSwECFAMUAAAACACAUpldl4TjTCIBAACRAwAAGgAAAAAAAAAAAAAApIGy'
      + 'PwAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHNQSwECFAMUAAAACACAUpldoTvPThsBAADcAwAAEwAAAAAAAAAAAAAApIEMQQAA'
      + 'W0NvbnRlbnRfVHlwZXNdLnhtbFBLBQYAAAAACQAJAEkCAABYQgAAAAA=';
    function downloadStudentSampleCSV() {
      if(!guard('admin'))return;
      let url,anchor;
      try {
        const raw=atob(STUDENT_SAMPLE_XLSX_BASE64);
        const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
        if(bytes.length!==17591||bytes[0]!==0x50||bytes[1]!==0x4b||bytes[2]!==0x03||bytes[3]!==0x04)throw Error('File mẫu Excel không hợp lệ.');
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
      const r=appData.students.map(s=>[s.studentCode,s.name,s.dob||s.birthYear,s.cccd,s.address,s.phone,s.personalPhone,s.clb,s.belt,s.examBatch,s.beltDate,statusOn(s),money(s.baseFee,300000),money(s.discount),s.gender,s.zaloPhone,(s.statusHistory||[]).filter(e=>e.date>dateVN()).map(e=>e.date+" "+e.status).join("; ")]);
      downloadExcelTable('danh-sach-mon-sinh-'+getCurrentMonth()+'.xlsx',[[...STUDENT_HEADERS,'Lịch thay đổi sắp tới'],...r],{sheetName:'Môn sinh',widths:[15,30,16,20,38,20,20,36,18,22,16,18,17,17,14,26,38],dateCols:[2,10],moneyCols:[12,13],textCols:[0,3,5,6,15],freezeCols:2});
    }

    function configureStudentExcelUI(){
      const setLabel=(el,label)=>{if(!el)return;const text=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(text)text.textContent=' '+label+' ';};
      const sampleButton=document.querySelector('button[onclick="downloadStudentSampleCSV()"]');
      setLabel(sampleButton,'File mẫu Excel');
      const exportLabels={exportStudentsCSV:'Xuất Excel',exportAttendanceCSV:'Xuất điểm danh Excel',exportTuitionCSV:'Xuất Excel học phí',exportLedgerCSV:'Xuất Excel sổ quỹ',exportAuditCSV:'Xuất nhật ký Excel'};
      for(const [fn,label] of Object.entries(exportLabels))setLabel(document.querySelector('button[onclick="'+fn+'()"]'),label);
      const upload=document.querySelector('input[onchange="importStudentsCSV(event)"]');
      if(upload){upload.accept='.xlsx,.csv';setLabel(upload.parentElement,'Nhập Excel / CSV');}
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
      const gender=document.getElementById('stuGender');if(gender&&!Array.from(gender.options).some(o=>o.value===''))gender.add(new Option('Chưa xác định',''),0);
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
      document.getElementById('stuName').value = s?.name || '';
      document.getElementById('stuDob').value = s?.dob || '';
      document.getElementById('stuBirthYear').value = s?.birthYear || '';
      document.getElementById('stuGender').value = s ? (s.gender || '') : 'Nam';
      document.getElementById('stuPhone').value = s?.phone || '';
      document.getElementById('stuPersonalPhone').value = s?.personalPhone || '';
      document.getElementById('stuCccd').value = s?.cccd || '';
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
        gender: document.getElementById('stuGender').value,
        phone: document.getElementById('stuPhone').value.trim(),
        personalPhone: document.getElementById('stuPersonalPhone').value.trim(),
        cccd: document.getElementById('stuCccd').value.trim(),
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
      const hasAttendance=Object.values(appData.attendance||{}).some(rows=>Object.values(rows[stuId]||{}).some(Boolean));
      const hasTuition=Object.values(appData.tuition||{}).some(rows=>Object.hasOwn(rows,stuId));
      if(hasAttendance||hasTuition||st.statusHistory?.length)return showToast('Không thể xóa môn sinh đã có lịch sử trạng thái, điểm danh hoặc học phí. Hãy chuyển sang Nghỉ học.','warning');
      if(!confirm('XÓA VĨNH VIỄN môn sinh '+st.name+' ('+st.studentCode+')? Hồ sơ sẽ bị xóa khỏi danh sách và tài khoản môn sinh liên quan sẽ bị khóa. Thao tác này không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      try{
        acceptSnapshot(await api('student_delete',{studentId:stuId,revision}));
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

    function configureExcusedAttendanceUI(){
      const label=document.getElementById('attMonthLabel');
      const info=label?.parentElement?.parentElement?.querySelector('p');
      if(info)info.innerHTML='Chạm từng ô: <strong>C</strong> Có mặt · <strong>V</strong> Vắng · <strong>T</strong> Đi trễ · <strong class="text-blue-600">P</strong> Nghỉ có phép · <strong>L</strong> Lễ/Tết. P, L không tính vào tỷ lệ vắng. N là tạm nghỉ hoặc nghỉ học.';
    }
    function renderAttendanceTable() {
      configureExcusedAttendanceUI();
      populateAttendanceClubFilter();
      const m = getCurrentMonth();
      document.getElementById('attMonthLabel').textContent = formatMonthDisplay(m);
      const sessions = getScheduleDatesForMonth(m, attendanceSchedule);
      const filteredStudents = getFilteredAttendanceStudents();
      const day=document.getElementById('attDaySelect');const prev=day.value;day.innerHTML='<option value="">Chọn buổi</option>'+sessions.filter(x=>x.key<=dateVN()).map(x=>`<option value="${x.key}">${x.dayLabel} ${x.dateLabel}</option>`).join('');day.value=sessions.some(x=>x.key===prev&&x.key<=dateVN())?prev:'';

      document.getElementById('attendanceHeadRow').innerHTML =
        `<th class="px-3 py-3 min-w-[160px] sticky left-0 bg-vvnBlue z-10">Môn sinh</th>` +
        sessions.map(s => `<th class="px-2 py-2 text-center whitespace-nowrap leading-tight min-w-[46px]"><div class="text-vvnYellow text-[11px] font-extrabold">${s.dayLabel}</div><div class="text-[10px] font-semibold text-blue-100">${s.dateLabel}</div></th>`).join('') +
        `<th class="px-3 py-3 text-center whitespace-nowrap">% Vắng</th>`;

      document.getElementById('attendanceTableBody').innerHTML = filteredStudents.map(s => {
        const rec = appData.attendance[m]?.[s.id] || {};
        let absent = 0, validTotal = 0;
        const cells = sessions.map(sess => {
          const val = rec[sess.key] || '';
          const off=statusOn(s,sess.key)!=='Đang học';
          if (['C','V','T'].includes(val)) validTotal++;
          if (val === 'V') absent++;
          const cls = val === 'C' ? 'bg-emerald-500 text-white' : val === 'V' ? 'bg-rose-500 text-white' : val === 'T' ? 'bg-amber-400 text-vvnBlue' : val === 'P' ? 'bg-blue-500 text-white' : val === 'L' ? 'bg-purple-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400';
          return `<td class="p-1 text-center"><button type="button" onclick="cycleAttendance('${s.id}', '${sess.key}')" aria-label="${esc(s.name)} - ${sess.dateLabel}: ${val==='P'?'Nghỉ có phép':val||'Chưa điểm danh'}" ${sess.key>dateVN()||off?'disabled':''} title="${sess.dayLabel} ${sess.dateLabel}${off?' · '+esc(statusOn(s,sess.key)):val==='P'?' · Nghỉ có phép':sess.key>dateVN()?' · Chưa đến ngày học':''}" class="w-8 h-8 rounded-lg font-extrabold ${cls}">${val || (off?'N':'-')}</button></td>`;
        }).join('');
        const rate = validTotal > 0 ? Math.round((absent / validTotal) * 100) : 0;
        return `<tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30">
          <td class="px-3 py-2 font-bold sticky left-0 bg-white dark:bg-slate-800 z-10">${esc(s.name)}<div class="text-[10px] font-normal text-slate-500">${esc(s.clb)}</div></td>
          ${cells}
          <td class="px-3 py-2 text-center font-extrabold ${rate >= 50 ? 'text-rose-600' : 'text-emerald-600'}">${rate}%</td>
        </tr>`;
      }).join('') || `<tr><td colspan="${sessions.length + 2}" class="p-6 text-center text-slate-500">Không có môn sinh nào trong CLB đã chọn.</td></tr>`;
    }

    async function cycleAttendance(stuId, dateKey) {
      if(!canAttend(appData.students.find(s=>s.id===stuId),dateKey) || dateKey>dateVN() || !getScheduleDatesForMonth(getCurrentMonth(),attendanceSchedule).some(x=>x.key===dateKey))return;
      const m = getCurrentMonth();
      appData.attendance[m] = appData.attendance[m] || {};
      appData.attendance[m][stuId] = appData.attendance[m][stuId] || {};
      const order = ['', 'C', 'V', 'T', 'P', 'L'];
      const cur = appData.attendance[m][stuId][dateKey] || '';
      appData.attendance[m][stuId][dateKey] = order[(order.indexOf(cur) + 1) % order.length];
      if(!await saveAppData())return;
      renderAttendanceTable();
    }

    async function markAllAttendance(val) {
      const m=getCurrentMonth(),date=document.getElementById('attDaySelect').value,students=getFilteredAttendanceStudents().filter(s=>canAttend(s,date));
      if(!date||date>dateVN()||!students.length||!getScheduleDatesForMonth(m,attendanceSchedule).some(x=>x.key===date))return showToast('Chọn một buổi đã đến hạn và CLB phù hợp.','warning');
      if(!confirm('Đánh dấu '+val+' cho '+students.length+' môn sinh trong buổi '+date+'?'))return;
      appData.attendance[m] ||= {};
      students.forEach(s=>{appData.attendance[m][s.id] ||= {};appData.attendance[m][s.id][date]=val;});
      if(!await saveAppData())return;renderAttendanceTable();showToast('Đã cập nhật buổi '+date);
    }

    // ==========================================
    // TUITION & RECEIPT
    // ==========================================
    function exportAttendanceCSV(){
      if(!allowed('admin')&&!allowed('coach'))return;
      const m=getCurrentMonth(),days=getScheduleDatesForMonth(m,attendanceSchedule);
      const rows=getFilteredAttendanceStudents().map(st=>{const rec=appData.attendance[m]?.[st.id]||{};return [st.studentCode,st.name,st.clb,...days.map(x=>rec[x.key]||(statusOn(st,x.key)!=='Đang học'?'Nghỉ':'')),days.filter(x=>rec[x.key]==='P').length,getStudentAbsenceRate(st.id,m)];});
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
      let absent = 0, validTotal = 0;
      Object.entries(rec).forEach(([date,val]) => {
        if(date>dateVN()||!date.startsWith(monthStr))return;
        if (['C','V','T'].includes(val)) validTotal++;
        if (val === 'V') absent++;
      });
      return validTotal > 0 ? Math.round((absent / validTotal) * 100) : 0;
    }

    async function updateStudentFeeField(stuId, field, value) {
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);if(f.rec.paid){showToast('Học phí đã thu. Hủy xác nhận trước khi điều chỉnh.','warning');renderTuitionTable();return;}
      const num=money(value);const baseFee=field==='baseFee'?num:f.baseFee;const discount=field==='discount'?num:f.discount;
      if(discount>baseFee){showToast('Miễn giảm không được vượt học phí gốc.','error');renderTuitionTable();return;}
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={...f.rec,paid:false,baseFee,discount,amount:baseFee-discount};
      if(!await saveAppData())return;renderTuitionTable();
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
      appData.students.forEach(s => {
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

      const scopedStudents = appData.students.filter(s => clbFilter === 'all' || (s.clb || '').trim() === clbFilter);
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
          </td>
          <td class="px-4 py-3 text-center">
            <button type="button" onclick="openReceiptModal('${s.id}')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-vvnBlue hover:text-vvnYellow dark:bg-slate-700 text-xs font-bold transition">
              <i data-lucide="receipt" class="w-3.5 h-3.5"></i> Phiếu thu
            </button>
          </td>
        </tr>`).join('') || '<tr><td colspan="8" class="p-8 text-center text-slate-500">Không có dữ liệu phù hợp.</td></tr>';

      if (window.lucide) lucide.createIcons();
    }

    function exportTuitionCSV() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>clb==='all'||s.clb===clb).map(s=>{const f=feeInfo(s,m);return [s.studentCode,s.name,s.clb,s.belt,f.baseFee,f.discount,f.mustPay,f.absRate,f.isExempt?'Miễn thu':f.rec.paid?'Đã thu':'Chưa thu',f.rec.paidAt||''];});
      downloadExcelTable('hoc-phi-'+m+'.xlsx',[['Mã số','Họ tên','Đơn vị','Cấp đai','Học phí gốc','Miễn giảm','Số tiền','Tỷ lệ vắng (%)','Trạng thái','Ngày thu'],...rows],{sheetName:'Học phí',widths:[15,30,35,18,18,18,18,17,18,24],textCols:[0],moneyCols:[4,5,6],percentCols:[7],dateCols:[9],freezeCols:2});
    }

    function exportLedgerCSV() {
      if(!guard('admin'))return;
      const rows=appData.ledger.filter(x=>x.date.startsWith(getCurrentMonth())).map(l=>[l.date,l.category,l.note,l.qty,l.price,l.amount]);
      downloadExcelTable('so-quy-'+getCurrentMonth()+'.xlsx',[['Ngày','Nhóm','Nội dung','SL','Đơn giá','Thành tiền'],...rows],{sheetName:'Sổ quỹ',widths:[16,24,45,12,18,20],dateCols:[0],moneyCols:[3,4,5]});
    }

    function notifyUnpaidViaZalo() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>{const f=feeInfo(s,m);return (clb==='all'||s.clb===clb)&&!f.rec.paid&&!f.isExempt;});
      if(!rows.length)return showToast('Không có khoản học phí chưa thu.');copyText(['NHẮC HỌC PHÍ THÁNG '+formatMonthDisplay(m),...rows.map(s=>s.name+' ('+s.studentCode+'): '+formatVND(feeInfo(s,m).mustPay))].join('\n'),'danh sách nhắc học phí');
    }

    async function togglePaid(stuId) {
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);if(f.isExempt)return;
      if(!confirm(f.rec.paid?'Hủy xác nhận khoản thu này?':'Xác nhận đã nhận '+formatVND(f.mustPay)+' từ '+s.name+'?'))return;
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={paid:!f.rec.paid,paidAt:f.rec.paid?'':new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),amount:f.mustPay,baseFee:f.baseFee,discount:f.discount};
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
        tInfo.paidAt ? `Ngày giờ thu: ${tInfo.paidAt}` : ''
      ].filter(Boolean).join('\n');
    }

    function openReceiptModal(stuId) {
      if(!guard('admin'))return;
      const s = appData.students.find(x => x.id === stuId);
      if (!s) return;
      const m = getCurrentMonth();
      const f=feeInfo(s,m);const tInfo={...f.rec,amount:f.mustPay,exempt:f.isExempt};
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
    function onLedgerCategoryChange() {
      const cat = document.getElementById('ledgerCategory').value;
      const qty = document.getElementById('ledgerQty');
      qty.disabled = !(cat === 'gear_sale' || cat === 'gear_buy');
      if (qty.disabled) qty.value = 1;
    }

    async function addLedgerEntry(e) {
      if(!guard('admin'))return;
      e.preventDefault();
      const category = document.getElementById('ledgerCategory').value;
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
        other_out: ['Chi khác (-)', 'text-rose-600']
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
          <td class="px-3 py-2.5 text-center"><button onclick="deleteLedger('${item.id}')" class="text-rose-600 font-bold hover:underline">Xóa</button></td>
        </tr>`;
      }).join('');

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
        if(!confirm('Khôi phục hồ sơ, điểm danh, học phí và sổ quỹ trên máy chủ? Tài khoản và mật khẩu cũ không được nhập.'))return;
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=data;
        appData={...emptyData(),...records,students:records.students.map(({password,pass,...st})=>st)};
        if(await saveAppData()){refreshVisible();showToast('Đã khôi phục dữ liệu từ sao lưu lên máy chủ.');}
      }catch(e){showToast(e.message,'error');}finally{e.target.value='';}
    }
    async function exportAuditCSV(){
      if(!guard('admin'))return;
      try{const {rows}=await api('audit');downloadExcelTable('nhat-ky-'+dateVN()+'.xlsx',[['Thời gian','Tài khoản','Thao tác','Phiên bản'],...rows.map(x=>[x.created_at,x.display_name,x.event,x.revision])],{sheetName:'Nhật ký',widths:[30,30,46,16],centerCols:[3]});}catch(e){showToast(e.message,'error');}
    }

    function nextCode(){let i=1;const codes=new Set(appData.students.map(s=>normalizeVN(s.studentCode)));while(codes.has(normalizeVN('VVN-'+String(i).padStart(3,'0'))))i++;return 'VVN-'+String(i).padStart(3,'0');}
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
      configureTheoryUI();
      document.getElementById('globalMonthPicker').value=currentMonthVN();
      document.getElementById('stuDob').max=dateVN();document.getElementById('stuBeltDate').max=dateVN();
      renderLogos();switchLoginTab(readRememberedLogin()?.role||'admin');
      try{
        const result=await api('me');showSession(result);
      }catch(e){
        if(e.status!==401){const el=document.getElementById('loginError');el.textContent=e.message;el.classList.remove('hidden');}
        try{const status=await api('status');if(!status.configured&&status.setupEnabled)document.getElementById('setupPanel').classList.remove('hidden');}catch{}
      }
      if(window.lucide)lucide.createIcons();
      document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.getElementById('theoryUploadDialog')?.open||document.getElementById('theoryEditDialog')?.open)return;closeStudentModal();if(!currentSession?.mustChange)closeChangeStudentPwdModal();closeReceiptModal();closeStaffReset();}});
      // Text-only labels for controls missing a connected label.
      document.querySelectorAll('input:not([aria-label]),select:not([aria-label])').forEach(el=>{if(!el.id||el.type==='hidden')return;const label=el.parentElement.querySelector('label');if(label&&!label.htmlFor)label.htmlFor=el.id;else if(!label)el.setAttribute('aria-label',el.placeholder||el.id);});
    });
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
    const DEFAULT_DATA={logo:'',logoScale:100,bankInfo:{bankName:'',accountNo:'',accountHolder:'',qrImage:'',qrScale:100,qrFit:'contain',showQr:false},adminAccounts:[],coachAccounts:[],studentAccounts:[],parentAccounts:[],students:[],attendance:{},tuition:{},ledger:[]};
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
      for(let i=1;i<=n;i++)if(statusOn(st,m+'-'+String(i).padStart(2,'0'))==='Đang học')return true;
      return false;
    }
    function attendanceClubAllowed(st){return !!st&&(allowed('admin')||(allowed('coach')&&currentSession.clubs?.includes(st.clb)));}
    function canAttend(st,day=dateVN()){return attendanceClubAllowed(st)&&statusOn(st,day)==='Đang học';}
    function attendanceMonthStudent(st,m){return attendanceClubAllowed(st)&&(activeInMonth(st,m)||!!Object.keys(appData.attendance[m]?.[st.id]||{}).length);}
    function statusColor(st){const status=statusOn(st);return status==='Đang học'?'bg-emerald-100 text-emerald-700':status==='Tạm nghỉ'?'bg-amber-100 text-amber-800':'bg-rose-100 text-rose-700';}
    function statusNote(st){
      const event=(st.statusHistory||[]).find(e=>e.date>dateVN());
      return event?'<span class="block text-[10px] text-slate-500 mt-1">'+esc(event.status)+' từ '+esc(event.date.split('-').reverse().join('/'))+'</span>':'';
    }
    function feeInfo(st,m) {
      const rec=appData.tuition[m]?.[st.id] || {};
      const baseFee=money(rec.baseFee, money(st.baseFee,300000)), discount=Math.min(baseFee,money(rec.discount,money(st.discount)));
      const absRate=getStudentAbsenceRate(st.id,m);
      const isExempt=!rec.paid && (!activeInMonth(st,m)||absRate>=80||baseFee-discount===0);
      return {rec,baseFee,discount,absRate,isExempt,mustPay:isExempt?0:money(rec.paid?rec.amount:null,baseFee-discount)};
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
    function makeTableXlsx(rows,{sheetName='Dữ liệu',widths=[],dateCols=[],moneyCols=[],percentCols=[],centerCols=[],textCols=[],freezeCols=0}={}){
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
          if(value===undefined||value===null||value==='')return '';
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
      return xlsxZip({
        '[Content_Types].xml':decl+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
        '_rels/.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml':decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><workbookPr date1904="0"/><bookViews><workbookView/></bookViews><sheets><sheet name="'+xlsxText(safeName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels':decl+'<Relationships xmlns="'+pack+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
        'xl/styles.xml':styles,'xl/worksheets/sheet1.xml':sheet
      });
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
      const res=await fetch('/api/vovinam',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),cache:'no-store'});
      const body=await res.json().catch(()=>({error:'API không phản hồi đúng. Kiểm tra triển khai máy chủ Vercel.'}));
      if(!res.ok){const e=new Error((body.error||'Không thực hiện được.').replace(/học sinh/gi,m=>m[0]===m[0].toUpperCase()?'Môn sinh':'môn sinh'));e.status=res.status;throw e;}return body;
    }
    function acceptSnapshot(result){
      currentSession=result.session;
      revision=result.revision;appData={...emptyData(),...(result.data||{})};lastConfirmed=structuredClone(appData);
      document.getElementById('saveState').textContent='Đã đồng bộ';
    }
    function setBusy(on){
      busy=on;['mainApp','studentModal','receiptModal'].forEach(id=>{document.getElementById(id).inert=on;});
      document.getElementById('saveState').textContent=on?'Đang xử lý…':'Đã đồng bộ';
    }
    function refreshVisible(){
      if(!currentSession)return;
      if(isFamilyPortal()){renderStudentPortalCard();return;}
      const active=document.querySelector('.nav-tab-btn[aria-current="page"]')?.dataset.tab|| (currentSession.role==='coach'?'attendance':'dashboard');switchMainTab(active);
    }
    async function refreshData(){
      if(busy)return;setBusy(true);
      try{acceptSnapshot(await api('me'));refreshVisible();showToast('Đã tải dữ liệu mới nhất.');}catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}
      finally{setBusy(false);}
    }
    function lockPasswordScreen(){
      document.getElementById('loginScreen').classList.add('hidden');document.getElementById('mainApp').classList.add('hidden');
      openChangeStudentPwdModal();document.getElementById('studentPwdError').textContent='Bạn cần đặt mật khẩu mới trước khi sử dụng.';document.getElementById('studentPwdError').classList.remove('hidden');
    }
    function showSession(result){acceptSnapshot(result);renderLogos();if(currentSession.mustChange)lockPasswordScreen();else enterApp();}
    function clearLocalSession(){
      document.getElementById('leaveDialog')?.close();
      theoryRequest++;theoryAdminFiles=[];document.getElementById('theoryUploadForm')?.reset();syncTheoryFileSelection();for(const id of ['theoryAdminList','theorySpace','theoryUploadProgress','theoryBeltOptions']){const el=document.getElementById(id);if(el)el.textContent='';}
      logoReadVersion++;currentSession=null;appData=emptyData();lastConfirmed=emptyData();revision=0;portalChildId='';parentEditingPhone='';candidatePhone='';
      selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();
      currentReceiptCtx=null;
      ['studentsTableBody','studentsGridWrap','attendanceTableBody','attendanceHeadRow','tuitionTableBody','ledgerTableBody','kpiCards','dashboardClubs','tuitionKpiCards','clbProgressWrap','gearProfitCards','studentPortalCard','receiptContent','coachListWrap','adminListWrap','parentListWrap','parentCandidates','parentChildPicker'].forEach(id=>{const el=document.getElementById(id);if(el)el.replaceChildren();});
      document.querySelectorAll('#studentModal input,#tab-settings input:not([type=file]),#tab-tuition input[type=text]').forEach(el=>{if(['text','password','email','tel','date','hidden'].includes(el.type))el.value='';});
      resetParentForm();
      if(beltChartInstance){beltChartInstance.destroy();beltChartInstance=null;}if(clbChartInstance){clbChartInstance.destroy();clbChartInstance=null;}
      renderLogos();
      ['mainApp','studentModal','receiptModal','studentPwdModal','staffResetModal'].forEach(id=>document.getElementById(id).classList.add('hidden'));
      document.getElementById('loginScreen').classList.remove('hidden');switchLoginTab(readRememberedLogin()?.role||loginMode);['loginPassInput','stuPasswordInput','adminPassInput','coachPassInput','staffResetPwd','oldStuPwd','newStuPwd','confirmStuPwd'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    }

    async function saveAppData() {
      if(!currentSession||busy)return false;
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
      if (window.lucide) lucide.createIcons();
    }

    async function logout() {
      if(busy)return;
      try{await api('logout');clearLocalSession();}catch(err){showToast('Chưa thể đăng xuất khỏi máy chủ. '+err.message,'error');}
    }

    // Private study material library. The server checks current belt at every download.
    const THEORY_CHUNK_SIZE=1048576,THEORY_MAX_SIZE=10*THEORY_CHUNK_SIZE;
    let theoryAdminFiles=[],theoryRequest=0,theoryUploadTask=null;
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
              <div><label for="theoryBelt" class="block text-sm font-bold mb-1">Cấp đai áp dụng</label><input id="theoryBelt" required maxlength="80" list="theoryBeltOptions" placeholder="Chọn hoặc nhập cấp đai" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"><datalist id="theoryBeltOptions"></datalist></div>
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
      configureTheoryUploadDialog();syncTheoryFileSelection();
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
    function updateTheoryOptions(){
      const belts=new Map();
      for(const value of [...appData.students.map(s=>s.belt),...theoryAdminFiles.map(f=>f.belt)])if(value&&!belts.has(theoryUIKey(value)))belts.set(theoryUIKey(value),value);
      const values=[...belts.entries()].sort((a,b)=>a[1].localeCompare(b[1],'vi'));
      const data=document.getElementById('theoryBeltOptions'),sel=document.getElementById('theoryFilterBelt');
      if(data)data.innerHTML=values.map(([,value])=>'<option value="'+esc(value)+'"></option>').join('');
      if(sel){const prev=sel.value;sel.innerHTML='<option value="">Tất cả cấp đai</option>'+values.map(([key,value])=>'<option value="'+esc(key)+'">'+esc(value)+'</option>').join('');if(values.some(([key])=>key===prev))sel.value=prev;}
    }
    function theoryRow(file,isAdmin){
      return '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap gap-3 items-center justify-between"><div class="min-w-0 flex-1 break-words"><p class="font-bold text-sm">'+esc(file.title)+'</p><p class="text-xs text-slate-500 mt-1">'+esc(file.belt)+' · '+esc(file.fileType.toUpperCase())+' · '+theorySize(file.size)+'</p><p class="text-xs text-slate-500 break-all">'+esc(file.filename)+'</p></div><div class="flex flex-wrap gap-2"><button type="button" data-theory-action="download" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-blue-50 text-blue-700 px-3 py-2 font-bold text-xs">Tải xuống</button>'+(isAdmin?'<button type="button" data-theory-action="edit" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-slate-100 dark:bg-slate-700 px-3 py-2 font-bold text-xs">Sửa</button><button type="button" data-theory-action="delete" data-theory-id="'+esc(file.id)+'" class="rounded-lg bg-rose-50 text-rose-700 px-3 py-2 font-bold text-xs">Xóa tệp</button>':'')+'</div></div>';
    }
    function renderTheoryAdminList(){
      if(!allowed('admin'))return;
      const list=document.getElementById('theoryAdminList'),key=document.getElementById('theoryFilterBelt')?.value||'';
      if(!list)return;
      const files=theoryAdminFiles.filter(f=>!key||theoryUIKey(f.belt)===key);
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
      const title=document.getElementById('theoryTitle').value.trim(),belt=document.getElementById('theoryBelt').value.trim();
      if(!file||!title||!belt)return showToast('Nhập tên, cấp đai và chọn tài liệu.','warning');
      if(!/\.(pdf|docx|pptx|xlsx)$/i.test(file.name)||file.size<1||file.size>THEORY_MAX_SIZE)return showToast('Chỉ nhận PDF, DOCX, PPTX, XLSX tối đa 10 MB/tệp.','error');
      if(!confirm('Đăng tài liệu cho tất cả môn sinh cấp đai “'+belt+'” và phụ huynh đã liên kết?'))return;
      let fileId='',published=false,beginAttempted=false;
      const task={session:currentSession.id,phase:'upload',cancelRequested:false};theoryUploadTask=task;
      const dialog=document.getElementById('theoryUploadDialog'),cancelButton=document.getElementById('theoryCancelUpload');
      setBusy(true);syncTheoryFileSelection();
      try{
        document.getElementById('theoryUploadDialogFile').textContent=file.name;
        cancelButton.disabled=false;theoryUploadStatus('Đang chuẩn bị tải lên…',0);dialog.showModal();
        checkTheoryUpload(task);beginAttempted=true;
        const start=await api('theory_begin',{title,belt,filename:file.name,size:file.size});fileId=start.fileId;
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
        await api('theory_finish',{fileId});published=true;form.reset();syncTheoryFileSelection();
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
    async function editTheoryFile(file){
      if(!guard('admin')||busy)return;
      const title=prompt('Tên tài liệu:',file.title);if(title===null)return;
      const belt=prompt('Cấp đai áp dụng (khớp với hồ sơ môn sinh):',file.belt);if(belt===null)return;
      if(!title.trim()||!belt.trim())return showToast('Tên và cấp đai không được để trống.','warning');
      if(theoryUIKey(belt)!==theoryUIKey(file.belt)&&!confirm('Đổi cấp đai sẽ thay đổi nhóm môn sinh có quyền tải. Tiếp tục?'))return;
      setBusy(true);try{await api('theory_edit',{fileId:file.id,title,belt});showToast('Đã cập nhật tài liệu.');await loadTheoryAdmin();}catch(e){showToast(e.message,'error');if(e.status===401)clearLocalSession();}finally{setBusy(false);}
    }

    function switchMainTab(tabId) {
      if(tabId!=='students'){selectedStudentIds.clear();visibleStudentIds=[];updateStudentSelectionUI();}
      if (!currentSession || isFamilyPortal() || (currentSession.role==='coach' && tabId!=='attendance')) return;
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`tab-${tabId}`)?.classList.remove('hidden');
      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        btn.className = active
          ? 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-vvnYellow text-vvnYellow'
          : 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-blue-100 hover:text-white';
      });
      document.querySelectorAll('.nav-tab-btn').forEach(b=>{b.classList.toggle('hidden',currentSession.role==='coach'&&b.dataset.tab!=='attendance');b.setAttribute('aria-current',b.dataset.tab===tabId?'page':'false');});
      document.getElementById('pageTitle').textContent=({dashboard:'Tổng quan',students:'Quản lý môn sinh',attendance:'Điểm danh',tuition:'Học phí & sổ quỹ',settings:'Cấu hình hệ thống',theory:'Tài liệu lý thuyết'})[tabId];
      if (tabId === 'dashboard') renderDashboard();
      if (tabId === 'students') renderStudents();
      if (tabId === 'attendance') renderAttendanceTable();
      if (tabId === 'tuition') { renderTuitionTable(); renderLedger(); }
      if (tabId === 'settings') renderSettings();
      if (tabId === 'theory') loadTheoryAdmin();
      if (window.lucide) lucide.createIcons();
    }

    function onGlobalMonthChange() {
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
      const f=feeInfo(s,m);const tInfo={...f.rec,amount:f.mustPay,exempt:f.isExempt};
      const fee = money(tInfo.amount);
      const b = appData.bankInfo || {};
      const transferNote = studentTransferNote(s,m);
      const showQr = b.showQr !== false && !!safeImage(b.qrImage) && !tInfo.paid && !tInfo.exempt;
      const stats={C:0,V:0,T:0,P:0,L:0}; Object.entries(appData.attendance[m]?.[s.id]||{}).forEach(([day,val])=>{if(day<=dateVN()&&Object.hasOwn(stats,val))stats[val]++;});

      card.innerHTML = `
        <div class="bg-vvnBlue text-white p-5 flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-vvnYellow">${esc(s.name)}</h2>
            <p class="text-xs text-blue-200">${esc(s.studentCode || '')} • ${esc(s.clb)} • ${esc(s.belt)}</p>
            <p class="text-xs text-blue-100 mt-1">${esc(statusOn(s))}${(s.statusHistory||[]).find(e=>e.date>dateVN())?' · '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).status)+' từ '+esc((s.statusHistory||[]).find(e=>e.date>dateVN()).date.split('-').reverse().join('/')):''}</p>
          </div>
          <button type="button" onclick="openChangeStudentPwdModal()" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap">Đổi mật khẩu</button>
        </div>
        <div class="p-5 space-y-4">
          <div class="p-4 rounded-2xl border text-center ${tInfo.paid ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
            <div class="text-xs font-bold uppercase ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">THÁNG ${mDisp}</div>
            <div class="text-xl font-extrabold mt-1 ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">${tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}</div>
            <div class="text-sm font-bold text-slate-700 mt-1">Số tiền: ${formatVND(fee)}</div>
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700"><h3 class="font-bold mb-3">Điểm danh tháng ${mDisp}</h3><div class="grid grid-cols-2 gap-2 text-center"><div class="bg-emerald-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-emerald-600">${stats.C}</strong><p class="text-xs">Có mặt</p></div><div class="bg-rose-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-rose-600">${stats.V}</strong><p class="text-xs">Vắng</p></div><div class="bg-amber-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-amber-600">${stats.T}</strong><p class="text-xs">Đi trễ</p></div><div class="bg-blue-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-blue-600">${stats.P}</strong><p class="text-xs">Nghỉ có phép</p></div></div></div>
          ${!b.accountNo ? '<p class="text-sm text-slate-500">Thông tin thanh toán chưa được cấu hình. Liên hệ quản trị viên để được hướng dẫn thanh toán.</p>' : `<div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2.5 text-sm">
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
      document.getElementById('oldStuPwd').value = '';
      document.getElementById('newStuPwd').value = '';
      document.getElementById('confirmStuPwd').value = '';
      document.getElementById('studentPwdError')?.classList.add('hidden');
      document.getElementById('studentPwdModal')?.classList.remove('hidden');
    }

    function closeChangeStudentPwdModal() { if(currentSession?.mustChange){logout();return;}document.getElementById('studentPwdModal').classList.add('hidden'); }

    async function saveStudentOwnPassword(){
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
      const active = appData.students.filter(s => activeInMonth(s,m));
      let paidCount = 0, paidAmt = 0, dueAmt = 0;
      const beltMap=Object.create(null), clbMap=Object.create(null);
      active.forEach(s=>beltMap[s.belt]=(beltMap[s.belt]||0)+1);
      appData.students.forEach(s=>{
        const f=feeInfo(s,m);clbMap[s.clb] ||= {paid:0,due:0};
        if(f.rec.paid){paidCount++;paidAmt+=f.mustPay;clbMap[s.clb].paid+=f.mustPay;}
        else {dueAmt+=f.mustPay;clbMap[s.clb].due+=f.mustPay;}
      });
      document.getElementById('dashSubtitle').textContent='Tháng '+formatMonthDisplay(m)+' · '+Object.keys(clbMap).length+' CLB / võ đường';
      document.getElementById('dashboardClubs').innerHTML=Object.entries(clbMap).map(([clb,x])=>{const total=x.paid+x.due,pct=total?Math.round(x.paid/total*100):0;return `<div><div class="flex justify-between gap-2 text-sm mb-2"><strong>${esc(clb)}</strong><span class="text-slate-500">${formatVND(x.paid)} / ${formatVND(total)} · ${pct}%</span></div><div class="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${pct}%"></div></div></div>`;}).join('')||'<p class="text-slate-500">Chưa có dữ liệu.</p>';
      document.getElementById('kpiCards').innerHTML = `
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Tổng môn sinh</div><div class="text-2xl font-extrabold text-vvnBlue dark:text-vvnYellow mt-1">${appData.students.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đang học</div><div class="text-2xl font-extrabold text-emerald-600 mt-1">${active.length}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Đã thu (${formatMonthDisplay(m)})</div><div class="text-xl font-extrabold text-vvnBlueLight dark:text-emerald-400 mt-1">${formatVND(paidAmt)}</div></div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Còn thiếu</div><div class="text-xl font-extrabold text-rose-600 mt-1">${formatVND(dueAmt)}</div></div>`;

      if (window.Chart) {
        if (beltChartInstance) beltChartInstance.destroy();
        beltChartInstance = new Chart(document.getElementById('beltChart'), {
          type: 'doughnut',
          data: { labels: Object.keys(beltMap), datasets: [{ data: Object.values(beltMap), backgroundColor: ['#002855', '#0052A3', '#FACC15', '#10B981', '#EF4444'] }] },
          options: { responsive: true, maintainAspectRatio: false }
        });
        if (clbChartInstance) clbChartInstance.destroy();
        clbChartInstance = new Chart(document.getElementById('clbChart'), {
          type: 'bar',
          data: {
            labels: Object.keys(clbMap),
            datasets: [
              { label: 'Đã thu', data: Object.values(clbMap).map(x => x.paid), backgroundColor: '#10B981' },
              { label: 'Còn thiếu', data: Object.values(clbMap).map(x => x.due), backgroundColor: '#EF4444' }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false }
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


    function historyProtectedStudents(){
      const protectedIds=new Set(appData.students.filter(s=>s.statusHistory?.length).map(s=>s.id));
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
      const deleteBtn=document.getElementById('deleteSelectedStudentsBtn');if(deleteBtn){deleteBtn.disabled=!isAdmin||busy||count===0;deleteBtn.textContent='Xóa đã chọn ('+count+')';}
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
      const protectedIds=historyProtectedStudents();
      const eligible=selected.filter(s=>!protectedIds.has(s.id));
      const skipped=selected.length-eligible.length;
      if(!eligible.length)return showToast('Các môn sinh được chọn đều có lịch sử trạng thái, điểm danh hoặc học phí. Hãy chuyển sang Nghỉ học.','warning');
      const names=eligible.slice(0,5).map(s=>s.name+' ('+s.studentCode+')').join('\n');
      const more=eligible.length>5?'\n… và '+(eligible.length-5)+' môn sinh khác.':'';
      const note=skipped?'\n\nGiữ lại '+skipped+' môn sinh đã có lịch sử trạng thái, điểm danh hoặc học phí.':'';
      if(!confirm('XÓA VĨNH VIỄN '+eligible.length+' môn sinh?\n\n'+names+more+note+'\n\nTài khoản liên quan sẽ bị khóa. Không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      updateStudentSelectionUI();
      try{
        const result=await api('students_delete',{studentIds:eligible.map(s=>s.id),revision});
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
      const q = normalizeVN(document.getElementById('searchStudentInput')?.value || '');
      const beltFilter = document.getElementById('stuBeltFilter')?.value || 'all';
      const clbFilter = document.getElementById('stuClbFilter')?.value || 'all';
      const statusFilter = document.getElementById('stuStatusFilter')?.value || 'all';
      const list = appData.students.filter(s => {
        if (beltFilter !== 'all' && (s.belt || '').trim() !== beltFilter) return false;
        if (clbFilter !== 'all' && (s.clb || '').trim() !== clbFilter) return false;
        if (statusFilter !== 'all' && statusOn(s) !== statusFilter) return false;
        if (!q) return true;
        return normalizeVN(`${esc(s.name)} ${esc(s.studentCode)} ${esc(s.phone)} ${esc(s.personalPhone || '')} ${esc(s.cccd || '')} ${esc(s.address || '')} ${esc(s.clb)} ${esc(s.belt)}`).includes(q);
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
          </td>
          <td class="px-4 py-3.5 text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
            <div><span class="text-slate-400">CCCD:</span> ${esc(s.cccd || '---')}</div>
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
              ${allowed('admin') ? `<button type="button" onclick="permanentlyDeleteStudent('${s.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 dark:hover:bg-red-900/70 text-red-700 dark:text-red-300 transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>` : ''}
            </div>
          </td>
        </tr>`;
      }).join('') || `<tr><td colspan="${allowed('admin')?8:7}" class="p-8 text-center text-slate-500">Không tìm thấy môn sinh nào phù hợp.</td></tr>`;

      document.getElementById('studentCount').textContent= list.length+' / '+appData.students.length+' môn sinh';
      document.getElementById('studentsGridWrap').innerHTML=list.map(st=>`<article data-student-selection-row="${esc(st.id)}" class="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3"><div class="flex items-center gap-3">${studentSelectionCheckbox(st)}<span class="avatar">${esc(st.name.slice(0,1))}</span><div><strong>${esc(st.name)}</strong><p class="text-xs text-slate-500">${esc(st.studentCode)} · ${esc(st.belt)}</p></div></div><p class="text-sm">${esc(st.clb)} • ${formatVND(st.baseFee)}</p><div class="flex justify-between items-center"><span class="text-sm text-slate-500">${esc(statusOn(st))}${statusNote(st)}</span><div class="flex items-center gap-2"><button class="px-3 py-2 rounded-lg bg-blue-100 text-blue-800 text-xs font-bold" onclick="openStudentModal('${st.id}')">Chỉnh sửa</button><button type="button" class="p-2 rounded-lg bg-rose-50 text-rose-600" onclick="deleteStudent('${st.id}')" title="Tạm nghỉ / Học lại"><i data-lucide="user-minus" class="w-4 h-4"></i></button>${allowed('admin')?`<button type="button" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 text-red-700 dark:text-red-300" onclick="permanentlyDeleteStudent('${st.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`:''}</div></div></article>`).join('');
      setStudentViewMode(studentViewMode);
      updateStudentSelectionUI();
      if (window.lucide) lucide.createIcons();
    }

    // Read ordinary .xlsx files in the browser, without external CDN scripts.
    // Limit ZIP records and decompressed XML, and never evaluate cell formulas.
    async function readStudentXlsx(file) {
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
      const sheets=all(wb,'sheet'),chosen=sheets.find(s=>normalizeVN(s.getAttribute('name'))==='mon sinh')||sheets[0];
      if(!chosen)invalid();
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

    const STUDENT_HEADERS=['Mã số','Họ tên','Ngày sinh','Số CCCD','Địa chỉ liên hệ','SĐT Phụ huynh','SĐT Cá nhân','Đơn vị','Cấp đai','Khóa thi','Ngày cấp','Trạng thái','Học phí gốc','Miễn giảm','Giới tính','Zalo'];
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
        ['maso','mahs','mamonsinh'],['hoten'],['ngaysinh','namsinh'],['socccd','cccd'],['diachilienhe','diachi'],
        ['sdtphuhuynh','sdt','sdtlienhe'],['sdtcanhan','sdtmonsinh'],['donvi','clb'],['capdai'],['khoathi'],['ngaycap','ngaycapdai'],['trangthai'],['hocphigoc','hocphi'],['miengiam'],['gioitinh'],['zalo','sdtzalo','sdtzalolinkzalo']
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
          const birth=studentImportDate(v(2),true,date1904),beltDate=studentImportDate(v(10),false,date1904);
          const baseFee=fee(v(12),300000,'Học phí gốc'),discount=fee(v(13),0,'Miễn giảm');
          if(discount>baseFee)throw Error('miễn giảm vượt học phí gốc');
          const rawStatus=read(11,30),status=rawStatus?['Đang học','Nghỉ học'].find(s=>normalizeVN(s)===normalizeVN(rawStatus)):'Đang học';
          if(!status)throw Error('trạng thái phải là Đang học hoặc Nghỉ học');
          const phone=read(5,30),personalPhone=read(6,30),zaloPhone=read(15,200);
          const st={id:crypto.randomUUID(),studentCode,name,dob:birth.length===4?'':birth,birthYear:birth.length===4?birth:'',cccd:read(3,30),address:read(4,500),phone,personalPhone,clb:read(7,150)||'Chưa phân CLB',belt:read(8,80)||'Lam đai',examBatch:read(9,120),beltDate,status,baseFee,discount,gender:read(14,30),zaloPhone};
          if(existing.length+added.length>=10000)throw Error('vượt giới hạn 10.000 môn sinh');
          codes.add(key);added.push(st);
        }catch(err){errors.push('Dòng '+rowNo+': '+err.message);}
      }
      return {added,errors};
    }

    // Embed the actual, validated OOXML workbook for reliable downloads.
    // No HTTP request: a Vercel rewrite or missing static file cannot return HTML as .xlsx.
    const STUDENT_SAMPLE_XLSX_BASE64 =
      
      
      'UEsDBBQAAAAIAIBSmV2Tv/cLWAEAAIsCAAAPAAAAeGwvd29ya2Jvb2sueG1stZI9TgMxEIWvYkaRqNj1bmCDojgIQQEFCAE98tqz'
      + 'WQt7HNkO7F04Ag0FFZRI3CM3QQlJFKWioZqZV8z75md00jnLnjBE40lAkXFgSMprQxMBs9QcHMPJeNQNn314rL1/ZJ2zFIedgDal'
      + '6TDPo2rRyZj5KVLnbOODkylmPkzyOA0odWwRk7N5yXmVO2kIFv2WatxkjKRDAVdf78SioRbYUr7UAgpgYWi0gFte9MuyqSt9NFCH'
      + 'VZ/DCib8BcY3jVF47tXMIaVfmoBWJuMptmYageW7OBffb/PPF5owPf94pS2mcsPUV7w6Hgx03RxVh0U9+AemfHtbGhtDqK+lw916'
      + 'Bf3QWXLZTTCUHk4DSmDWK2nv1uwcxvubPe/v9U575cJiq9HSctdISatuAluEK69RgJwlf+3vZW0RmEkYZMLltVb5mZ9RElBwvpHO'
      + '0SYpgGecF+vR1o81/gFQSwMEFAAAAAgAgFKZXXhqdaTVAgAA0h8AAA0AAAB4bC9zdHlsZXMueG1s7ZlLb6MwEMe/CnKvu+WRR6uq'
      + 'tLtNinYvvbSHXh0wBMkPZJws9NOvjE2AtmSTlkjANhcGy/Of32RsY8z1bUawsUU8jRl1gX1uAQNRnwUxjVywEeH3S3B7c51dpSLH'
      + '6HGNkDAygml6lblgLURyZZqpv0YEpucsQTQjOGScQJGeMx6ZacIRDFLpRrDpWNbcJDCmQCrSDfGISA2fbahwwaTWaKjL78AFjmUB'
      + 'Q0kuWIBc8AMYZktPu9nz7NvZmdXe22n2DgKTEDPP87xwMXeA0j1ktCK9AGVT8ce8GFuIXWDbZShIkGr6hfAWidiHxgPaoFK2dHwj'
      + 'YH1QYKXc3uj4DDNu8GjlAk//OoowPXmEd3OwFs79zOk4wqfL1UC0L5y76fIoaW2ocRZjvBtnMzXOYozlNYFCIE69GGND2095glxA'
      + 'Ga0Uded/OkUc5rYzO9ovZTgOFFe0aKmN2fDvSN/zvMvl4nT6y8X93LP362ujqNSK8QDxV2uCapQWRqFQg4DH0VqbgiXKWDEhGFF2'
      + 'EMOIUYh15EqiXaxYi10g1nolbZuGpnb4dOwjAsr+QyTttEDviu1Faw4/5fHZ4EcEFCwZJOm+Au3MYr76CONHGeY53E1auwiWhbVt'
      + 'QbHZoDszxlibSkrfwCTB+U8cR5SgSgiWDXI/JRd77AIfUYF4CZ+FxaXOUrLVsCbWR7mysAPA9sj2oZE9poKensPZy/GwISvEvWKX'
      + 'V/E06eQaX93dFWInZJe7zi/2btn/cJg8oUyJDyeRNePxC6OinspXch9Lzh5zcs6Yk5sMNjl9NHHks/GQ9LpZufWBSI/5nJ7zvV/f'
      + 'SZ+efYdMvUkvngj/H3ttzEyHxj4dMPusJ+8pB3P0fb9sjyWRtopMx1KR6VgqMhtLRWZjqch8LBUZRiKN3ee857v3ec/ffuY94NMH'
      + 'v7Uz3+IM+NVp9K7dkF8PXfAgUXANUwlW7sVt9XX+5i9QSwMEFAAAAAgAgFKZXeQnJ+0NAwAA4g0AABMAAAB4bC90aGVtZS90aGVt'
      + 'ZTEueG1svVfZcpswFP0Vjd4bFpvNE5JJHLt9SJdp8gMyCFAjhEeS4+TvO4hNgEmdxo79YEmce89B93KEL69fcgqeMRekYCG0LkwI'
      + 'MIuKmLA0hDuZfPHh9dUlWsgM5xgwlOMQLjMkv/56hOAlp0wsUAgzKbcLwxBRhnMkLootZi85TQqeIykuCp4aMUd7wtKcGrZpukaO'
      + 'CINt3hXFOWZSlAsR5Q/RAbLyWvxklT/iVSwpB8+IhnBPWFzsH/GLhIAiIZeUh9BUHwiMq0ujjaJyIlgLXKtPE1hHxE+2CuTppo00'
      + 'V7Y/tzoGhaByDFz55bfLqBAoijCr5ehgy3FN327AGqoaHsgeeNZsEKAxzMYMgXtrz/sBClUN5+MbXQerO6cfoFDV0BkF3Jj2bTDr'
      + 'ByhUNXRHAfPVjWev+gEKlVHCnsZw1/N9t4G3mKSg3w7iA9c1vbsG38EMrdWqBEz2Gu9nkpAIq77L0Z+CrwsmVZWRJAzI1y1OUIRD'
      + '+A3TZyxJhMAPvMOKCC0w0hBLRMmGE3BP0kzWgEi8CTAGpDlhJ1DwBnfL2hEZ+qaoLcrl5KOZEEof5CvF90JpFAUl8ZpQqiYqqi3J'
      + 'NltS3hD2gClH3VjUqVIBtoUIoQkncyknIUxWa67XPP1oQXf59yKum99qbQEtBJLdBdPR/KJlULNU6BpK3NE6vNmEjo5uqGN2pA51'
      + 'J0cL8a13CwneFGJo5aGEAVSeFs68tl0RIYrjsmB1gl5ZT1LiYD51R/ZHt/aIEosMxbjJa04pmWq2rgtPUGRNiucfVhIEE0LKrTpH'
      + 'kY2xHVDWn4F9ye81d/dfZrHlQt4hkVU4dak9Z5lGE5jOJ9DY5c6cj8YY7iFOEhzJiZVuei9kneXg5Y+iy0mxk5g/ZPEebOiO/0Zx'
      + 'CB3PckwIYiJkUwAQE961z/g9o1tHdJuh2sl7D22FV+OWUxOr5Ayl9+e14k26Pslx9e+ogWtN2a03/SSe4XwMtHNJ84/Af6+nVlZ5'
      + '6mNT16HLmzTa2YS82ZmMtuvKzzPUYcuWHtu8jqnZ4I9Us3L1F1BLAwQUAAAACACAUpldDR656GUAAABzAAAAFAAAAHhsL3NoYXJl'
      + 'ZFN0cmluZ3MueG1sBcFRCsMgDADQq0j+Z9w+xpDankXatAomFpMNj7/3lm1ycz8aWrskePoAjmTvR5UrwdfOxwe2dZlR1dzkJhpn'
      + 'gmJ2R0TdC3FW32+Sye3sg7Op7+NCvQflQwuRccNXCG/kXAUcrn9QSwMEFAAAAAgAgFKZXS7UsXUKMAAAGusBABgAAAB4bC93b3Jr'
      + 'c2hlZXRzL3NoZWV0MS54bWyd3cuOXdl2HuhXCbDtUt5vB8pjuGKueVlTcWKiZLiA6lGZzCQhJplFxrmo+gXDMAxIbXdKZbhjwHDD'
      + 'PWUzhXqPfJPCisy5UnvsT6l5To/8OPYIcv8kgfFHxN5//q//8M3Lm989e/P2xetXnz9578/efXLz7NUXr7988errz5/89uGr/+XT'
      + 'J//613/+h1/9/vWbv377/Nmzh5s/fPPy1dtf/eHzJ88fHr791TvvvP3i+bNvnr79s9ffPnv1h29efvX6zTdPH97+2es3X7/z9ts3'
      + 'z55++fiwb16+8/677378zjdPX7x6cix81H/34tnv31787Obt89e/L29efPkXL149e/v5k/ee3Bwf+q9ev/7r45fbl58/effx8d8+'
      + 'ffXs5m/+8tuXLx4epx5ef/sXz756uH328uXnT/7N+09unn7x8OJ3z8bTV88+f/JXrx8eXn9z/PqTm7cPTx+eff7kqzev/69nr57c'
      + 'vPPrP3/nn3z8y5/9/HvLj3+s8ebmy2dfPf3ty4f/7fXv67MXXz8/PvhHj1v+8KsvXr98fMAXr1/efPPieDqf3Hzz9A8//iFefPnw'
      + '/PMn73345Ob5iy+/fPbq+HPcfPHbtw+vv/nff/q1n9f8+PD3f3r4++fD3//0j3j4Bz89/IOfP/pHf8TDP/zp4R/+/PA/5qN/9NPD'
      + 'Pzof/sHHf8TDP/7p4R///NE/+yMe/slPD//kT/vNf/rTwz89H/7hu3/Ewz/76eGf/fzRP/kjHv7eu/Pvzbs/J//eH7Pg/Iv33p+W'
      + '/Xvzr97xgz9pwfzLd/zgT3oO5l+/4wd/0u9g/gU8fvAnLZh/BY8fzBT+xT/COz//N/D4/0Z6+vD0+Mmb17+/efM4dPyX8cH54PM/'
      + 'kcf/1L44Zv7Ne09u3j7+1X34/MnbhzePv/K7X999/19u3v7w3d8dH+J3P36g8yH/648P+TQ8pP7w3X+6efj+v73SY279mN98/f3/'
      + '8zc3b1+8eq4HJT/oL3/47u9ubm9vkx6z+TH/+Lc/fPcfn9588fyH7/7DzcsX3/+3VzfPf/ju32tD/mc+6j/+7b+9Gc9/+O6/3jz/'
      + '7d/4N1x+4aG33//9zavn3/+/fHrqP/e7/v/+/tXN73747j/qQc0Puv3hH/7rtzf/+HdPX+hBux/Un3//P5/ePDznY/ovhffF8eH0'
      + 'qL/wo/7tmx/+4e9ffX3z8Pz7v+dHu/vn/3p9cfPt8+//+83XP3z3d1/oob/xQ+9e/PDd//3q5usXP/zDf/lGj7v348qLH777zy9u'
      + 'Hr7/7457/Piwz8LD/o+nL19fjL/z+C/yn/zDfP/Hf5jHv/V//h/m+4/Lj/8E3vn5n57wVpiEmzALi7AKm3AX9p/w03+Kf6HJu5/w'
      + 's3+KvxHe6+HjAq+e/Q9Wnv0P9OwLb4VJuAmzsAirsAl3Yf9Az74m7z7Qsy+818PHB7/47H+48ux/qGdfeCtMwk2YhUVYhU24C/uH'
      + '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'
      + 'fzA55uP+gEtGYOSz1h8cY8rH/QE5mTdzNhdzNTfzbu4nx3zcH0yO+bg/4JIRGPms9QfHmPJxf0BO5s2czcVczc28m/vJMR/3B5Nj'
      + 'Pu4PuGQERj5r/cExpnzcH5CTeTNnczFXczPv5n5yzMf9weSYj/sDLhmBr/L54N2l/uBx7Dof8605mTdzNhdzNTfzbu4nX+bj6buT'
      + 'L/Mx33vJCIx8lvqDxzHlw/7AnMybOZuLuZqbeTf3k2M+7A9OjvmwP/CSEXjm884ffvX2+bNnD+npw9Nj+MunD0//3dOXL758+vDi'
      + '9au3N1+8/u2rh8+fvP/k+hdvHv7m22efP3n54u3Dk5u3/+ebZ18d/wX86vFPcUx/9frNN799+fS9Xz/5x799+urrm+c/fPefvvhX'
      + 'v/n6+Q/f/Ycff/Lk+PDn2PGTy4+w9jHv3//V4x/68mP+5uk3/+o3P3z3P/7lj3FFb49N3z79+tnd0zdfv3j19ubls68ePn/y7p8d'
      + 'b2H+5se/sz/+5OH1t/OHf/X64eH1N/Nnz589/fLZm8+fvPvk5qvXrx9++uFjHMfiv3z28Ntvb16/efHs1cPjh/z8ycunr758+8XT'
      + 'b5/NeH7/+s1fP0bz6/8fUEsDBBQAAAAIAIBSmV06SxlwkQUAAG8PAAAYAAAAeGwvd29ya3NoZWV0cy9zaGVldDIueG1slZdbb9s2'
      + 'FMe/yoGeNsyRL7kndbrG2eKiiVEsQQbsZZAlWSIiUa5E+fJYBENRBMFibMOwFQPqGUWBdEG7rcAw6aEPMvI9+E2GQ0q5uErs+cWi'
      + 'xEP+f+cc8pD37vdcBzqmHxCPVpWyWlLApLpnEGpVlZC15laU+xv3emtdzz8MbNNk0HMdGqz1qorNWHutWAx023S1QPXaJu25Tsvz'
      + 'XY0FqudbxaDtm5ohzFynWCmVloquRqiCA4q3B8TsBjdaENhed9snxg6hZlBVSgrg1E3PO8TPDw3xqrhxr5g7xJdi9sc+GGZLCx32'
      + 'ldetm8SyWVUpLwq73pruOcJA9xxwCVIr4Go98d8lBrOrSmVVAZsYhknFdHoYMM/9Wn4rXw0jzSupeeXSvFxanGZfvNIhhG9pTMOG'
      + '73XBF51QM+qQxpcUwnk69nlQViCQXKyqBMwXnzob9Yu3PP61sQ1bPDprQKPOoz8ew9aDRh32kqe1OuwmPzZg72Gjjio6UsvlqJtX'
      + 'o0qZvte9Jqxybf6K7Jn5Q1hff/eR8XxKVbqLal6OsDxBte9fvOPxb9TKFX2LUS0Z6jZQm0fn7Rt2H0lbSKWt3CVtQcxSKU/MspuM'
      + 'IODxoAB1Hp8AS85orsjUvDJhvsmjtwyaIY9/0VXIBoNDO3lPLWB+8i+11sHAP9BtHr+FHY0RmnUwePQqLEgb2+PRPzqo8C18BnPw'
      + 'uXo39OIs0ItS9fyE6oaVvOxDQKidy5paLUxaiVCAYRRdt9jv9/uZZHyec905w1gHyqMPoUB9Dk3Cow8M6PjILaSBFH1VeJT6h8d/'
      + 'AuPR0AN6KWkK99Is3Et3ces8etXOBV+6E1xILDI7GVKriFAwHvDodR//4tcq1JK/gdk8PkrjLZG+6OmmM4VpeRam5XymWq22VYC9'
      + '8el+LtJyPtL4NBkJ3cfUxiwcUgsOxkcUmjwaUfHlCCyCCSuSsyRZQxUeER4fucB8DRweDQkc2gSMZEgxmm+gRRwTs3uoT2FemYV5'
      + 'JZ95fHoxpNDh8XEBahhNGA80ksu/cmdIx4MkwjxMzijUdjahk7yU6SEGVKEhsrnJ4++B+TweUGsNavbFOw3advK7sCnAjoaZoJEp'
      + 'wKuzAK/mA+/7MkSYfPmcq/mcNZvHJxTGpxq1AJ/1bNE2LLFGxTsVxqcY8JQRXNEjS49rxlMQy6VZGLFXHiRuwDo69hwsHg/0/ApX'
      + 'ygfdwyxlhMdPKVAr7GNEDxrjU/ikk5yDweNXMF/C36cq7Odiys/rWb53ePQGFwJWrpEu18I0/PJM+OV8/F3C4+8oThSN3Hz28v9j'
      + 'L2RlpiMgWJoAVx6+zRWlaaCVmUAr+aDbhMcvCLDknNoF+EZzvHzaSj5tXSPAsgMFrs2fIAiplbE2b1Rk3BdBT4ZAxXq9DKdz8S4E'
      + 'nyRn6B0hR/Rs25godtinttgLUNw0X8zP5Iv5W3ZvcchhPBoRcG47e2TGt2xiYt81kr+oBRVRTQnI0/5u8p6KklqQvGrPCXrg8/gH'
      + 'Iir0CYV0CFGkoAi1vQM8tJxR6JpNOFjCDXKEOyKWP+zKpnljprMY9srzxrXaIiP8QhflBdXne2bhlhzh8TNRizG3D69GlV6Sx7JC'
      + 'WqAxzrgk1kX6n+i4yYpESoYeODz+mdwU00uGunQGneaMmc5o2AsZJq8Cmzwaebgwz1k+e2q3NOlEKR9TXZPlWARxPJAbhIE13SE8'
      + 'fhaCmyWIyD3YJqweNkEX9oc2FkCsH8/T/HwSYliwFjwJxSkBy8Vxvg+yG152NXJN3zJrpiNvTZct8M0WumANby7y1nGzZ1uzzF3N'
      + 'twgNwDFbrKqUVPSUL/0oG8xrZ49NjzHPzVq2qRmmL65xLc9j6aO48eDAeyYL2+D5xKRMY+IS7WjUCHStbWZyLu/OG/8BUEsDBBQA'
      + 'AAAAAIBSmV3RvllPKAEAACgBAAALAAAAX3JlbHMvLnJlbHPvu788P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJ1dGYtOCI/'
      + 'PjxSZWxhdGlvbnNoaXBzIHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvcGFja2FnZS8yMDA2L3JlbGF0'
      + 'aW9uc2hpcHMiPjxSZWxhdGlvbnNoaXAgVHlwZT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3Vt'
      + 'ZW50LzIwMDYvcmVsYXRpb25zaGlwcy9vZmZpY2VEb2N1bWVudCIgVGFyZ2V0PSIveGwvd29ya2Jvb2sueG1sIiBJZD0iUjMwOTQ2'
      + 'N2I5YjNiNDQzOGIiIC8+PC9SZWxhdGlvbnNoaXBzPlBLAwQUAAAACACAUpldl4TjTCIBAACRAwAAGgAAAHhsL19yZWxzL3dvcmti'
      + 'b29rLnhtbC5yZWxzzdM9TsMwHAXwq0TeiZ3YsQNq2oWFtfQCjvN3EtUfke1CejYGjsQVEBShBDGwVGLx8Cw9/fwkv728bnazNdkT'
      + 'hDh616AiJygDp3w3ur5Bp6RvarTbbvZgZBq9i8M4xWy2xsUGDSlNdxhHNYCVMfcTuNka7YOVKeY+9HiS6ih7wCUhHIdlB1p3Zofz'
      + 'BH9p9FqPCu69Ollw6ZdiHNPZQETZQYYeUoPwbL6yfLYGZQ9dg/aaKFHzWrWal6yiEmX4aqA0gIW15zO6nMVCxVsiVFfxilLCuBTX'
      + 'VMVBBugeUxhd/3Ot5dWCRwpOb0GQ24IxVpdX5T37cIwDQFrTvuOPBwCk5XqkoGWpW95VQjFOyT/glQseVYTXQnStrjgr2st6ePWx'
      + 'tu9QSwMEFAAAAAgAgFKZXaE7z04bAQAA3AMAABMAAABbQ29udGVudF9UeXBlc10ueG1stZNBTsMwEEWvEnmLYrddIISSdgFsAQku'
      + 'YDmTxKo9tjyTkp6NBUfiCqguqgAhRVXbjWczfu//xXy+f1Sr0btiA4lswFrM5UwUgCY0FrtaDNyWN2K1rF63EagYvUOqRc8cb5Ui'
      + '04PXJEMEHL1rQ/KaSYbUqajNWnegFrPZtTIBGZBL3jHEsrqHVg+Oi4eRAffa0TtR3O33dqpa6BidNZptQLXB5o+kDG1rDTTBDB6Q'
      + 'JcUEuqEegL2TeUqvLV5lsPrXmcDRcdLvVjKByzvU20gHxdMGUrINFM868aP2UAs1OkW8dUDyzA0zdErNPXjYv/OTA2TMZNleJ2he'
      + 'OFnszt75J3sqyFtI6/yRVB6n9/8d5sA/Nsji4kFUvtXlF1BLAQIUAxQAAAAIAIBSmV2Tv/cLWAEAAIsCAAAPAAAAAAAAAAAAAACk'
      + 'gQAAAAB4bC93b3JrYm9vay54bWxQSwECFAMUAAAACACAUpldeGp1pNUCAADSHwAADQAAAAAAAAAAAAAApIGFAQAAeGwvc3R5bGVz'
      + 'LnhtbFBLAQIUAxQAAAAIAIBSmV3kJyftDQMAAOINAAATAAAAAAAAAAAAAACkgYUEAAB4bC90aGVtZS90aGVtZTEueG1sUEsBAhQD'
      + 'FAAAAAgAgFKZXQ0euehlAAAAcwAAABQAAAAAAAAAAAAAAKSBwwcAAHhsL3NoYXJlZFN0cmluZ3MueG1sUEsBAhQDFAAAAAgAgFKZ'
      + 'XS7UsXUKMAAAGusBABgAAAAAAAAAAAAAAKSBWggAAHhsL3dvcmtzaGVldHMvc2hlZXQxLnhtbFBLAQIUAxQAAAAIAIBSmV06Sxlw'
      + 'kQUAAG8PAAAYAAAAAAAAAAAAAACkgZo4AAB4bC93b3Jrc2hlZXRzL3NoZWV0Mi54bWxQSwECFAMUAAAAAACAUpld0b5ZTygBAAAo'
      + 'AQAACwAAAAAAAAAAAAAApIFhPgAAX3JlbHMvLnJlbHNQSwECFAMUAAAACACAUpldl4TjTCIBAACRAwAAGgAAAAAAAAAAAAAApIGy'
      + 'PwAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHNQSwECFAMUAAAACACAUpldoTvPThsBAADcAwAAEwAAAAAAAAAAAAAApIEMQQAA'
      + 'W0NvbnRlbnRfVHlwZXNdLnhtbFBLBQYAAAAACQAJAEkCAABYQgAAAAA=';
    function downloadStudentSampleCSV() {
      if(!guard('admin'))return;
      let url,anchor;
      try {
        const raw=atob(STUDENT_SAMPLE_XLSX_BASE64);
        const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
        if(bytes.length!==17591||bytes[0]!==0x50||bytes[1]!==0x4b||bytes[2]!==0x03||bytes[3]!==0x04)throw Error('File mẫu Excel không hợp lệ.');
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
      const r=appData.students.map(s=>[s.studentCode,s.name,s.dob||s.birthYear,s.cccd,s.address,s.phone,s.personalPhone,s.clb,s.belt,s.examBatch,s.beltDate,statusOn(s),money(s.baseFee,300000),money(s.discount),s.gender,s.zaloPhone,(s.statusHistory||[]).filter(e=>e.date>dateVN()).map(e=>e.date+" "+e.status).join("; ")]);
      downloadExcelTable('danh-sach-mon-sinh-'+getCurrentMonth()+'.xlsx',[[...STUDENT_HEADERS,'Lịch thay đổi sắp tới'],...r],{sheetName:'Môn sinh',widths:[15,30,16,20,38,20,20,36,18,22,16,18,17,17,14,26,38],dateCols:[2,10],moneyCols:[12,13],textCols:[0,3,5,6,15],freezeCols:2});
    }

    function configureStudentExcelUI(){
      const setLabel=(el,label)=>{if(!el)return;const text=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(text)text.textContent=' '+label+' ';};
      const sampleButton=document.querySelector('button[onclick="downloadStudentSampleCSV()"]');
      setLabel(sampleButton,'File mẫu Excel');
      const exportLabels={exportStudentsCSV:'Xuất Excel',exportAttendanceCSV:'Xuất điểm danh Excel',exportTuitionCSV:'Xuất Excel học phí',exportLedgerCSV:'Xuất Excel sổ quỹ',exportAuditCSV:'Xuất nhật ký Excel'};
      for(const [fn,label] of Object.entries(exportLabels))setLabel(document.querySelector('button[onclick="'+fn+'()"]'),label);
      const upload=document.querySelector('input[onchange="importStudentsCSV(event)"]');
      if(upload){upload.accept='.xlsx,.csv';setLabel(upload.parentElement,'Nhập Excel / CSV');}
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
      const gender=document.getElementById('stuGender');if(gender&&!Array.from(gender.options).some(o=>o.value===''))gender.add(new Option('Chưa xác định',''),0);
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
      document.getElementById('stuName').value = s?.name || '';
      document.getElementById('stuDob').value = s?.dob || '';
      document.getElementById('stuBirthYear').value = s?.birthYear || '';
      document.getElementById('stuGender').value = s ? (s.gender || '') : 'Nam';
      document.getElementById('stuPhone').value = s?.phone || '';
      document.getElementById('stuPersonalPhone').value = s?.personalPhone || '';
      document.getElementById('stuCccd').value = s?.cccd || '';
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
        gender: document.getElementById('stuGender').value,
        phone: document.getElementById('stuPhone').value.trim(),
        personalPhone: document.getElementById('stuPersonalPhone').value.trim(),
        cccd: document.getElementById('stuCccd').value.trim(),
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
      const hasAttendance=Object.values(appData.attendance||{}).some(rows=>Object.values(rows[stuId]||{}).some(Boolean));
      const hasTuition=Object.values(appData.tuition||{}).some(rows=>Object.hasOwn(rows,stuId));
      if(hasAttendance||hasTuition||st.statusHistory?.length)return showToast('Không thể xóa môn sinh đã có lịch sử trạng thái, điểm danh hoặc học phí. Hãy chuyển sang Nghỉ học.','warning');
      if(!confirm('XÓA VĨNH VIỄN môn sinh '+st.name+' ('+st.studentCode+')? Hồ sơ sẽ bị xóa khỏi danh sách và tài khoản môn sinh liên quan sẽ bị khóa. Thao tác này không thể hoàn tác trực tiếp.'))return;
      setBusy(true);
      try{
        acceptSnapshot(await api('student_delete',{studentId:stuId,revision}));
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

    function configureExcusedAttendanceUI(){
      const label=document.getElementById('attMonthLabel');
      const info=label?.parentElement?.parentElement?.querySelector('p');
      if(info)info.innerHTML='Chạm từng ô: <strong>C</strong> Có mặt · <strong>V</strong> Vắng · <strong>T</strong> Đi trễ · <strong class="text-blue-600">P</strong> Nghỉ có phép · <strong>L</strong> Lễ/Tết. P, L không tính vào tỷ lệ vắng. N là tạm nghỉ hoặc nghỉ học.';
    }
    function renderAttendanceTable() {
      configureExcusedAttendanceUI();
      populateAttendanceClubFilter();
      const m = getCurrentMonth();
      document.getElementById('attMonthLabel').textContent = formatMonthDisplay(m);
      const sessions = getScheduleDatesForMonth(m, attendanceSchedule);
      const filteredStudents = getFilteredAttendanceStudents();
      const day=document.getElementById('attDaySelect');const prev=day.value;day.innerHTML='<option value="">Chọn buổi</option>'+sessions.filter(x=>x.key<=dateVN()).map(x=>`<option value="${x.key}">${x.dayLabel} ${x.dateLabel}</option>`).join('');day.value=sessions.some(x=>x.key===prev&&x.key<=dateVN())?prev:'';

      document.getElementById('attendanceHeadRow').innerHTML =
        `<th class="px-3 py-3 min-w-[160px] sticky left-0 bg-vvnBlue z-10">Môn sinh</th>` +
        sessions.map(s => `<th class="px-2 py-2 text-center whitespace-nowrap leading-tight min-w-[46px]"><div class="text-vvnYellow text-[11px] font-extrabold">${s.dayLabel}</div><div class="text-[10px] font-semibold text-blue-100">${s.dateLabel}</div></th>`).join('') +
        `<th class="px-3 py-3 text-center whitespace-nowrap">% Vắng</th>`;

      document.getElementById('attendanceTableBody').innerHTML = filteredStudents.map(s => {
        const rec = appData.attendance[m]?.[s.id] || {};
        let absent = 0, validTotal = 0;
        const cells = sessions.map(sess => {
          const val = rec[sess.key] || '';
          const off=statusOn(s,sess.key)!=='Đang học';
          if (['C','V','T'].includes(val)) validTotal++;
          if (val === 'V') absent++;
          const cls = val === 'C' ? 'bg-emerald-500 text-white' : val === 'V' ? 'bg-rose-500 text-white' : val === 'T' ? 'bg-amber-400 text-vvnBlue' : val === 'P' ? 'bg-blue-500 text-white' : val === 'L' ? 'bg-purple-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400';
          return `<td class="p-1 text-center"><button type="button" onclick="cycleAttendance('${s.id}', '${sess.key}')" aria-label="${esc(s.name)} - ${sess.dateLabel}: ${val==='P'?'Nghỉ có phép':val||'Chưa điểm danh'}" ${sess.key>dateVN()||off?'disabled':''} title="${sess.dayLabel} ${sess.dateLabel}${off?' · '+esc(statusOn(s,sess.key)):val==='P'?' · Nghỉ có phép':sess.key>dateVN()?' · Chưa đến ngày học':''}" class="w-8 h-8 rounded-lg font-extrabold ${cls}">${val || (off?'N':'-')}</button></td>`;
        }).join('');
        const rate = validTotal > 0 ? Math.round((absent / validTotal) * 100) : 0;
        return `<tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30">
          <td class="px-3 py-2 font-bold sticky left-0 bg-white dark:bg-slate-800 z-10">${esc(s.name)}<div class="text-[10px] font-normal text-slate-500">${esc(s.clb)}</div></td>
          ${cells}
          <td class="px-3 py-2 text-center font-extrabold ${rate >= 50 ? 'text-rose-600' : 'text-emerald-600'}">${rate}%</td>
        </tr>`;
      }).join('') || `<tr><td colspan="${sessions.length + 2}" class="p-6 text-center text-slate-500">Không có môn sinh nào trong CLB đã chọn.</td></tr>`;
    }

    async function cycleAttendance(stuId, dateKey) {
      if(!canAttend(appData.students.find(s=>s.id===stuId),dateKey) || dateKey>dateVN() || !getScheduleDatesForMonth(getCurrentMonth(),attendanceSchedule).some(x=>x.key===dateKey))return;
      const m = getCurrentMonth();
      appData.attendance[m] = appData.attendance[m] || {};
      appData.attendance[m][stuId] = appData.attendance[m][stuId] || {};
      const order = ['', 'C', 'V', 'T', 'P', 'L'];
      const cur = appData.attendance[m][stuId][dateKey] || '';
      appData.attendance[m][stuId][dateKey] = order[(order.indexOf(cur) + 1) % order.length];
      if(!await saveAppData())return;
      renderAttendanceTable();
    }

    async function markAllAttendance(val) {
      const m=getCurrentMonth(),date=document.getElementById('attDaySelect').value,students=getFilteredAttendanceStudents().filter(s=>canAttend(s,date));
      if(!date||date>dateVN()||!students.length||!getScheduleDatesForMonth(m,attendanceSchedule).some(x=>x.key===date))return showToast('Chọn một buổi đã đến hạn và CLB phù hợp.','warning');
      if(!confirm('Đánh dấu '+val+' cho '+students.length+' môn sinh trong buổi '+date+'?'))return;
      appData.attendance[m] ||= {};
      students.forEach(s=>{appData.attendance[m][s.id] ||= {};appData.attendance[m][s.id][date]=val;});
      if(!await saveAppData())return;renderAttendanceTable();showToast('Đã cập nhật buổi '+date);
    }

    // ==========================================
    // TUITION & RECEIPT
    // ==========================================
    function exportAttendanceCSV(){
      if(!allowed('admin')&&!allowed('coach'))return;
      const m=getCurrentMonth(),days=getScheduleDatesForMonth(m,attendanceSchedule);
      const rows=getFilteredAttendanceStudents().map(st=>{const rec=appData.attendance[m]?.[st.id]||{};return [st.studentCode,st.name,st.clb,...days.map(x=>rec[x.key]||(statusOn(st,x.key)!=='Đang học'?'Nghỉ':'')),days.filter(x=>rec[x.key]==='P').length,getStudentAbsenceRate(st.id,m)];});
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
      let absent = 0, validTotal = 0;
      Object.entries(rec).forEach(([date,val]) => {
        if(date>dateVN()||!date.startsWith(monthStr))return;
        if (['C','V','T'].includes(val)) validTotal++;
        if (val === 'V') absent++;
      });
      return validTotal > 0 ? Math.round((absent / validTotal) * 100) : 0;
    }

    async function updateStudentFeeField(stuId, field, value) {
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);if(f.rec.paid){showToast('Học phí đã thu. Hủy xác nhận trước khi điều chỉnh.','warning');renderTuitionTable();return;}
      const num=money(value);const baseFee=field==='baseFee'?num:f.baseFee;const discount=field==='discount'?num:f.discount;
      if(discount>baseFee){showToast('Miễn giảm không được vượt học phí gốc.','error');renderTuitionTable();return;}
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={...f.rec,paid:false,baseFee,discount,amount:baseFee-discount};
      if(!await saveAppData())return;renderTuitionTable();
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
      appData.students.forEach(s => {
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

      const scopedStudents = appData.students.filter(s => clbFilter === 'all' || (s.clb || '').trim() === clbFilter);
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
          </td>
          <td class="px-4 py-3 text-center">
            <button type="button" onclick="openReceiptModal('${s.id}')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-vvnBlue hover:text-vvnYellow dark:bg-slate-700 text-xs font-bold transition">
              <i data-lucide="receipt" class="w-3.5 h-3.5"></i> Phiếu thu
            </button>
          </td>
        </tr>`).join('') || '<tr><td colspan="8" class="p-8 text-center text-slate-500">Không có dữ liệu phù hợp.</td></tr>';

      if (window.lucide) lucide.createIcons();
    }

    function exportTuitionCSV() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>clb==='all'||s.clb===clb).map(s=>{const f=feeInfo(s,m);return [s.studentCode,s.name,s.clb,s.belt,f.baseFee,f.discount,f.mustPay,f.absRate,f.isExempt?'Miễn thu':f.rec.paid?'Đã thu':'Chưa thu',f.rec.paidAt||''];});
      downloadExcelTable('hoc-phi-'+m+'.xlsx',[['Mã số','Họ tên','Đơn vị','Cấp đai','Học phí gốc','Miễn giảm','Số tiền','Tỷ lệ vắng (%)','Trạng thái','Ngày thu'],...rows],{sheetName:'Học phí',widths:[15,30,35,18,18,18,18,17,18,24],textCols:[0],moneyCols:[4,5,6],percentCols:[7],dateCols:[9],freezeCols:2});
    }

    function exportLedgerCSV() {
      if(!guard('admin'))return;
      const rows=appData.ledger.filter(x=>x.date.startsWith(getCurrentMonth())).map(l=>[l.date,l.category,l.note,l.qty,l.price,l.amount]);
      downloadExcelTable('so-quy-'+getCurrentMonth()+'.xlsx',[['Ngày','Nhóm','Nội dung','SL','Đơn giá','Thành tiền'],...rows],{sheetName:'Sổ quỹ',widths:[16,24,45,12,18,20],dateCols:[0],moneyCols:[3,4,5]});
    }

    function notifyUnpaidViaZalo() {
      if(!guard('admin'))return;
      const m=getCurrentMonth(),clb=document.getElementById('tuitionClbFilter').value;
      const rows=appData.students.filter(s=>{const f=feeInfo(s,m);return (clb==='all'||s.clb===clb)&&!f.rec.paid&&!f.isExempt;});
      if(!rows.length)return showToast('Không có khoản học phí chưa thu.');copyText(['NHẮC HỌC PHÍ THÁNG '+formatMonthDisplay(m),...rows.map(s=>s.name+' ('+s.studentCode+'): '+formatVND(feeInfo(s,m).mustPay))].join('\n'),'danh sách nhắc học phí');
    }

    async function togglePaid(stuId) {
      if(!guard('admin'))return;
      const s=appData.students.find(x=>x.id===stuId),m=getCurrentMonth();if(!s)return;
      const f=feeInfo(s,m);if(f.isExempt)return;
      if(!confirm(f.rec.paid?'Hủy xác nhận khoản thu này?':'Xác nhận đã nhận '+formatVND(f.mustPay)+' từ '+s.name+'?'))return;
      appData.tuition[m] ||= {};appData.tuition[m][stuId]={paid:!f.rec.paid,paidAt:f.rec.paid?'':new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),amount:f.mustPay,baseFee:f.baseFee,discount:f.discount};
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
        tInfo.paidAt ? `Ngày giờ thu: ${tInfo.paidAt}` : ''
      ].filter(Boolean).join('\n');
    }

    function openReceiptModal(stuId) {
      if(!guard('admin'))return;
      const s = appData.students.find(x => x.id === stuId);
      if (!s) return;
      const m = getCurrentMonth();
      const f=feeInfo(s,m);const tInfo={...f.rec,amount:f.mustPay,exempt:f.isExempt};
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
    function onLedgerCategoryChange() {
      const cat = document.getElementById('ledgerCategory').value;
      const qty = document.getElementById('ledgerQty');
      qty.disabled = !(cat === 'gear_sale' || cat === 'gear_buy');
      if (qty.disabled) qty.value = 1;
    }

    async function addLedgerEntry(e) {
      if(!guard('admin'))return;
      e.preventDefault();
      const category = document.getElementById('ledgerCategory').value;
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
        other_out: ['Chi khác (-)', 'text-rose-600']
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
          <td class="px-3 py-2.5 text-center"><button onclick="deleteLedger('${item.id}')" class="text-rose-600 font-bold hover:underline">Xóa</button></td>
        </tr>`;
      }).join('');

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
        if(!confirm('Khôi phục hồ sơ, điểm danh, học phí và sổ quỹ trên máy chủ? Tài khoản và mật khẩu cũ không được nhập.'))return;
        const {adminAccounts,coachAccounts,studentAccounts,parentAccounts,...records}=data;
        appData={...emptyData(),...records,students:records.students.map(({password,pass,...st})=>st)};
        if(await saveAppData()){refreshVisible();showToast('Đã khôi phục dữ liệu từ sao lưu lên máy chủ.');}
      }catch(e){showToast(e.message,'error');}finally{e.target.value='';}
    }
    async function exportAuditCSV(){
      if(!guard('admin'))return;
      try{const {rows}=await api('audit');downloadExcelTable('nhat-ky-'+dateVN()+'.xlsx',[['Thời gian','Tài khoản','Thao tác','Phiên bản'],...rows.map(x=>[x.created_at,x.display_name,x.event,x.revision])],{sheetName:'Nhật ký',widths:[30,30,46,16],centerCols:[3]});}catch(e){showToast(e.message,'error');}
    }

    function nextCode(){let i=1;const codes=new Set(appData.students.map(s=>normalizeVN(s.studentCode)));while(codes.has(normalizeVN('VVN-'+String(i).padStart(3,'0'))))i++;return 'VVN-'+String(i).padStart(3,'0');}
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
      configureTheoryUI();
      document.getElementById('globalMonthPicker').value=currentMonthVN();
      document.getElementById('stuDob').max=dateVN();document.getElementById('stuBeltDate').max=dateVN();
      renderLogos();switchLoginTab(readRememberedLogin()?.role||'admin');
      try{
        const result=await api('me');showSession(result);
      }catch(e){
        if(e.status!==401){const el=document.getElementById('loginError');el.textContent=e.message;el.classList.remove('hidden');}
        try{const status=await api('status');if(!status.configured&&status.setupEnabled)document.getElementById('setupPanel').classList.remove('hidden');}catch{}
      }
      if(window.lucide)lucide.createIcons();
      document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.getElementById('theoryUploadDialog')?.open)return;closeStudentModal();if(!currentSession?.mustChange)closeChangeStudentPwdModal();closeReceiptModal();closeStaffReset();}});
      // Text-only labels for controls missing a connected label.
      document.querySelectorAll('input:not([aria-label]),select:not([aria-label])').forEach(el=>{if(!el.id||el.type==='hidden')return;const label=el.parentElement.querySelector('label');if(label&&!label.htmlFor)label.htmlFor=el.id;else if(!label)el.setAttribute('aria-label',el.placeholder||el.id);});
    });
