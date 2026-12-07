
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0B1E63">
<meta name="description" content="GAAWOW EMS Student Management">
<link rel="manifest" href="./manifest.json">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<title>GAAWOW EMS | Student Management</title>

<style>
:root{
 --navy:#0B1E63;
 --navy2:#123C9A;
 --blue:#0B4DA2;
 --gold:#D4AF37;
 --gold-light:#FFF8E5;
 --ink:#17233D;
 --mute:#718096;
 --line:#E6EAF2;
 --bg:#F3F6FC;
 --white:#fff;
 --green:#16834A;
 --green-bg:#E5F7EC;
 --red:#C62828;
 --red-bg:#FDECEC;
 --amber:#A66B00;
 --amber-bg:#FFF4D8;
 --purple:#6941C6;
 --purple-bg:#F1EBFF;
 --radius:20px;
 --shadow:0 8px 28px rgba(16,35,80,.07);
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{
 font-family:"Plus Jakarta Sans",system-ui,sans-serif;
 background:var(--bg);color:var(--ink);line-height:1.5;
}
button,input,select,textarea{font:inherit}
button{cursor:pointer}
:focus-visible{outline:3px solid #D4AF3766;outline-offset:3px}

/* HEADER */
.header{
 position:sticky;top:0;z-index:50;
 display:flex;align-items:center;justify-content:space-between;gap:15px;
 padding:13px 26px;color:white;
 background:linear-gradient(115deg,#081747 0%,#0B1E63 55%,#16449C 100%);
 box-shadow:0 8px 24px #07174433;
}
.brand{display:flex;align-items:center;gap:12px;min-width:0}
.brand img{
 width:48px;height:48px;object-fit:contain;flex:none;
 background:#fff;border-radius:14px;padding:4px;
}
.brand h1{font-size:18px;font-weight:800;letter-spacing:.1px}
.brand p{font-size:11px;color:#E7D69C;margin-top:2px}
.header-right{display:flex;align-items:center;gap:10px}
.header-badge{
 border:1px solid #ffffff35;background:#ffffff13;
 color:#fff;padding:8px 14px;border-radius:30px;
 font-size:11px;font-weight:700;letter-spacing:.3px;
}

/* PAGE */
.container{max-width:1450px;margin:auto;padding:26px 22px 60px}
.topbar{
 display:flex;align-items:center;justify-content:space-between;
 gap:18px;margin-bottom:22px;
}
.eyebrow{
 display:flex;align-items:center;gap:7px;
 color:var(--gold);font-size:11px;font-weight:800;
 text-transform:uppercase;letter-spacing:1.3px;margin-bottom:5px;
}
.topbar h2{font-size:28px;line-height:1.2;color:var(--navy);font-weight:800;letter-spacing:-.7px}
.topbar p{font-size:13px;color:var(--mute);margin-top:6px}
.toolbar,.form-actions,.account-tools{display:flex;align-items:center;gap:9px;flex-wrap:wrap}

/* BUTTONS */
.btn{
 border:0;border-radius:12px;padding:11px 17px;
 font-size:13px;font-weight:800;transition:.18s ease;
 display:inline-flex;align-items:center;justify-content:center;gap:7px;
}
.btn:hover{transform:translateY(-1px)}
.btn:active{transform:scale(.98)}
.btn-primary{
 color:#fff;background:linear-gradient(135deg,#16449C,#0B1E63);
 box-shadow:0 5px 15px #0B1E6330;
}
.btn-secondary{color:var(--navy);background:#fff;border:1px solid #DCE3EF}
.btn-danger{color:white;background:var(--red)}
.btn:disabled{opacity:.55;cursor:not-allowed;transform:none}

/* STATISTICS */
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px;margin-bottom:22px}
.stat{
 position:relative;overflow:hidden;background:#fff;border:1px solid #EDF0F6;
 border-radius:18px;padding:19px 20px;box-shadow:var(--shadow);
}
.stat::after{
 content:"";position:absolute;width:90px;height:90px;border-radius:50%;
 right:-32px;top:-35px;background:var(--stat-soft,#EAF0FF);
}
.stat-top{display:flex;align-items:center;justify-content:space-between;gap:8px;position:relative;z-index:1}
.stat-label{font-size:12px;color:var(--mute);font-weight:700}
.stat-icon{
 width:36px;height:36px;border-radius:12px;
 display:grid;place-items:center;background:var(--stat-soft,#EAF0FF);
 color:var(--stat-color,var(--navy));font-size:18px;
}
.stat strong{display:block;position:relative;z-index:1;margin-top:8px;color:var(--navy);font-size:29px;font-weight:800;letter-spacing:-1px}
.stat small{font-size:11px;color:var(--mute);font-weight:600}
.stat:nth-child(2){--stat-soft:#E5F7EC;--stat-color:#16834A}
.stat:nth-child(3){--stat-soft:#FFF4D8;--stat-color:#A66B00}
.stat:nth-child(4){--stat-soft:#F1EBFF;--stat-color:#6941C6}

/* PANELS */
.panel{
 background:#fff;border:1px solid #E9EDF5;border-radius:21px;
 padding:23px;margin-bottom:21px;box-shadow:var(--shadow);
}
.panel-heading{
 display:flex;align-items:center;justify-content:space-between;
 gap:12px;margin-bottom:19px;
}
.panel-heading h3{font-size:17px;color:var(--navy);font-weight:800}
.panel-heading p{font-size:11px;color:var(--mute);margin-top:3px}
.section-icon{
 display:grid;place-items:center;width:38px;height:38px;flex:none;
 background:#EEF3FF;color:var(--navy);border-radius:12px;font-size:18px;
}
.heading-left{display:flex;align-items:center;gap:11px}

/* FORM */
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}
.field{display:flex;flex-direction:column;gap:6px;min-width:0}
.field label{font-size:11.5px;font-weight:800;color:#40506B}
.field input,.field select,.field textarea,
.filters input,.filters select{
 width:100%;min-width:0;border:1px solid #DCE3EF;border-radius:11px;
 padding:11px 12px;background:#F9FAFD;color:var(--ink);
 font-size:13px;outline:none;transition:.16s;
}
.field input:focus,.field select:focus,.field textarea:focus,
.filters input:focus,.filters select:focus{
 border-color:#3159A7;background:#fff;box-shadow:0 0 0 3px #3159A71A;
}
.field input[readonly]{background:#EEF2F8;color:#738096}
.field select:disabled{opacity:.6;cursor:not-allowed}
.field textarea{min-height:82px;resize:vertical}
.field input::placeholder,.filters input::placeholder{color:#A0AABC}
.span-2{grid-column:span 2}
.field-hint{font-size:11px;color:var(--mute)}
.form-divider{grid-column:1/-1;border:0;border-top:1px solid var(--line);margin:4px 0}
.form-subtitle{
 grid-column:1/-1;color:var(--navy);font-size:12px;
 font-weight:800;letter-spacing:.4px;margin-top:3px;
}
.photo-box{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.photo-preview,.photo-placeholder{
 width:78px;height:78px;min-width:78px;border-radius:50%;
 object-fit:cover;border:3px solid white;box-shadow:0 0 0 2px var(--gold);
 background:#F0F3F9;
}
.photo-preview{display:none}
.photo-placeholder{display:flex;align-items:center;justify-content:center;font-size:27px;color:var(--mute)}
.form-actions{
 margin-top:20px;padding-top:17px;border-top:1px solid var(--line);
}
.account-tools{margin-left:auto}
.status{
 display:inline-flex;align-items:center;justify-content:center;gap:5px;
 border-radius:30px;padding:5px 10px;font-size:10.5px;font-weight:800;
 text-transform:capitalize;white-space:nowrap;
}
.status-active{background:var(--green-bg);color:#176B3A}
.status-inactive{background:#EDF0F5;color:#586579}
.status-pending,.status-suspended{background:var(--amber-bg);color:#8B5B00}
.status-graduated{background:#E8EFFF;color:#304D9A}
.status-withdrawn{background:var(--red-bg);color:#A52121}

/* PROGRESS AND MESSAGES */
.progress{display:none;margin-top:15px}
.progress-bar{height:7px;background:#E8ECF3;border-radius:20px;overflow:hidden}
.progress-bar-inner{height:100%;width:0;background:linear-gradient(90deg,var(--blue),var(--gold));transition:width .2s}
.progress-text{font-size:11px;color:var(--mute);margin-top:6px}
.message{
 display:none;padding:13px 15px;border-radius:13px;margin-bottom:17px;
 white-space:pre-wrap;font-size:12px;font-weight:700;
}
.message.success,.message.error,.message.warning{display:block}
.message.success{background:var(--green-bg);color:#176B3A}
.message.error{background:var(--red-bg);color:#A52121}
.message.warning{background:var(--amber-bg);color:#8B5B00}

/* FILTERS AND TABLE */
.filters{
 display:grid;grid-template-columns:repeat(6,minmax(0,1fr));
 gap:9px;margin-bottom:13px;
}
.filters input,.filters select{font-size:12px;padding:10px}
.filters .btn{font-size:11px;padding:9px 12px}
.list-meta{
 display:flex;align-items:center;justify-content:space-between;
 gap:10px;margin-bottom:12px;
}
.students-table-scroll{width:100%;overflow-x:auto;border:1px solid #E9EDF5;border-radius:14px}
.students-table{width:100%;min-width:1350px;border-collapse:collapse}
.students-table th,.students-table td{
 padding:12px 10px;border-bottom:1px solid #EEF1F6;
 text-align:left;font-size:11.5px;vertical-align:middle;white-space:nowrap;
}
.students-table th{
 background:#F6F8FC;color:#596780;font-size:10px;
 text-transform:uppercase;letter-spacing:.4px;font-weight:800;
}
.students-table tbody tr:hover{background:#F9FBFF}
.students-table tbody tr:last-child td{border-bottom:0}
.student-photo,.student-avatar,.initials,.placeholder-avatar{
 width:42px!important;height:42px!important;min-width:42px!important;
 max-width:42px!important;min-height:42px!important;max-height:42px!important;
 border-radius:50%!important;object-fit:cover!important;
 display:inline-flex;vertical-align:middle;align-items:center;
 justify-content:center;overflow:hidden;
}
.student-photo{border:2px solid #fff;box-shadow:0 0 0 1px #D9E0EC}
.initials,.placeholder-avatar{
 background:linear-gradient(135deg,#E4EBFF,#FFF3D5);
 color:var(--navy);font-weight:800;font-size:15px;
}
.actions,.action-buttons{display:flex;flex-wrap:wrap;gap:5px;min-width:230px}
.btn-small{
 border:0;border-radius:8px;padding:7px 9px;
 cursor:pointer;font-size:10px;font-weight:800;white-space:nowrap;
}
.action-view{background:#EAF1FF;color:#174A9C}
.action-edit{background:var(--purple-bg);color:#6537B1}
.action-create-account{background:var(--green-bg);color:#176B3A}
.action-reset-password{background:var(--amber-bg);color:#8B5B00}
.action-delete{background:var(--red-bg);color:#A52121}
.empty{text-align:center!important;color:var(--mute);padding:35px!important}

/* PROFILE MODAL */
.modal{
 position:fixed;inset:0;background:#07132ECC;backdrop-filter:blur(5px);
 display:none;align-items:center;justify-content:center;
 padding:18px;z-index:100;
}
.modal.show,.modal.open{display:flex}
.modal-card{
 background:#fff;border-radius:23px;width:min(760px,100%);
 max-height:90vh;overflow:auto;padding:25px;position:relative;
 box-shadow:0 25px 70px #0003;
}
.modal-close{
 position:absolute;right:14px;top:13px;border:0;
 background:#F0F3F8;width:34px;height:34px;border-radius:50%;
 font-size:22px;cursor:pointer;color:var(--mute);
}
.profile-top{
 display:flex;gap:16px;align-items:center;margin-bottom:20px;padding-right:38px;
 padding-bottom:17px;border-bottom:1px solid var(--line);
}
.profile-photo{
 width:82px!important;height:82px!important;min-width:82px;
 object-fit:cover;border-radius:50%;box-shadow:0 0 0 3px var(--gold);
}
.profile-name{font-size:20px;font-weight:800;color:var(--navy)}
.profile-id{font-size:11px;color:var(--mute);margin-top:4px}
.profile-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.profile-item{background:#F6F8FC;border:1px solid #EDF0F5;border-radius:12px;padding:12px}
.profile-item strong{display:block;color:var(--mute);font-size:10px;font-weight:700;margin-bottom:4px}
.profile-item span{font-size:12px;font-weight:700;overflow-wrap:anywhere}
.footer{text-align:center;color:#8490A4;font-size:10px;padding:18px}
.mnav{display:none}

/* TABLET */
@media(max-width:1050px){
 .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .filters{grid-template-columns:repeat(3,minmax(0,1fr))}
 .stats{gap:10px}
}

/* MOBILE */
@media(max-width:700px){
 body{padding-bottom:calc(92px + env(safe-area-inset-bottom))}
 .header{padding:10px 13px;padding-top:calc(10px + env(safe-area-inset-top))}
 .brand img{width:40px;height:40px;border-radius:11px}
 .brand h1{font-size:15px}
 .brand p{font-size:9px}
 .header-badge{display:none}
 .container{padding:17px 12px 28px}
 .topbar{align-items:stretch;flex-direction:column;gap:14px;margin-bottom:17px}
 .topbar h2{font-size:24px}
 .topbar p{font-size:11px}
 .toolbar{display:grid;grid-template-columns:1fr 1fr}
 .toolbar .btn{min-height:46px;padding:10px 8px;font-size:12px}
 .stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-bottom:15px}
 .stat{padding:13px 13px 12px;border-radius:15px}
 .stat strong{font-size:24px;margin-top:5px}
 .stat-label{font-size:10px}
 .stat-icon{width:30px;height:30px;font-size:15px;border-radius:10px}
 .panel{padding:16px 13px;border-radius:17px;margin-bottom:15px}
 .panel-heading{margin-bottom:15px}
 .panel-heading h3{font-size:15px}
 .panel-heading p{font-size:10px}
 .section-icon{width:34px;height:34px;font-size:16px}
 .grid{grid-template-columns:1fr;gap:12px}
 .span-2{grid-column:auto}
 .field label{font-size:11px}
 .field input,.field select,.field textarea{min-height:47px;font-size:16px;padding:11px}
 .field textarea{min-height:78px}
 .form-subtitle{font-size:11px;margin-top:5px}
 .form-actions{align-items:stretch;gap:8px}
 .form-actions>.btn{flex:1;min-height:45px;font-size:11px;padding:9px}
 .account-tools{width:100%;margin:5px 0 0;display:grid;grid-template-columns:1fr 1fr}
 .account-tools .status{grid-column:1/-1;justify-self:start}
 .account-tools .btn{min-height:43px;font-size:11px;padding:8px}
 .photo-box{gap:12px}
 .photo-preview,.photo-placeholder{width:70px;height:70px;min-width:70px}
 .filters{grid-template-columns:1fr 1fr;gap:8px}
 .filters input,.filters select{min-height:44px;font-size:13px;padding:9px}
 .filters #searchInput{grid-column:1/-1}
 .filters #resetFiltersButton{grid-column:1/-1;min-height:43px}
 .list-meta{align-items:flex-start}
 .students-table-scroll{overflow:visible;border:0}
 .students-table{min-width:0;display:block;width:100%}
 .students-table thead{display:none}
 .students-table tbody{display:block;width:100%}
 .students-table tbody tr{
  display:grid;grid-template-columns:1fr 1fr;gap:12px 13px;
  position:relative;background:#fff;border:1px solid #E8EDF5;
  border-radius:17px;padding:15px;margin-bottom:12px;
  box-shadow:0 5px 18px #1023500A;border-top:3px solid var(--navy2);
 }
 .students-table tbody tr:hover{background:#fff}
 .students-table td{
  display:flex;flex-direction:column;align-items:flex-start;gap:3px;
  border:0;padding:0;white-space:normal;font-size:12px;
  font-weight:700;min-width:0;overflow-wrap:anywhere;
 }
 .students-table td::before{
  font-size:9px;font-weight:700;color:#8994A7;
  text-transform:uppercase;letter-spacing:.35px;
 }
 .students-table td:nth-child(1){position:absolute;left:15px;top:15px}
 .students-table td:nth-child(3){
  grid-column:1/-1;margin-left:55px;margin-right:74px;
  min-height:21px;font-size:14px;font-weight:800;
  color:var(--navy);line-height:1.3;
 }
 .students-table td:nth-child(2){
  grid-column:1/-1;margin-left:55px;margin-top:-10px;
  font-size:10px;font-weight:700;color:var(--mute);
 }
 .students-table td:nth-child(2)::before{content:"Student ID"}
 .students-table td:nth-child(10){position:absolute;right:13px;top:17px}
 .students-table td:nth-child(4)::before{content:"Institution"}
 .students-table td:nth-child(5)::before{content:"Course"}
 .students-table td:nth-child(6)::before{content:"Class"}
 .students-table td:nth-child(7)::before{content:"Gender"}
 .students-table td:nth-child(8)::before{content:"Phone"}
 .students-table td:nth-child(9){grid-column:1/-1}
 .students-table td:nth-child(9)::before{content:"Email"}
 .students-table td:nth-child(11)::before{content:"Admission"}
 .students-table td:nth-child(12)::before{content:"Portal account"}
 .students-table td:nth-child(13){
  grid-column:1/-1;padding-top:12px;margin-top:1px;
  border-top:1px solid var(--line);
 }
 .students-table td.empty{display:block;grid-column:1/-1;text-align:center;font-weight:500}
 .students-table td.empty::before{content:none}
 .actions,.action-buttons{
  min-width:0;width:100%;display:grid;
  grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;
 }
 .btn-small{min-height:39px;padding:7px 3px;font-size:10px;border-radius:9px}
 .modal{padding:9px}
 .modal-card{padding:19px 15px;border-radius:19px;max-height:88vh}
 .profile-top{gap:12px}
 .profile-photo{width:68px!important;height:68px!important;min-width:68px}
 .profile-name{font-size:17px}
 .profile-grid{grid-template-columns:1fr 1fr;gap:8px}
 .profile-item{padding:10px}
 .profile-item span{font-size:11px}
 .mnav{
  display:flex;position:fixed;left:10px;right:10px;
  bottom:calc(9px + env(safe-area-inset-bottom));z-index:60;
  background:#0B1E63;padding:6px;border-radius:19px;
  box-shadow:0 10px 30px #07174455;
 }
 .mnav button{
  flex:1;min-height:49px;border:0;background:transparent;
  color:#B9C6E7;font-size:9px;font-weight:800;
  display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:2px;border-radius:13px;padding:0;
 }
 .mnav button span{font-size:17px;line-height:1}
 .mnav button.active{color:#fff;background:#ffffff1E}
 .footer{font-size:9px}
}
@media(max-width:370px){
 .students-table tbody tr{gap:10px}
 .btn-small{font-size:9px}
 .profile-grid{grid-template-columns:1fr}
}
@media(prefers-reduced-motion:reduce){
 *,*::before,*::after{scroll-behavior:auto!important;transition:none!important}
}
</style>
</head>

<body>
<header class="header">
 <div class="brand">
  <img src="https://i.ibb.co/4ZCRpm30/gaawow-logo.png" alt="GAAWOW Academy Logo">
  <div>
   <h1>GAAWOW EMS</h1>
   <p>Education Management &amp; Verification System</p>
  </div>
 </div>
 <div class="header-right">
  <div class="header-badge">STUDENT MANAGEMENT</div>
 </div>
</header>

<main class="container">
 <div id="message" class="message" role="alert" aria-live="polite"></div>

 <div class="topbar">
  <div>
   <div class="eyebrow">✦ ACADEMIC MANAGEMENT</div>
   <h2>Students Management</h2>
   <p>Register, manage and monitor student records and portal accounts.</p>
  </div>
  <div class="toolbar">
   <button type="button" id="addStudentButton" class="btn btn-primary">＋ Add Student</button>
   <button type="button" id="refreshStudentsButton" class="btn btn-secondary">↻ Refresh</button>
  </div>
 </div>

 <section class="stats">
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Total Students</span><span class="stat-icon">👨‍🎓</span></div>
   <strong id="totalStudents">0</strong><small>Registered students</small>
  </div>
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Active Students</span><span class="stat-icon">✓</span></div>
   <strong id="activeStudents">0</strong><small>Currently active</small>
  </div>
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Graduated</span><span class="stat-icon">🎓</span></div>
   <strong id="graduatedStudents">0</strong><small>Completed studies</small>
  </div>
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Other Status</span><span class="stat-icon">◈</span></div>
   <strong id="otherStudents">0</strong><small>Other student statuses</small>
  </div>
 </section>

 <section class="panel" id="registrationPanel">
  <div class="panel-heading">
   <div class="heading-left">
    <div class="section-icon">＋</div>
    <div><h3 id="formTitle">Register New Student</h3><p>Complete the student details and enrollment information</p></div>
   </div>
  </div>

  <form id="studentForm" novalidate>
   <input type="hidden" id="editStudentDbId">

   <div class="grid">
    <div class="form-subtitle">ACADEMIC PLACEMENT</div>

    <div class="field"><label for="institutionSelect">Institution *</label><select id="institutionSelect" required><option value="">Loading institutions...</option></select></div>
    <div class="field"><label for="courseSelect">Course / Program *</label><select id="courseSelect" required disabled><option value="">Select institution first</option></select></div>
    <div class="field"><label for="academicYearSelect">Academic Year *</label><select id="academicYearSelect" required disabled><option value="">Select institution first</option></select></div>
    <div class="field"><label for="classSelect">Class *</label><select id="classSelect" required disabled><option value="">Select course and year first</option></select></div>

    <hr class="form-divider">
    <div class="form-subtitle">STUDENT INFORMATION</div>

    <div class="field"><label for="studentId">Student ID</label><input id="studentId" type="text" readonly placeholder="Generated automatically"></div>
    <div class="field"><label for="fullName">Full Name *</label><input id="fullName" type="text" autocomplete="name" placeholder="Enter full name" required></div>
    <div class="field"><label for="gender">Gender</label><select id="gender"><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option></select></div>
    <div class="field"><label for="dateOfBirth">Date of Birth</label><input id="dateOfBirth" type="date"></div>
    <div class="field"><label for="phone">Phone Number</label><input id="phone" type="tel" autocomplete="tel" placeholder="+252..."></div>
    <div class="field"><label for="email">Contact Email</label><input id="email" type="email" autocomplete="email" placeholder="student@example.com"></div>
    <div class="field"><label for="admissionDate">Admission Date *</label><input id="admissionDate" type="date" required></div>
    <div class="field"><label for="status">Student Status</label><select id="status"><option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option><option value="suspended">Suspended</option><option value="withdrawn">Withdrawn</option></select></div>

    <div class="field span-2"><label for="address">Address</label><textarea id="address" placeholder="Enter student address"></textarea></div>
    <div class="field span-2">
     <label>Student Photo</label>
     <div class="photo-box">
      <div id="photoPlaceholder" class="photo-placeholder">👤</div>
      <img id="photoPreview" class="photo-preview" alt="Student photo preview">
      <input id="photoInput" type="file" accept="image/jpeg,image/png,image/webp">
     </div>
     <span class="field-hint">JPG, PNG or WEBP. Maximum 5MB.</span>
    </div>
   </div>

   <div class="form-actions">
    <button id="saveButton" type="submit" class="btn btn-primary">✓ Save Student &amp; Enroll</button>
    <button id="resetFormButton" type="button" class="btn btn-secondary">Clear Form</button>
    <div class="account-tools">
     <span id="accountStatus" class="status status-inactive">No Account</span>
     <button id="createAccountButton" type="button" class="btn btn-primary" style="display:none">Create Account</button>
     <button id="resetPasswordButton" type="button" class="btn btn-secondary" style="display:none">Reset Password</button>
    </div>
   </div>

   <div id="progressWrap" class="progress">
    <div class="progress-bar"><div id="progressBar" class="progress-bar-inner"></div></div>
    <div id="progressText" class="progress-text"></div>
   </div>
  </form>
 </section>

 <section class="panel" id="studentsListPanel">
  <div class="panel-heading">
   <div class="heading-left">
    <div class="section-icon">☷</div>
    <div><h3>Student Directory</h3><p>Search, filter and manage registered students</p></div>
   </div>
  </div>

  <div class="filters">
   <select id="institutionFilter"><option value="">All Institutions</option></select>
   <select id="courseFilter" disabled><option value="">All Courses</option></select>
   <select id="classFilter" disabled><option value="">All Classes</option></select>
   <select id="statusFilter">
    <option value="">All Statuses</option>
    <option value="active">Active</option>
    <option value="inactive">Inactive</option>
    <option value="graduated">Graduated</option>
    <option value="suspended">Suspended</option>
    <option value="withdrawn">Withdrawn</option>
   </select>
   <input id="searchInput" type="search" placeholder="Search name, ID, phone, email...">
   <button type="button" id="resetFiltersButton" class="btn btn-secondary">↺ Reset Filters</button>
  </div>

  <div class="list-meta">
   <p id="filterCount" class="field-hint">Loading students...</p>
  </div>

  <div class="students-table-scroll">
   <table class="students-table">
    <thead><tr>
     <th>Photo</th><th>Student ID</th><th>Name</th><th>Institution</th><th>Course</th><th>Class</th>
     <th>Gender</th><th>Phone</th><th>Email</th><th>Status</th><th>Admission</th><th>Account</th><th>Actions</th>
    </tr></thead>
    <tbody id="studentsTableBody"><tr><td colspan="13" class="empty">Loading students...</td></tr></tbody>
   </table>
  </div>
 </section>

 <div class="footer">GAAWOW ACADEMY · ILAYSKA AQOONTA IYO XIRFADDA</div>
</main>

<div id="profileModal" class="modal" aria-hidden="true">
 <div class="modal-card" role="dialog" aria-modal="true" aria-label="Student profile">
  <button type="button" id="closeProfileModal" class="modal-close" aria-label="Close">×</button>
  <div id="profileContent"></div>
 </div>
</div>

<script>
(function(){
 "use strict";
 var nav=document.createElement("nav");
 nav.className="mnav";
 nav.setAttribute("aria-label","Main navigation");
 var items=[
  {icon:"⌂",label:"Dashboard",run:function(){window.location.href="dashboard.html";}},
  {icon:"👨‍🎓",label:"Students",run:function(){document.getElementById("studentsListPanel").scrollIntoView({behavior:"smooth"});}},
  {icon:"↻",label:"Refresh",run:function(){document.getElementById("refreshStudentsButton").click();}},
  {icon:"↑",label:"Top",run:function(){window.scrollTo({top:0,behavior:"smooth"});}}
 ];
 items.forEach(function(item,index){
  var button=document.createElement("button");
  button.type="button";
  if(index===1)button.className="active";
  var icon=document.createElement("span");
  icon.textContent=item.icon;
  button.appendChild(icon);
  button.appendChild(document.createTextNode(item.label));
  button.addEventListener("click",item.run);
  nav.appendChild(button);
 });
 document.body.appendChild(nav);
})();
</script>

<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="./students.js?v=15"></script>
<script>
(function(){
 if("serviceWorker" in navigator){
  window.addEventListener("load",function(){
   navigator.serviceWorker.register("./service-worker.js")
    .catch(function(error){console.error("PWA registration failed:",error);});
  });
 }
})();
</script>
</body>
</html>
