// ═══════════════════════════════════════════════════════════════
//  JAINCO BUILDCON HRMS — Google Apps Script Backend (Code.gs)
//  Connects to Google Sheets as database
//  Deploy as: Web App (Execute as Me, Anyone can access)
// ═══════════════════════════════════════════════════════════════

'use strict';

// ══════════════════════════════════
//  CONFIGURATION
// ══════════════════════════════════

const CONFIG = {
  SPREADSHEET_ID: 'YOUR_GOOGLE_SHEET_ID_HERE',  // Replace after creating the sheet
  SHEETS: {
    EMPLOYEES:  'Employees',
    ATTENDANCE: 'Attendance',
    LEAVES:     'Leaves',
    ADMIN_LOGS: 'AdminLogs',
  },
  EMAIL_FROM:   'noreply@jainco.com',
  COMPANY_NAME: 'Jainco Buildcon Pvt Ltd',
  WORK_START:   { hour: 9, min: 0 },
  LATE_GRACE:   15,   // minutes
  HALF_DAY_HRS: 4,
};

// ══════════════════════════════════
//  WEB APP ENTRY POINT
// ══════════════════════════════════

/**
 * Handle GET requests — serve the HTML frontend
 */
function doGet(e) {
  return HtmlService
    .createHtmlOutputFromFile('index')
    .setTitle('Jainco Buildcon HRMS')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Handle POST requests — API dispatcher
 */
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const { action } = payload;
    logAdminAction(action, JSON.stringify(payload));

    const handlers = {
      login:              () => handleLogin(payload),
      checkIn:            () => handleCheckIn(payload),
      checkOut:           () => handleCheckOut(payload),
      applyLeave:         () => handleApplyLeave(payload),
      approveLeave:       () => handleApproveLeave(payload),
      addEmployee:        () => handleAddEmployee(payload),
      updateEmployee:     () => handleUpdateEmployee(payload),
      deleteEmployee:     () => handleDeleteEmployee(payload),
      bulkAddEmployees:   () => handleBulkAddEmployees(payload),
      correctAttendance:  () => handleCorrectAttendance(payload),
      updateProfile:      () => handleUpdateProfile(payload),
      getEmployees:       () => getEmployees(),
      getAttendance:      () => getAttendance(payload),
      getLeaves:          () => getLeaves(payload),
      getDashboardStats:  () => getDashboardStats(),
      sendResetEmail:     () => sendPasswordReset(payload),
    };

    const handler = handlers[action];
    if (!handler) return jsonResponse({ success: false, error: `Unknown action: ${action}` });
    return jsonResponse(handler());

  } catch (err) {
    Logger.log('doPost Error: ' + err.toString());
    return jsonResponse({ success: false, error: err.toString() });
  }
}

// ══════════════════════════════════
//  HELPERS
// ══════════════════════════════════

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet(name) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function sheetToObjects(sheet) {
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0].map(h => h.toString().trim().toLowerCase().replace(/\s+/g,'_'));
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i] !== undefined ? String(row[i]).trim() : ''; });
    return obj;
  });
}

function todayStr() {
  const d = new Date();
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function nowTimeStr() {
  const d = new Date();
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'HH:mm');
}

function generateId(prefix, count) {
  return `${prefix}${String(count + 1).padStart(3, '0')}`;
}

// ══════════════════════════════════
//  SPREADSHEET SETUP (Run once)
// ══════════════════════════════════

/**
 * Run this ONCE to initialize all sheets with headers.
 * Go to Apps Script → Run → setupSheets
 */
