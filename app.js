/* ═══════════════════════════════════════════════════
   JAINCO BUILDCON HRMS — APP.JS
   Full frontend application logic
═══════════════════════════════════════════════════ */

'use strict';

/* ══════════════════════════════════
   CONFIGURATION
══════════════════════════════════ */
const CONFIG = {
  // Replace with your Google Apps Script Web App URL after deployment
  GAS_URL: 'YOUR_GAS_WEBAPP_URL_HERE',
  USE_DEMO_DATA: true,          // Set to false when using real GAS backend
  WORK_START_HOUR: 9,           // 9:00 AM
  WORK_START_MIN: 0,
  LATE_THRESHOLD_MIN: 15,       // 15 min grace
  HALF_DAY_HOURS: 4,
  COMPANY_NAME: 'Jainco Buildcon Pvt Ltd',
};

/* ══════════════════════════════════
   DEMO DATA STORE
══════════════════════════════════ */
const DEMO_USERS = [
  { id:'E001', email:'admin@jainco.com',   pass:'admin123',   name:'Rajesh Kumar',   role:'admin',    dept:'HR',           desig:'HR Director',   phone:'9876543210', joinDate:'2020-01-15', status:'active' },
  { id:'E002', email:'manager@jainco.com', pass:'manager123', name:'Priya Sharma',   role:'manager',  dept:'Construction', desig:'Site Manager',  phone:'9876543211', joinDate:'2021-03-01', status:'active' },
  { id:'E003', email:'emp@jainco.com',     pass:'emp123',     name:'Amit Verma',     role:'employee', dept:'Engineering',  desig:'Civil Engineer',phone:'9876543212', joinDate:'2022-06-10', status:'active' },
  { id:'E004', email:'mohan@jainco.com',   pass:'mohan123',   name:'Mohan Singh',    role:'employee', dept:'Construction', desig:'Foreman',       phone:'9876543213', joinDate:'2021-09-15', status:'active' },
  { id:'E005', email:'sunita@jainco.com',  pass:'sunita123',  name:'Sunita Patel',   role:'employee', dept:'Finance',      desig:'Accountant',    phone:'9876543214', joinDate:'2022-01-20', status:'active' },
];

