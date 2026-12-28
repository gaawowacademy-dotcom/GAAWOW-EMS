<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Finance Manager Dashboard | GAAWOW EMS</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
<style>
:root{--navy:#0B1E63;--blue:#0B4DA2;--gold:#D4AF37;--muted:#748097;--border:#E6EAF1;--shadow:0 8px 28px rgba(11,30,99,.07)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Inter,Arial,sans-serif;background:#F4F6FB;color:#18243B}
button,input,select{font:inherit}button{cursor:pointer}
.sidebar{width:255px;position:fixed;inset:0 auto 0 0;z-index:20;overflow-y:auto;display:flex;flex-direction:column;padding:24px 17px;color:#fff;background:linear-gradient(180deg,#09184F,#102B78)}
.brand{display:flex;align-items:center;gap:12px;padding:5px 8px 24px;border-bottom:1px solid rgba(255,255,255,.13)}
.brand img{width:48px;height:48px;object-fit:contain;background:#fff;border-radius:12px;padding:4px}
.brand h2{font-size:15px}.brand small{color:#D9C77C;font-size:10px}
.nav-title{color:#AAB8E2;font-size:10px;font-weight:700;padding:22px 12px 9px}
.nav-link{display:flex;align-items:center;gap:13px;width:100%;border:0;background:none;color:#D9E1F7;padding:13px 14px;border-radius:10px;font-size:13px;font-weight:600;text-align:left}
.nav-link.active,.nav-link:hover{background:rgba(255,255,255,.13);color:#fff}
.nav-link.active{border-left:3px solid var(--gold)}
.sidebar-bottom{margin-top:auto}
.main{margin-left:255px;padding:27px 32px}
.topbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:22px}
.topbar h1{font-size:23px;color:var(--navy)}.topbar p{font-size:12px;color:var(--muted)}
.user-box,.stat-card,.panel{background:#fff;border:1px solid var(--border);border-radius:15px;box-shadow:var(--shadow)}
.user-box{display:flex;gap:10px;padding:10px 12px;font-size:12px;align-items:center}.user-box small{display:block;color:var(--muted);font-size:10px}
.mobile-menu{display:none;border:0;background:#fff;color:var(--navy);font-size:19px;padding:9px 12px;border-radius:9px}
.welcome{padding:25px;border-radius:17px;margin-bottom:22px;color:#fff;background:linear-gradient(110deg,#0B1E63,#0B4DA2)}
.welcome h2{font-size:19px;margin-bottom:8px}.welcome p{font-size:12px;line-height:1.7;color:#DDE7FF}
.stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:22px}
.stat-card{padding:18px;min-width:0}
.stat-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
.stat-card small{color:var(--muted);font-size:11px;font-weight:600}
.stat-card h2{font-size:23px;color:var(--navy);margin-top:12px;overflow-wrap:anywhere}
.stat-icon{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center}
.icon-blue{background:#E9F0FF;color:#2456B5}.icon-green{background:#E5F7ED;color:#16834A}.icon-orange{background:#FFF3DF;color:#D98716}.icon-purple{background:#F0EAFE;color:#7650C9}
.section{display:none}.section.active{display:block}
.section-heading,.panel-header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.section-heading{margin:22px 0 15px}.section-heading h2{font-size:17px;color:var(--navy)}.section-heading p,.panel-header p{font-size:11px;color:var(--muted);margin-top:4px}
.panel{overflow:hidden;margin-bottom:22px}.panel-header{padding:18px;border-bottom:1px solid var(--border)}.panel-header h3{font-size:14px;color:var(--navy)}
.table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse}
th{background:#F7F9FD;color:#66738C;font-size:10px;text-transform:uppercase;text-align:left;padding:13px 14px;white-space:nowrap}
td{padding:13px 14px;border-top:1px solid #EEF1F6;font-size:11px;white-space:nowrap}
.primary-btn,.secondary-btn,.danger-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:9px;padding:10px 15px;font-size:11px;font-weight:700}
.primary-btn{color:#fff;background:linear-gradient(110deg,var(--navy),var(--blue))}.secondary-btn{color:var(--navy);background:#EDF2FF}.danger-btn{color:#fff;background:#D94343}
.small-btn{padding:7px 10px;font-size:10px}
.badge{display:inline-block;padding:5px 9px;border-radius:30px;font-size:9px;font-weight:800;text-transform:capitalize;background:#EEF0F4;color:#657085}
.badge.success{background:#E5F7ED;color:#16834A}.badge.pending{background:#FFF4DF;color:#A56A0B}.badge.failed,.badge.cancelled{background:#FDEAEA;color:#C83D3D}.badge.partial{background:#EAF0FF;color:#2456B5}
.search-input,.form-control{border:1px solid var(--border);border-radius:9px;background:#FCFDFF;padding:11px 12px;font-size:12px;max-width:100%}
.search-input{width:230px}.form-control{width:100%}
.empty-state{text-align:center;padding:32px 15px;color:var(--muted);font-size:12px;white-space:normal}
.modal{display:none;position:fixed;inset:0;z-index:100;padding:18px;background:rgba(5,15,48,.62);align-items:center;justify-content:center}.modal.show{display:flex}
.modal-content{width:100%;max-width:490px;max-height:90vh;overflow-y:auto;background:#fff;border-radius:17px}
.modal-header{display:flex;justify-content:space-between;align-items:center;padding:18px 22px;color:#fff;background:var(--navy)}.modal-header h3{font-size:15px}
.close-modal{border:0;background:none;color:#fff;font-size:22px}.modal-body{padding:22px}
.form-group{margin-bottom:15px}.form-group label{display:block;font-size:11px;font-weight:700;margin-bottom:7px}
.form-note{font-size:10px;color:var(--muted);line-height:1.6}.form-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:18px}
.notice{display:none;padding:12px 14px;border-radius:9px;margin-bottom:15px;font-size:11px}.notice.show{display:block}.notice.error{background:#FDEAEA;color:#A82C2C}.notice.success{background:#E5F7ED;color:#126A3A}.notice.info{background:#EAF0FF;color:#204B9B}
#toast{display:none;position:fixed;bottom:22px;right:14px;max-width:90%;z-index:200;background:#14234D;color:#fff;padding:13px 18px;border-radius:10px;font-size:12px}#toast.show{display:block}
.report-summary{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:18px;font-size:11px;color:var(--muted)}.report-summary strong{display:block;font-size:14px;color:var(--navy)}
.report-note{padding:15px 18px;font-size:11px;line-height:1.7;background:#F8FAFE}
.footer{text-align:center;color:#98A2B5;font-size:10px;padding:20px 0}
@media(max-width:1100px){.stats-grid{grid-template-columns:1fr 1fr}}
@media(max-width:760px){.sidebar{transform:translateX(-100%);transition:.25s}.sidebar.open{transform:none}.main{margin:0;padding:18px 14px}.mobile-menu{display:block}.topbar h1{font-size:18px}.topbar p,.user-box small{display:none}}
@media screen and (max-width:600px){.table-wrap thead{display:none}.table-wrap table,.table-wrap tbody,.table-wrap tr{display:block;width:100%}.table-wrap tr{padding:10px 0;border-bottom:2px solid var(--border)}.table-wrap td{display:flex;justify-content:space-between;gap:12px;border:0;padding:5px 16px;white-space:normal;text-align:right;overflow-wrap:anywhere}.table-wrap td[data-label]::before{content:attr(data-label);color:var(--muted);font-weight:700;text-align:left;white-space:nowrap}.table-wrap td.empty-state{display:block;text-align:center}}
@media print{.sidebar,.topbar,.footer,.section-heading button,.panel-header select,#toast,#globalNotice{display:none!important}.main{margin:0;padding:0}.section{display:none!important}#fee-report{display:block!important}#fee-report .stats-grid{grid-template-columns:repeat(4,1fr)}th,td{padding:7px;font-size:9px}}
</style>
</head>
<body>
<aside class="sidebar" id="sidebar">
<div class="brand"><img src="https://i.ibb.co/4ZCRpm30/gaawow-logo.png" alt="GAAWOW Logo"><div><h2>GAAWOW EMS</h2><small>FINANCE MANAGEMENT</small></div></div>
<div class="nav-title">FINANCE MENU</div>
<button class="nav-link active" data-section="overview"><i class="fa-solid fa-chart-pie"></i> Overview</button>
<button class="nav-link" data-section="invoices"><i class="fa-solid fa-file-invoice-dollar"></i> Student Invoices</button>
<button class="nav-link" data-section="payments"><i class="fa-solid fa-money-bill-transfer"></i> Payments</button>
<button class="nav-link" data-section="fee-report"><i class="fa-solid fa-chart-column"></i> Fee Collection Report</button>
<button class="nav-link" data-section="graduation"><i class="fa-solid fa-graduation-cap"></i> Graduation Clearance</button>
<button class="nav-link" data-section="reports"><i class="fa-solid fa-chart-column"></i> Financial Reports</button>
<div class="nav-title">ACCOUNT</div>
<button class="nav-link" data-section="profile"><i class="fa-solid fa-user"></i> My Profile</button>
<div class="sidebar-bottom"><button class="nav-link" id="logoutBtn"><i class="fa-solid fa-right-from-bracket"></i> Secure Logout</button></div>
</aside>
<main class="main">
<header class="topbar">
<button class="mobile-menu" id="mobileMenu" aria-label="Menu"><i class="fa-solid fa-bars"></i></button>
<div style="flex:1"><h1 id="pageTitle">Finance Overview</h1><p>GAAWOW Education Management &amp; Verification System</p></div>
<div class="user-box"><i class="fa-solid fa-user-tie"></i><div><strong id="userName">Finance Manager</strong><small>Finance Manager</small></div></div>
</header>
<div id="globalNotice" class="notice"></div>

<section class="section active" id="overview">
<div class="welcome"><h2>Welcome to GAAWOW Finance</h2><p>Manage student invoices, review payments and monitor financial activities securely.</p></div>
<div class="stats-grid">
<div class="stat-card"><div class="stat-top"><small>Total Invoices</small><div class="stat-icon icon-blue"><i class="fa-solid fa-file-invoice"></i></div></div><h2 id="totalInvoices">0</h2></div>
<div class="stat-card"><div class="stat-top"><small>Verified Payments</small><div class="stat-icon icon-green"><i class="fa-solid fa-circle-check"></i></div></div><h2 id="verifiedPayments">0</h2></div>
<div class="stat-card"><div class="stat-top"><small>Pending Payments</small><div class="stat-icon icon-orange"><i class="fa-solid fa-clock"></i></div></div><h2 id="pendingPayments">0</h2></div>
<div class="stat-card"><div class="stat-top"><small>Graduation Requests</small><div class="stat-icon icon-purple"><i class="fa-solid fa-graduation-cap"></i></div></div><h2 id="graduationRequests">0</h2></div>
</div>
<div class="section-heading"><div><h2>Recent Financial Activity</h2><p>Latest payments received by your institution</p></div><button class="secondary-btn" data-goto="payments">View Payments <i class="fa-solid fa-arrow-right"></i></button></div>
<div class="panel"><div class="panel-header"><div><h3>Recent Payments</h3><p>Payment reference and verification status</p></div></div>
<div class="table-wrap"><table><thead><tr><th>Reference</th><th>Transaction Ref</th><th>Student</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead><tbody id="recentPaymentTable"><tr><td colspan="7" class="empty-state">Loading payments...</td></tr></tbody></table></div>
</div>
</section>

<section class="section" id="invoices">
<div class="section-heading"><div><h2>Student Invoices</h2><p>View invoices and record student payments</p></div><button class="primary-btn" id="openPaymentModal"><i class="fa-solid fa-plus"></i> Record Payment</button></div>
<div class="panel"><div class="panel-header"><div><h3>Invoice Records</h3><p>Institution financial records</p></div><input class="search-input" id="invoiceSearch" placeholder="Search invoice or student..."></div>
<div class="table-wrap"><table><thead><tr><th>Invoice Number</th><th>Student</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th><th>Due Date</th><th>Action</th></tr></thead><tbody id="invoiceTable"><tr><td colspan="8" class="empty-state">Loading invoices...</td></tr></tbody></table></div>
</div>
</section>

<section class="section" id="payments">
<div class="section-heading"><div><h2>Payment Management</h2><p>Review pending payments and verify valid transactions</p></div><button class="secondary-btn" id="refreshPayments"><i class="fa-solid fa-rotate"></i> Refresh</button></div>
<div class="panel"><div class="panel-header"><div><h3>All Payments</h3><p>Pending, successful, failed and cancelled payments</p></div><input class="search-input" id="paymentSearch" placeholder="Search reference or student..."></div>
<div class="table-wrap"><table><thead><tr><th>Reference</th><th>Transaction Ref</th><th>Student</th><th>Amount</th><th>Method</th><th>Status</th><th>Receipt</th><th>Date</th><th>Action</th></tr></thead><tbody id="paymentTable"><tr><td colspan="9" class="empty-state">Loading payments...</td></tr></tbody></table></div>
</div>
</section>

<section class="section" id="fee-report">
<div class="section-heading"><div><h2>Fee Collection Report</h2><p>Institution fee collection, outstanding balances and pending payments</p></div><button class="primary-btn" id="printFeeReport"><i class="fa-solid fa-print"></i> Print Report</button></div>
<div class="stats-grid">
<div class="stat-card"><div class="stat-top"><small>Expected Fees</small><div class="stat-icon icon-blue"><i class="fa-solid fa-file-invoice-dollar"></i></div></div><h2 id="feeExpected">$0.00</h2></div>
<div class="stat-card"><div class="stat-top"><small>Collected</small><div class="stat-icon icon-green"><i class="fa-solid fa-circle-check"></i></div></div><h2 id="feeCollected">$0.00</h2></div>
<div class="stat-card"><div class="stat-top"><small>Outstanding</small><div class="stat-icon icon-orange"><i class="fa-solid fa-hourglass-half"></i></div></div><h2 id="feeOutstanding">$0.00</h2></div>
<div class="stat-card"><div class="stat-top"><small>Pending Payments</small><div class="stat-icon icon-purple"><i class="fa-solid fa-clock"></i></div></div><h2 id="feePending">$0.00</h2></div>
</div>
<div class="panel"><div class="panel-header"><div><h3>Collection Overview</h3><p>Summary of active invoices and payment records</p></div></div>
<div class="report-summary">
<div>Students with invoices<strong id="feeStudentCount">0</strong></div>
<div>Successful payment transactions<strong id="feeSuccessfulCount">0</strong></div>
<div>Unlinked pending payments<strong id="feeUnlinkedPending">$0.00</strong></div>
<div>Excluded duplicate pending records<strong id="feeExcludedDuplicate">$0.00</strong></div>
</div>
<div class="report-note">The identified duplicate pending payment is excluded from this report’s pending total. It remains visible in Payment Management for audit purposes. Successful collections are calculated from invoice paid amounts.</div></div>
<div class="panel"><div class="panel-header"><div><h3>Fees by Category</h3><p>Registration, Monthly, Tuition and Graduation fees</p></div><select class="search-input" id="feeReportCategory"><option value="all">All Categories</option><option value="Registration Fee">Registration Fee</option><option value="Monthly Fee">Monthly Fee</option><option value="Tuition Fee">Tuition Fee</option><option value="SCC Graduation Fee">SCC Graduation Fee</option><option value="Other / Review">Other / Review</option></select></div>
<div class="table-wrap"><table><thead><tr><th>Fee Category</th><th>Invoices</th><th>Expected</th><th>Collected</th><th>Outstanding</th></tr></thead><tbody id="feeCategoryTable"><tr><td colspan="5" class="empty-state">Loading fee report...</td></tr></tbody></table></div>
</div>
<div class="panel"><div class="panel-header"><div><h3>Payment Status Summary</h3><p>The excluded duplicate is not included in these totals</p></div></div>
<div class="table-wrap"><table><thead><tr><th>Payment Status</th><th>Transactions</th><th>Total Amount</th></tr></thead><tbody id="feePaymentStatusTable"><tr><td colspan="3" class="empty-state">Loading payment summary...</td></tr></tbody></table></div>
</div>
</section>

<section class="section" id="graduation">
<div class="section-heading"><div><h2>Graduation Clearance</h2><p>Graduation fee and clearance requests</p></div></div>
<div class="panel"><div class="empty-state">Graduation clearance records will appear here when the connected clearance workflow is enabled.</div></div>
</section>

<section class="section" id="reports">
<div class="section-heading"><div><h2>Financial Reports</h2><p>Summary based on the loaded invoice and payment records</p></div></div>
<div class="stats-grid">
<div class="stat-card"><small>Total Invoiced</small><h2 id="reportInvoiced">0</h2></div>
<div class="stat-card"><small>Total Collected</small><h2 id="reportCollected">0</h2></div>
<div class="stat-card"><small>Outstanding Balance</small><h2 id="reportBalance">0</h2></div>
<div class="stat-card"><small>Successful Payments</small><h2 id="reportSuccessful">0</h2></div>
</div>
</section>

<section class="section" id="profile">
<div class="section-heading"><div><h2>My Profile</h2><p>Your authenticated finance account</p></div></div>
<div class="panel"><div class="modal-body">
<div class="form-group"><label>Full Name</label><input class="form-control" id="profileName" readonly></div>
<div class="form-group"><label>Role</label><input class="form-control" value="Finance Manager" readonly></div>
<div class="form-group"><label>Institution ID</label><input class="form-control" id="profileInstitution" readonly></div>
<div class="form-group"><label>Account Status</label><input class="form-control" value="Active session" readonly></div>
</div></div>
</section>
<footer class="footer">© GAAWOW Academy | Ilayska Aqoonta iyo Xirfadda | GAAWOW EMS</footer>
</main>

<div class="modal" id="paymentModal"><div class="modal-content">
<div class="modal-header"><h3>Record Student Payment</h3><button class="close-modal" id="closePaymentModal">&times;</button></div>
<div class="modal-body"><div id="paymentNotice" class="notice"></div>
<form id="recordPaymentForm">
<div class="form-group"><label for="paymentInvoice">Select Invoice</label><select class="form-control" id="paymentInvoice" required><option value="">Loading invoices...</option></select></div>
<div class="form-group"><label for="paymentAmount">Payment Amount</label><input class="form-control" id="paymentAmount" type="number" min="0.01" step="0.01" required placeholder="Enter amount"></div>
<div class="form-group"><label for="paymentMethod">Payment Method</label><select class="form-control" id="paymentMethod" required><option value="">Select method</option><option value="Cash">Cash</option><option value="EVC Plus">EVC Plus</option><option value="Zaad">Zaad</option><option value="Sahal">Sahal</option><option value="Bank Transfer">Bank Transfer</option><option value="Other">Other</option></select></div>
<div class="form-group"><label for="payerPhone">Payer Phone (Optional)</label><input class="form-control" id="payerPhone" type="tel" placeholder="Phone number"></div>
<div class="form-group"><label for="transactionReference">Transaction Reference (Optional)</label><input class="form-control" id="transactionReference" placeholder="Automatically generated by GAAWOW EMS"></div>
<p class="form-note">This action records a payment as PENDING. It does not issue a receipt or mark an invoice as paid. The payment must be reviewed and verified separately.</p>
<div class="form-actions"><button type="button" class="secondary-btn" id="cancelPayment">Cancel</button><button type="submit" class="primary-btn" id="submitPayment">Record Payment</button></div>
</form></div></div></div>
<div id="toast"></div>

<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="finance-dashboard.js?v=20261121-2"></script>
<script>
const byId = id => document.getElementById(id);
document.querySelectorAll(".nav-link[data-section]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".section, .nav-link[data-section]")
      .forEach(el => el.classList.remove("active"));
    byId(btn.dataset.section).classList.add("active");
    btn.classList.add("active");
    byId("pageTitle").textContent = btn.textContent.trim();
    byId("sidebar").classList.remove("open");
  });
});
document.querySelectorAll("[data-goto]").forEach(btn => {
  btn.addEventListener("click", () =>
    document.querySelector(`[data-section="${btn.dataset.goto}"]`).click());
});
/* Ka hortag in menu-ga laba jeer la furo/xiro */
window.addEventListener("click", e => {
  if (!e.target.closest("#mobileMenu")) return;
  e.stopImmediatePropagation();
  byId("sidebar").classList.toggle("open");
}, true);

/* Magacyada tiirarka ee muuqaalka taleefanka */
document.querySelectorAll(".table-wrap table").forEach(table => {
  const names = [...table.querySelectorAll("th")].map(th => th.textContent.trim());
  const body = table.tBodies[0];
  const label = () => [...body.rows].forEach(tr => [...tr.cells].forEach((td, i) => {
    if (td.colSpan === 1) td.dataset.label = names[i];
  }));
  new MutationObserver(label).observe(body, { childList: true });
  label();
});
</script>
<script>
/* Magaca ardayga, ID-ga iyo badhamada ansixinta */
(() => {
  const db = window.supabase.createClient(
    "https://mytyvqwrxnxpxnxpiicj.supabase.co",
    "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145");
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  function photo(s) {
    const key = Object.keys(s).find(k => /photo|avatar|image|picture/i.test(k) &&
      /^(https?:|data:image)/i.test(String(s[k])));
    const el = document.createElement(key ? "img" : "span");
    el.style.cssText = "width:44px;height:44px;flex:none;border-radius:50%;object-fit:cover;background:#E6EAF1;border:2px solid #D4AF37";
    if (key) {
      el.src = s[key];
      el.alt = "";
      el.onerror = () => el.removeAttribute("src");
    }
    return el;
  }

  async function showNames(rows) {
    const cells = rows.flatMap(tr => [...tr.cells])
      .filter(td => UUID.test(td.textContent.trim()));
    if (!cells.length) return;
    const ids = [...new Set(cells.map(td => td.textContent.trim()))];
    const { data, error } = await db.from("students")
      .select("*").in("id", ids);
    if (error) return console.error("Students:", error);
    cells.forEach(td => {
      const s = data.find(x => x.id === td.textContent.trim());
      if (!s) return;
      const name = document.createElement("span");
      name.textContent = `${s.full_name} (${s.student_id})`;
      const box = document.createElement("span");
      box.style.cssText = "display:inline-flex;align-items:center;gap:8px;text-align:left;white-space:normal";
      box.append(photo(s), name);
      td.textContent = "";
      td.append(box);
    });
  }

  async function review(p, who, status, buttons) {
    const word = status === "successful" ? "ANSIXINAYSAA" : "DIIDAYSAA";
    if (!confirm(`Ma ${word} payment-kan?\n\nArday: ${who}\nLacag: ${p.amount} ${p.currency}\nRef: ${p.transaction_reference || "—"}` +
      (status === "successful" ? "\n\nHubi in lacagta dhab ahaan lagu helay." : ""))) return;
    let note = "";
    if (status === "failed") {
      note = prompt("Sababta diidmada:");
      if (note === null) return;
    }
    buttons.forEach(b => b.disabled = true);
    const { data, error } = await db.functions.invoke("review-payment", {
      body: { payment_id: p.id, status, review_note: note }
    });
    if (error || data?.success !== true) {
      alert("Waa fashilantay: " + (data?.message || error?.message || "unknown error"));
      buttons.forEach(b => b.disabled = false);
      return;
    }
    alert(status === "successful" ? "Payment waa la ansixiyay." : "Payment waa la diiday.");
    location.reload();
  }

  async function addButtons(rows, tableId) {
    const list = rows.filter(tr => tr.cells.length > 5 &&
      tr.cells[5].textContent.trim().toLowerCase() === "pending");
    if (!list.length) return;
    const refs = list.map(tr => tr.cells[0].textContent.trim());
    const { data, error } = await db.from("payments")
      .select("id,payment_reference,amount,currency,transaction_reference,status")
      .in("payment_reference", refs);
    if (error) return console.error("Payments:", error);
    list.forEach(tr => {
      const p = data.find(x => x.payment_reference === tr.cells[0].textContent.trim());
      if (!p || p.status !== "pending") return;
      const cell = tableId === "paymentTable" ? tr.cells[8] : tr.cells[5];
      if (!cell || cell.querySelector("button")) return;
      const box = document.createElement("span");
      const buttons = [["Ansixi", "successful", "primary-btn"], ["Diid", "failed", "danger-btn"]]
        .map(([text, status, cls]) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = cls + " small-btn";
          b.style.marginLeft = "6px";
          b.textContent = text;
          b.onclick = () => review(p, tr.cells[2].textContent.trim(), status, buttons);
          box.append(b);
          return b;
        });
      cell.append(box);
    });
  }

  ["recentPaymentTable", "paymentTable", "invoiceTable"].forEach(id => {
    const body = document.getElementById(id);
    const run = async () => {
      const rows = [...body.rows].filter(tr => !tr.dataset.done);
      rows.forEach(tr => tr.dataset.done = "1");
      await showNames(rows);
      if (id !== "invoiceTable") await addButtons(rows, id);
    };
    new MutationObserver(run).observe(body, { childList: true });
    run();
  });
})();
</script>
</body>
</html>