function setupSheets() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);

  // ── Employees Sheet ──
  let sh = ss.getSheetByName(CONFIG.SHEETS.EMPLOYEES);
  if (!sh) sh = ss.insertSheet(CONFIG.SHEETS.EMPLOYEES);
  sh.clearContents();
  const empHeaders = ['ID','Name','Email','Password','Phone','Department','Designation','Role','JoinDate','Status','CreatedAt'];
  sh.getRange(1, 1, 1, empHeaders.length).setValues([empHeaders]);
  sh.getRange(1, 1, 1, empHeaders.length).setFontWeight('bold').setBackground('#1a1a2e').setFontColor('#ffffff');

  // Seed admin user
  sh.appendRow(['E001','Rajesh Kumar','admin@jainco.com','admin123','9876543210','HR','HR Director','admin','2020-01-15','active', new Date().toISOString()]);
  sh.appendRow(['E002','Priya Sharma','manager@jainco.com','manager123','9876543211','Construction','Site Manager','manager','2021-03-01','active', new Date().toISOString()]);
  sh.appendRow(['E003','Amit Verma','emp@jainco.com','emp123','9876543212','Engineering','Civil Engineer','employee','2022-06-10','active', new Date().toISOString()]);

  // ── Attendance Sheet ──
  let at = ss.getSheetByName(CONFIG.SHEETS.ATTENDANCE);
  if (!at) at = ss.insertSheet(CONFIG.SHEETS.ATTENDANCE);
  at.clearContents();
  const attHeaders = ['ID','EmpID','EmpName','Date','CheckIn','CheckOut','Hours','Status','Location','CreatedAt'];
  at.getRange(1, 1, 1, attHeaders.length).setValues([attHeaders]);
  at.getRange(1, 1, 1, attHeaders.length).setFontWeight('bold').setBackground('#1565c0').setFontColor('#ffffff');

  // ── Leaves Sheet ──
  let lv = ss.getSheetByName(CONFIG.SHEETS.LEAVES);
  if (!lv) lv = ss.insertSheet(CONFIG.SHEETS.LEAVES);
  lv.clearContents();
  const leaveHeaders = ['ID','EmpID','EmpName','Type','StartDate','EndDate','Days','Reason','Status','AppliedOn','ApprovedBy','Remarks','UpdatedAt'];
  lv.getRange(1, 1, 1, leaveHeaders.length).setValues([leaveHeaders]);
  lv.getRange(1, 1, 1, leaveHeaders.length).setFontWeight('bold').setBackground('#2e7d32').setFontColor('#ffffff');

  // ── AdminLogs Sheet ──
  let al = ss.getSheetByName(CONFIG.SHEETS.ADMIN_LOGS);
  if (!al) al = ss.insertSheet(CONFIG.SHEETS.ADMIN_LOGS);
  al.clearContents();
  const logHeaders = ['Timestamp','Action','Details','IP'];
  al.getRange(1, 1, 1, logHeaders.length).setValues([logHeaders]);
  al.getRange(1, 1, 1, logHeaders.length).setFontWeight('bold').setBackground('#880e4f').setFontColor('#ffffff');

  Logger.log('✅ Sheets initialized successfully!');
  return { success: true, message: 'Sheets initialized.' };
}

// ══════════════════════════════════
//  AUTH
// ══════════════════════════════════

function handleLogin({ email, password }) {
  const sheet = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const employees = sheetToObjects(sheet);
  const user = employees.find(e =>
    e.email.toLowerCase() === email.toLowerCase() && e.password === password && e.status === 'active'
  );
  if (!user) return { success: false, error: 'Invalid credentials.' };
  const { password: _, ...safeUser } = user; // strip password
  return { success: true, user: safeUser };
}