// Generate attendance data for current month
function generateDemoAttendance() {
  const records = [];
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();

  DEMO_USERS.forEach(user => {
    for (let d = 1; d <= Math.min(today, 25); d++) {
      const date = new Date(year, month, d);
      if (date.getDay() === 0 || date.getDay() === 6) continue; // skip weekends
      const rand = Math.random();
      let status = 'present', checkIn = '', checkOut = '', hours = '';
      if (rand < 0.08) { status = 'absent'; }
      else if (rand < 0.15) {
        status = 'late'; checkIn = '09:32'; checkOut = '18:10'; hours = '8h 38m';
      } else if (rand < 0.2) {
        status = 'half-day'; checkIn = '09:10'; checkOut = '13:30'; hours = '4h 20m';
      } else {
        const hh = 9; const mm = String(Math.floor(Math.random()*10)).padStart(2,'0');
        checkIn = `${hh}:${mm}`; checkOut = '18:00'; hours = '8h 50m';
      }
      records.push({
        id: `ATT-${user.id}-${year}${String(month+1).padStart(2,'0')}${String(d).padStart(2,'0')}`,
        empId: user.id, empName: user.name, date: `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,
        checkIn, checkOut, hours, status,
        location: 'Jainco Office, Sector 44, Gurugram'
      });
    }
  });
  return records;
}

const DEMO_LEAVES = [
  { id:'L001', empId:'E003', empName:'Amit Verma',  type:'sick',   start:'2025-01-10', end:'2025-01-12', days:3, reason:'Fever and cold, doctor advised rest.', status:'approved', appliedOn:'2025-01-09', remarks:'Get well soon.' },
  { id:'L002', empId:'E004', empName:'Mohan Singh', type:'casual', start:'2025-01-15', end:'2025-01-15', days:1, reason:'Personal work at home.',               status:'pending',  appliedOn:'2025-01-12', remarks:'' },
  { id:'L003', empId:'E005', empName:'Sunita Patel',type:'paid',   start:'2025-01-20', end:'2025-01-22', days:3, reason:'Family function in hometown.',          status:'approved', appliedOn:'2025-01-15', remarks:'Approved.' },
  { id:'L004', empId:'E003', empName:'Amit Verma',  type:'casual', start:'2025-02-05', end:'2025-02-05', days:1, reason:'Personal errands.',                     status:'rejected', appliedOn:'2025-02-03', remarks:'Short notice, rejected.' },
  { id:'L005', empId:'E004', empName:'Mohan Singh', type:'half',   start:'2025-02-10', end:'2025-02-10', days:0.5, reason:'Doctor appointment in morning.',      status:'pending',  appliedOn:'2025-02-08', remarks:'' },
];

const DEMO_LEAVE_BALANCE = {
  casual:  { total:12, taken:3, balance:9 },
  sick:    { total:12, taken:5, balance:7 },
  paid:    { total:15, taken:6, balance:9 },
  half:    { total:6,  taken:1, balance:5 },
  comp:    { total:5,  taken:0, balance:5 },
};

const DEMO_HOLIDAYS = [
  { date:'2025-01-26', name:'Republic Day' },
  { date:'2025-03-25', name:'Holi' },
  { date:'2025-04-14', name:'Dr. Ambedkar Jayanti' },
  { date:'2025-08-15', name:'Independence Day' },
  { date:'2025-10-02', name:'Gandhi Jayanti' },
  { date:'2025-10-23', name:'Dussehra' },
  { date:'2025-11-12', name:'Diwali' },
  { date:'2025-12-25', name:'Christmas' },
];

/* ══════════════════════════════════
   APP STATE
══════════════════════════════════ */
let appState = {
  currentUser: null,
  employees: [...DEMO_USERS],
  attendance: generateDemoAttendance(),
  leaves: [...DEMO_LEAVES],
  leaveBalance: { ...DEMO_LEAVE_BALANCE },
  notifications: [],
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  pendingApprovalAction: null,
  charts: {},
};

/* ══════════════════════════════════
   UTILITY FUNCTIONS
══════════════════════════════════ */
const $ = id => document.getElementById(id);
const show = el => { if(typeof el === 'string') el = $(el); if(el) el.classList.remove('hidden'); };
const hide = el => { if(typeof el === 'string') el = $(el); if(el) el.classList.add('hidden'); };

function formatDate(d) {
  if (!d) return '--';
  const dt = new Date(d);
  return dt.toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
}
function formatTime(t) { return t || '--:--'; }
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

function leaveTypeLabel(type) {
  const map = { casual:'Casual Leave', sick:'Sick Leave', paid:'Paid Leave', half:'Half Day', comp:'Comp Off' };
  return map[type] || capitalize(type);
}

function businessDays(start, end) {
  let count = 0;
  const cur = new Date(start);
  const fin = new Date(end);
  fin.setHours(23,59,59);
  while (cur <= fin) {
    const d = cur.getDay();
    if (d !== 0 && d !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

function showToast(msg, type = 'info', duration = 3500) {
  const icons = { success:'fa-check-circle', error:'fa-circle-xmark', info:'fa-circle-info', warning:'fa-triangle-exclamation' };
  const container = $('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa ${icons[type]||icons.info}" style="color:var(--accent)"></i> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.35s ease forwards';
    setTimeout(() => toast.remove(), 350);
  }, duration);
}

function showAlert(elId, msg, type='error') {
  const el = $(elId);
  if (!el) return;
  el.className = `alert ${type}`;
  el.innerHTML = `<i class="fa ${type==='error'?'fa-circle-xmark':type==='success'?'fa-check-circle':'fa-circle-info'}"></i> ${msg}`;
  show(el);
  setTimeout(() => hide(el), 4000);
}

function closeModal(id) { hide($(id)); }
function openModal(id)  { show($(id)); }

/* ══════════════════════════════════
   BACKEND: GAS CALL WRAPPER
══════════════════════════════════ */
async function gasCall(action, data = {}) {
  if (CONFIG.USE_DEMO_DATA) return { success: true }; // bypass in demo mode
  try {
    const res = await fetch(CONFIG.GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...data }),
    });
    return await res.json();
  } catch (e) {
    console.error('GAS Error:', e);
    return { success: false, error: e.message };
  }
}

/* ══════════════════════════════════
   THEME SYSTEM
══════════════════════════════════ */
function initTheme() {
  const saved = localStorage.getItem('hrms_theme') || 'dark';
  applyTheme(saved);
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === saved);
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.theme);
      document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('hrms_theme', theme);
  // Re-draw charts after theme change
  setTimeout(() => { if (appState.currentUser) rebuildCharts(); }, 100);
}

/* ══════════════════════════════════
   AUTHENTICATION
══════════════════════════════════ */
function handleLogin() {
  const email = $('loginEmail').value.trim().toLowerCase();
  const pass  = $('loginPass').value;
  const btn   = $('loginBtn');

  if (!email || !pass) { showAlert('loginAlert', 'Please fill in all fields.'); return; }

  btn.innerHTML = '<span class="spinner"></span> Signing in...';
  btn.disabled = true;

  setTimeout(() => {
    const user = appState.employees.find(e => e.email.toLowerCase() === email && e.pass === pass);
    if (user) {
      if ($('rememberMe').checked) localStorage.setItem('hrms_user', JSON.stringify(user));
      sessionStorage.setItem('hrms_user', JSON.stringify(user));
      appState.currentUser = user;
      bootApp();
    } else {
      showAlert('loginAlert', 'Invalid email or password. Please try again.');
      btn.innerHTML = '<span>Sign In</span><i class="fa fa-arrow-right"></i>';
      btn.disabled = false;
    }
  }, 900);
}

function handleLogout() {
  sessionStorage.removeItem('hrms_user');
  localStorage.removeItem('hrms_user');
  appState.currentUser = null;
  hide($('appShell')); $('appShell').classList.remove('active');
  show($('loginScreen')); $('loginScreen').classList.add('active');
  // Clear form
  $('loginEmail').value = '';
  $('loginPass').value = '';
  showToast('Signed out successfully.', 'info');
}

function checkAutoLogin() {
  const stored = sessionStorage.getItem('hrms_user') || localStorage.getItem('hrms_user');
  if (stored) { appState.currentUser = JSON.parse(stored); bootApp(); }
}

function bootApp() {
  hide($('loginScreen')); $('loginScreen').classList.remove('active');
  show($('appShell')); $('appShell').classList.add('active');
  setupUserUI();
  setupRBAC();
  navigateTo('dashboard');
  startClock();
  detectLocation();
  loadDashboardData();
  initNotifications();
}

// Password toggle
$('togglePass').addEventListener('click', () => {
  const input = $('loginPass');
  input.type = input.type === 'password' ? 'text' : 'password';
});

$('forgotLink').addEventListener('click', e => { e.preventDefault(); openModal('forgotModal'); });

function closeForgotModal() { closeModal('forgotModal'); }
function sendResetEmail() {
  const email = $('resetEmail').value.trim();
  if (!email) { showToast('Please enter your email.', 'warning'); return; }
  showToast('Password reset link sent to ' + email, 'success');
  closeForgotModal();
}

// Enter key on login
$('loginPass').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });
$('loginEmail').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });

/* ══════════════════════════════════
   USER UI SETUP
══════════════════════════════════ */
function setupUserUI() {
  const u = appState.currentUser;
  const initial = u.name.charAt(0).toUpperCase();
  $('sidebarAvatar').textContent = initial;
  $('sidebarName').textContent   = u.name;
  $('sidebarRole').textContent   = capitalize(u.role);
  $('headerAvatar').textContent  = initial;
  $('headerName').textContent    = u.name.split(' ')[0];
  $('headerRole').textContent    = capitalize(u.role);

  // Profile page
  $('profileAvatarBig').textContent = initial;
  $('profileName').textContent      = u.name;
  $('profileDesig').textContent     = u.desig;
  $('profName').value   = u.name;
  $('profEmail').value  = u.email;
  $('profPhone').value  = u.phone || '';
  $('profDept').value   = u.dept || '';
}

function setupRBAC() {
  const role = appState.currentUser.role;
  const adminSection = $('adminNavSection');
  if (role === 'employee') {
    // Hide admin-only nav items
    adminSection.querySelector('[data-page="employees"]').style.display = 'none';
    adminSection.querySelector('[data-page="approvals"]').style.display = 'none';
  }
}

/* ══════════════════════════════════
   NAVIGATION
══════════════════════════════════ */
function navigateTo(page) {
  // Update active state
  document.querySelectorAll('.nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.page === page);
  });

  // Show page
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = $(`page-${page}`);
  if (target) target.classList.add('active');

  // Update header title
  const titles = {
    dashboard:'Dashboard', attendance:'Attendance', leave:'Leave Management',
    employees:'Employee Management', approvals:'Leave Approvals', reports:'Reports & Analytics',
    profile:'My Profile'
  };
  $('pageTitle').textContent = titles[page] || capitalize(page);

  // Load page data
  const loaders = {
    dashboard: loadDashboardData,
    attendance: loadAttendancePage,
    leave: loadLeavePage,
    employees: loadEmployeesPage,
    approvals: loadApprovalsPage,
    reports: loadReportsPage,
    profile: loadProfilePage,
  };
  if (loaders[page]) loaders[page]();

  // Close dropdowns
  hide($('notifDropdown')); hide($('profileDropdown'));

  // Mobile: close sidebar
  closeMobileSidebar();
}

// Sidebar nav click handlers
document.querySelectorAll('.nav-item[data-page]').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    if (item.id === 'logoutBtn') return;
    navigateTo(item.dataset.page);
  });
});

// Sidebar toggle (desktop)
$('sidebarToggle').addEventListener('click', () => {
  $('sidebar').classList.toggle('collapsed');
});

// Mobile menu
$('mobileMenuBtn').addEventListener('click', () => {
  $('sidebar').classList.add('mobile-open');
  $('sidebarOverlay').classList.remove('hidden');
});
function closeMobileSidebar() {
  $('sidebar').classList.remove('mobile-open');
  $('sidebarOverlay').classList.add('hidden');
}

// Profile dropdown
$('headerProfile').addEventListener('click', e => {
  e.stopPropagation();
  $('profileDropdown').classList.toggle('hidden');
  hide($('notifDropdown'));
});

// Notification dropdown
$('notifBtn').addEventListener('click', e => {
  e.stopPropagation();
  $('notifDropdown').classList.toggle('hidden');
  hide($('profileDropdown'));
});

document.addEventListener('click', () => {
  hide($('notifDropdown')); hide($('profileDropdown'));
});

/* ══════════════════════════════════
   REAL-TIME CLOCK
══════════════════════════════════ */
function startClock() {
  function tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2,'0');
    const mm = String(now.getMinutes()).padStart(2,'0');
    const ss = String(now.getSeconds()).padStart(2,'0');
    const timeEl = $('liveTime'); if(timeEl) timeEl.textContent = `${hh}:${mm}:${ss}`;
    const dateEl = $('liveDate'); if(dateEl) dateEl.textContent = now.toLocaleDateString('en-IN',{ weekday:'long', year:'numeric', month:'long', day:'numeric' });
  }
  tick(); setInterval(tick, 1000);
}

/* ══════════════════════════════════
   GEOLOCATION
══════════════════════════════════ */
function detectLocation() {
  if (!navigator.geolocation) { const el=$('locationText'); if(el) el.textContent='Location unavailable'; return; }
  navigator.geolocation.getCurrentPosition(pos => {
    const { latitude, longitude } = pos.coords;
    fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`)
      .then(r => r.json())
      .then(data => {
        const el = $('locationText');
        if (el) el.textContent = data.display_name?.split(',').slice(0,3).join(', ') || 'Office Location';
      })
      .catch(() => { const el=$('locationText'); if(el) el.textContent='Office — Sector 44, Gurugram'; });
  }, () => { const el=$('locationText'); if(el) el.textContent='Office — Sector 44, Gurugram'; });
}

/* ══════════════════════════════════
   DASHBOARD
══════════════════════════════════ */
function loadDashboardData() {
  const employees = appState.employees;
  const today = todayStr();
  const todayAtt = appState.attendance.filter(a => a.date === today);
  const presentToday  = todayAtt.filter(a => a.status === 'present' || a.status === 'late' || a.status === 'half-day').length;
  const absentToday   = employees.length - presentToday;
  const onLeave       = appState.leaves.filter(l => l.status === 'approved' && l.start <= today && l.end >= today).length;
  const pending       = appState.leaves.filter(l => l.status === 'pending').length;

  animateNumber('stat-total',   employees.length);
  animateNumber('stat-present', presentToday);
  animateNumber('stat-absent',  Math.max(0, absentToday - onLeave));
  animateNumber('stat-leave',   onLeave);
  $('stat-pending').textContent = pending;

  // Update badges
  $('leaveBadge').textContent    = pending;
  $('approvalBadge').textContent = pending;

  buildAttendanceChart();
  buildLeaveChart();
  buildCalendar();
  buildRecentActivity();
}

function animateNumber(id, target) {
  const el = $(id);
  if (!el) return;
  const start = 0; const duration = 800;
  const step = timestamp => {
    if (!step.start) step.start = timestamp;
    const progress = Math.min((timestamp - step.start) / duration, 1);
    el.textContent = Math.floor(progress * target);
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ══════════════════════════════════
   CHARTS
══════════════════════════════════ */
function getChartColors() {
  const theme = document.documentElement.getAttribute('data-theme');
  if (theme === 'light') return { grid:'rgba(0,0,0,0.06)', text:'rgba(26,26,46,0.6)' };
  if (theme === 'colorful') return { grid:'rgba(255,152,0,0.1)', text:'rgba(255,245,224,0.5)' };
  return { grid:'rgba(255,255,255,0.06)', text:'rgba(232,234,246,0.5)' };
}

function buildAttendanceChart() {
  const ctx = $('attendanceChart');
  if (!ctx) return;
  if (appState.charts.attendance) appState.charts.attendance.destroy();

  const months = ['Aug','Sep','Oct','Nov','Dec','Jan'];
  const colors = getChartColors();

  appState.charts.attendance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        { label:'Present', data:[88,85,90,87,92,94], backgroundColor:'rgba(105,240,174,0.7)', borderRadius:6 },
        { label:'Absent',  data:[8,10,6,9,4,3],       backgroundColor:'rgba(255,82,82,0.7)',   borderRadius:6 },
        { label:'Leave',   data:[4,5,4,4,4,3],         backgroundColor:'rgba(255,215,64,0.7)', borderRadius:6 },
      ]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ display:false } },
      scales: {
        x:{ stacked:true, grid:{ color:colors.grid }, ticks:{ color:colors.text } },
        y:{ stacked:true, grid:{ color:colors.grid }, ticks:{ color:colors.text } }
      }
    }
  });
}

