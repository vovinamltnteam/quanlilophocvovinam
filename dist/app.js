const THEME_KEY='vvn_theme_v6';
    const DEFAULT_DATA={logo:'',logoScale:100,bankInfo:{bankName:'',accountNo:'',accountHolder:'',qrImage:'',qrScale:100,qrFit:'contain',showQr:false},adminAccounts:[],coachAccounts:[],studentAccounts:[],students:[],attendance:{},tuition:{},ledger:[]};
    let revision=0, lastConfirmed=structuredClone(DEFAULT_DATA), busy=false;
    let appData=structuredClone(DEFAULT_DATA),currentSession=null,loginMode='admin',studentViewMode='table',attendanceSchedule='246',tuitionPillFilter='all',beltChartInstance=null,clbChartInstance=null,currentReceiptCtx=null;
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
    function canAttend(st) { return st && st.status!=='Nghỉ học' && (allowed('admin') || (allowed('coach') && currentSession.clubs?.includes(st.clb))); }
    function feeInfo(st,m) {
      const rec=appData.tuition[m]?.[st.id] || {};
      const baseFee=money(rec.baseFee, money(st.baseFee,300000)), discount=Math.min(baseFee,money(rec.discount,money(st.discount)));
      const absRate=getStudentAbsenceRate(st.id,m);
      const isExempt=!rec.paid && (st.status==='Nghỉ học'||absRate>=80||baseFee-discount===0);
      return {rec,baseFee,discount,absRate,isExempt,mustPay:isExempt?0:money(rec.paid?rec.amount:null,baseFee-discount)};
    }
    function csvCell(v) { let x=String(v??''); if (/^\s*[=+@-]/.test(x)||/^[\t\r\n]/.test(x)) x="'"+x; return '"'+x.replace(/"/g,'""')+'"'; }
    function downloadCSV(name,rows) { const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'})); a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
    function parseCSV(str) {
      const rows=[];let row=[],cell='',quoted=false;str=String(str).replace(/^\uFEFF/,'');
      for(let i=0;i<str.length;i++){const c=str[i];if(quoted){if(c==='"'&&str[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"'&&cell==='')quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\r'||c==='\n'){if(c==='\r'&&str[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
      if(quoted)throw Error('Dấu ngoặc kép CSV chưa đóng.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
    }
    function validBackup(d) {return !!d&&Array.isArray(d.students)&&Array.isArray(d.ledger)&&d.attendance&&d.tuition&&d.bankInfo;}

    async function api(action,params={}) {
      const res=await fetch('/api/vovinam',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),cache:'no-store'});
      const body=await res.json().catch(()=>({error:'API không phản hồi đúng. Kiểm tra triển khai máy chủ Vercel.'}));
      if(!res.ok){const e=new Error(body.error||'Không thực hiện được.');e.status=res.status;throw e;}return body;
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
      if(currentSession.role==='student'){renderStudentPortalCard();return;}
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
      currentSession=null;appData=emptyData();lastConfirmed=emptyData();revision=0;
      currentReceiptCtx=null;
      ['studentsTableBody','studentsGridWrap','attendanceTableBody','attendanceHeadRow','tuitionTableBody','ledgerTableBody','kpiCards','dashboardClubs','tuitionKpiCards','clbProgressWrap','gearProfitCards','studentPortalCard','receiptContent','coachListWrap','adminListWrap'].forEach(id=>{const el=document.getElementById(id);if(el)el.replaceChildren();});
      document.querySelectorAll('#studentModal input,#tab-settings input:not([type=file]),#tab-tuition input[type=text]').forEach(el=>{if(['text','password','email','tel','date','hidden'].includes(el.type))el.value='';});
      if(beltChartInstance){beltChartInstance.destroy();beltChartInstance=null;}if(clbChartInstance){clbChartInstance.destroy();clbChartInstance=null;}
      renderLogos();
      ['mainApp','studentModal','receiptModal','studentPwdModal','staffResetModal'].forEach(id=>document.getElementById(id).classList.add('hidden'));
      document.getElementById('loginScreen').classList.remove('hidden');['loginPassInput','stuPasswordInput','adminPassInput','coachPassInput','staffResetPwd','oldStuPwd','newStuPwd','confirmStuPwd'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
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

    function validPassword(p){return typeof p==="string"&&p.length>=12&&p.length<=128;}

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
    }

    // ==========================================
    // AUTHENTICATION & NAVIGATION
    // ==========================================
    function switchLoginTab(mode) {
      loginMode = mode;
      const tabs = {
        admin: document.getElementById('loginTabAdmin'),
        coach: document.getElementById('loginTabCoach'),
        student: document.getElementById('loginTabStudent')
      };
      Object.entries(tabs).forEach(([k, el]) => {
        if (!el) return;
        el.className = k === mode
          ? 'py-2 rounded-lg text-xs font-bold bg-vvnBlueLight text-white shadow'
          : 'py-2 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-200';
      });
      const userLabel = document.getElementById('loginUserLabel');
      const userInput = document.getElementById('loginUserInput');
      const passLabel = document.getElementById('loginPassLabel');
      const hintBox = document.getElementById('loginHintBox');
      document.getElementById('loginError')?.classList.add('hidden');

      userLabel.textContent=mode==='student'?'Mã môn sinh':mode==='coach'?'Email / tài khoản HLV':'Tài khoản quản trị';
      userInput.placeholder=mode==='student'?'Nhập mã môn sinh':mode==='coach'?'Nhập email / tài khoản':'Nhập tài khoản';
      passLabel.textContent='Mật khẩu';
      hintBox.textContent='Đăng nhập bằng tài khoản do quản trị viên cấp. Dữ liệu được lưu trên máy chủ.';
    }

    async function handleLogin(e) {
      e.preventDefault();const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;
      try{
        const username=document.getElementById('loginUserInput').value.trim(),password=document.getElementById('loginPassInput').value;
        showSession(await api('login',{username,password,role:loginMode}));
        document.getElementById('loginPassInput').value='';
      }catch(err){const el=document.getElementById('loginError');el.textContent=err.message;el.classList.remove('hidden');}
      finally{btn.disabled=false;}
    }

    function enterApp() {
      if (!currentSession) return;
      document.getElementById('loginScreen')?.classList.add('hidden');
      document.getElementById('mainApp')?.classList.remove('hidden');
      document.getElementById('headerUserName').textContent = currentSession.name || '';
      const roleLabels = { admin: 'Admin', coach: 'HLV', student: 'Học sinh' };
      document.getElementById('headerRoleBadge').textContent = roleLabels[currentSession.role] || '';

      const nav = document.getElementById('mainNav');
      const portal = document.getElementById('studentPortalSection');
      document.getElementById('mainApp').dataset.role=currentSession.role;
      if (currentSession.role === 'student') {
        document.getElementById('pageTitle').textContent='Hồ sơ học sinh';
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

    function switchMainTab(tabId) {
      if (!currentSession || currentSession.role==='student' || (currentSession.role==='coach' && tabId!=='attendance')) return;
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`tab-${tabId}`)?.classList.remove('hidden');
      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        btn.className = active
          ? 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-vvnYellow text-vvnYellow'
          : 'nav-tab-btn flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-blue-100 hover:text-white';
      });
      document.querySelectorAll('.nav-tab-btn').forEach(b=>{b.classList.toggle('hidden',currentSession.role==='coach'&&b.dataset.tab!=='attendance');b.setAttribute('aria-current',b.dataset.tab===tabId?'page':'false');});
      document.getElementById('pageTitle').textContent=({dashboard:'Tổng quan',students:'Quản lý môn sinh',attendance:'Điểm danh',tuition:'Học phí & sổ quỹ',settings:'Cấu hình hệ thống'})[tabId];
      if (tabId === 'dashboard') renderDashboard();
      if (tabId === 'students') renderStudents();
      if (tabId === 'attendance') renderAttendanceTable();
      if (tabId === 'tuition') { renderTuitionTable(); renderLedger(); }
      if (tabId === 'settings') renderSettings();
      if (window.lucide) lucide.createIcons();
    }

    function onGlobalMonthChange() {
      if (currentSession?.role === 'student') {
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
    function renderStudentPortalCard() {
      const card = document.getElementById('studentPortalCard');
      const s = (appData.students || []).find(x => x.id === currentSession?.studentId);
      if (!card || !s) return;
      const m = getCurrentMonth();
      const mDisp = formatMonthDisplay(m);
      const f=feeInfo(s,m);const tInfo={...f.rec,amount:f.mustPay,exempt:f.isExempt};
      const fee = money(tInfo.amount);
      const b = appData.bankInfo || {};
      const transferNote = `${esc(s.studentCode)} HP ${mDisp}`;
      const showQr = b.showQr !== false && !!safeImage(b.qrImage) && !tInfo.paid && !tInfo.exempt;
      const stats={C:0,V:0,T:0,L:0}; Object.entries(appData.attendance[m]?.[s.id]||{}).forEach(([day,val])=>{if(day<=dateVN()&&Object.hasOwn(stats,val))stats[val]++;});

      card.innerHTML = `
        <div class="bg-vvnBlue text-white p-5 flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-vvnYellow">${esc(s.name)}</h2>
            <p class="text-xs text-blue-200">${esc(s.studentCode || '')} • ${esc(s.clb)} • ${esc(s.belt)}</p>
          </div>
          <button type="button" onclick="openChangeStudentPwdModal()" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap">Đổi mật khẩu</button>
        </div>
        <div class="p-5 space-y-4">
          <div class="p-4 rounded-2xl border text-center ${tInfo.paid ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
            <div class="text-xs font-bold uppercase ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">THÁNG ${mDisp}</div>
            <div class="text-xl font-extrabold mt-1 ${tInfo.paid ? 'text-emerald-700' : 'text-rose-700'}">${tInfo.exempt ? 'MIỄN THU' : tInfo.paid ? 'ĐÃ ĐÓNG HỌC PHÍ' : 'CHƯA ĐÓNG HỌC PHÍ'}</div>
            <div class="text-sm font-bold text-slate-700 mt-1">Số tiền: ${formatVND(fee)}</div>
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700"><h3 class="font-bold mb-3">Điểm danh tháng ${mDisp}</h3><div class="grid grid-cols-3 gap-2 text-center"><div class="bg-emerald-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-emerald-600">${stats.C}</strong><p class="text-xs">Có mặt</p></div><div class="bg-rose-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-rose-600">${stats.V}</strong><p class="text-xs">Vắng</p></div><div class="bg-amber-50 dark:bg-slate-700 p-3 rounded-xl"><strong class="text-lg text-amber-600">${stats.T}</strong><p class="text-xs">Đi trễ</p></div></div></div>
          ${!b.accountNo ? '<p class="text-sm text-slate-500">Thông tin thanh toán chưa được cấu hình. Liên hệ quản trị viên để được hướng dẫn thanh toán.</p>' : `<div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2.5 text-sm">
            <div class="flex justify-between"><span class="text-slate-500">Ngân hàng</span><strong>${esc(b.bankName || '---')}</strong></div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Số tài khoản</span>
              <div class="flex items-center gap-2"><strong class="text-vvnBlue dark:text-vvnYellow font-mono">${esc(b.accountNo || '---')}</strong><button type="button" onclick="copyText(appData.bankInfo.accountNo || '', 'số tài khoản')" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold">Sao chép</button></div>
            </div>
            <div class="flex justify-between"><span class="text-slate-500">Chủ tài khoản</span><strong>${esc(b.accountHolder || '---')}</strong></div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Nội dung CK</span>
              <div class="flex items-center gap-2 min-w-0"><strong class="text-emerald-700 dark:text-emerald-400 font-mono text-xs truncate">${esc(transferNote)}</strong><button type="button" onclick="copyStudentTransferNote()" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-[11px] font-bold shrink-0">Sao chép</button></div>
            </div>
            ${showQr ? `<div id="studentQrContainer" class="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col items-center">
              <div class="w-48 h-48 rounded-2xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
                <img src="${safeImage(b.qrImage)}" alt="QR thanh toán" class="w-full h-full" style="object-fit:${b.qrFit==='cover'?'cover':'contain'};transform:scale(${Math.min(200,Math.max(50,money(b.qrScale,100)))/100})" />
              </div>
              <p class="text-[11px] text-slate-500 mt-2">Quét mã QR bằng ứng dụng ngân hàng để thanh toán</p>
            </div>` : ''}
          </div>`}
        </div>`;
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
      if(!validPassword(newPassword)||newPassword!==confirm){err.textContent='Mật khẩu mới từ 12 ký tự và xác nhận phải khớp.';err.classList.remove('hidden');return;}
      const btn=document.querySelector('#studentPwdModal button[onclick="saveStudentOwnPassword()"]');btn.disabled=true;
      try{const result=await api('password',{oldPassword,newPassword});document.getElementById('studentPwdModal').classList.add('hidden');['oldStuPwd','newStuPwd','confirmStuPwd'].forEach(x=>document.getElementById(x).value='');showSession(result);showToast('Đã đổi mật khẩu.');}catch(e){err.textContent=e.message;err.classList.remove('hidden');}finally{btn.disabled=false;}
    }

    // ==========================================
    // DASHBOARD & CHARTS
    // ==========================================
    function renderDashboard() {
      const m = getCurrentMonth();
      const active = appData.students.filter(s => s.status !== 'Nghỉ học');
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
        <div class="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700"><div class="text-[11px] font-bold text-slate-500 uppercase">Tổng học sinh</div><div class="text-2xl font-extrabold text-vvnBlue dark:text-vvnYellow mt-1">${appData.students.length}</div></div>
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

    function renderStudents() {
      populateStudentClubFilter();
      const q = normalizeVN(document.getElementById('searchStudentInput')?.value || '');
      const beltFilter = document.getElementById('stuBeltFilter')?.value || 'all';
      const clbFilter = document.getElementById('stuClbFilter')?.value || 'all';
      const statusFilter = document.getElementById('stuStatusFilter')?.value || 'all';
      const list = appData.students.filter(s => {
        if (beltFilter !== 'all' && (s.belt || '').trim() !== beltFilter) return false;
        if (clbFilter !== 'all' && (s.clb || '').trim() !== clbFilter) return false;
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (!q) return true;
        return normalizeVN(`${esc(s.name)} ${esc(s.studentCode)} ${esc(s.phone)} ${esc(s.personalPhone || '')} ${esc(s.cccd || '')} ${esc(s.address || '')} ${esc(s.clb)} ${esc(s.belt)}`).includes(q);
      });

      document.getElementById('studentsTableBody').innerHTML = list.map((s, idx) => {
        const discountText = Number(s.discount || 0) > 0 ? `Giảm ${formatVND(s.discount)}` : 'Không giảm';
        return `<tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30 transition-colors">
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
            <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold ${s.status === 'Nghỉ học' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">${esc(s.status)}</span>
          </td>
          <td class="px-4 py-3.5 text-center whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              <button type="button" onclick="openStudentModal('${s.id}')" title="Chỉnh sửa" class="p-2 rounded-lg bg-slate-100 hover:bg-blue-100 dark:bg-slate-700 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-200 hover:text-vvnBlue transition">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="deleteStudent('${s.id}')" title="Chuyển nghỉ học" class="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-900/30 text-rose-600 transition">
                <i data-lucide="user-minus" class="w-3.5 h-3.5"></i>
              </button>
              ${allowed('admin') ? `<button type="button" onclick="permanentlyDeleteStudent('${s.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 dark:hover:bg-red-900/70 text-red-700 dark:text-red-300 transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>` : ''}
            </div>
          </td>
        </tr>`;
      }).join('') || '<tr><td colspan="7" class="p-8 text-center text-slate-500">Không tìm thấy môn sinh nào phù hợp.</td></tr>';

      document.getElementById('studentCount').textContent= list.length+' / '+appData.students.length+' môn sinh';
      document.getElementById('studentsGridWrap').innerHTML=list.map(st=>`<article class="bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3"><div class="flex items-center gap-3"><span class="avatar">${esc(st.name.slice(0,1))}</span><div><strong>${esc(st.name)}</strong><p class="text-xs text-slate-500">${esc(st.studentCode)} · ${esc(st.belt)}</p></div></div><p class="text-sm">${esc(st.clb)} • ${formatVND(st.baseFee)}</p><div class="flex justify-between items-center"><span class="text-sm text-slate-500">${esc(st.status)}</span><div class="flex items-center gap-2"><button class="px-3 py-2 rounded-lg bg-blue-100 text-blue-800 text-xs font-bold" onclick="openStudentModal('${st.id}')">Chỉnh sửa</button>${allowed('admin')?`<button type="button" class="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/40 text-red-700 dark:text-red-300" onclick="permanentlyDeleteStudent('${st.id}')" title="Xóa môn sinh" aria-label="Xóa môn sinh"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`:''}</div></div></article>`).join('');
      setStudentViewMode(studentViewMode);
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
      const stringText=el=>all(el,'t').filter(t=>t.parentNode?.localName!=='rPh').map(t=>t.textContent).join('');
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

    function downloadStudentSampleCSV() {
      if(!guard('admin'))return;
      const a=document.createElement('a');a.href='/mau-nhap-mon-sinh-vovinam.xlsx';a.download='mau-nhap-mon-sinh-vovinam.xlsx';a.click();
    }

    async function importStudentsCSV(e) {
      if(!guard('admin'))return;
      const file=e.target.files?.[0];if(!file)return;
      try{
        if(file.size>2*1024*1024)throw Error('File vượt quá 2 MB.');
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
      const r=appData.students.map(s=>[s.studentCode,s.name,s.dob||s.birthYear,s.cccd,s.address,s.phone,s.personalPhone,s.clb,s.belt,s.examBatch,s.beltDate,s.status,s.baseFee,s.discount,s.gender,s.zaloPhone]);
      downloadCSV('danh-sach-mon-sinh-'+getCurrentMonth()+'.csv',[STUDENT_HEADERS,...r]);showToast('Đã xuất file CSV.');
    }

    function configureStudentExcelUI(){
      const setLabel=(el,label)=>{if(!el)return;const text=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(text)text.textContent=' '+label+' ';};
      setLabel(document.querySelector('button[onclick="downloadStudentSampleCSV()"]'),'File mẫu Excel');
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

    function openStudentModal(stuId = '') {
      if(!guard('admin'))return;
      const s = stuId ? appData.students.find(x => x.id === stuId) : null;
      document.getElementById('studentModalTitle').textContent = s ? 'Cập nhật học sinh' : 'Thêm học sinh mới';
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
      document.getElementById('stuStatus').value = s?.status || 'Đang học';
      document.getElementById('stuAddress').value = s?.address || '';
      document.getElementById('stuDiscount').value=s?.discount||0;
      document.getElementById('stuExamBatch').value=s?.examBatch||'';
      document.getElementById('stuBeltDate').value=s?.beltDate||'';
      document.getElementById('stuPasswordInput').type='password';document.getElementById('stuPasswordInput').value='';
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
        status: document.getElementById('stuStatus').value,
        address: document.getElementById('stuAddress').value.trim(),
        
      };
      if(obj.birthYear&&(!/^(19|20)\d{2}$/.test(obj.birthYear)||obj.birthYear>dateVN().slice(0,4)))return showToast('Năm sinh không hợp lệ.','error');
      if (!obj.name || !obj.studentCode) return showToast('Cần nhập họ tên và mã học sinh.', 'error');
      if(appData.students.some(x=>x.id!==id&&normalizeVN(x.studentCode)===normalizeVN(obj.studentCode))) return showToast('Mã học sinh đã tồn tại.', 'error');
      if(obj.discount>obj.baseFee) return showToast('Miễn giảm không được vượt học phí gốc.', 'error');
      const password=document.getElementById('stuPasswordInput').value;
      if(password&&!validPassword(password))return showToast('Mật khẩu tạm cần từ 12 ký tự.','error');
      if (id) {
        const idx = appData.students.findIndex(x => x.id === id);
        if (idx >= 0) appData.students[idx] = obj;

      } else {
        appData.students.push(obj);

      }
      if(!await saveAppData())return;
      document.getElementById('stuEditId').value=obj.id;
      if(password){
        setBusy(true);
        try{acceptSnapshot(await api('student_password',{studentId:obj.id,password}));showToast('Đã lưu hồ sơ và cấp mật khẩu tạm. Cần đổi ở lần đăng nhập đầu tiên.');}
        catch(e){showToast('Hồ sơ đã lưu nhưng tài khoản chưa cấp được: '+e.message,'error');return;}
        finally{setBusy(false);}
      }else showToast('Đã lưu hồ sơ lên máy chủ.');
      document.getElementById('stuPasswordInput').value='';closeStudentModal();renderStudents();
    }

    async function deleteStudent(stuId) {
      if(!guard('admin'))return;
      const st=appData.students.find(s=>s.id===stuId);if(!st)return;
      if(st.status==='Nghỉ học')return showToast('Môn sinh đang ở trạng thái nghỉ học.','warning');
      if(!confirm('Chuyển '+st.name+' sang Nghỉ học? Lịch sử điểm danh và học phí sẽ được giữ.'))return;
      st.status='Nghỉ học';if(!await saveAppData())return;renderStudents();showToast('Đã chuyển trạng thái Nghỉ học.');
    }

    async function permanentlyDeleteStudent(stuId) {
      if(!guard('admin')||busy||!safeId(stuId))return;
      const st=appData.students.find(s=>s.id===stuId);if(!st)return showToast('Không tìm thấy môn sinh.','warning');
      // Inform the admin early; the server repeats these checks on locked, current data.
      const hasAttendance=Object.values(appData.attendance||{}).some(rows=>Object.values(rows[stuId]||{}).some(Boolean));
      const hasTuition=Object.values(appData.tuition||{}).some(rows=>Object.hasOwn(rows,stuId));
      if(hasAttendance||hasTuition)return showToast('Không thể xóa môn sinh đã có lịch sử điểm danh hoặc học phí. Hãy chuyển sang Nghỉ học.','warning');
      if(!confirm('XÓA VĨNH VIỄN môn sinh '+st.name+' ('+st.studentCode+')? Hồ sơ sẽ bị xóa khỏi danh sách và tài khoản học sinh liên quan sẽ bị khóa. Thao tác này không thể hoàn tác trực tiếp.'))return;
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
      const clubs = Array.from(new Set(appData.students.filter(canAttend).map(s => (s.clb || '').trim()).filter(Boolean))).sort();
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
      return appData.students.filter(s=>canAttend(s)&&(clb==='all'||s.clb.trim()===clb));
    }

    function renderAttendanceTable() {
      populateAttendanceClubFilter();
      const m = getCurrentMonth();
      document.getElementById('attMonthLabel').textContent = formatMonthDisplay(m);
      const sessions = getScheduleDatesForMonth(m, attendanceSchedule);
      const filteredStudents = getFilteredAttendanceStudents();
      const day=document.getElementById('attDaySelect');const prev=day.value;day.innerHTML='<option value="">Chọn buổi</option>'+sessions.filter(x=>x.key<=dateVN()).map(x=>`<option value="${x.key}">${x.dayLabel} ${x.dateLabel}</option>`).join('');day.value=sessions.some(x=>x.key===prev&&x.key<=dateVN())?prev:'';

      document.getElementById('attendanceHeadRow').innerHTML =
        `<th class="px-3 py-3 min-w-[160px] sticky left-0 bg-vvnBlue z-10">Học sinh</th>` +
        sessions.map(s => `<th class="px-2 py-2 text-center whitespace-nowrap leading-tight min-w-[46px]"><div class="text-vvnYellow text-[11px] font-extrabold">${s.dayLabel}</div><div class="text-[10px] font-semibold text-blue-100">${s.dateLabel}</div></th>`).join('') +
        `<th class="px-3 py-3 text-center whitespace-nowrap">% Vắng</th>`;

      document.getElementById('attendanceTableBody').innerHTML = filteredStudents.map(s => {
        const rec = appData.attendance[m]?.[s.id] || {};
        let absent = 0, validTotal = 0;
        const cells = sessions.map(sess => {
          const val = rec[sess.key] || '';
          if (val !== 'L' && val !== '') validTotal++;
          if (val === 'V') absent++;
          const cls = val === 'C' ? 'bg-emerald-500 text-white' : val === 'V' ? 'bg-rose-500 text-white' : val === 'T' ? 'bg-amber-400 text-vvnBlue' : val === 'L' ? 'bg-purple-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400';
          return `<td class="p-1 text-center"><button type="button" onclick="cycleAttendance('${s.id}', '${sess.key}')" aria-label="${esc(s.name)} - ${sess.dateLabel}: ${val||'Chưa điểm danh'}" ${sess.key>dateVN()?'disabled':''} title="${sess.dayLabel} ${sess.dateLabel}" class="w-8 h-8 rounded-lg font-extrabold ${cls}">${val || '-'}</button></td>`;
        }).join('');
        const rate = validTotal > 0 ? Math.round((absent / validTotal) * 100) : 0;
        return `<tr class="hover:bg-blue-50/30 dark:hover:bg-slate-700/30">
          <td class="px-3 py-2 font-bold sticky left-0 bg-white dark:bg-slate-800 z-10">${esc(s.name)}<div class="text-[10px] font-normal text-slate-500">${esc(s.clb)}</div></td>
          ${cells}
          <td class="px-3 py-2 text-center font-extrabold ${rate >= 50 ? 'text-rose-600' : 'text-emerald-600'}">${rate}%</td>
        </tr>`;
      }).join('') || `<tr><td colspan="${sessions.length + 2}" class="p-6 text-center text-slate-500">Không có học sinh nào trong CLB đã chọn.</td></tr>`;
    }

    async function cycleAttendance(stuId, dateKey) {
      if(!canAttend(appData.students.find(s=>s.id===stuId)) || dateKey>dateVN() || !getScheduleDatesForMonth(getCurrentMonth(),attendanceSchedule).some(x=>x.key===dateKey))return;
      const m = getCurrentMonth();
      appData.attendance[m] = appData.attendance[m] || {};
      appData.attendance[m][stuId] = appData.attendance[m][stuId] || {};
      const order = ['', 'C', 'V', 'T', 'L'];
      const cur = appData.attendance[m][stuId][dateKey] || '';
      appData.attendance[m][stuId][dateKey] = order[(order.indexOf(cur) + 1) % order.length];
      if(!await saveAppData())return;
      renderAttendanceTable();
    }

    async function markAllAttendance(val) {
      const m=getCurrentMonth(),date=document.getElementById('attDaySelect').value,students=getFilteredAttendanceStudents();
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
      const rows=getFilteredAttendanceStudents().map(st=>{const rec=appData.attendance[m]?.[st.id]||{};return [st.studentCode,st.name,st.clb,...days.map(x=>rec[x.key]||''),getStudentAbsenceRate(st.id,m)];});
      downloadCSV('diem-danh-'+m+'.csv',[['MaHS','HoTen','CLB',...days.map(x=>x.key),'TyLeVangThang (%)'],...rows]);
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
            <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Miễn thu (Nghỉ học / ≥80% vắng)</div>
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
          { key: 'exempt', label: `Nghỉ học / Miễn thu (${countExempt})`, active: 'bg-slate-700 text-white', idle: 'bg-slate-100 text-slate-600 border border-slate-200' }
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
      downloadCSV('hoc-phi-'+m+'.csv',[['MaHS','HoTen','CLB','CapDai','HocPhiGoc','MienGiam','SoTien','TyLeVang (%)','TrangThai','NgayThu'],...rows]);showToast('Đã xuất CSV học phí.');
    }

    function exportLedgerCSV() {
      if(!guard('admin'))return;
      const rows=appData.ledger.filter(x=>x.date.startsWith(getCurrentMonth())).map(l=>[l.date,l.category,l.note,l.qty,l.price,l.amount]);
      downloadCSV('so-quy-'+getCurrentMonth()+'.csv',[['Ngày','Nhóm','Nội dung','SL','Đơn giá','Thành tiền'],...rows]);showToast('Đã xuất CSV sổ quỹ.');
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
        `Học sinh: ${s.name} (${s.studentCode || ''})`,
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
      if (!zaloUrl) { showToast('Học sinh chưa có SĐT hoặc link Zalo!', 'warning'); return; }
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
    function renderSettings() {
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
      if(!validPassword(password))return showToast('Cần mật khẩu tạm ít nhất 12 ký tự.','warning');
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
      if(!validPassword(password))return showToast('Mật khẩu tạm từ 12 ký tự.','warning');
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
          (visible ? '' : '<span class="absolute text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">Đã ẩn trên trang Học sinh</span>');
      }
    }

    function uploadLogo(e) {
      if(!guard('admin'))return;
      const file = e.target.files?.[0];
      if (!file) return;
      if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>450*1024)return showToast("Chọn PNG, JPEG hoặc WebP dưới 450 KB.","error");
      const r = new FileReader();
      r.onload = async () => { appData.logo = safeImage(r.result); if(!await saveAppData())return; renderLogos(); showToast('Đã cập nhật Logo!'); };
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
      if(!validPassword(password)||!club)return showToast('Chọn CLB và mật khẩu tạm từ 12 ký tự.','warning');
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
      const {adminAccounts,coachAccounts,studentAccounts,...records}=appData;
      const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));a.href=url;a.download='vovinam-backup-'+dateVN()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    async function importBackupJSON(e){
      if(!guard('admin')||busy)return;const file=e.target.files?.[0];if(!file)return;
      try{
        if(file.size>2_700_000)throw Error('File quá lớn.');
        const data=JSON.parse(await file.text());if(!validBackup(data))throw Error('File sao lưu không hợp lệ.');
        if(!confirm('Khôi phục hồ sơ, điểm danh, học phí và sổ quỹ trên máy chủ? Tài khoản và mật khẩu cũ không được nhập.'))return;
        const {adminAccounts,coachAccounts,studentAccounts,...records}=data;
        appData={...emptyData(),...records,students:records.students.map(({password,pass,...st})=>st)};
        if(await saveAppData()){refreshVisible();showToast('Đã khôi phục dữ liệu từ sao lưu lên máy chủ.');}
      }catch(e){showToast(e.message,'error');}finally{e.target.value='';}
    }
    async function exportAuditCSV(){
      if(!guard('admin'))return;
      try{const {rows}=await api('audit');downloadCSV('nhat-ky-'+dateVN()+'.csv',[['Thời gian','Tài khoản','Thao tác','Phiên bản'],...rows.map(x=>[x.created_at,x.display_name,x.event,x.revision])]);}catch(e){showToast(e.message,'error');}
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
      const st=appData.students.find(x=>x.id===currentSession?.studentId);if(st)copyText(st.studentCode+' HP '+formatMonthDisplay(getCurrentMonth()),'nội dung CK');
    }
    function closeStaffReset(){document.getElementById("staffResetModal").classList.add("hidden");}

    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    window.addEventListener('DOMContentLoaded',async()=>{
      try{if(localStorage.getItem(THEME_KEY)==='dark')document.documentElement.classList.add('dark');}catch{}
      configureStudentExcelUI();
      document.getElementById('globalMonthPicker').value=currentMonthVN();
      document.getElementById('stuDob').max=dateVN();document.getElementById('stuBeltDate').max=dateVN();
      renderLogos();switchLoginTab('admin');
      try{
        const result=await api('me');showSession(result);
      }catch(e){
        if(e.status!==401){const el=document.getElementById('loginError');el.textContent=e.message;el.classList.remove('hidden');}
        try{const status=await api('status');if(!status.configured&&status.setupEnabled)document.getElementById('setupPanel').classList.remove('hidden');}catch{}
      }
      if(window.lucide)lucide.createIcons();
      document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeStudentModal();if(!currentSession?.mustChange)closeChangeStudentPwdModal();closeReceiptModal();closeStaffReset();}});
      // Text-only labels for controls missing a connected label.
      document.querySelectorAll('input:not([aria-label]),select:not([aria-label])').forEach(el=>{if(!el.id||el.type==='hidden')return;const label=el.parentElement.querySelector('label');if(label&&!label.htmlFor)label.htmlFor=el.id;else if(!label)el.setAttribute('aria-label',el.placeholder||el.id);});
    });