function sendPasswordReset({ email }) {
  const sheet = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const employees = sheetToObjects(sheet);
  const user = employees.find(e => e.email.toLowerCase() === email.toLowerCase());
  if (!user) return { success: false, error: 'Email not found.' };

  const tempPass = Math.random().toString(36).slice(-8);
  // Update password in sheet
  updateEmployeeField(user.id, 'Password', tempPass);

  MailApp.sendEmail({
    to: email,
    subject: `[${CONFIG.COMPANY_NAME}] Password Reset`,
    htmlBody: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:20px;background:#f9f9f9;border-radius:8px">
        <h2 style="color:#1a1a2e">${CONFIG.COMPANY_NAME}</h2>
        <p>Hi ${user.name},</p>
        <p>Your temporary password is: <strong style="font-size:1.2em;color:#FF6B35">${tempPass}</strong></p>
        <p>Please login and change your password immediately.</p>
        <hr/><p style="font-size:0.8em;color:#888">HRMS System — Do not reply to this email.</p>
      </div>`
  });
  return { success: true };
}

// ══════════════════════════════════
//  CHECK IN / OUT
// ══════════════════════════════════

function handleCheckIn({ empId, time, date, status }) {
  const sheet = getSheet(CONFIG.SHEETS.ATTENDANCE);
  const records = sheetToObjects(sheet);

  // Check if already checked in today
  const existing = records.find(r => r.empid === empId && r.date === date);
  if (existing) return { success: false, error: 'Already checked in today.' };

  // Get employee name
  const empSheet = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const employees = sheetToObjects(empSheet);
  const emp = employees.find(e => e.id === empId);
  const empName = emp ? emp.name : '';

  const id = `ATT-${empId}-${date.replace(/-/g,'')}`;
  sheet.appendRow([id, empId, empName, date, time, '', '', status, 'GPS/Office', new Date().toISOString()]);

  // Send email notification
  if (emp) {
    sendEmailNotification(emp.email, 'Check-In Confirmation',
      `You have successfully checked in at ${time} on ${date}.\nStatus: ${status.toUpperCase()}`);
  }

  return { success: true };
}

function handleCheckOut({ empId, time, date, hours }) {
  const sheet = getSheet(CONFIG.SHEETS.ATTENDANCE);
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString().toLowerCase());
  const empIdCol  = headers.indexOf('empid') + 1;
  const dateCol   = headers.indexOf('date') + 1;
  const checkOutCol = headers.indexOf('checkout') + 1;
  const hoursCol  = headers.indexOf('hours') + 1;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][empIdCol-1]) === empId && String(data[i][dateCol-1]) === date) {
      sheet.getRange(i+1, checkOutCol).setValue(time);
      sheet.getRange(i+1, hoursCol).setValue(hours);

      // If worked < 4 hours, mark as half day
      const [h] = hours.split('h').map(Number);
      if (h < CONFIG.HALF_DAY_HRS) {
        const statusCol = headers.indexOf('status') + 1;
        sheet.getRange(i+1, statusCol).setValue('half-day');
      }
      return { success: true };
    }
  }
  return { success: false, error: 'Check-in record not found.' };
}

// ══════════════════════════════════
//  LEAVE MANAGEMENT
// ══════════════════════════════════

function handleApplyLeave({ id, empId, empName, type, start, end, days, reason, appliedOn }) {
  const sheet = getSheet(CONFIG.SHEETS.LEAVES);
  sheet.appendRow([id, empId, empName, type, start, end, days, reason, 'pending', appliedOn, '', '', new Date().toISOString()]);

  // Notify managers
  notifyManagers(`Leave Request from ${empName}`,
    `${empName} has applied for ${type} leave from ${start} to ${end} (${days} days).\nReason: ${reason}`);

  return { success: true };
}

function handleApproveLeave({ leaveId, action, remarks, approvedBy }) {
  const sheet = getSheet(CONFIG.SHEETS.LEAVES);
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString().toLowerCase());

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][headers.indexOf('id')]) === leaveId) {
      sheet.getRange(i+1, headers.indexOf('status')+1).setValue(action === 'approve' ? 'approved' : 'rejected');
      sheet.getRange(i+1, headers.indexOf('approvedby')+1).setValue(approvedBy);
      sheet.getRange(i+1, headers.indexOf('remarks')+1).setValue(remarks);
      sheet.getRange(i+1, headers.indexOf('updatedat')+1).setValue(new Date().toISOString());

      // Notify employee
      const empId  = String(data[i][headers.indexOf('empid')]);
      const empSheet = getSheet(CONFIG.SHEETS.EMPLOYEES);
      const employees = sheetToObjects(empSheet);
      const emp = employees.find(e => e.id === empId);
      if (emp) {
        const leaveType = String(data[i][headers.indexOf('type')]);
        const startDate = String(data[i][headers.indexOf('startdate')]);
        sendEmailNotification(emp.email,
          `Your Leave Request has been ${action === 'approve' ? 'Approved' : 'Rejected'}`,
          `Your ${leaveType} leave request from ${startDate} has been ${action === 'approve' ? '✅ APPROVED' : '❌ REJECTED'}.\n${remarks ? 'Remarks: ' + remarks : ''}`);
      }
      return { success: true };
    }
  }
  return { success: false, error: 'Leave record not found.' };
}

// ══════════════════════════════════
//  EMPLOYEE MANAGEMENT
// ══════════════════════════════════

function handleAddEmployee({ id, name, email, phone, dept, desig, role, pass, joinDate }) {
  const sheet = getSheet(CONFIG.SHEETS.EMPLOYEES);
  sheet.appendRow([id, name, email, pass, phone, dept, desig, role, joinDate, 'active', new Date().toISOString()]);

  // Welcome email
  sendEmailNotification(email, `Welcome to ${CONFIG.COMPANY_NAME} HRMS`,
    `Hi ${name},\n\nYour HRMS account has been created.\nEmail: ${email}\nTemp Password: ${pass}\n\nPlease login at your portal and change your password.`);

  return { success: true };
}

function handleUpdateEmployee({ id, name, email, phone, dept, desig, role }) {
  const sheet = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString().toLowerCase());

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][headers.indexOf('id')]) === id) {
      sheet.getRange(i+1, headers.indexOf('name')+1).setValue(name);
      sheet.getRange(i+1, headers.indexOf('email')+1).setValue(email);
      sheet.getRange(i+1, headers.indexOf('phone')+1).setValue(phone);
      sheet.getRange(i+1, headers.indexOf('department')+1).setValue(dept);
      sheet.getRange(i+1, headers.indexOf('designation')+1).setValue(desig);
      sheet.getRange(i+1, headers.indexOf('role')+1).setValue(role);
      return { success: true };
    }
  }
  return { success: false, error: 'Employee not found.' };
}

function handleDeleteEmployee({ id }) {
  const sheet = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString().toLowerCase());

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][headers.indexOf('id')]) === id) {
      // Soft delete — mark as inactive
      sheet.getRange(i+1, headers.indexOf('status')+1).setValue('inactive');
      return { success: true };
    }
  }
  return { success: false, error: 'Employee not found.' };
}

function handleBulkAddEmployees({ employees }) {
  const sheet    = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const existing = sheetToObjects(sheet);
  let count = existing.length;

  employees.forEach(e => {
    count++;
    const id = `E${String(count).padStart(3,'0')}`;
    sheet.appendRow([
      id, e.Name, e.Email?.toLowerCase(), 'jainco123',
      e.Phone||'', e.Department||'General',
      e.Designation||'Employee', (e.Role||'employee').toLowerCase(),
      e.JoinDate||new Date().toISOString().split('T')[0], 'active',
      new Date().toISOString()
    ]);
  });
  return { success: true, added: employees.length };
}

function handleCorrectAttendance({ empId, date, checkIn, checkOut, hours, status, correctedBy }) {
  const sheet  = getSheet(CONFIG.SHEETS.ATTENDANCE);
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString().toLowerCase());

  let found = false;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][headers.indexOf('empid')]) === empId &&
        String(data[i][headers.indexOf('date')])  === date) {
      sheet.getRange(i+1, headers.indexOf('checkin')+1).setValue(checkIn);
      sheet.getRange(i+1, headers.indexOf('checkout')+1).setValue(checkOut);
      sheet.getRange(i+1, headers.indexOf('hours')+1).setValue(hours);
      sheet.getRange(i+1, headers.indexOf('status')+1).setValue(status);
      found = true;
      break;
    }
  }

  if (!found) {
    const id = `ATT-${empId}-${date.replace(/-/g,'')}`;
    sheet.appendRow([id, empId, '', date, checkIn, checkOut, hours, status, 'Manual Correction', new Date().toISOString()]);
  }

  logAdminAction('attendance_correction', JSON.stringify({ empId, date, correctedBy }));
  return { success: true };
}

function handleUpdateProfile({ empId, name, phone, dept, newPass }) {
  const sheet  = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString().toLowerCase());

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][headers.indexOf('id')]) === empId) {
      sheet.getRange(i+1, headers.indexOf('name')+1).setValue(name);
      sheet.getRange(i+1, headers.indexOf('phone')+1).setValue(phone);
      sheet.getRange(i+1, headers.indexOf('department')+1).setValue(dept);
      if (newPass) sheet.getRange(i+1, headers.indexOf('password')+1).setValue(newPass);
      return { success: true };
    }
  }
  return { success: false, error: 'Employee not found.' };
}

function updateEmployeeField(empId, fieldName, value) {
  const sheet  = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString());
  const colIdx = headers.indexOf(fieldName) + 1;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === empId) {
      sheet.getRange(i+1, colIdx).setValue(value);
      return;
    }
  }
}

// ══════════════════════════════════
//  DATA GETTERS
// ══════════════════════════════════

function getEmployees() {
  const employees = sheetToObjects(getSheet(CONFIG.SHEETS.EMPLOYEES));
  // Strip passwords before sending
  return { success: true, data: employees.map(({ password: _, ...e }) => e) };
}

function getAttendance({ empId, dateFrom, dateTo }) {
  let records = sheetToObjects(getSheet(CONFIG.SHEETS.ATTENDANCE));
  if (empId && empId !== 'all') records = records.filter(r => r.empid === empId);
  if (dateFrom) records = records.filter(r => r.date >= dateFrom);
  if (dateTo)   records = records.filter(r => r.date <= dateTo);
  return { success: true, data: records };
}

function getLeaves({ empId, status }) {
  let leaves = sheetToObjects(getSheet(CONFIG.SHEETS.LEAVES));
  if (empId && empId !== 'all') leaves = leaves.filter(l => l.empid === empId);
  if (status && status !== 'all') leaves = leaves.filter(l => l.status === status);
  return { success: true, data: leaves };
}

function getDashboardStats() {
  const employees  = sheetToObjects(getSheet(CONFIG.SHEETS.EMPLOYEES)).filter(e => e.status === 'active');
  const today      = todayStr();
  const attendance = sheetToObjects(getSheet(CONFIG.SHEETS.ATTENDANCE)).filter(a => a.date === today);
  const leaves     = sheetToObjects(getSheet(CONFIG.SHEETS.LEAVES));

  const presentToday = attendance.filter(a => a.status !== 'absent').length;
  const onLeave      = leaves.filter(l => l.status === 'approved' && l.startdate <= today && l.enddate >= today).length;
  const pending      = leaves.filter(l => l.status === 'pending').length;

  return {
    success: true,
    stats: {
      totalEmployees: employees.length,
      presentToday, onLeave, pending,
      absentToday: employees.length - presentToday - onLeave,
    }
  };
}

// ══════════════════════════════════
//  AUTO MARK ABSENT (Time-Driven Trigger)
// ══════════════════════════════════

/**
 * Set up a time-driven trigger to run at 7 PM daily:
 * Apps Script → Triggers → Add Trigger → autoMarkAbsent → Time-based → Day timer → 6PM-7PM
 */
function autoMarkAbsent() {
  const today = todayStr();
  const dow   = new Date().getDay();
  if (dow === 0 || dow === 6) { Logger.log('Weekend — skipping.'); return; }

  const empSheet  = getSheet(CONFIG.SHEETS.EMPLOYEES);
  const attSheet  = getSheet(CONFIG.SHEETS.ATTENDANCE);
  const employees = sheetToObjects(empSheet).filter(e => e.status === 'active');
  const todayAtt  = sheetToObjects(attSheet).filter(a => a.date === today);

  employees.forEach(emp => {
    const alreadyMarked = todayAtt.find(a => a.empid === emp.id);
    if (!alreadyMarked) {
      const id = `ATT-${emp.id}-${today.replace(/-/g,'')}`;
      attSheet.appendRow([id, emp.id, emp.name, today, '', '', '', 'absent', 'Auto-marked', new Date().toISOString()]);
      Logger.log(`Auto-marked ${emp.name} as absent on ${today}`);
    }
  });

  Logger.log('autoMarkAbsent completed.');
}

/**
 * Send monthly attendance report to all managers/admins.
 * Trigger: 1st of every month at 8 AM
 */
function sendMonthlyReport() {
  const now   = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth()-1, 1);
  const monthStr  = Utilities.formatDate(lastMonth, Session.getScriptTimeZone(), 'yyyy-MM');

  const employees = sheetToObjects(getSheet(CONFIG.SHEETS.EMPLOYEES)).filter(e => e.status==='active');
  const attendance = sheetToObjects(getSheet(CONFIG.SHEETS.ATTENDANCE)).filter(a => a.date.startsWith(monthStr));

  let html = `<h2>${CONFIG.COMPANY_NAME} — Monthly Attendance Report</h2>
    <p>Period: ${monthStr}</p>
    <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:12px">
    <tr style="background:#1a1a2e;color:#fff">
      <th>Employee</th><th>Present</th><th>Absent</th><th>Late</th><th>Half Day</th><th>Total Days</th>
    </tr>`;

  employees.forEach(emp => {
    const recs = attendance.filter(a => a.empid === emp.id);
    const present  = recs.filter(r=>r.status==='present').length;
    const absent   = recs.filter(r=>r.status==='absent').length;
    const late     = recs.filter(r=>r.status==='late').length;
    const halfDay  = recs.filter(r=>r.status==='half-day').length;
    html += `<tr><td>${emp.name}</td><td>${present}</td><td>${absent}</td><td>${late}</td><td>${halfDay}</td><td>${recs.length}</td></tr>`;
  });

  html += `</table><br/><p style="font-size:0.8em;color:#888">Auto-generated by ${CONFIG.COMPANY_NAME} HRMS</p>`;

  // Send to admins and managers
  employees.filter(e => e.role === 'admin' || e.role === 'manager').forEach(e => {
    MailApp.sendEmail({ to: e.email, subject: `[${CONFIG.COMPANY_NAME}] Monthly Attendance Report — ${monthStr}`, htmlBody: html });
  });

  Logger.log('Monthly report sent.');
}

// ══════════════════════════════════
//  EMAIL UTILITIES
// ══════════════════════════════════

function sendEmailNotification(to, subject, body) {
  try {
    MailApp.sendEmail({
      to, subject: `[${CONFIG.COMPANY_NAME}] ${subject}`,
      htmlBody: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;background:#f9f9f9;border-radius:8px;border-top:4px solid #FF6B35">
          <h2 style="color:#1a1a2e;margin-bottom:4px">${CONFIG.COMPANY_NAME}</h2>
          <h3 style="color:#FF6B35;margin-top:0">${subject}</h3>
          <div style="background:#fff;padding:16px;border-radius:6px;margin:16px 0">${body.replace(/\n/g,'<br/>')}</div>
          <p style="font-size:11px;color:#aaa">HRMS System &mdash; This is an automated notification. Please do not reply.</p>
        </div>`
    });
  } catch (e) {
    Logger.log('Email error: ' + e.toString());
  }
}

function notifyManagers(subject, body) {
  const employees = sheetToObjects(getSheet(CONFIG.SHEETS.EMPLOYEES));
  const managers  = employees.filter(e => e.role === 'admin' || e.role === 'manager');
  managers.forEach(m => sendEmailNotification(m.email, subject, body));
}

// ══════════════════════════════════
//  ADMIN LOGS
// ══════════════════════════════════

function logAdminAction(action, details) {
  try {
    const sheet = getSheet(CONFIG.SHEETS.ADMIN_LOGS);
    sheet.appendRow([new Date().toISOString(), action, details.substring(0,500), '']);
  } catch (e) {
    Logger.log('Log error: ' + e.toString());
  }
}
