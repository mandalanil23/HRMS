# 🏗️ JAINCO BUILDCON HRMS — DEPLOYMENT GUIDE

## Quick Start (Demo Mode — No Backend Needed)
1. Open `index.html` directly in any browser
2. Login with demo credentials:
   - **Admin:**   admin@jainco.com / admin123
   - **Manager:** manager@jainco.com / manager123
   - **Employee:** emp@jainco.com / emp123

---

## Full Deployment with Google Apps Script Backend

### STEP 1 — Create Google Sheet Database

1. Go to https://sheets.google.com
2. Create a new spreadsheet
3. Name it: **Jainco Buildcon HRMS**
4. Copy the Spreadsheet ID from the URL:
   `https://docs.google.com/spreadsheets/d/**SPREADSHEET_ID**/edit`

---

### STEP 2 — Setup Google Apps Script

1. Go to https://script.google.com
2. Click **New Project**
3. Rename to: `Jainco HRMS Backend`
4. Delete the default `myFunction()` code
5. Paste the entire contents of `Code.gs`
6. Update line 14: `SPREADSHEET_ID: 'YOUR_GOOGLE_SHEET_ID_HERE'`
   Replace with your actual Spreadsheet ID from Step 1

---

### STEP 3 — Initialize the Database

1. In Apps Script editor, select function: `setupSheets`
2. Click **▶ Run**
3. Grant necessary permissions when prompted
4. Check your Google Sheet — 4 sheets should be created:
   - `Employees` (with 3 demo users)
   - `Attendance`
   - `Leaves`
   - `AdminLogs`

---

### STEP 4 — Deploy as Web App

1. Click **Deploy** → **New deployment**
2. Click ⚙️ gear icon → **Web app**
3. Configure:
   - Description: `Jainco HRMS v1.0`
   - Execute as: **Me**
   - Who has access: **Anyone** (or "Anyone within [your org]" for restricted access)
4. Click **Deploy**
5. Copy the **Web App URL** (looks like `https://script.google.com/macros/s/ABC.../exec`)

---

### STEP 5 — Connect Frontend to Backend

1. Open `app.js`
2. Find line 10: `GAS_URL: 'YOUR_GAS_WEBAPP_URL_HERE'`
3. Replace with your Web App URL from Step 4
4. Set line 11: `USE_DEMO_DATA: false`

---

### STEP 6 — Host the Frontend

**Option A: Google Apps Script (Recommended)**
1. In Apps Script, click **+** to add a new file
2. Select **HTML** and name it `index`
3. Paste your `index.html` content
4. Add `style.css` content inside a `<style>` tag in the HTML
5. Add `app.js` content inside a `<script>` tag in the HTML
6. The `doGet()` function in Code.gs will serve the app

**Option B: GitHub Pages (Free)**
1. Create a GitHub repository
2. Upload `index.html`, `style.css`, `app.js`
3. Enable GitHub Pages in repository settings
4. Access at `https://yourusername.github.io/repo-name`

**Option C: Any Web Server / Hosting**
- Upload all 3 files to any hosting provider
- Works with Netlify, Vercel, cPanel, etc.

---

### STEP 7 — Set Up Automatic Triggers

1. In Apps Script, go to **Triggers** (clock icon)
2. Add Trigger 1 — Auto Mark Absent:
   - Function: `autoMarkAbsent`
   - Event source: **Time-driven**
   - Type: **Day timer**
   - Time: **6PM to 7PM**

3. Add Trigger 2 — Monthly Report:
   - Function: `sendMonthlyReport`
   - Event source: **Time-driven**
   - Type: **Month timer**
   - Day: **1** (first of each month)
   - Time: **7AM to 8AM**

---

## Google Sheet Structure Reference

### Employees Sheet
| Column | Description |
|--------|-------------|
| ID | Employee ID (E001, E002...) |
| Name | Full name |
| Email | Login email |
| Password | Hashed/plain password |
| Phone | Mobile number |
| Department | Department name |
| Designation | Job title |
| Role | admin / manager / employee |
| JoinDate | YYYY-MM-DD |
| Status | active / inactive |
| CreatedAt | ISO timestamp |

### Attendance Sheet
| Column | Description |
|--------|-------------|
| ID | Unique attendance ID |
| EmpID | Employee ID reference |
| EmpName | Employee name |
| Date | YYYY-MM-DD |
| CheckIn | HH:MM |
| CheckOut | HH:MM |
| Hours | e.g., "8h 30m" |
| Status | present/absent/late/half-day |
| Location | GPS or office name |
| CreatedAt | ISO timestamp |

### Leaves Sheet
| Column | Description |
|--------|-------------|
| ID | Unique leave ID |
| EmpID | Employee ID reference |
| EmpName | Employee name |
| Type | casual/sick/paid/half/comp |
| StartDate | YYYY-MM-DD |
| EndDate | YYYY-MM-DD |
| Days | Number of days |
| Reason | Leave reason text |
| Status | pending/approved/rejected |
| AppliedOn | YYYY-MM-DD |
| ApprovedBy | Manager/Admin ID |
| Remarks | Approval/rejection note |
| UpdatedAt | ISO timestamp |

### AdminLogs Sheet
| Column | Description |
|--------|-------------|
| Timestamp | ISO timestamp |
| Action | Action performed |
| Details | JSON details |
| IP | IP address (if available) |

---

## Feature Checklist

- [x] 3-mode theme switcher (Dark / Light / Colorful)
- [x] Role-based access (Admin / Manager / Employee)
- [x] Real-time clock + geolocation
- [x] Check-in / Check-out with late detection
- [x] Leave application with balance tracking
- [x] Manager approval workflow
- [x] Dashboard stats + animated charts
- [x] Attendance calendar
- [x] Employee CRUD management
- [x] Bulk CSV upload
- [x] Manual attendance correction
- [x] Reports (Daily / Monthly / Leave)
- [x] Export to CSV/PDF
- [x] Email notifications via Apps Script
- [x] Auto mark absent trigger
- [x] Monthly auto-report trigger
- [x] Admin logs
- [x] Profile management + password change
- [x] Responsive mobile layout
- [x] Glassmorphism UI
- [x] Smooth animations & micro-interactions
- [x] Toast notifications
- [x] Notification center

---

## Security Notes

1. **Passwords**: For production, implement server-side password hashing using Apps Script's `Utilities.computeDigest()` with SHA-256
2. **Session tokens**: Implement JWT-style tokens in GAS for stateless auth
3. **Access control**: Validate user role on every GAS action, not just frontend
4. **CORS**: GAS web apps handle CORS automatically

---

## Support

For issues or customizations, review:
- `app.js` — Frontend logic
- `Code.gs` — Backend logic
- `style.css` — Theming & design
- `index.html` — HTML structure