function buildLeaveChart() {
  const ctx = $('leaveChart');
  if (!ctx) return;
  if (appState.charts.leave) appState.charts.leave.destroy();

  appState.charts.leave = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Casual','Sick','Paid','Half Day','Comp Off'],
      datasets:[{ data:[3,5,6,1,0], backgroundColor:['#4fc3f7','#69f0ae','#ffd740','#ff9800','#ea80fc'], borderWidth:0, hoverOffset:8 }]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ position:'bottom', labels:{ color:getChartColors().text, font:{size:11}, padding:12 } } },
      cutout:'68%'
    }
  });
}

function updateLeaveChart() { buildLeaveChart(); }

function rebuildCharts() {
  buildAttendanceChart();
  buildLeaveChart();
}

/* ══════════════════════════════════
   ATTENDANCE CALENDAR
══════════════════════════════════ */
function buildCalendar() {
  const container = $('calendarGrid');
  if (!container) return;
  const { calYear:yr, calMonth:mo } = appState;
  $('calMonthLabel').textContent = new Date(yr, mo).toLocaleDateString('en-IN',{ month:'long', year:'numeric' });

  const days = ['S','M','T','W','T','F','S'];
  let html = days.map(d => `<div class="cal-day-header">${d}</div>`).join('');

  const firstDay = new Date(yr, mo, 1).getDay();
  const daysInMonth = new Date(yr, mo+1, 0).getDate();
  const prevDays = new Date(yr, mo, 0).getDate();
  const today = new Date();

  // Prev month fillers
  for (let i = firstDay - 1; i >= 0; i--) {
    html += `<div class="cal-day other-month">${prevDays - i}</div>`;
  }

  const empId = appState.currentUser?.id;
  const todayStr2 = todayStr();

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${yr}-${String(mo+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const att = appState.attendance.find(a => a.empId === empId && a.date === dateStr);
    const leave = appState.leaves.find(l => l.empId === empId && l.status === 'approved' && l.start <= dateStr && l.end >= dateStr);
    const holiday = DEMO_HOLIDAYS.find(h => h.date === dateStr);
    const isToday = dateStr === todayStr2;
    const dow = new Date(yr, mo, d).getDay();
    const isWeekend = dow === 0 || dow === 6;

    let cls = 'cal-day';
    if (isToday) cls += ' today';
    if (holiday) cls += ' holiday';
    else if (leave) cls += ' leave';
    else if (att) cls += ` ${att.status === 'half-day' ? 'leave' : att.status}`;
    else if (isWeekend) cls += ' other-month';

    const title = holiday ? holiday.name : leave ? 'On Leave' : att ? capitalize(att.status) : '';
    html += `<div class="${cls}" title="${title}">${d}</div>`;
  }

  // Next month fillers
  const totalCells = firstDay + daysInMonth;
  const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  for (let d = 1; d <= remaining; d++) html += `<div class="cal-day other-month">${d}</div>`;

  container.innerHTML = html;
}

function calPrev() { if (appState.calMonth === 0) { appState.calMonth=11; appState.calYear--; } else appState.calMonth--; buildCalendar(); }
function calNext() { if (appState.calMonth === 11) { appState.calMonth=0; appState.calYear++; } else appState.calMonth++; buildCalendar(); }

/* ══════════════════════════════════
   RECENT ACTIVITY
══════════════════════════════════ */
function buildRecentActivity() {
  const container = $('recentActivity');
  if (!container) return;
  const empId = appState.currentUser?.id;
  const role  = appState.currentUser?.role;

  let records = role === 'employee'
    ? appState.attendance.filter(a => a.empId === empId)
    : appState.attendance;

  records = records.slice(-8).reverse();

  if (!records.length) {
    container.innerHTML = '<div class="empty-state"><i class="fa fa-clock"></i><p>No recent activity</p></div>';
    return;
  }

  container.innerHTML = records.map(r => `
    <div class="activity-item">
      <div class="act-dot ${r.status === 'present' || r.status === 'late' ? 'in' : r.status === 'absent' ? 'out' : 'leave'}"></div>
      <div>
        <div class="act-text">${role !== 'employee' ? `<strong>${r.empName}</strong> — ` : ''}${capitalize(r.status)} ${r.checkIn ? '• In: '+r.checkIn : ''} ${r.checkOut ? '• Out: '+r.checkOut : ''}</div>
        <div class="act-time">${formatDate(r.date)}</div>
      </div>
    </div>
  `).join('');
}

/* ══════════════════════════════════
   ATTENDANCE PAGE
══════════════════════════════════ */
function loadAttendancePage() {
  checkTodayAttendance();
  renderAttendanceTable();
  // Set default month filter
  const now = new Date();
  $('attMonthFilter').value = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
}

function checkTodayAttendance() {
  const empId = appState.currentUser.id;
  const today = todayStr();
  const rec = appState.attendance.find(a => a.empId === empId && a.date === today);

  if (rec) {
    $('checkinTime').textContent  = rec.checkIn  || '--:--';
    $('checkoutTime').textContent = rec.checkOut || '--:--';
    $('totalHours').textContent   = rec.hours    || '0h 0m';

    if (rec.checkIn && rec.checkOut) {
      setBadge('checked-out', 'Checked Out');
      hide($('checkInBtn')); hide($('checkOutBtn'));
    } else if (rec.checkIn) {
      setBadge('present', 'Checked In');
      hide($('checkInBtn')); show($('checkOutBtn'));
    } else {
      setBadge('absent', 'Not Checked In');
      show($('checkInBtn')); hide($('checkOutBtn'));
    }
  } else {
    setBadge('absent', 'Not Checked In');
    show($('checkInBtn')); hide($('checkOutBtn'));
  }
}

function setBadge(cls, text) {
  const el = $('todayStatusBadge');
  el.className = `status-badge ${cls}`;
  el.textContent = text;
}

function handleCheckIn() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2,'0');
  const mm = String(now.getMinutes()).padStart(2,'0');
  const timeStr = `${hh}:${mm}`;
  const today = todayStr();
  const emp = appState.currentUser;

  // Determine status
  const scheduledStart = new Date(); scheduledStart.setHours(CONFIG.WORK_START_HOUR, CONFIG.WORK_START_MIN, 0);
  const lateThreshold  = new Date(scheduledStart.getTime() + CONFIG.LATE_THRESHOLD_MIN * 60000);
  const status = now > lateThreshold ? 'late' : 'present';

  const existing = appState.attendance.find(a => a.empId === emp.id && a.date === today);
  if (existing) { existing.checkIn = timeStr; existing.status = status; }
  else {
    appState.attendance.push({
      id: `ATT-${emp.id}-${today.replace(/-/g,'')}`,
      empId: emp.id, empName: emp.name, date: today,
      checkIn: timeStr, checkOut: '', hours: '',
      status, location: $('locationText')?.textContent || 'Office'
    });
  }

  gasCall('checkIn', { empId: emp.id, time: timeStr, date: today, status });
  addNotification(`You checked in at ${timeStr}`, status === 'late' ? 'warning' : 'info');
  showToast(`Checked in at ${timeStr}${status==='late'?' (Late)':''}`, status==='late'?'warning':'success');
  checkTodayAttendance();
  renderAttendanceTable();
}

