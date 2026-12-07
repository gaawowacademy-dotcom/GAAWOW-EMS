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
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<title>GAAWOW EMS | Students</title>

<style>
:root{
 --navy:#0B1E63;
 --navy2:#16449C;
 --navy-deep:#071440;
 --gold:#D4AF37;
 --gold-soft:#FBF3D6;
 --ink:#16213B;
 --mute:#6B778C;
 --line:#E3E8F1;
 --bg:#EEF2F9;
 --card:#FFFFFF;
 --green:#16834A;
 --green-bg:#E3F6EA;
 --red:#C62828;
 --red-bg:#FDEAEA;
 --amber-bg:#FFF1CF;
 --purple:#6941C6;
 --purple-bg:#EFE9FF;
 --shadow:0 1px 2px rgba(11,30,99,.05),0 10px 30px rgba(11,30,99,.07);
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{
 font-family:"Figtree",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
 background:var(--bg);color:var(--ink);line-height:1.5;
}
button,input,select,textarea{font:inherit}
button{cursor:pointer}
:focus-visible{outline:3px solid rgba(212,175,55,.55);outline-offset:2px}

/* HEADER */
.header{
 position:sticky;top:0;z-index:50;
 display:flex;align-items:center;justify-content:space-between;gap:16px;
 padding:12px 28px;color:#fff;
 background:var(--navy-deep);
 border-bottom:3px solid var(--gold);
 box-shadow:0 8px 24px rgba(7,20,64,.25);
}
.brand{display:flex;align-items:center;gap:13px;min-width:0}
.brand img{width:46px;height:46px;object-fit:contain;flex:none;background:#fff;border-radius:50%;padding:4px}
.brand h1{font-size:18px;font-weight:800;letter-spacing:.2px}
.brand p{font-size:11.5px;color:#E7D69C;margin-top:1px}
.header-badge{
 border:1px solid rgba(212,175,55,.5);color:#F1DE9A;
 padding:7px 14px;border-radius:30px;font-size:12px;font-weight:700;
}

/* PAGE */
.container{max-width:1440px;margin:auto;padding:28px 22px 60px}
.topbar{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:22px}
.topbar h2{font-size:30px;line-height:1.15;color:var(--navy);font-weight:800;letter-spacing:-.8px}
.topbar p{font-size:14px;color:var(--mute);margin-top:6px;max-width:520px}
.toolbar,.form-actions,.account-tools{display:flex;align-items:center;gap:9px;flex-wrap:wrap}

/* BUTTONS */
.btn{
 border:0;border-radius:11px;padding:11px 18px;
 font-size:14px;font-weight:700;transition:transform .15s,box-shadow .15s,background .15s;
 display:inline-flex;align-items:center;justify-content:center;gap:7px;
}
.btn:hover{transform:translateY(-1px)}
.btn:active{transform:scale(.98)}
.btn-primary{color:#fff;background:var(--navy);box-shadow:0 6px 16px rgba(11,30,99,.28)}
.btn-primary:hover{background:var(--navy2)}
.btn-secondary{color:var(--navy);background:#fff;border:1.5px solid #D3DBEA}
.btn-danger{color:#fff;background:var(--red)}
.btn:disabled{opacity:.55;cursor:not-allowed;transform:none}

/* STATS: one connected strip */
.stats{
 display:grid;grid-template-columns:repeat(4,minmax(0,1fr));
 background:var(--card);border-radius:20px;box-shadow:var(--shadow);
 margin-bottom:22px;overflow:hidden;
}
.stat{position:relative;padding:20px 22px;border-right:1px solid var(--line)}
.stat:last-child{border-right:0}
.stat-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.stat-label{font-size:13px;color:var(--mute);font-weight:600}
.stat-icon{
 width:34px;height:34px;border-radius:50%;display:grid;place-items:center;
 background:var(--stat-soft,#E8EEFF);color:var(--stat-color,var(--navy));font-size:16px;
}
.stat strong{display:block;margin-top:6px;color:var(--navy);font-size:34px;font-weight:800;letter-spacing:-1.2px;line-height:1.1}
.stat small{font-size:12px;color:var(--mute)}
.stat::after{content:"";position:absolute;left:22px;bottom:0;width:36px;height:4px;border-radius:4px 4px 0 0;background:var(--stat-color,var(--navy))}
.stat:nth-child(2){--stat-soft:#E3F6EA;--stat-color:#16834A}
.stat:nth-child(3){--stat-soft:#FBF3D6;--stat-color:#B58A00}
.stat:nth-child(4){--stat-soft:#EFE9FF;--stat-color:#6941C6}

/* PANELS */
.panel{background:var(--card);border-radius:20px;padding:26px;margin-bottom:22px;box-shadow:var(--shadow)}
.panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}
.heading-left{display:flex;align-items:center;gap:12px}
.panel-heading h3{font-size:19px;color:var(--navy);font-weight:800;letter-spacing:-.3px}
.panel-heading p{font-size:12.5px;color:var(--mute);margin-top:2px}
.section-icon{
 display:grid;place-items:center;width:40px;height:40px;flex:none;
 background:var(--navy);color:var(--gold);border-radius:12px;font-size:18px;font-weight:700;
}

/* FORM */
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.field{display:flex;flex-direction:column;gap:6px;min-width:0}
.field label{font-size:12.5px;font-weight:700;color:#3A4A66}
.field input,.field select,.field textarea,
.filters input,.filters select{
 width:100%;min-width:0;border:1.5px solid #D8DFEC;border-radius:11px;
 padding:11px 12px;background:#F7F9FD;color:var(--ink);
 font-size:14px;outline:none;transition:border-color .15s,box-shadow .15s,background .15s;
}
.field input:focus,.field select:focus,.field textarea:focus,
.filters input:focus,.filters select:focus{
 border-color:var(--navy2);background:#fff;box-shadow:0 0 0 4px rgba(22,68,156,.12);
}
.field input[readonly]{background:#ECF0F7;color:#6F7C92}
.field select:disabled{opacity:.6;cursor:not-allowed}
.field textarea{min-height:84px;resize:vertical}
.field input::placeholder,.filters input::placeholder,.field textarea::placeholder{color:#A3ADBF}
.span-2{grid-column:span 2}
.field-hint{font-size:12px;color:var(--mute)}
.form-divider{grid-column:1/-1;border:0;border-top:1px dashed #D3DBEA;margin:6px 0 2px}
.form-subtitle{
 grid-column:1/-1;color:var(--navy);font-size:14px;font-weight:800;
 padding-left:11px;border-left:4px solid var(--gold);line-height:1.2;
}
.photo-box{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.photo-preview,.photo-placeholder{
 width:80px;height:80px;min-width:80px;max-width:80px;border-radius:50%;
 object-fit:cover;border:3px solid #fff;box-shadow:0 0 0 2px var(--gold);background:#EEF2F8;
}
.photo-preview{display:none}
.photo-placeholder{display:flex;align-items:center;justify-content:center;font-size:28px;color:var(--mute)}
.form-actions{margin-top:22px;padding-top:18px;border-top:1px solid var(--line)}
.account-tools{margin-left:auto}

/* STATUS */
.status{
 display:inline-flex;align-items:center;justify-content:center;gap:5px;
 border-radius:30px;padding:5px 11px;font-size:12px;font-weight:700;
 text-transform:capitalize;white-space:nowrap;
}
.status-active{background:var(--green-bg);color:#176B3A}
.status-inactive{background:#E9EDF4;color:#526077}
.status-pending,.status-suspended{background:var(--amber-bg);color:#8B5B00}
.status-graduated{background:#E4ECFF;color:#2E4A98}
.status-withdrawn{background:var(--red-bg);color:#A52121}

/* PROGRESS AND MESSAGES */
.progress{display:none;margin-top:16px}
.progress-bar{height:8px;background:#E5E9F2;border-radius:20px;overflow:hidden}
.progress-bar-inner{height:100%;width:0;background:linear-gradient(90deg,var(--navy2),var(--gold));transition:width .2s}
.progress-text{font-size:12px;color:var(--mute);margin-top:6px}
.message{
 display:none;padding:13px 16px;border-radius:13px;margin-bottom:18px;
 white-space:pre-wrap;font-size:13.5px;font-weight:600;border-left:5px solid transparent;
}
.message.success,.message.error,.message.warning{display:block}
.message.success{background:var(--green-bg);color:#176B3A;border-left-color:var(--green)}
.message.error{background:var(--red-bg);color:#A52121;border-left-color:var(--red)}
.message.warning{background:var(--amber-bg);color:#8B5B00;border-left-color:var(--gold)}

/* FILTERS */
.filters{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:14px}
.filters input,.filters select{font-size:13px;padding:10px 12px}
.list-meta{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}

/* TABLE */
.students-table-scroll{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:14px}
.students-table{width:100%;min-width:1380px;border-collapse:collapse}
.students-table th,.students-table td{
 padding:12px 11px;border-bottom:1px solid #EDF0F6;
 text-align:left;font-size:13px;vertical-align:middle;white-space:nowrap;
}
.students-table th{
 background:var(--navy);color:#fff;font-size:12px;font-weight:700;letter-spacing:.2px;
}
.students-table tbody tr:nth-child(even){background:#FAFBFE}
.students-table tbody tr:hover{background:#F1F5FF}
.students-table tbody tr:last-child td{border-bottom:0}
.student-photo,.student-avatar,.initials,.placeholder-avatar{
 width:44px!important;height:44px!important;min-width:44px!important;
 max-width:44px!important;min-height:44px!important;max-height:44px!important;
 border-radius:50%!important;object-fit:cover!important;
 display:inline-flex;vertical-align:middle;align-items:center;
 justify-content:center;overflow:hidden;
}
.student-photo{border:2px solid #fff;box-shadow:0 0 0 2px #D6DDEB}
.initials,.placeholder-avatar{
 background:var(--gold-soft);color:var(--navy);font-weight:800;font-size:15px;
 box-shadow:0 0 0 2px var(--gold);
}
.actions,.action-buttons{display:flex;flex-wrap:wrap;gap:6px;min-width:250px}
.btn-small{border:0;border-radius:9px;padding:8px 11px;font-size:12px;font-weight:700;white-space:nowrap;transition:filter .15s}
.btn-small:hover{filter:brightness(.95)}
.action-view{background:#E4EDFF;color:#174A9C}
.action-edit{background:var(--purple-bg);color:#6537B1}
.action-create-account{background:var(--green-bg);color:#176B3A}
.action-reset-password{background:var(--amber-bg);color:#8B5B00}
.action-delete{background:var(--red-bg);color:#A52121}
.empty{text-align:center!important;color:var(--mute);padding:38px!important}

/* PROFILE MODAL */
.modal{
 position:fixed;inset:0;background:rgba(7,19,46,.78);backdrop-filter:blur(5px);
 display:none;align-items:center;justify-content:center;padding:18px;z-index:100;
}
.modal.show,.modal.open{display:flex}
.modal-card{
 background:#fff;border-radius:22px;width:min(760px,100%);
 max-height:90vh;overflow:auto;padding:26px;position:relative;
 box-shadow:0 25px 70px rgba(0,0,0,.28);border-top:5px solid var(--gold);
}
.modal-close{
 position:absolute;right:14px;top:13px;border:0;background:#EFF2F8;
 width:36px;height:36px;border-radius:50%;font-size:24px;line-height:1;color:var(--mute);
}
.profile-top{
 display:flex;gap:16px;align-items:center;margin-bottom:20px;padding-right:40px;
 padding-bottom:18px;border-bottom:1px solid var(--line);
}
.profile-photo{
 width:90px!important;height:90px!important;min-width:90px;max-width:90px;
 object-fit:cover;border-radius:50%;box-shadow:0 0 0 3px var(--gold);
}
.profile-name{font-size:22px;font-weight:800;color:var(--navy)}
.profile-id{font-size:13px;color:var(--mute);margin-top:4px}
.profile-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.profile-item{background:#F5F8FD;border:1px solid #E9EEF6;border-radius:13px;padding:12px 14px}
.profile-item strong{display:block;color:var(--mute);font-size:12px;font-weight:600;margin-bottom:3px}
.profile-item span{font-size:14px;font-weight:700;overflow-wrap:anywhere}
.footer{text-align:center;color:#8490A4;font-size:12px;padding:18px}
.mnav{display:none}

/* TABLET */
@media(max-width:1050px){
 .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .filters{grid-template-columns:repeat(3,minmax(0,1fr))}
 .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
 .stat:nth-child(2){border-right:0}
 .stat:nth-child(-n+2){border-bottom:1px solid var(--line)}
}

/* MOBILE */
@media(max-width:700px){
 body{padding-bottom:calc(92px + env(safe-area-inset-bottom))}
 .header{padding:10px 14px;padding-top:calc(10px + env(safe-area-inset-top))}
 .brand img{width:40px;height:40px}
 .brand h1{font-size:16px}
 .brand p{font-size:10px}
 .header-badge{display:none}
 .container{padding:16px 12px 28px}
 .topbar{align-items:stretch;flex-direction:column;gap:14px;margin-bottom:16px}
 .topbar h2{font-size:25px}
 .topbar p{font-size:12.5px}
 .toolbar{display:grid;grid-template-columns:1fr 1fr}
 .toolbar .btn{min-height:48px}
 .stats{border-radius:17px;margin-bottom:15px}
 .stat{padding:14px 14px 16px}
 .stat strong{font-size:26px}
 .stat-label{font-size:12px}
 .stat-icon{width:30px;height:30px;font-size:14px}
 .stat small{display:none}
 .stat::after{left:14px}
 .panel{padding:18px 14px;border-radius:18px;margin-bottom:15px}
 .panel-heading{margin-bottom:15px}
 .panel-heading h3{font-size:17px}
 .section-icon{width:36px;height:36px}
 .grid{grid-template-columns:1fr;gap:13px}
 .span-2{grid-column:auto}
 .field input,.field select,.field textarea{min-height:48px;font-size:16px;padding:11px}
 .field textarea{min-height:80px}
 .form-actions{align-items:stretch;gap:8px}
 .form-actions>.btn{flex:1;min-height:48px}
 .account-tools{width:100%;margin:4px 0 0;display:grid;grid-template-columns:1fr 1fr}
 .account-tools .status{grid-column:1/-1;justify-self:start}
 .account-tools .btn{min-height:46px;font-size:13px;padding:8px}
 .filters{grid-template-columns:1fr 1fr;gap:8px}
 .filters input,.filters select{min-height:46px;font-size:15px}
 .filters #searchInput{grid-column:1/-1}
 .filters #resetFiltersButton{grid-column:1/-1;min-height:46px}
 .students-table-scroll{overflow:visible;border:0}
 .students-table{min-width:0;display:block;width:100%}
 .students-table thead{display:none}
 .students-table tbody{display:block;width:100%}
 .students-table tbody tr,.students-table tbody tr:nth-child(even){
  display:grid;grid-template-columns:1fr 1fr;gap:12px 14px;
  position:relative;background:#fff;border:1px solid #E6EBF4;
  border-radius:18px;padding:16px;margin-bottom:13px;
  box-shadow:0 6px 18px rgba(11,30,99,.07);border-left:5px solid var(--gold);
 }
 .students-table tbody tr:hover{background:#fff}
 .students-table td{
  display:flex;flex-direction:column;align-items:flex-start;gap:2px;
  border:0;padding:0;white-space:normal;font-size:14px;
  font-weight:600;min-width:0;overflow-wrap:anywhere;
 }
 .students-table td::before{font-size:11.5px;font-weight:500;color:var(--mute)}
 .students-table td:nth-child(1){position:absolute;left:16px;top:16px}
 .students-table td:nth-child(3){
  grid-column:1/-1;margin-left:62px;margin-right:84px;
  min-height:24px;font-size:16.5px;font-weight:800;color:var(--navy);line-height:1.25;
 }
 .students-table td:nth-child(2){
  grid-column:1/-1;margin-left:62px;margin-top:-8px;
  font-size:12.5px;font-weight:600;color:var(--mute);
 }
 .students-table td:nth-child(2)::before{content:"Student ID"}
 .students-table td:nth-child(10){position:absolute;right:14px;top:18px}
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
  grid-column:1/-1;padding-top:14px;margin-top:2px;border-top:1px solid var(--line);
 }
 .students-table td.empty{display:block;grid-column:1/-1;text-align:center;font-weight:500}
 .students-table td.empty::before{content:none}
 .actions,.action-buttons{
  min-width:0;width:100%;display:grid;
  grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;
 }
 .btn-small{min-height:42px;padding:8px 4px;font-size:12.5px;border-radius:11px}
 .modal{padding:9px}
 .modal-card{padding:20px 15px;border-radius:19px;max-height:88vh}
 .profile-top{gap:12px}
 .profile-photo{width:70px!important;height:70px!important;min-width:70px;max-width:70px}
 .profile-name{font-size:18px}
 .profile-grid{grid-template-columns:1fr;gap:8px}
 .mnav{
  display:flex;position:fixed;left:12px;right:12px;
  bottom:calc(10px + env(safe-area-inset-bottom));z-index:60;
  background:var(--navy-deep);padding:6px;border-radius:22px;
  box-shadow:0 12px 30px rgba(7,20,64,.4);
 }
 .mnav button{
  flex:1;min-height:52px;border:0;background:transparent;
  color:#B9C6E7;font-size:11px;font-weight:700;
  display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:3px;border-radius:16px;padding:0;
 }
 .mnav button span{font-size:19px;line-height:1}
 .mnav button.active{color:#fff;background:rgba(212,175,55,.22)}
 .mnav button:active{background:rgba(255,255,255,.15)}
}
@media(max-width:370px){
 .students-table tbody tr{gap:10px}
 .btn-small{font-size:11.5px}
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
 <div class="header-badge">Student management</div>
</header>

<main class="container">
 <div id="message" class="message" role="alert" aria-live="polite"></div>

 <div class="topbar">
  <div>
   <h2>Students</h2>
   <p>Register students, update their records and manage portal accounts.</p>
  </div>
  <div class="toolbar">
   <button type="button" id="addStudentButton" class="btn btn-primary">＋ Add student</button>
   <button type="button" id="refreshStudentsButton" class="btn btn-secondary">↻ Refresh</button>
  </div>
 </div>

 <section class="stats">
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Total students</span><span class="stat-icon">👨‍🎓</span></div>
   <strong id="totalStudents">0</strong><small>Registered students</small>
  </div>
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Active</span><span class="stat-icon">✓</span></div>
   <strong id="activeStudents">0</strong><small>Currently active</small>
  </div>
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Graduated</span><span class="stat-icon">🎓</span></div>
   <strong id="graduatedStudents">0</strong><small>Completed studies</small>
  </div>
  <div class="stat">
   <div class="stat-top"><span class="stat-label">Other status</span><span class="stat-icon">◈</span></div>
   <strong id="otherStudents">0</strong><small>Inactive, suspended or withdrawn</small>
  </div>
 </section>

 <section class="panel" id="registrationPanel">
  <div class="panel-heading">
   <div class="heading-left">
    <div class="section-icon">＋</div>
    <div><h3 id="formTitle">Register new student</h3><p>Fill in the placement and personal details below.</p></div>
   </div>
  </div>

  <form id="studentForm" novalidate>
   <input type="hidden" id="editStudentDbId">

   <div class="grid">
    <div class="form-subtitle">Academic placement</div>

    <div class="field"><label for="institutionSelect">Institution *</label><select id="institutionSelect" required><option value="">Loading institutions...</option></select></div>
    <div class="field"><label for="courseSelect">Course / Program *</label><select id="courseSelect" required disabled><option value="">Select institution first</option></select></div>
    <div class="field"><label for="academicYearSelect">Academic Year *</label><select id="academicYearSelect" required disabled><option value="">Select institution first</option></select></div>
    <div class="field"><label for="classSelect">Class *</label><select id="classSelect" required disabled><option value="">Select course and year first</option></select></div>

    <hr class="form-divider">
    <div class="form-subtitle">Student information</div>

    <div class="field"><label for="studentId">Student ID</label><input id="studentId" type="text" readonly placeholder="Generated automatically"></div>
    <div class="field"><label for="fullName">Full Name *</label><input id="fullName" type="text" autocomplete="name" placeholder="Enter full name" required></div>
    <div class="field"><label for="gender">Gender</label><select id="gender"><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option></select></div>
    <div class="field"><label for="dateOfBirth">Date of Birth</label><input id="dateOfBirth" type="date"></div>
    <div class="field"><label for="phone">Phone Number</label><input id="phone" type="tel" autocomplete="tel" placeholder="+252..."></div>
    <div class="field"><label for="email">Email / Login Username</label><input id="email" type="email" autocomplete="email" placeholder="student@example.com"></div>
    <div class="field"><label for="admissionDate">Admission Date *</label><input id="admissionDate" type="date" required></div>
    <div class="field"><label for="status">Student Status</label><select id="status"><option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option><option value="suspended">Suspended</option><option value="withdrawn">Withdrawn</option></select></div>

    <div class="field span-2"><label for="address">Address</label><textarea id="address" placeholder="Enter student address"></textarea></div>
    <div class="field span-2">
     <label for="photoInput">Student Photo</label>
     <div class="photo-box">
      <div id="photoPlaceholder" class="photo-placeholder">👤</div>
      <img id="photoPreview" class="photo-preview" alt="Student photo preview">
      <input id="photoInput" type="file" accept="image/jpeg,image/png,image/webp">
     </div>
     <span class="field-hint">JPG, PNG or WEBP. Maximum 5MB.</span>
    </div>
   </div>

   <div class="form-actions">
    <button id="saveButton" type="submit" class="btn btn-primary">✓ Save student &amp; enroll</button>
    <button id="resetFormButton" type="button" class="btn btn-secondary">Clear form</button>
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
    <div><h3>Student directory</h3><p>Search, filter and manage registered students.</p></div>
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
   <button type="button" id="resetFiltersButton" class="btn btn-secondary">↺ Reset filters</button>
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

 <div class="footer">GAAWOW ACADEMY — Ilayska Aqoonta iyo Xirfadda</div>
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
  {icon:"🏠",label:"Dashboard",run:function(){window.location.href="dashboard.html";}},
  {icon:"👨‍🎓",label:"Students",run:function(){
    var p=document.getElementById("studentsListPanel");
    if(p)p.scrollIntoView({behavior:"smooth"});
  }},
  {icon:"↻",label:"Refresh",run:function(){
    var b=document.getElementById("refreshStudentsButton");
    if(b)b.click();
  }},
  {icon:"⬆",label:"Top",run:function(){window.scrollTo({top:0,behavior:"smooth"});}}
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