function handleCheckOut() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2,'0');
  const mm = String(now.getMinutes()).padStart(2,'0');
  const timeStr = `${hh}:${mm}`;
  const today = todayStr();
  const emp = appState.currentUser;

  const rec = appState.attendance.find(a => a.empId === emp.id && a.date === today);
  if (!rec) { showToast('No check-in record found!', 'error'); return; }

  rec.checkOut = timeStr;
  // Calculate hours
  const [inH, inM] = rec.checkIn.split(':').map(Number);
  const [outH, outM] = timeStr.split(':').map(Number);
  const totalMins = (outH * 60 + outM) - (inH * 60 + inM);
  const h = Math.floor(totalMins / 60); const m = totalMins % 60;
  rec.hours = `${h}h ${m}m`;
  if (totalMins < CONFIG.HALF_DAY_HOURS * 60) rec.status = 'half-day';

  gasCall('checkOut', { empId: emp.id, time: timeStr, date: today, hours: rec.hours });
  addNotification(`You checked out at ${timeStr}. Total: ${rec.hours}`, 'info');
  showToast(`Checked out at ${timeStr}. Total: ${rec.hours}`, 'success');
  checkTodayAttendance();
  renderAttendanceTable();
}

function renderAttendanceTable() {
  const body = $('attendanceTableBody');
  const empId = appState.currentUser.id;
  const role  = appState.currentUser.role;

  let records = role === 'employee'
    ? appState.attendance.filter(a => a.empId === empId)
    : appState.attendance;

  const filter = $('attMonthFilter')?.value;
  if (filter) records = records.filter(a => a.date.startsWith(filter));

  records = records.sort((a,b) => b.date.localeCompare(a.date));

  if (!records.length) {
    body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text-muted)">No records found</td></tr>`;
    return;
  }

  body.innerHTML = records.map(r => `
    <tr>
      <td>${formatDate(r.date)}</td>
      <td>${new Date(r.date).toLocaleDateString('en-IN',{weekday:'short'})}</td>
      <td>${formatTime(r.checkIn)}</td>
      <td>${formatTime(r.checkOut)}</td>
      <td>${r.hours||'--'}</td>
      <td><span style="font-size:0.75rem">${r.location||'--'}</span></td>
      <td><span class="chip ${r.status||'absent'}">${capitalize(r.status||'absent')}</span></td>
    </tr>
  `).join('');
}

function filterAttendance() { renderAttendanceTable(); }

/* ══════════════════════════════════
   LEAVE PAGE
══════════════════════════════════ */
function loadLeavePage() {
  renderLeaveBalance();
  renderMyLeaves();
  // Set min dates
  const today = todayStr();
  $('leaveStart').min = today;
  $('leaveEnd').min   = today;
  $('leaveStart').addEventListener('change', calcLeaveDays);
  $('leaveEnd').addEventListener('change', calcLeaveDays);
  $('leaveType').addEventListener('change', () => {
    $('halfDayOptions').style.display = $('leaveType').value === 'half' ? 'block' : 'none';
  });
  $('leaveDoc').addEventListener('change', e => {
    $('fileName').textContent = e.target.files[0]?.name || '';
  });
}

function renderLeaveBalance() {
  const container = $('leaveBalanceGrid');
  if (!container) return;
  const bal = appState.leaveBalance;
  const types = [
    { key:'casual', label:'Casual Leave',  icon:'fa-coffee' },
    { key:'sick',   label:'Sick Leave',    icon:'fa-kit-medical' },
    { key:'paid',   label:'Paid Leave',    icon:'fa-calendar-check' },
    { key:'half',   label:'Half Day',      icon:'fa-circle-half-stroke' },
    { key:'comp',   label:'Comp Off',      icon:'fa-clock-rotate-left' },
  ];

  container.innerHTML = types.map(t => {
    const b = bal[t.key]; if (!b) return '';
    const pct = Math.round((b.balance / b.total) * 100);
    return `
      <div class="balance-card">
        <div class="balance-title"><i class="fa ${t.icon}"></i> ${t.label}</div>
        <div class="balance-num">${b.balance}</div>
        <div class="balance-sub">${b.taken} used / ${b.total} total</div>
        <div class="balance-bar"><div class="balance-bar-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('');
}

function calcLeaveDays() {
  const start = $('leaveStart').value;
  const end   = $('leaveEnd').value;
  if (!start || !end) { hide($('leaveDaysPreview')); return; }
  if (end < start) { $('leaveEnd').value = start; return; }
  const days = businessDays(start, end);
  const preview = $('leaveDaysPreview');
  preview.textContent = `📅 ${days} working day${days!==1?'s':''} (${formatDate(start)} → ${formatDate(end)})`;
  preview.style.display = 'block';
}

function submitLeave() {
  const type   = $('leaveType').value;
  const start  = $('leaveStart').value;
  const end    = $('leaveEnd').value;
  const reason = $('leaveReason').value.trim();

  if (!type)   { showAlert('leaveFormAlert', 'Please select a leave type.'); return; }
  if (!start)  { showAlert('leaveFormAlert', 'Please select a start date.'); return; }
  if (!end)    { showAlert('leaveFormAlert', 'Please select an end date.'); return; }
  if (!reason) { showAlert('leaveFormAlert', 'Please provide a reason.'); return; }

  const emp = appState.currentUser;
  const days = type === 'half' ? 0.5 : businessDays(start, end);

  // Check balance
  const bal = appState.leaveBalance[type];
  if (bal && bal.balance < days) {
    showAlert('leaveFormAlert', `Insufficient ${leaveTypeLabel(type)} balance. Available: ${bal.balance} days.`);
    return;
  }

  const leave = {
    id: `L${Date.now()}`, empId: emp.id, empName: emp.name, type, start, end,
    days, reason, status:'pending',
    appliedOn: todayStr(), remarks: ''
  };

  appState.leaves.push(leave);
  gasCall('applyLeave', leave);

  addNotification(`Leave application submitted for ${leaveTypeLabel(type)}`, 'info');
  showToast('Leave application submitted successfully!', 'success');
  showAlert('leaveFormAlert', 'Leave application submitted! Awaiting approval.', 'success');

  // Reset form
  $('leaveType').value = ''; $('leaveStart').value = ''; $('leaveEnd').value = '';
  $('leaveReason').value = ''; hide($('leaveDaysPreview'));
  $('leaveBadge').textContent   = String(appState.leaves.filter(l=>l.status==='pending').length);
  $('approvalBadge').textContent = $('leaveBadge').textContent;

  renderMyLeaves();
}

function renderMyLeaves() {
  const container = $('myLeavesContainer');
  if (!container) return;
  const empId  = appState.currentUser.id;
  const filter = $('leaveHistFilter')?.value || 'all';

  let leaves = appState.leaves.filter(l => l.empId === empId);
  if (filter !== 'all') leaves = leaves.filter(l => l.status === filter);
  leaves = leaves.sort((a,b) => b.appliedOn.localeCompare(a.appliedOn));

  if (!leaves.length) {
    container.innerHTML = '<div class="empty-state"><i class="fa fa-calendar-xmark"></i><p>No leave records found</p></div>';
    return;
  }
  container.innerHTML = leaves.map(l => `
    <div class="leave-request-card">
      <div>
        <div class="lr-type">${leaveTypeLabel(l.type)}</div>
        <div class="lr-dates"><i class="fa fa-calendar" style="margin-right:4px"></i>${formatDate(l.start)} ${l.start!==l.end?'→ '+formatDate(l.end):''} (${l.days} day${l.days!==1?'s':''})</div>
        <div class="lr-reason">${l.reason}</div>
        ${l.remarks ? `<div class="lr-reason" style="color:var(--accent)"><i class="fa fa-comment"></i> ${l.remarks}</div>` : ''}
      </div>
      <div>
        <span class="chip ${l.status}">${capitalize(l.status)}</span>
        <div style="font-size:0.7rem;color:var(--text-muted);margin-top:0.3rem;text-align:right">Applied: ${formatDate(l.appliedOn)}</div>
      </div>
    </div>
  `).join('');
}

/* ══════════════════════════════════
   EMPLOYEES PAGE (ADMIN)
══════════════════════════════════ */
function loadEmployeesPage() {
  renderEmployeesTable(appState.employees);
  // Populate corrEmp selector
  const sel = $('corrEmp');
  if (sel) sel.innerHTML = appState.employees.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
  const repEmp = $('reportEmp');
  if (repEmp) repEmp.innerHTML = `<option value="all">All Employees</option>` + appState.employees.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
}

function renderEmployeesTable(employees) {
  const body = $('empTableBody');
  if (!employees.length) {
    body.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:2rem;color:var(--text-muted)">No employees found</td></tr>`;
    return;
  }
  body.innerHTML = employees.map(e => `
    <tr>
      <td><strong>${e.id}</strong></td>
      <td>${e.name}</td>
      <td>${e.dept}</td>
      <td>${e.desig}</td>
      <td>${e.email}</td>
      <td>${e.phone||'--'}</td>
      <td><span class="chip ${e.status||'active'}">${capitalize(e.status||'active')}</span></td>
      <td>
        <div class="action-btns">
          <button class="action-btn edit"   onclick="editEmployee('${e.id}')"   title="Edit"><i class="fa fa-pencil"></i></button>
          <button class="action-btn delete" onclick="deleteEmployee('${e.id}')" title="Delete"><i class="fa fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('');
}

function filterEmployees() {
  const q = $('empSearch').value.toLowerCase();
  const filtered = appState.employees.filter(e =>
    e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) ||
    e.dept.toLowerCase().includes(q) || e.id.toLowerCase().includes(q)
  );
  renderEmployeesTable(filtered);
}

let editingEmpId = null;
function openAddEmployee() {
  editingEmpId = null;
  $('empModalTitle').textContent = 'Add Employee';
  ['em-name','em-email','em-phone','em-desig','em-pass'].forEach(id => $(id).value = '');
  $('em-dept').value = 'Construction'; $('em-role').value = 'employee';
  openModal('empModal');
}

function editEmployee(id) {
  const emp = appState.employees.find(e => e.id === id);
  if (!emp) return;
  editingEmpId = id;
  $('empModalTitle').textContent = 'Edit Employee';
  $('em-name').value  = emp.name;
  $('em-email').value = emp.email;
  $('em-phone').value = emp.phone || '';
  $('em-dept').value  = emp.dept;
  $('em-desig').value = emp.desig;
  $('em-role').value  = emp.role;
  $('em-pass').value  = '';
  openModal('empModal');
}

function saveEmployee() {
  const name  = $('em-name').value.trim();
  const email = $('em-email').value.trim().toLowerCase();
  const phone = $('em-phone').value.trim();
  const dept  = $('em-dept').value;
  const desig = $('em-desig').value.trim();
  const role  = $('em-role').value;
  const pass  = $('em-pass').value;

  if (!name || !email) { showAlert('empModalAlert', 'Name and email are required.'); return; }
  if (!editingEmpId && !pass) { showAlert('empModalAlert', 'Password is required for new employee.'); return; }

  if (editingEmpId) {
    const emp = appState.employees.find(e => e.id === editingEmpId);
    Object.assign(emp, { name, email, phone, dept, desig, role });
    if (pass) emp.pass = pass;
    gasCall('updateEmployee', emp);
    showToast('Employee updated successfully.', 'success');
  } else {
    const newId = `E${String(appState.employees.length + 1).padStart(3,'0')}`;
    const newEmp = { id:newId, name, email, phone, dept, desig, role, pass, joinDate:todayStr(), status:'active' };
    appState.employees.push(newEmp);
    gasCall('addEmployee', newEmp);
    addNotification(`New employee ${name} added.`, 'info');
    showToast('Employee added successfully.', 'success');
  }

  closeModal('empModal');
  loadEmployeesPage();
  loadDashboardData();
}

function deleteEmployee(id) {
  if (!confirm('Are you sure you want to delete this employee?')) return;
  appState.employees = appState.employees.filter(e => e.id !== id);
  gasCall('deleteEmployee', { id });
  showToast('Employee deleted.', 'info');
  loadEmployeesPage();
  loadDashboardData();
}

/* Bulk CSV Upload */
function openCSVUpload() { openModal('csvModal'); }
function downloadSampleCSV() {
  const csv = 'Name,Email,Phone,Department,Designation,Role,JoinDate\nJohn Doe,john@jainco.com,9876543210,Construction,Engineer,employee,2025-01-01\n';
  const blob = new Blob([csv], { type:'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sample_employees.csv';
  a.click();
}

let csvData = [];
function previewCSV() {
  const file = $('csvFile').files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const lines = e.target.result.split('\n').filter(l => l.trim());
    const headers = lines[0].split(',').map(h => h.trim());
    csvData = lines.slice(1).map(line => {
      const vals = line.split(',').map(v => v.trim());
      return headers.reduce((obj, h, i) => { obj[h] = vals[i]||''; return obj; }, {});
    });
    $('csvPreview').innerHTML = `
      <p style="font-size:0.8rem;margin-bottom:0.5rem;color:var(--text-muted)">${csvData.length} records found</p>
      <div class="table-responsive"><table class="data-table csv-preview-table">
        <thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${csvData.slice(0,5).map(r=>`<tr>${headers.map(h=>`<td>${r[h]||''}</td>`).join('')}</tr>`).join('')}
        ${csvData.length>5?`<tr><td colspan="${headers.length}" style="text-align:center;opacity:0.6">...and ${csvData.length-5} more</td></tr>`:''}</tbody>
      </table></div>`;
    $('csvUploadBtn').disabled = false;
  };
  reader.readAsText(file);
}

function uploadCSV() {
  if (!csvData.length) return;
  let added = 0;
  csvData.forEach(row => {
    if (!row.Name || !row.Email) return;
    const newId = `E${String(appState.employees.length + added + 1).padStart(3,'0')}`;
    appState.employees.push({
      id: newId, name: row.Name, email: row.Email.toLowerCase(),
      phone: row.Phone||'', dept: row.Department||'General',
      desig: row.Designation||'Employee', role: (row.Role||'employee').toLowerCase(),
      pass: 'jainco123', joinDate: row.JoinDate||todayStr(), status:'active'
    });
    added++;
  });
  gasCall('bulkAddEmployees', { employees: csvData });
  showToast(`${added} employees added successfully!`, 'success');
  closeModal('csvModal');
  loadEmployeesPage(); loadDashboardData();
  csvData = []; $('csvPreview').innerHTML = ''; $('csvUploadBtn').disabled = true;
}

/* ══════════════════════════════════
   APPROVALS PAGE
══════════════════════════════════ */
function loadApprovalsPage() {
  renderApprovals();
}

function renderApprovals() {
  const container = $('approvalsContainer');
  if (!container) return;
  const filter = $('approvalFilter')?.value || 'pending';
  const role = appState.currentUser.role;

  let leaves = filter === 'all' ? appState.leaves : appState.leaves.filter(l => l.status === filter);
  leaves = leaves.sort((a,b) => b.appliedOn.localeCompare(a.appliedOn));

  if (!leaves.length) {
    container.innerHTML = '<div class="empty-state"><i class="fa fa-check-circle"></i><p>No leave requests found</p></div>';
    return;
  }

  container.innerHTML = leaves.map(l => `
    <div class="approval-card">
      <div class="approval-top">
        <div>
          <div class="approval-emp">${l.empName} <span style="opacity:0.5;font-weight:400">(${l.empId})</span></div>
          <div class="approval-meta">
            <strong>${leaveTypeLabel(l.type)}</strong> &nbsp;•&nbsp;
            ${formatDate(l.start)} ${l.start!==l.end?' → '+formatDate(l.end):''} &nbsp;•&nbsp;
            ${l.days} day${l.days!==1?'s':''}
          </div>
        </div>
        <span class="chip ${l.status}">${capitalize(l.status)}</span>
      </div>
      <div class="approval-reason"><i class="fa fa-quote-left" style="opacity:0.4;margin-right:4px"></i>${l.reason}</div>
      ${l.remarks ? `<div style="font-size:0.78rem;color:var(--accent);margin-bottom:0.5rem"><i class="fa fa-comment"></i> ${l.remarks}</div>` : ''}
      ${(l.status === 'pending' && (role === 'admin' || role === 'manager')) ? `
        <div class="approval-actions">
          <button class="btn btn-success" onclick="openApproval('${l.id}','approve')">
            <i class="fa fa-check"></i> Approve
          </button>
          <button class="btn btn-danger"  onclick="openApproval('${l.id}','reject')">
            <i class="fa fa-xmark"></i> Reject
          </button>
        </div>
      ` : ''}
      <div style="font-size:0.7rem;color:var(--text-muted);margin-top:0.5rem">Applied: ${formatDate(l.appliedOn)}</div>
    </div>
  `).join('');
}

function openApproval(leaveId, action) {
  appState.pendingApprovalAction = { leaveId, action };
  $('remarksModalTitle').textContent = action === 'approve' ? 'Approve Leave' : 'Reject Leave';
  $('approvalRemarks').value = '';
  $('confirmApprovalBtn').onclick = confirmApproval;
  $('confirmApprovalBtn').className = `btn ${action==='approve'?'btn-success':'btn-danger'}`;
  $('confirmApprovalBtn').textContent = action === 'approve' ? 'Approve' : 'Reject';
  openModal('remarksModal');
}

function confirmApproval() {
  const { leaveId, action } = appState.pendingApprovalAction;
  const remarks = $('approvalRemarks').value.trim();
  const leave = appState.leaves.find(l => l.id === leaveId);
  if (!leave) return;

  leave.status  = action === 'approve' ? 'approved' : 'rejected';
  leave.remarks = remarks || (action === 'approve' ? 'Approved.' : 'Rejected.');

  if (action === 'approve') {
    // Deduct leave balance
    const bal = appState.leaveBalance[leave.type];
    if (bal) { bal.taken += leave.days; bal.balance = bal.total - bal.taken; }
  }

  gasCall('approveLeave', { leaveId, action, remarks: leave.remarks, approvedBy: appState.currentUser.id });
  addNotification(`Leave ${action}d for ${leave.empName}`, 'success');
  showToast(`Leave ${action}d for ${leave.empName}`, 'success');

  closeModal('remarksModal');
  renderApprovals();
  $('approvalBadge').textContent = String(appState.leaves.filter(l=>l.status==='pending').length);
  $('leaveBadge').textContent     = $('approvalBadge').textContent;
}

/* Manual Attendance Correction */
function saveCorrection() {
  const empId  = $('corrEmp').value;
  const date   = $('corrDate').value;
  const checkIn = $('corrIn').value;
  const checkOut= $('corrOut').value;
  const status = $('corrStatus').value.toLowerCase().replace(' ','-');

  if (!date) { showToast('Please select a date.', 'warning'); return; }

  const emp = appState.employees.find(e => e.id === empId);
  const existing = appState.attendance.find(a => a.empId === empId && a.date === date);

  let hours = '';
  if (checkIn && checkOut) {
    const [inH,inM] = checkIn.split(':').map(Number);
    const [outH,outM] = checkOut.split(':').map(Number);
    const mins = (outH*60+outM)-(inH*60+inM);
    hours = `${Math.floor(mins/60)}h ${mins%60}m`;
  }

  if (existing) {
    Object.assign(existing, { checkIn, checkOut, hours, status });
  } else {
    appState.attendance.push({ id:`ATT-${empId}-${date.replace(/-/g,'')}`, empId, empName:emp?.name||'', date, checkIn, checkOut, hours, status, location:'Manual Correction' });
  }

  gasCall('correctAttendance', { empId, date, checkIn, checkOut, hours, status, correctedBy: appState.currentUser.id });
  showToast('Attendance corrected successfully.', 'success');
  loadDashboardData();
}

/* ══════════════════════════════════
   REPORTS PAGE
══════════════════════════════════ */
function loadReportsPage() {
  const now = new Date();
  $('reportDate').value = todayStr();
  // Populate employee filter
  const sel = $('reportEmp');
  if (sel) {
    sel.innerHTML = `<option value="all">All Employees</option>` +
      appState.employees.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
  }
  generateReport();
}

function generateReport() {
  const type   = $('reportType')?.value || 'daily';
  const date   = $('reportDate')?.value || todayStr();
  const empId  = $('reportEmp')?.value  || 'all';
  const output = $('reportOutput');
  if (!output) return;

  let records = empId === 'all' ? appState.attendance : appState.attendance.filter(a => a.empId === empId);

  if (type === 'daily') {
    records = records.filter(a => a.date === date);
    output.innerHTML = buildDailyReport(records, date);
  } else if (type === 'monthly') {
    const month = date.substring(0,7);
    records = records.filter(a => a.date.startsWith(month));
    output.innerHTML = buildMonthlyReport(records, month);
  } else {
    const leaves = empId === 'all' ? appState.leaves : appState.leaves.filter(l => l.empId === empId);
    output.innerHTML = buildLeaveReport(leaves);
  }
}

function buildDailyReport(records, date) {
  const present = records.filter(r=>r.status==='present'||r.status==='late').length;
  const absent  = records.filter(r=>r.status==='absent').length;
  const late    = records.filter(r=>r.status==='late').length;
  const half    = records.filter(r=>r.status==='half-day').length;

  return `
    <div class="report-summary">
      <div class="report-stat"><strong>${present}</strong><span>Present</span></div>
      <div class="report-stat"><strong>${absent}</strong><span>Absent</span></div>
      <div class="report-stat"><strong>${late}</strong><span>Late</span></div>
      <div class="report-stat"><strong>${half}</strong><span>Half Day</span></div>
    </div>
    <h4 style="margin-bottom:0.75rem;font-family:var(--font-head)">Report for ${formatDate(date)}</h4>
    <div class="table-responsive">
      <table class="data-table">
        <thead><tr><th>Emp ID</th><th>Name</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Status</th></tr></thead>
        <tbody>
          ${records.length ? records.map(r=>`
            <tr>
              <td>${r.empId}</td><td>${r.empName}</td>
              <td>${r.checkIn||'--'}</td><td>${r.checkOut||'--'}</td>
              <td>${r.hours||'--'}</td>
              <td><span class="chip ${r.status}">${capitalize(r.status)}</span></td>
            </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-muted)">No records for this date</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

function buildMonthlyReport(records, month) {
  const byEmp = {};
  records.forEach(r => {
    if (!byEmp[r.empId]) byEmp[r.empId] = { name:r.empName, id:r.empId, present:0, absent:0, late:0, half:0, total:0 };
    byEmp[r.empId][r.status==='present'||r.status==='late'?r.status==='late'?'late':'present':'absent']++;
    byEmp[r.empId].total++;
  });
  const rows = Object.values(byEmp);
  const totalDays = records.length;
  const presentDays = records.filter(r=>r.status!=='absent').length;

  return `
    <div class="report-summary">
      <div class="report-stat"><strong>${rows.length}</strong><span>Employees</span></div>
      <div class="report-stat"><strong>${totalDays}</strong><span>Total Records</span></div>
      <div class="report-stat"><strong>${presentDays}</strong><span>Present Days</span></div>
      <div class="report-stat"><strong>${totalDays ? Math.round(presentDays/totalDays*100) : 0}%</strong><span>Attendance %</span></div>
    </div>
    <h4 style="margin-bottom:0.75rem;font-family:var(--font-head)">Monthly Report: ${new Date(month+'-01').toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</h4>
    <div class="table-responsive">
      <table class="data-table">
        <thead><tr><th>Emp ID</th><th>Name</th><th>Present</th><th>Late</th><th>Half Day</th><th>Absent</th><th>Total Days</th></tr></thead>
        <tbody>${rows.map(r=>`<tr><td>${r.id}</td><td>${r.name}</td><td>${r.present}</td><td>${r.late}</td><td>${r.half}</td><td>${r.absent}</td><td>${r.total}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function buildLeaveReport(leaves) {
  return `
    <div class="report-summary">
      <div class="report-stat"><strong>${leaves.length}</strong><span>Total Leaves</span></div>
      <div class="report-stat"><strong>${leaves.filter(l=>l.status==='approved').length}</strong><span>Approved</span></div>
      <div class="report-stat"><strong>${leaves.filter(l=>l.status==='pending').length}</strong><span>Pending</span></div>
      <div class="report-stat"><strong>${leaves.filter(l=>l.status==='rejected').length}</strong><span>Rejected</span></div>
    </div>
    <div class="table-responsive">
      <table class="data-table">
        <thead><tr><th>Emp Name</th><th>Type</th><th>Start</th><th>End</th><th>Days</th><th>Status</th><th>Applied On</th></tr></thead>
        <tbody>${leaves.map(l=>`
          <tr>
            <td>${l.empName}</td>
            <td>${leaveTypeLabel(l.type)}</td>
            <td>${formatDate(l.start)}</td><td>${formatDate(l.end)}</td>
            <td>${l.days}</td>
            <td><span class="chip ${l.status}">${capitalize(l.status)}</span></td>
            <td>${formatDate(l.appliedOn)}</td>
          </tr>`).join('')}</tbody>
      </table>
    </div>`;
}

/* ══════════════════════════════════
   EXPORTS
══════════════════════════════════ */
function exportAttendanceExcel() { exportToCSV(buildAttendanceCSV(), 'attendance_report.csv'); showToast('Exported to Excel/CSV', 'success'); }
function exportReportExcel()     { exportToCSV(buildAttendanceCSV(), 'report.csv');            showToast('Exported to Excel/CSV', 'success'); }

function buildAttendanceCSV() {
  const header = 'Date,Employee,Check In,Check Out,Hours,Status\n';
  const rows = appState.attendance.map(r =>
    `${r.date},${r.empName},${r.checkIn||''},${r.checkOut||''},${r.hours||''},${r.status}`
  ).join('\n');
  return header + rows;
}

function exportToCSV(content, filename) {
  const blob = new Blob([content], { type:'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

function exportAttendancePDF() { printReport('Attendance Report', buildAttendancePrintHTML()); }
function exportReportPDF()     { printReport('Report',            buildAttendancePrintHTML()); }

function buildAttendancePrintHTML() {
  return `<table border="1" cellpadding="6" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:12px">
    <thead style="background:#f0f0f0"><tr><th>Date</th><th>Employee</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Status</th></tr></thead>
    <tbody>${appState.attendance.map(r=>`<tr><td>${r.date}</td><td>${r.empName}</td><td>${r.checkIn||''}</td><td>${r.checkOut||''}</td><td>${r.hours||''}</td><td>${r.status}</td></tr>`).join('')}</tbody>
  </table>`;
}

function printReport(title, content) {
  const win = window.open('','_blank');
  win.document.write(`<!DOCTYPE html><html><head><title>${title} — Jainco Buildcon</title>
  <style>body{font-family:Arial,sans-serif;padding:20px}h2{color:#333}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:6px;font-size:12px}th{background:#f0f0f0}</style>
  </head><body><h2>${CONFIG.COMPANY_NAME} — ${title}</h2><p>Generated on ${new Date().toLocaleString('en-IN')}</p>${content}</body></html>`);
  win.document.close();
  win.print();
}

/* ══════════════════════════════════
   PROFILE PAGE
══════════════════════════════════ */
function loadProfilePage() {
  const emp = appState.currentUser;
  const empAtt   = appState.attendance.filter(a => a.empId === emp.id);
  const working  = empAtt.length;
  const present  = empAtt.filter(a => a.status !== 'absent').length;
  const leavesTaken = appState.leaves.filter(l => l.empId === emp.id && l.status === 'approved').length;

  $('ps-days').textContent    = working;
  $('ps-present').textContent = present;
  $('ps-leaves').textContent  = leavesTaken;
}

function saveProfile() {
  const name = $('profName').value.trim();
  const phone= $('profPhone').value.trim();
  const dept = $('profDept').value.trim();
  const newPass = $('profNewPass').value;
  const confPass= $('profConfirmPass').value;

  if (!name) { showAlert('profileAlert','Name cannot be empty.'); return; }
  if (newPass && newPass !== confPass) { showAlert('profileAlert','Passwords do not match.'); return; }
  if (newPass && newPass.length < 6)   { showAlert('profileAlert','Password must be at least 6 characters.'); return; }

  const emp = appState.employees.find(e => e.id === appState.currentUser.id);
  if (emp) { emp.name = name; emp.phone = phone; emp.dept = dept; if(newPass) emp.pass = newPass; }
  appState.currentUser = { ...appState.currentUser, name, phone, dept };
  if (newPass) appState.currentUser.pass = newPass;
  sessionStorage.setItem('hrms_user', JSON.stringify(appState.currentUser));

  gasCall('updateProfile', { empId: appState.currentUser.id, name, phone, dept, newPass: newPass||null });
  showAlert('profileAlert','Profile updated successfully!','success');
  setupUserUI();
}

/* ══════════════════════════════════
   NOTIFICATIONS
══════════════════════════════════ */
function initNotifications() {
  appState.notifications = [
    { id:1, msg:'Welcome back, ' + appState.currentUser.name.split(' ')[0] + '!', type:'info', read:false, time: new Date() },
    { id:2, msg:'You have ' + appState.leaves.filter(l=>l.status==='pending').length + ' pending leave requests.', type:'warning', read:false, time: new Date() },
  ];
  renderNotifications();
}

function addNotification(msg, type='info') {
  appState.notifications.unshift({ id: Date.now(), msg, type, read:false, time: new Date() });
  renderNotifications();
}

function renderNotifications() {
  const unread = appState.notifications.filter(n => !n.read).length;
  const dot = $('notifDot');
  dot.classList.toggle('show', unread > 0);

  const list = $('notifList');
  if (!list) return;
  const icons = { info:'fa-circle-info', warning:'fa-triangle-exclamation', success:'fa-check-circle', error:'fa-circle-xmark' };
  list.innerHTML = appState.notifications.length ? appState.notifications.map(n => `
    <div class="notif-item ${n.read?'':'unread'}">
      <div class="notif-icon"><i class="fa ${icons[n.type]||icons.info}"></i></div>
      <div>
        <div style="font-weight:${n.read?400:600}">${n.msg}</div>
        <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px">${n.time.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</div>
      </div>
    </div>`).join('') :
    '<div class="empty-state" style="padding:1rem"><i class="fa fa-bell-slash"></i><p>No notifications</p></div>';
}

function markAllRead() {
  appState.notifications.forEach(n => n.read = true);
  $('notifDot').classList.remove('show');
  renderNotifications();
}

/* ══════════════════════════════════
   AUTO-MARK ABSENT (DAILY JOB)
══════════════════════════════════ */
function runDailyJobs() {
  const today = todayStr();
  const dow = new Date().getDay();
  if (dow === 0 || dow === 6) return; // skip weekends

  appState.employees.forEach(emp => {
    const exists = appState.attendance.find(a => a.empId === emp.id && a.date === today);
    if (!exists && new Date().getHours() >= 18) {
      appState.attendance.push({
        id: `ATT-${emp.id}-${today.replace(/-/g,'')}`,
        empId: emp.id, empName: emp.name, date: today,
        checkIn:'', checkOut:'', hours:'', status:'absent',
        location:'Auto-marked'
      });
    }
  });
}

/* ══════════════════════════════════
   INIT
══════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  checkAutoLogin();
  // Auto-run daily jobs after 6 PM
  if (new Date().getHours() >= 18) runDailyJobs();
  // Set today's date in attendance filter
  const now = new Date();
  const monthStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const attFilter = $('attMonthFilter');
  if (attFilter) attFilter.value = monthStr;
  const repDate = $('reportDate');
  if (repDate) repDate.value = todayStr();
});
