
"use strict";

(() => {
  const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

  if (!window.supabase) {
    alert("Supabase lama soo shubin. Fadlan refresh samee.");
    return;
  }

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = id => document.getElementById(id);

  const S = {
    user: null,
    profile: null,
    inst: [],
    students: [],
    invoices: [],
    invoiceError: null,
    payments: [],
    paymentError: null,
    editingPayment: null,
    paymentEditId: null,
    tab: "invPanel",
    academicYears: [],
    classes: [],
    enrollments: [],
    academicDataError: null,
    sccRequests: [],
    sccSteps: [],
    sccError: null,
    sccLoading: false,
    sccSubmitting: false
  };

  // =====================================================
  // SAFE HELPERS
  // =====================================================

  async function fetchPaged(build) {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await build().order("id").range(from, from + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) return all;
    }
  }

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

  const cash = (n, cur = "USD") => {
    const amount = Number(n || 0);
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: cur
      }).format(amount);
    } catch {
      return amount.toFixed(2) + " " + cur;
    }
  };

  const fmtDate = v => {
    if (!v) return "—";
    const d = new Date(v);
    return isNaN(d.getTime()) ? "—" : d.toLocaleString();
  };

  function on(id, event, handler) {
    const el = $(id);
    if (el) el.addEventListener(event, handler);
  }

  function setValue(id, value) {
    const el = $(id);
    if (el) el.value = value ?? "";
  }

  function msg(message, kind = "success") {
    const e = $("alertBox");

    if (!e) {
      console.log(message);
      return;
    }

    e.textContent = message;
    e.className = "alert show " + (kind === "err" ? "error" : kind);

    clearTimeout(msg.timer);
    msg.timer = setTimeout(() => e.classList.remove("show"), 8500);
  }

  function fill(id, rows, val, label, first = "Choose...") {
    const e = $(id);
    if (!e) return;

    const old = e.value;
    e.innerHTML = "";

    if (first !== null) {
      const o = document.createElement("option");
      o.value = "";
      o.textContent = first;
      e.append(o);
    }

    (rows || []).forEach(r => {
      const o = document.createElement("option");
      o.value = val(r);
      o.textContent = label(r);
      e.append(o);
    });

    if ([...e.options].some(o => o.value === old)) {
      e.value = old;
    }
  }

  function student(id) {
    return S.students.find(x => String(x.id) === String(id));
  }

  function invoice(id) {
    return S.invoices.find(x => String(x.id) === String(id));
  }

  function payment(id) {
    return S.payments.find(x => String(x.id) === String(id));
  }

  function studentLabel(id) {
    const s = student(id);
    return s ? `${s.full_name} (${s.student_id})` : "Unknown student";
  }

  function meta(p) {
    return p?.metadata && typeof p.metadata === "object"
      ? p.metadata
      : {};
  }

  function balance(i) {
    return Math.max(
      Number(i?.amount || 0) - Number(i?.paid_amount || 0),
      0
    );
  }

  // =====================================================
  // ROLE AND ACCESS CONTROL
  // =====================================================

  function normalizeRole(value) {
    return String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }

  function role() {
    return normalizeRole(S.profile?.role);
  }

  function isSuperAdmin() {
    return role() === "super_admin";
  }

  function isInstitutionUser() {
    return ["school_admin", "finance_manager"].includes(role());
  }

  function isFinanceManager() {
    return role() === "finance_manager";
  }

  function canViewScc() {
    return ["finance_manager", "school_admin", "super_admin"].includes(role());
  }

  function canEditPayments() {
    return isSuperAdmin() || isFinanceManager();
  }

  /* Super Admin, School Admin and Finance Manager may download
     receipts / invoices of their own institution (Super Admin: all). */
  function canDownloadDocs() {
    return ["super_admin", "school_admin", "finance_manager"].includes(role());
  }

  function institutionAllowed(id) {
    if (!id || !S.profile) return false;
    if (isSuperAdmin()) return true;

    return (
      isInstitutionUser() &&
      !!S.profile.institution_id &&
      String(id).toLowerCase() ===
        String(S.profile.institution_id).toLowerCase()
    );
  }

  function statusBadge(status) {
    const s = String(status || "pending").toLowerCase();
    return `<span class="status ${esc(s)}">${esc(s)}</span>`;
  }

  // =====================================================
  // AUTHENTICATION
  // =====================================================

  async function auth() {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    if (!data?.session?.user?.id) {
      msg("Fadlan marka hore ka gal GAAWOW EMS login-kaaga.", "err");
      setTimeout(() => {
        location.href = "index.html";
      }, 1800);
      return false;
    }

    S.user = data.session.user;

    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("id,institution_id,full_name,role,is_active")
      .eq("id", S.user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error("Profile error: " + profileError.message);
    }

    if (!profile) {
      msg("Profile-ka akoonka lama helin.", "err");
      return false;
    }

    S.profile = {
      ...profile,
      role: normalizeRole(profile.role)
    };

    if (S.user.id !== S.profile.id) {
      msg("Auth ID iyo Profile ID isma waafaqaan.", "err");
      return false;
    }

    if (S.profile.is_active !== true) {
      msg("Akoonkaagu ma shaqeynayo.", "err");
      await db.auth.signOut();

      setTimeout(() => {
        location.href = "index.html";
      }, 1800);

      return false;
    }

    const allowed = [
      "super_admin",
      "school_admin",
      "finance_manager"
    ];

    if (!allowed.includes(role())) {
      msg("Doorka akoonka lama aqoonsan.", "err");
      return false;
    }

    if (isInstitutionUser() && !S.profile.institution_id) {
      msg("Akoonkaaga looma qoondeyn machad.", "err");
      return false;
    }

    return true;
  }

  // =====================================================
  // INSTITUTIONS
  // =====================================================

  async function loadInstitutions() {
    let q = db
      .from("institutions")
      .select("id,name,code,is_active")
      .order("name")
      .limit(1000);

    if (isInstitutionUser()) {
      q = q.eq("id", S.profile.institution_id);
    }

    const { data, error } = await q;
    if (error) throw error;

    S.inst = (data || []).filter(x => x.is_active !== false);

    const val = x => x.id;
    const lab = x => `${x.name} (${x.code})`;

    fill("filterInst", S.inst, val, lab, "All Institutions");
    fill("invInst", S.inst, val, lab);
    fill("payInst", S.inst, val, lab, "All Institutions");
    fill("payFormInst", S.inst, val, lab);

    if (isInstitutionUser()) {
      [
        "filterInst",
        "invInst",
        "payInst",
        "payFormInst"
      ].forEach(id => {
        if ($(id)) {
          $(id).value = S.profile.institution_id;
          $(id).disabled = true;
        }
      });
    }
  }

  // =====================================================
  // STUDENTS
  // =====================================================

  async function loadStudents() {
    S.students = await fetchPaged(() => {
let q = db
      .from("students")
      .select("id,institution_id,profile_id,student_id,full_name,phone,status")
      .order("full_name")
      ;

    if (isInstitutionUser()) {
      q = q.eq("institution_id", S.profile.institution_id);
    }

    return q;
});
  }

  // =====================================================
  // ACADEMIC YEARS, CLASSES AND ENROLLMENTS
  // =====================================================

  async function loadAcademicClassData() {
    S.academicDataError = null;

    let yearQuery = db
      .from("academic_years")
      .select("id,institution_id,year_name,is_active")
      .order("year_name", { ascending: false })
      ;

    let classQuery = db
      .from("classes")
      .select("id,institution_id,name,code,is_active,status")
      .order("name")
      ;

    let enrollmentQuery = db
      .from("enrollments")
      .select("id,institution_id,student_id,class_id,academic_year_id,status")
      ;

    if (isInstitutionUser()) {
      const institutionId = S.profile.institution_id;

      yearQuery = yearQuery.eq("institution_id", institutionId);
      classQuery = classQuery.eq("institution_id", institutionId);
      enrollmentQuery = enrollmentQuery.eq("institution_id", institutionId);
    }

    const [yearsResult, classesResult, enrollmentsResult] =
      await Promise.all([
        fetchPaged(() => yearQuery),
        fetchPaged(() => classQuery),
        fetchPaged(() => enrollmentQuery)
      ]);

    
    
    

    S.academicYears = yearsResult;
    S.classes = classesResult;
    S.enrollments = enrollmentsResult;
  }

  function activeEnrollments(institutionId, yearId, classId = null) {
    return S.enrollments.filter(e =>
      String(e.institution_id) === String(institutionId) &&
      String(e.academic_year_id) === String(yearId) &&
      String(e.status || "").toLowerCase() === "active" &&
      (!classId || String(e.class_id) === String(classId))
    );
  }

  function resetClassAndStudent(prefix) {
    const classId = prefix === "inv" ? "invClass" : "payClass";
    const studentId = prefix === "inv" ? "invStudent" : "payStudent";

    fill(classId, [], x => x.id, x => x.name, "Select academic year first");
    fill(studentId, [], x => x.id, x => x.full_name, "Select class first");

    if ($(classId)) $(classId).disabled = true;
    if ($(studentId)) $(studentId).disabled = true;

    if (prefix === "pay") invoiceOptions();
  }

  function populateAcademicYearOptions(prefix) {
    const institutionId = $(
      prefix === "inv" ? "invInst" : "payFormInst"
    )?.value || "";

    const yearSelect = $(prefix === "inv" ? "invYear" : "payYear");

    resetClassAndStudent(prefix);

    if (!yearSelect) return;

    fill(
      yearSelect.id,
      [],
      x => x.id,
      x => x.year_name,
      institutionId ? "Select academic year" : "Select institution first"
    );
    yearSelect.disabled = true;

    if (!institutionId) return;

    if (S.academicDataError) {
      msg("Academic data lama helin: " + S.academicDataError, "err");
      return;
    }

    const availableYearIds = new Set(
      S.enrollments
        .filter(e =>
          String(e.institution_id) === String(institutionId) &&
          String(e.status || "").toLowerCase() === "active" &&
          !!e.academic_year_id
        )
        .map(e => String(e.academic_year_id))
    );

    const rows = S.academicYears.filter(y =>
      String(y.institution_id) === String(institutionId) &&
      y.is_active !== false &&
      availableYearIds.has(String(y.id))
    );

    fill(
      yearSelect.id,
      rows,
      y => y.id,
      y => y.year_name,
      "Select academic year"
    );

    yearSelect.disabled = rows.length === 0;

    if (!rows.length) {
      msg("Machadkan lagama helin active enrollment academic year-kan.", "info");
    }
  }

  function populateClasses(prefix) {
    const institutionId = $(
      prefix === "inv" ? "invInst" : "payFormInst"
    )?.value || "";

    const yearId = $(
      prefix === "inv" ? "invYear" : "payYear"
    )?.value || "";

    const classSelect = $(prefix === "inv" ? "invClass" : "payClass");

    resetClassAndStudent(prefix);

    if (!classSelect || !institutionId || !yearId) return;

    const enrollmentRows = activeEnrollments(institutionId, yearId);

    const enrolledClassIds = new Set(
      enrollmentRows
        .filter(e => !!e.class_id)
        .map(e => String(e.class_id))
    );

    const rows = S.classes.filter(c => {
      const classStatus = String(c.status || "").toLowerCase();

      return (
        String(c.institution_id) === String(institutionId) &&
        c.is_active !== false &&
        !["inactive", "archived", "cancelled"].includes(classStatus) &&
        enrolledClassIds.has(String(c.id))
      );
    });

    fill(
      classSelect.id,
      rows,
      c => c.id,
      c => `${c.name}${c.code ? " (" + c.code + ")" : ""}`,
      "Select class"
    );

    classSelect.disabled = rows.length === 0;

    if (!rows.length) {
      msg("Sannad-dugsiyeedkan fasal active enrollment leh lama helin.", "info");
    }
  }

  // ---- Students grouped by invoice state (for the Payment form) ----

  function studentOwed(studentId) {
    return S.invoices
      .filter(i =>
        String(i.student_id) === String(studentId) &&
        String(i.status || "").toLowerCase() !== "cancelled"
      )
      .reduce((sum, i) => sum + balance(i), 0);
  }

  function invoiceState(studentId) {
    const list = S.invoices.filter(i =>
      String(i.student_id) === String(studentId) &&
      String(i.status || "").toLowerCase() !== "cancelled"
    );

    if (!list.length) return "none";

    return list.some(i =>
      balance(i) > 0 && String(i.status || "").toLowerCase() !== "paid"
    ) ? "due" : "paid";
  }

  function fillStudentGroups(select, list) {
    select.innerHTML = "";

    const first = document.createElement("option");
    first.value = "";
    first.textContent = "Select student";
    select.append(first);

    const groups = [
      ["due", "⏳ Invoice leh — payment loo baahan yahay"],
      ["paid", "✅ Payment la sameeyay (invoice la bixiyay)"],
      ["none", "📄 Invoice ma laha"]
    ];

    const counts = { due: 0, paid: 0, none: 0 };

    groups.forEach(([key, label]) => {
      const rows = list.filter(s => invoiceState(s.id) === key);
      counts[key] = rows.length;
      if (!rows.length) return;

      const group = document.createElement("optgroup");
      group.label = `${label} (${rows.length})`;

      rows.forEach(s => {
        const o = document.createElement("option");
        o.value = s.id;
        o.textContent =
          `${s.full_name} (${s.student_id})` +
          (key === "due" ? ` — ${cash(studentOwed(s.id))} lagarawo` : "");
        group.append(o);
      });

      select.append(group);
    });

    return counts;
  }

  function populateClassStudents(prefix) {
    const institutionId = $(
      prefix === "inv" ? "invInst" : "payFormInst"
    )?.value || "";

    const yearId = $(
      prefix === "inv" ? "invYear" : "payYear"
    )?.value || "";

    const classId = $(
      prefix === "inv" ? "invClass" : "payClass"
    )?.value || "";

    const studentSelect = $(prefix === "inv" ? "invStudent" : "payStudent");

    if (!studentSelect) return;

    fill(
      studentSelect.id,
      [],
      s => s.id,
      s => s.full_name,
      "Select class first"
    );

    studentSelect.disabled = true;

    if (!institutionId || !yearId || !classId) {
      if (prefix === "pay") invoiceOptions();
      return;
    }

    const rows = activeEnrollments(institutionId, yearId, classId);

    const enrolledStudentIds = new Set(
      rows.map(e => String(e.student_id))
    );

    const enrolledStudents = S.students.filter(s =>
      String(s.institution_id) === String(institutionId) &&
      enrolledStudentIds.has(String(s.id))
    );

    if (prefix === "pay") {
      const counts = fillStudentGroups(studentSelect, enrolledStudents);

      if (enrolledStudents.length) {
        msg(
          `${counts.due} arday payment loo baahan yahay • ` +
          `${counts.paid} payment la sameeyay • ` +
          `${counts.none} invoice ma laha.`,
          "info"
        );
      }
    } else {
      fill(
        studentSelect.id,
        enrolledStudents,
        s => s.id,
        s => `${s.full_name} (${s.student_id})`,
        "Select student"
      );
    }

    studentSelect.disabled = enrolledStudents.length === 0;

    if (!enrolledStudents.length) {
      msg("Fasalkan lagama helin arday active enrollment leh.", "info");
    }

    if (prefix === "pay") invoiceOptions();
  }

  function isStudentInSelectedClass(prefix, studentId) {
    const institutionId = $(
      prefix === "inv" ? "invInst" : "payFormInst"
    )?.value || "";

    const yearId = $(
      prefix === "inv" ? "invYear" : "payYear"
    )?.value || "";

    const classId = $(
      prefix === "inv" ? "invClass" : "payClass"
    )?.value || "";

    if (!institutionId || !yearId || !classId || !studentId) {
      return false;
    }

    return activeEnrollments(institutionId, yearId, classId)
      .some(e => String(e.student_id) === String(studentId));
  }

  // =====================================================
  // SUCCESSFUL PAYMENT CALCULATIONS
  // =====================================================

  function successfulPayments(studentId, invoiceId = null) {
    return S.payments.filter(p =>
      String(p.student_id) === String(studentId) &&
      String(p.status || "").toLowerCase() === "successful" &&
      (!invoiceId || String(p.invoice_id) === String(invoiceId))
    );
  }

  function totalByCurrency(rows) {
    const totals = {};

    rows.forEach(p => {
      const currency = String(p.currency || "USD").toUpperCase();
      totals[currency] = (totals[currency] || 0) + Number(p.amount || 0);
    });

    return totals;
  }

  function currencySummary(totals) {
    const entries = Object.entries(totals);

    return entries.length
      ? entries.map(([currency, amount]) => cash(amount, currency)).join(" + ")
      : cash(0, "USD");
  }

  // =====================================================
  // PAYMENT SUMMARY
  // =====================================================

  function ensurePaymentSummary() {
    if ($("paymentSummary")) return $("paymentSummary");

    const invoiceSelect = $("payInvoice");
    if (!invoiceSelect) return null;

    const panel = document.createElement("div");
    panel.id = "paymentSummary";
    panel.style.cssText = `
      margin:14px 0;padding:17px;
      border:1px solid #D4AF37;
      border-left:5px solid #0B1E63;
      border-radius:12px;background:#F5F7FA;
      color:#0B1E63;line-height:1.8;font-size:14px;
    `;

    invoiceSelect.insertAdjacentElement("afterend", panel);
    return panel;
  }

  function updatePaymentSummary() {
    const panel = ensurePaymentSummary();
    if (!panel) return;

    const studentId = $("payStudent")?.value || "";
    const invoiceId = $("payInvoice")?.value || "";

    if (!studentId) {
      panel.innerHTML = `
        <b>PAYMENT SUMMARY</b><br>
        Dooro arday si loo muujiyo lacagta uu bixiyey iyo haraaga.
      `;
      return;
    }

    const studentTotals = totalByCurrency(
      successfulPayments(studentId)
    );

    let invoiceHTML = `
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid #D4AF37">
        <b>INVOICE SUMMARY</b><br>
        Dooro invoice si loo muujiyo lacagta laga bixiyey iyo haraaga.
      </div>
    `;

    const selectedInvoice = invoice(invoiceId);

    if (
      selectedInvoice &&
      String(selectedInvoice.student_id) === String(studentId)
    ) {
      const invoicePaid = Number(selectedInvoice.paid_amount || 0);
      const invoiceAmount = Number(selectedInvoice.amount || 0);
      const remaining = Math.max(invoiceAmount - invoicePaid, 0);

      const invoicePayments = successfulPayments(
        studentId,
        selectedInvoice.id
      );

      const otherCurrencies = Object.fromEntries(
        Object.entries(totalByCurrency(invoicePayments))
          .filter(([currency]) => currency !== "USD")
      );

      invoiceHTML = `
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid #D4AF37">
          <b>INVOICE SUMMARY</b><br>
          Invoice Number:
          <b>${esc(selectedInvoice.invoice_number || "—")}</b><br>
          Invoice Amount:
          <b>${cash(invoiceAmount, "USD")}</b><br>
          Invoice Total Paid:
          <b style="color:#15803D">${cash(invoicePaid, "USD")}</b><br>
          Remaining Balance:
          <b style="color:${remaining > 0 ? "#B45309" : "#15803D"}">
            ${cash(remaining, "USD")}
          </b>
          ${
            Object.keys(otherCurrencies).length
              ? `<br><small>Other successful currencies: ${esc(currencySummary(otherCurrencies))}</small>`
              : ""
          }
        </div>
      `;
    }

    panel.innerHTML = `
      <div style="font-weight:800;font-size:15px">PAYMENT SUMMARY</div>
      <div style="margin-top:8px">
        Student Total Paid:
        <b style="color:#15803D;font-size:16px">${esc(currencySummary(studentTotals))}</b>
      </div>
      <small>Wadarta lacagaha successful-ka ah ee ardaygan bixiyey.</small>
      ${invoiceHTML}
    `;
  }

  // =====================================================
  // INVOICE OPTIONS FOR PAYMENT
  // =====================================================

  function invoiceOptions() {
    const studentId = $("payStudent")?.value || "";
    const institutionId = $("payFormInst")?.value || "";

    const rows = S.invoices.filter(i =>
      !!studentId &&
      String(i.institution_id) === String(institutionId) &&
      String(i.student_id) === String(studentId) &&
      balance(i) > 0 &&
      !["cancelled", "paid"].includes(
        String(i.status || "").toLowerCase()
      )
    );

    fill(
      "payInvoice",
      rows,
      i => i.id,
      i => `${i.invoice_number} • ${cash(i.amount)} • Balance: ${cash(balance(i))}`,
      rows.length
        ? "Select outstanding invoice"
        : "No outstanding invoice for this student"
    );

    const select = $("payInvoice");
    if (select) select.disabled = !studentId;

    updatePaymentSummary();
  }

  // =====================================================
  // LOAD INVOICES
  // =====================================================

  async function loadInvoices() {
    S.invoiceError = null;

    try {
      S.invoices = await fetchPaged(() => {
let q = db
        .from("invoices")
        .select(`
          id,institution_id,student_id,invoice_number,
          description,amount,paid_amount,due_date,status,created_at
        `)
        .order("created_at", { ascending: false })
        ;

      if (isInstitutionUser()) {
        q = q.eq("institution_id", S.profile.institution_id);
      } 

      return q;
});
      invoiceOptions();

      return S.invoices;

    } catch (e) {
      S.invoiceError = e.message || "Unable to load invoices";
      console.error("INVOICE LOAD ERROR:", e);
      throw e;
    }
  }

  // =====================================================
  // LOAD PAYMENTS
  // =====================================================

  async function loadPayments() {
    S.paymentError = null;

    try {
      S.payments = await fetchPaged(() => {
let q = db
        .from("payments")
        .select(`
          id,institution_id,invoice_id,student_id,amount,currency,
          payment_method,transaction_reference,provider_transaction_id,
          payer_phone,status,paid_at,created_at,payment_reference,
          receipt_number,receipt_path,metadata
        `)
        .order("created_at", { ascending: false })
        ;

      if (isInstitutionUser()) {
        q = q.eq("institution_id", S.profile.institution_id);
      } 

      return q;
});
      updatePaymentSummary();

      return S.payments;

    } catch (e) {
      S.paymentError = e.message || "Unable to load payments";
      console.error("PAYMENT LOAD ERROR:", e);
      throw e;
    }
  }

  // =====================================================
  // SCC: LOAD REQUESTS AND STEPS
  // =====================================================

  async function loadSccRequests() {
    S.sccError = null;
    S.sccLoading = true;

    if (!canViewScc()) {
      S.sccRequests = [];
      S.sccSteps = [];
      S.sccLoading = false;
      return;
    }

    try {
      let q = db
        .from("scc_requests")
        .select(`
          id,institution_id,student_id,fee_invoice_id,certificate_id,
          request_status,requested_by,requested_at,final_approved_at,
          issued_at,rejection_reason,created_at
        `)
        .order("created_at", { ascending: false })
        .limit(1000);

      if (isFinanceManager()) {
        q = q.eq("institution_id", S.profile.institution_id);
      } else if ($("filterInst")?.value) {
        q = q.eq("institution_id", $("filterInst").value);
      }

      const { data, error } = await q;
      if (error) throw error;

      S.sccRequests = data || [];

      if (!S.sccRequests.length) {
        S.sccSteps = [];
        return;
      }

      const requestIds = S.sccRequests.map(r => r.id);

      const steps = [];
      for (let n = 0; n < requestIds.length; n += 100) {
        const { data: part, error: stepsError } = await db.from("scc_approval_steps")
          .select("id,request_id,institution_id,student_id,approval_stage,approval_status,assigned_role,signed_by,signed_at,comments,rejection_reason,created_at")
          .in("request_id", requestIds.slice(n, n + 100));
        if (stepsError) throw stepsError;
        steps.push(...part);
      }
      S.sccSteps = steps;

    } catch (e) {
      S.sccError = e.message || "Unable to load SCC requests";
      console.error("SCC LOAD ERROR:", e);
      throw e;

    } finally {
      S.sccLoading = false;
    }
  }

  function sccStep(requestId, stage) {
    return S.sccSteps.find(x =>
      x.request_id === requestId &&
      x.approval_stage === stage
    );
  }

  function sccStageLabel(requestId, stage) {
    const step = sccStep(requestId, stage);
    if (!step) return statusBadge("missing");

    return `
      ${statusBadge(step.approval_status)}
      ${step.signed_at
        ? `<br><small>${esc(fmtDate(step.signed_at))}</small>`
        : ""}
    `;
  }

  // =====================================================
  // SCC RENDER
  // =====================================================

  function sccMessageRow(text) {
    return `<tr><td colspan="8" class="empty">${text}</td></tr>`;
  }

  function renderScc() {
    const table = $("sccTable");
    if (!table) return;

    if (!canViewScc()) {
      table.innerHTML = sccMessageRow(
        "SCC Finance Clearance waxaa loogu talagalay Finance Manager iyo Super Admin."
      );
      return;
    }

    if (S.sccLoading) {
      table.innerHTML = sccMessageRow("Loading SCC requests...");
      return;
    }

    if (S.sccError) {
      table.innerHTML = sccMessageRow(
        "SCC loading failed: " + esc(S.sccError)
      );
      return;
    }

    if (!S.sccRequests.length) {
      table.innerHTML = sccMessageRow("No SCC requests found.");
      return;
    }

    table.innerHTML = S.sccRequests.map(r => {
      const inv = invoice(r.fee_invoice_id);
      const finance = sccStep(r.id, "finance");

      const financePending =
        finance &&
        finance.approval_status === "pending" &&
        finance.assigned_role === "finance_manager";

      const requestStatus = String(r.request_status || "").toLowerCase();

      const eligible =
        isFinanceManager() &&
        institutionAllowed(r.institution_id) &&
        financePending &&
        ["pending", "in_review"].includes(requestStatus) &&
        !r.final_approved_at &&
        !r.issued_at;

      const invoiceStatus = inv
        ? `
          ${statusBadge(inv.status)}
          <br><small>${cash(inv.paid_amount || 0)} / ${cash(inv.amount || 0)}</small>
        `
        : `<span class="status missing">Invoice unavailable</span>`;

      return `
        <tr>
          <td>
            <b>${esc(studentLabel(r.student_id))}</b>
            <br><small>${esc(r.id)}</small>
          </td>
          <td>${esc(fmtDate(r.requested_at || r.created_at))}</td>
          <td>
            ${inv ? esc(inv.invoice_number || "Invoice") : "Invoice not loaded"}
            <br><b>${inv ? cash(inv.amount || 0) : "—"}</b>
          </td>
          <td>${invoiceStatus}</td>
          <td>${sccStageLabel(r.id, "finance")}</td>
          <td>${sccStageLabel(r.id, "academic")}</td>
          <td>${sccStageLabel(r.id, "director")}</td>
          <td>
            ${
              eligible
                ? `<button class="btn-green btn-small" data-scc-approve="${esc(r.id)}">
                     Approve Finance Clearance
                   </button>`
                : `<span class="form-note">${esc(r.request_status || "Pending")}</span>`
            }
          </td>
        </tr>
      `;
    }).join("");

    document.querySelectorAll("[data-scc-approve]").forEach(btn => {
      btn.onclick = () => approveSccFinance(btn.dataset.sccApprove);
    });
  }

  // =====================================================
  // SCC: RECORD GRADUATION FEE (uses the database RPCs)
  //   scc_finance_create_graduation_invoice_v1(p_student_id, p_due_date)
  //   scc_finance_record_graduation_payment_v1(p_invoice_id, p_amount,
  //       p_payment_method, p_payer_phone, p_transaction_reference)
  // =====================================================

  function canRecordScc() {
    return isFinanceManager() || isSuperAdmin();
  }

  function canAddScc() {
    return ["finance_manager", "school_admin", "super_admin"].includes(role());
  }

  function rpcResult(data) {
    if (data && typeof data === "object" && data.success === false) {
      throw new Error(data.message || "Request was not completed.");
    }
    return data;
  }

  /* Graduation invoices that still have a balance: the ones linked to an SCC request,
     plus any invoice whose description mentions "graduation". */
  function sccGraduationInvoices(institutionId) {
    const linked = new Set(S.sccRequests.map(r => String(r.fee_invoice_id)));

    return S.invoices.filter(i =>
      String(i.status || "").toLowerCase() !== "cancelled" &&
      balance(i) > 0 &&
      institutionAllowed(i.institution_id) &&
      (!institutionId || String(i.institution_id) === String(institutionId)) &&
      (linked.has(String(i.id)) || /graduat/i.test(i.description || ""))
    );
  }

  function ensureSccRecordButton() {
    if (!canAddScc() || $("newSccInvoiceBtn")) return;

    const mk = (id, text, bg, fg) => {
      const b = document.createElement("button");
      b.id = id;
      b.type = "button";
      b.textContent = text;
      b.style.cssText =
        `background:${bg};color:${fg};border:0;border-radius:10px;` +
        "padding:11px 16px;font-weight:800;cursor:pointer;margin:0 8px 10px 0";
      return b;
    };

    const invBtn = mk("newSccInvoiceBtn", "+ Add SCC Record", "#D4AF37", "#0B1E63");
    const payBtn = mk("newSccPaymentBtn", "+ Record Graduation Payment", "#0B1E63", "#fff");

    const anchor = $("refreshScc");

    if (anchor) {
      anchor.insertAdjacentElement("beforebegin", payBtn);
      payBtn.insertAdjacentElement("beforebegin", invBtn);
    } else if ($("sccPanel")) {
      $("sccPanel").prepend(payBtn);
      $("sccPanel").prepend(invBtn);
    } else return;

    invBtn.addEventListener("click", openGraduationInvoice);
    if (!canRecordScc()) payBtn.style.display = "none";
    payBtn.addEventListener("click", openGraduationPayment);
  }

  function closeSccRecord() {
    const m = $("sccRecordModal");
    if (m) m.remove();
  }

  function sccModal(title, subtitle, bodyHTML) {
    closeSccRecord();

    const modal = document.createElement("div");
    modal.id = "sccRecordModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:rgba(5,15,45,.72);" +
      "display:flex;align-items:center;justify-content:center;padding:15px;overflow-y:auto";

    modal.innerHTML = `
      <div style="width:100%;max-width:520px;background:#fff;border-radius:16px;padding:22px;
        box-shadow:0 15px 50px rgba(0,0,0,.25);color:#0B1E63;margin:auto">
        <div style="display:flex;justify-content:space-between;align-items:center;
          border-bottom:2px solid #D4AF37;padding-bottom:10px;margin-bottom:14px">
          <div><h3 style="margin:0">${esc(title)}</h3><small>${esc(subtitle)}</small></div>
          <button type="button" id="sccRecClose" aria-label="Close"
            style="border:0;background:none;font-size:25px;cursor:pointer">&times;</button>
        </div>
        ${bodyHTML}
        <div style="display:flex;gap:10px;margin-top:6px">
          <button type="button" id="sccRecSave"
            style="flex:1;background:#0B1E63;color:#fff;border:0;border-radius:8px;padding:12px;font-weight:700;cursor:pointer">Save</button>
          <button type="button" id="sccRecCancel"
            style="flex:1;background:#64748B;color:#fff;border:0;border-radius:8px;padding:12px;font-weight:700;cursor:pointer">Cancel</button>
        </div>
      </div>`;

    document.body.appendChild(modal);

    modal.querySelector("#sccRecClose").onclick = closeSccRecord;
    modal.querySelector("#sccRecCancel").onclick = closeSccRecord;
    modal.addEventListener("click", e => { if (e.target === modal) closeSccRecord(); });

    return modal;
  }

  const FIELD =
    "width:100%;padding:11px;border:1px solid #CBD5E1;border-radius:8px;margin-bottom:12px;box-sizing:border-box";
  const LABEL = "display:block;font-weight:700;margin:0 0 6px";

  function instSelectHTML(id) {
    const opts = S.inst
      .filter(i => institutionAllowed(i.id))
      .map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`)
      .join("");

    return `<label style="${LABEL}">Institution</label>
      <select id="${id}" ${isSuperAdmin() ? "" : "disabled"} style="${FIELD}">${opts}</select>`;
  }

  async function refreshAfterScc() {
    await loadInvoices();
    await loadPayments();
    await loadSccRequests();
    render();
  }

  // ---- 1) Create graduation invoice ----

  function openGraduationInvoice() {
    if (!canAddScc()) {
      return msg("Graduation invoice waxaa sameyn kara Finance Manager iyo Super Admin.", "err");
    }

    const modal = sccModal(
      "Graduation Invoice",
      "Abuur invoice-ka Graduation Fee ee ardayga",
      `${instSelectHTML("sccInst")}
       <label style="${LABEL}">Student</label>
       <select id="sccStudent" style="${FIELD}"></select>
       <label style="${LABEL}">Due Date (optional)</label>
       <input id="sccDue" type="date" style="${FIELD}">
       <div style="background:#F5F7FA;border-left:4px solid #D4AF37;padding:10px;border-radius:8px;
         font-size:12px;line-height:1.7;margin-bottom:14px">
         Lacagta Graduation Fee waxaa go'aamiya machadka (<b>scc_admin_set_graduation_fee</b>).
         Database-ka ayaa abuuraya invoice-ka.</div>`
    );

    const instSel = modal.querySelector("#sccInst");
    const stuSel = modal.querySelector("#sccStudent");

    if (isInstitutionUser() && S.profile.institution_id) instSel.value = S.profile.institution_id;

    const refill = () => {
      const rows = S.students.filter(s =>
        String(s.institution_id) === String(instSel.value) &&
        String(s.status || "active").toLowerCase() !== "inactive"
      );

      stuSel.innerHTML =
        `<option value="">${rows.length ? "Select student" : "No students"}</option>` +
        rows.map(s => `<option value="${esc(s.id)}">${esc(s.full_name)} (${esc(s.student_id)})</option>`).join("");
    };

    instSel.addEventListener("change", refill);
    refill();

    modal.querySelector("#sccRecSave").onclick = async () => {
      if (S.sccSubmitting) return;

      const studentId = stuSel.value;
      const st = student(studentId);

      if (!st) return msg("Dooro arday.", "err");
      if (!institutionAllowed(st.institution_id)) return msg("Ma lihid oggolaanshaha machadkan.", "err");

      if (!confirm(`Ma abuurtaa Graduation Invoice ardayga: ${st.full_name}?`)) return;

      const btn = modal.querySelector("#sccRecSave");
      S.sccSubmitting = true;
      btn.disabled = true;
      btn.textContent = "Saving...";

      try {
        const { data, error } = await db.rpc("scc_finance_create_graduation_invoice_v1", {
          p_student_id: studentId,
          p_due_date: modal.querySelector("#sccDue").value || null
        });

        if (error) throw error;
        rpcResult(data);

        closeSccRecord();
        await refreshAfterScc();

        msg(
          (data && typeof data === "object" && data.message) ||
          "Graduation Invoice waa la abuuray."
        );

      } catch (e) {
        console.error("GRADUATION INVOICE ERROR:", e);
        msg("Graduation Invoice lama abuurin: " + (e.message || "unknown error"), "err");

      } finally {
        S.sccSubmitting = false;
        btn.disabled = false;
        btn.textContent = "Save";
      }
    };
  }

  // ---- 2) Record graduation payment ----

  function openGraduationPayment() {
    if (!canRecordScc()) {
      return msg("Graduation payment waxaa diiwaan gelin kara Finance Manager iyo Super Admin.", "err");
    }

    const modal = sccModal(
      "Record Graduation Payment",
      "Diiwaan geli lacagta Graduation Fee ee ardayga",
      `${instSelectHTML("sccInst")}
       <label style="${LABEL}">Graduation Invoice</label>
       <select id="sccInvoice" style="${FIELD}"></select>
       <div id="sccInvInfo" style="background:#F5F7FA;border-left:4px solid #D4AF37;padding:10px;
         border-radius:8px;font-size:12px;line-height:1.7;margin-bottom:12px"></div>
       <label style="${LABEL}">Amount</label>
       <input id="sccAmount" type="number" min="0.01" step="0.01" style="${FIELD}">
       <label style="${LABEL}">Payment Method</label>
       <input id="sccMethod" list="sccMethods" placeholder="Cash / EVC Plus / Bank" style="${FIELD}">
       <datalist id="sccMethods"><option>Cash</option><option>EVC Plus</option><option>eDahab</option><option>Zaad</option><option>Bank Transfer</option></datalist>
       <label style="${LABEL}">Payer Phone (optional)</label>
       <input id="sccPhone" type="tel" style="${FIELD}">
       <label style="${LABEL}">Transaction Reference (optional)</label>
       <input id="sccRef" type="text" style="${FIELD}">`
    );

    const instSel = modal.querySelector("#sccInst");
    const invSel = modal.querySelector("#sccInvoice");
    const info = modal.querySelector("#sccInvInfo");
    const amount = modal.querySelector("#sccAmount");

    if (isInstitutionUser() && S.profile.institution_id) instSel.value = S.profile.institution_id;

    const showInfo = () => {
      const inv = invoice(invSel.value);

      if (!inv) { info.textContent = "Dooro invoice."; return; }

      amount.value = balance(inv).toFixed(2);
      info.innerHTML =
        `<b>${esc(studentLabel(inv.student_id))}</b><br>` +
        `Invoice: ${esc(inv.invoice_number || "—")} • Total: ${cash(inv.amount)} • ` +
        `Paid: ${cash(inv.paid_amount)} • <b>Lagarawo: ${cash(balance(inv))}</b>`;
    };

    const refill = () => {
      const rows = sccGraduationInvoices(instSel.value);

      invSel.innerHTML =
        `<option value="">${rows.length ? "Select invoice" : "No unpaid graduation invoices"}</option>` +
        rows.map(i => `<option value="${esc(i.id)}">${esc(studentLabel(i.student_id))} — ${esc(i.invoice_number || "Invoice")}</option>`).join("");

      showInfo();
    };

    instSel.addEventListener("change", refill);
    invSel.addEventListener("change", showInfo);
    refill();

    modal.querySelector("#sccRecSave").onclick = async () => {
      if (S.sccSubmitting) return;

      const inv = invoice(invSel.value);
      const amt = Number(amount.value);
      const method = modal.querySelector("#sccMethod").value.trim();

      if (!inv) return msg("Dooro invoice.", "err");
      if (!institutionAllowed(inv.institution_id)) return msg("Ma lihid oggolaanshaha machadkan.", "err");
      if (!Number.isFinite(amt) || amt <= 0) return msg("Geli lacag ka weyn eber.", "err");
      if (!method) return msg("Payment Method waa waajib.", "err");

      if (amt > balance(inv) + 0.001 &&
        !confirm("Lacagtu waxay ka badan tahay balance-ka invoice-ka. Ma sii wadaysaa?")) return;

      if (!confirm(`Ma diiwaan gelinaysaa ${cash(amt)} ee ${studentLabel(inv.student_id)}?`)) return;

      const btn = modal.querySelector("#sccRecSave");
      S.sccSubmitting = true;
      btn.disabled = true;
      btn.textContent = "Saving...";

      try {
        const { data, error } = await db.rpc("scc_finance_record_graduation_payment_v1", {
          p_invoice_id: inv.id,
          p_amount: amt,
          p_payment_method: method,
          p_payer_phone: modal.querySelector("#sccPhone").value.trim() || null,
          p_transaction_reference: modal.querySelector("#sccRef").value.trim() || null
        });

        if (error) throw error;
        rpcResult(data);

        closeSccRecord();
        await refreshAfterScc();

        msg(
          (data && typeof data === "object" && data.message) ||
          "Graduation payment waa la diiwaan geliyay."
        );

      } catch (e) {
        console.error("GRADUATION PAYMENT ERROR:", e);
        msg("Graduation payment lama diiwaan gelin: " + (e.message || "unknown error"), "err");

      } finally {
        S.sccSubmitting = false;
        btn.disabled = false;
        btn.textContent = "Save";
      }
    };
  }

  // =====================================================
  // SCC FINANCE APPROVAL
  // =====================================================

  async function approveSccFinance(requestId) {
    if (S.sccSubmitting) return;

    if (!isFinanceManager()) {
      return msg("Finance Manager keliya ayaa saxiixi kara Finance Clearance.", "err");
    }

    const request = S.sccRequests.find(x => x.id === requestId);

    if (!request) {
      return msg("SCC request lama helin.", "err");
    }

    if (!institutionAllowed(request.institution_id)) {
      return msg("Ma lihid oggolaanshaha SCC request-kan.", "err");
    }

    const finance = sccStep(requestId, "finance");

    if (
      !finance ||
      finance.approval_status !== "pending" ||
      finance.assigned_role !== "finance_manager"
    ) {
      return msg("Finance approval ma jiro ama hore ayaa loo saxiixay.", "err");
    }

    const requestStatus = String(request.request_status || "").toLowerCase();

    if (!["pending", "in_review"].includes(requestStatus)) {
      return msg("SCC request-kan ma aha xaalad la ansixin karo.", "err");
    }

    if (request.final_approved_at || request.issued_at) {
      return msg("SCC request-kan hore ayuu u maray final approval ama issuance.", "err");
    }

    const inv = invoice(request.fee_invoice_id);

    if (!inv) {
      return msg("Graduation invoice lama helin. Refresh samee.", "err");
    }

    if (
      Number(inv.amount) !== 35 ||
      String(inv.status || "").toLowerCase() !== "paid" ||
      Number(inv.paid_amount || 0) < 35
    ) {
      return msg(
        "Invoice-ka hadda ma muujinayo in Graduation Fee-ga USD $35 si buuxda loo bixiyey.",
        "err"
      );
    }

    if (!confirm(
      "Ma hubisay in ardaygu bixiyey Graduation Fee-ga USD $35?\n\n" +
      "Server-ka ayaa dib u hubin doona invoice-ka iyo successful payments-ka."
    )) return;

    const comments = prompt(
      "Finance Clearance comments (optional):",
      "Graduation fee verified."
    );

    if (comments === null) return;

    const btn = document.querySelector(
      `[data-scc-approve="${requestId}"]`
    );

    S.sccSubmitting = true;
    if (btn) btn.disabled = true;

    try {
      const { data, error } = await db.rpc("scc_finance_clearance", {
        p_request_id: requestId,
        p_comments: comments.trim() || null
      });

      if (error) throw error;

      if (!data || data.success !== true) {
        throw new Error(data?.message || "Finance Clearance was not completed.");
      }

      msg("Finance Clearance waa la ansixiyey. Codsiga waxaa loo gudbiyey Academic stage.");

      await loadSccRequests();
      renderScc();

    } catch (e) {
      console.error("SCC FINANCE APPROVAL ERROR:", e);
      msg("Finance Clearance lama ansixin: " + e.message, "err");

    } finally {
      S.sccSubmitting = false;
      if (btn) btn.disabled = false;
    }
  }

  // =====================================================
  // SEARCH AND INVOICE RENDER
  // =====================================================

  function matches(text, query) {
    return !query || String(text || "").toLowerCase().includes(query);
  }

  function renderInvoices() {
    const table = $("invoiceTable");
    if (!table) return;

    if (S.invoiceError) {
      table.innerHTML = `
        <tr><td colspan="9" class="empty">
          Invoice loading failed: ${esc(S.invoiceError)}
        </td></tr>
      `;
      return;
    }

    const query = $("invoiceSearch")?.value.trim().toLowerCase() || "";

    const rows = S.invoices.filter(x => !$("filterInst")?.value || String(x.institution_id) === $("filterInst").value).filter(i =>
      matches([
        i.invoice_number,
        studentLabel(i.student_id),
        i.description,
        i.status
      ].join(" "), query)
    );

    table.innerHTML = rows.length
      ? rows.map(i => `
        <tr>
          <td><b>${esc(i.invoice_number || "Pending number")}</b></td>
          <td>${esc(studentLabel(i.student_id))}</td>
          <td>${esc(i.description || "—")}</td>
          <td>${cash(i.amount)}</td>
          <td>${cash(i.paid_amount)}</td>
          <td><b>${cash(balance(i))}</b></td>
          <td>${esc(i.due_date || "—")}</td>
          <td>${statusBadge(i.status)}</td>
          <td>
            <button class="btn-blue btn-small" data-invoice-print="${esc(i.id)}">
              View / Print
            </button>
            ${
              canDownloadDocs() && institutionAllowed(i.institution_id)
                ? `
                  <button type="button" class="btn-green btn-small"
                    data-doc-download="png" data-doc-kind="invoice"
                    data-doc-id="${esc(i.id)}">Download PNG</button>
                  <button type="button" class="btn-blue btn-small"
                    data-doc-download="pdf" data-doc-kind="invoice"
                    data-doc-id="${esc(i.id)}">Download PDF</button>
                `
                : ""
            }
          </td>
        </tr>
      `).join("")
      : `<tr><td colspan="9" class="empty">No invoices found.</td></tr>`;

    document.querySelectorAll("[data-invoice-print]").forEach(b => {
      b.onclick = () => printInvoice(b.dataset.invoicePrint);
    });
  }

  // =====================================================
  // EDIT PENDING PAYMENT MODAL
  // =====================================================

  function ensurePaymentEditModal() {
    if ($("paymentEditModal")) return;

    const modal = document.createElement("div");
    modal.id = "paymentEditModal";

    modal.style.cssText = `
      display:none;
      position:fixed;
      inset:0;
      z-index:99999;
      background:rgba(5,15,45,.72);
      align-items:center;
      justify-content:center;
      padding:15px;
      overflow-y:auto;
    `;

    modal.innerHTML = `
      <div style="
        width:100%;
        max-width:480px;
        background:#fff;
        border-radius:16px;
        padding:22px;
        box-shadow:0 15px 50px rgba(0,0,0,.25);
        color:#0B1E63;
        margin:auto;
      ">
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          border-bottom:2px solid #D4AF37;
          padding-bottom:12px;
          margin-bottom:16px;
        ">
          <div>
            <h3 style="margin:0">Edit Pending Payment</h3>
            <small>GAAWOW EMS Financial Management</small>
          </div>

          <button type="button" id="closePaymentEdit"
            aria-label="Close"
            style="border:0;background:none;font-size:25px;cursor:pointer">
            &times;
          </button>
        </div>

        <div id="paymentEditInfo" style="
          background:#F5F7FA;
          border-left:4px solid #D4AF37;
          padding:12px;
          border-radius:8px;
          margin-bottom:16px;
          font-size:13px;
          line-height:1.8;
        "></div>

        <form id="paymentEditForm">

          <label style="display:block;font-weight:700;margin-bottom:6px">
            Payment Amount
          </label>

          <input id="editPaymentAmount"
            type="number" min="0.01" step="0.01" required
            style="width:100%;padding:12px;border:1px solid #CBD5E1;
            border-radius:8px;margin-bottom:14px;box-sizing:border-box">

          <label style="display:block;font-weight:700;margin-bottom:6px">
            Payment Method
          </label>

          <input id="editPaymentMethod"
            type="text" maxlength="100" required
            style="width:100%;padding:12px;border:1px solid #CBD5E1;
            border-radius:8px;margin-bottom:14px;box-sizing:border-box">

          <label style="display:block;font-weight:700;margin-bottom:6px">
            Payer Phone
          </label>

          <input id="editPaymentPhone"
            type="tel" maxlength="50"
            style="width:100%;padding:12px;border:1px solid #CBD5E1;
            border-radius:8px;margin-bottom:14px;box-sizing:border-box">

          <label style="display:block;font-weight:700;margin-bottom:6px">
            Transaction Reference
          </label>

          <input id="editPaymentReference"
            type="text" maxlength="150"
            style="width:100%;padding:12px;border:1px solid #CBD5E1;
            border-radius:8px;margin-bottom:18px;box-sizing:border-box">

          <div style="
            background:#FFF8E7;
            border:1px solid #D4AF37;
            padding:10px;
            border-radius:8px;
            font-size:12px;
            margin-bottom:16px;
          ">
            Kaliya Pending Payment ayaa la beddeli karaa.
            Successful payments iyo Official Receipts lama beddelayo.
          </div>

          <div style="display:flex;gap:10px">
            <button type="submit" id="savePaymentEditBtn"
              style="flex:1;background:#0B1E63;color:#fff;
              border:0;border-radius:8px;padding:12px;font-weight:700">
              Save Changes
            </button>

            <button type="button" id="cancelPaymentEdit"
              style="flex:1;background:#64748B;color:#fff;
              border:0;border-radius:8px;padding:12px;font-weight:700">
              Cancel
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    $("closePaymentEdit").addEventListener("click", closePaymentEdit);
    $("cancelPaymentEdit").addEventListener("click", closePaymentEdit);
    $("paymentEditForm").addEventListener("submit", savePaymentEdit);

    modal.addEventListener("click", e => {
      if (e.target === modal) closePaymentEdit();
    });
  }

  function closePaymentEdit() {
    S.paymentEditId = null;

    const modal = $("paymentEditModal");
    if (modal) modal.style.display = "none";

    if ($("paymentEditForm")) {
      $("paymentEditForm").reset();
    }
  }

  function openPaymentEdit(id) {
    const p = payment(id);

    if (!p) {
      return msg("Payment lama helin.", "err");
    }

    if (!canEditPayments()) {
      return msg("Edit Payment waxaa loo oggol yahay Finance Manager iyo Super Admin.", "err");
    }

    if (!institutionAllowed(p.institution_id)) {
      return msg("Ma lihid oggolaanshaha payment-kan.", "err");
    }

    if (String(p.status).toLowerCase() !== "pending") {
      return msg("Kaliya Pending Payment ayaa la edit-gareyn karaa.", "err");
    }

    ensurePaymentEditModal();

    S.paymentEditId = id;

    $("paymentEditInfo").innerHTML = `
      <b>Payment Reference:</b> ${esc(p.payment_reference || p.id)}<br>
      <b>Student:</b> ${esc(studentLabel(p.student_id))}<br>
      <b>Currency:</b> ${esc(p.currency || "USD")}<br>
      <b>Current Amount:</b> ${cash(p.amount, p.currency || "USD")}<br>
      <b>Status:</b> ${statusBadge(p.status)}
    `;

    setValue("editPaymentAmount", Number(p.amount || 0));
    setValue("editPaymentMethod", p.payment_method || "");
    setValue("editPaymentPhone", p.payer_phone || "");
    setValue("editPaymentReference", p.transaction_reference || "");

    $("paymentEditModal").style.display = "flex";
  }

  async function savePaymentEdit(event) {
    event.preventDefault();

    const p = payment(S.paymentEditId);

    if (!p) {
      return msg("Payment lama helin. Refresh samee.", "err");
    }

    if (!canEditPayments()) {
      return msg("Ma lihid oggolaanshaha Edit Payment.", "err");
    }

    if (!institutionAllowed(p.institution_id)) {
      return msg("Ma lihid oggolaanshaha machadkan.", "err");
    }

    if (String(p.status).toLowerCase() !== "pending") {
      return msg("Payment-kan hadda Pending ma aha. Refresh samee.", "err");
    }

    const amount = Number($("editPaymentAmount")?.value);
    const payment_method = $("editPaymentMethod")?.value.trim() || "";
    const payer_phone = $("editPaymentPhone")?.value.trim() || null;
    const transaction_reference =
      $("editPaymentReference")?.value.trim() || null;

    if (!Number.isFinite(amount) || amount <= 0) {
      return msg("Geli lacag ka weyn eber.", "err");
    }

    if (!payment_method) {
      return msg("Payment Method waa waajib.", "err");
    }

    if (!confirm(
      "Ma hubtaa inaad beddelayso xogta Payment-kan?\n\n" +
      "Lacagta cusub: " + cash(amount, p.currency || "USD")
    )) return;

    const btn = $("savePaymentEditBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Saving...";
    }

    try {
      const { data, error } = await db.rpc(
        "gaawow_finance_edit_pending_payment_v1",
        {
          p_payment_id: p.id,
          p_amount: amount,
          p_payment_method: payment_method,
          p_payer_phone: payer_phone,
          p_transaction_reference: transaction_reference
        }
      );

      if (error) throw error;

      if (!data || data.success !== true) {
        throw new Error(
          data?.message || "Payment edit was not completed."
        );
      }

      closePaymentEdit();

      await reload();

      msg(
        "Payment si guul leh ayaa loo cusboonaysiiyey. " +
        "Invoice totals dib ayaa loo xisaabiyey."
      );

    } catch (e) {
      console.error("EDIT PAYMENT ERROR:", e);
      msg("Payment lama beddeli karin: " + e.message, "err");

    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Save Changes";
      }
    }
  }

  // =====================================================
  // PAYMENT RENDER
  // =====================================================

  function renderPayments() {
    const table = $("paymentTable");
    if (!table) return;

    if (S.paymentError) {
      table.innerHTML = `
        <tr><td colspan="8" class="empty">
          Payment loading failed: ${esc(S.paymentError)}
        </td></tr>
      `;
      return;
    }

    const query = $("paymentSearch")?.value.trim().toLowerCase() || "";
    const status = $("paymentStatusFilter")?.value || "";

    const rows = S.payments.filter(x => !$("payInst")?.value || String(x.institution_id) === $("payInst").value).filter(p => {
      const m = meta(p);

      const searchText = [
        p.payment_reference,
        p.receipt_number,
        studentLabel(p.student_id),
        p.payment_method,
        p.status,
        p.transaction_reference,
        p.provider_transaction_id,
        m.provider,
        m.sender_account
      ].join(" ");

      return matches(searchText, query) &&
        (!status || String(p.status).toLowerCase() === status);
    });

    table.innerHTML = rows.length
      ? rows.map(p => {
        const official =
          String(p.status).toLowerCase() === "successful" &&
          !!p.receipt_number;

        const pending = String(p.status).toLowerCase() === "pending";

        const canEdit =
          pending &&
          canEditPayments() &&
          institutionAllowed(p.institution_id);

        /* Official receipts can always be downloaded: the PNG/PDF is
           drawn on the spot from the payment record (new design). */
        const canDownload =
          official &&
          canDownloadDocs() &&
          institutionAllowed(p.institution_id);

        return `
          <tr>
            <td><b>${esc(p.payment_reference || p.id)}</b></td>
            <td>${esc(studentLabel(p.student_id))}</td>
            <td>${cash(p.amount, p.currency || "USD")}</td>
            <td>${esc(p.payment_method || "—")}</td>
            <td>${esc(p.transaction_reference || "—")}</td>
            <td>${esc(fmtDate(p.paid_at || p.created_at))}</td>
            <td>${statusBadge(p.status)}</td>
            <td>
              ${
                canEdit
                  ? `<button class="btn-blue btn-small" data-edit-payment="${esc(p.id)}">
                       Edit
                     </button>`
                  : ""
              }

              ${ canEdit ? `<button class="btn-green btn-small" data-review="${esc(p.id)}">
                       Review
                     </button>`
                  : ""
              }

              <button class="btn-blue btn-small" data-print="${esc(p.id)}">
                ${official ? "Official Receipt" : "View Record"}
              </button>

              ${
                canDownload
                  ? `
                    <button type="button"
                      class="btn-green btn-small"
                      data-download-receipt="png"
                      data-payment-id="${esc(p.id)}">
                      Download PNG
                    </button>

                    <button type="button"
                      class="btn-blue btn-small"
                      data-download-receipt="pdf"
                      data-payment-id="${esc(p.id)}">
                      Download PDF
                    </button>
                  `
                  : ""
              }
            </td>
          </tr>
        `;
      }).join("")
      : `<tr><td colspan="8" class="empty">No payments found.</td></tr>`;

    document.querySelectorAll("[data-print]").forEach(b => {
      b.onclick = () => printReceipt(b.dataset.print);
    });

    document.querySelectorAll("[data-review]").forEach(b => {
      b.onclick = () => openReview(b.dataset.review);
    });

    document.querySelectorAll("[data-edit-payment]").forEach(b => {
      b.onclick = () => openPaymentEdit(b.dataset.editPayment);
    });
  }

  // =====================================================
  // RECEIPT / INVOICE DATA (for receipts.js)
  // =====================================================

  /* All successful payments of one invoice (plus the current one), oldest first.
     Used by the receipt design to show the payment history table. */
  function paymentHistory(invoiceId, currentId) {
    if (!invoiceId) return [];

    return S.payments
      .filter(x =>
        String(x.invoice_id) === String(invoiceId) &&
        (
          String(x.status || "").toLowerCase() === "successful" ||
          String(x.id) === String(currentId)
        )
      )
      .sort((x, y) =>
        String(x.paid_at || x.created_at).localeCompare(String(y.paid_at || y.created_at))
      )
      .map(x => ({
        date: x.paid_at || x.created_at,
        method: x.payment_method || "",
        reference: x.transaction_reference || "",
        receipt_no: x.receipt_number || "",
        amount: Number(x.amount || 0),
        current: String(x.id) === String(currentId)
      }));
  }

  function paymentReceiptData(p) {
    const successful = String(p.status).toLowerCase() === "successful";
    const official = successful && !!p.receipt_number;
    const m = meta(p);
    const s = student(p.student_id);
    const i = invoice(p.invoice_id);
    const inst = S.inst.find(x => String(x.id) === String(p.institution_id));

    return {
      receipt_number: official ? p.receipt_number : "NOT ISSUED",
      payment_reference: p.payment_reference || p.id,
      student_name: s?.full_name || "—",
      student_id_number: s?.student_id || "",
      institution_name: inst?.name || "—",
      payer_phone: m.sender_account || p.payer_phone || "",
      payment_method: p.payment_method || "—",
      transaction_reference: p.transaction_reference || "",
      payment_date: p.paid_at || p.created_at,
      invoice_number: i?.invoice_number || "No invoice linked",
      invoice_amount: i ? Number(i.amount || 0) : null,
      invoice_paid: i ? Number(i.paid_amount || 0) : null,
      history: i ? paymentHistory(i.id, p.id) : [],
      reviewed_by: m.reviewed_by_name || "",
      currency: p.currency || "USD",
      amount: Number(p.amount || 0),
      description: m.notes || i?.description || "Payment received",
      status: p.status,
      finance_manager_name: m.reviewed_by_name || S.profile?.full_name || "",
      payer_name: s?.full_name || ""
    };
  }

  function invoiceDocData(i) {
    const s = student(i.student_id);
    const inst = S.inst.find(x => String(x.id) === String(i.institution_id));

    return {
      invoice_number: i.invoice_number || "INVOICE",
      student_name: s?.full_name || "—",
      student_id_number: s?.student_id || "",
      institution_name: inst?.name || "—",
      issue_date: i.created_at,
      due_date: i.due_date,
      currency: "USD",
      description: i.description || "Education fees",
      amount: Number(i.amount || 0),
      paid_amount: Number(i.paid_amount || 0),
      balance: balance(i),
      status: i.status,
      history: paymentHistory(i.id, null),
      finance_manager_name: S.profile?.full_name || "",
      payer_name: s?.full_name || ""
    };
  }

  // =====================================================
  // DOWNLOAD ENGINE (Official Receipt / Invoice, HD PNG + PDF)
  // =====================================================

  async function downloadOfficialReceipt(paymentId, format) {
    const p = payment(paymentId);

    if (!p) {
      throw new Error("Payment lama helin.");
    }

    if (
      String(p.status).toLowerCase() !== "successful" ||
      !p.receipt_number
    ) {
      throw new Error(
        "Kaliya Official Receipt ayaa la download-gareyn karaa."
      );
    }

    if (!canDownloadDocs() || !institutionAllowed(p.institution_id)) {
      throw new Error("Ma lihid oggolaanshaha receipt-kan.");
    }

    if (!(await receiptsReady())) {
      throw new Error("receipts.js lama soo shubin.");
    }

    await window.GaawowReceipt.download(
      "payment",
      paymentReceiptData(p),
      format
    );
  }

  async function downloadInvoiceDoc(invoiceId, format) {
    const i = invoice(invoiceId);

    if (!i) throw new Error("Invoice lama helin.");

    if (!canDownloadDocs() || !institutionAllowed(i.institution_id)) {
      throw new Error("Ma lihid oggolaanshaha invoice-kan.");
    }

    if (!(await receiptsReady())) {
      throw new Error("receipts.js lama soo shubin.");
    }

    await window.GaawowReceipt.download(
      "invoice",
      invoiceDocData(i),
      format
    );
  }

  // =====================================================
  // STATISTICS AND MAIN RENDER
  // =====================================================

  function renderStats() {
    const invs = S.invoices.filter(x => !$("filterInst")?.value || String(x.institution_id) === $("filterInst").value);
    const pays = S.payments.filter(x => !$("payInst")?.value || String(x.institution_id) === $("payInst").value);
    const valid = invs.filter(i =>
      String(i.status).toLowerCase() !== "cancelled"
    );

    const received = pays.filter(p =>
      String(p.status).toLowerCase() === "successful"
    );

    const pending = pays.filter(p =>
      String(p.status).toLowerCase() === "pending"
    );

    const totalBalance = valid.reduce((sum, i) => sum + balance(i), 0);

    const totalUSD = received
      .filter(p => String(p.currency || "USD").toUpperCase() === "USD")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const totalSOS = received
      .filter(p => String(p.currency || "").toUpperCase() === "SOS")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    if ($("statInvoices")) {
      $("statInvoices").textContent = invs.length;
    }

    if ($("statReceived")) {
      $("statReceived").textContent =
        cash(totalUSD, "USD") +
        (totalSOS > 0 ? " | " + cash(totalSOS, "SOS") : "");
    }

    if ($("statPending")) {
      $("statPending").textContent = pending.length;
    }

    if ($("statBalance")) {
      $("statBalance").textContent = cash(totalBalance, "USD");
    }
  }

  function render() {
    renderInvoices();
    renderPayments();
    renderStats();
    renderScc();
    invoiceOptions();
    updatePaymentSummary();
  }

  async function reload() {
    await loadInvoices();
    await loadPayments();

    if (canViewScc()) {
      await loadSccRequests();
    }

    render();
  }

  // =====================================================
  // FORM DISPLAY
  // =====================================================

  function hideForms() {
    ["invoiceFormWrap", "paymentFormWrap"].forEach(id => {
      if ($(id)) $(id).classList.add("hidden");
    });

    if ($("reviewModal")) {
      $("reviewModal").classList.remove("show");
    }
  }

  function openInvoiceForm() {
    if (!$("invoiceFormWrap")) return;

    hideForms();

    $("invoiceFormWrap").classList.remove("hidden");

    if ($("invoiceForm")) $("invoiceForm").reset();

    if (isInstitutionUser()) {
      setValue("invInst", S.profile.institution_id);
    }

    populateAcademicYearOptions("inv");

    $("invoiceFormWrap").scrollIntoView({ behavior: "smooth" });
  }

  function openPaymentForm() {
    if (!$("paymentFormWrap")) return;

    hideForms();

    $("paymentFormWrap").classList.remove("hidden");

    if ($("paymentForm")) $("paymentForm").reset();

    if (isInstitutionUser()) {
      setValue("payFormInst", S.profile.institution_id);
    }

    setValue("payDate", new Date().toISOString().slice(0, 10));

    populateAcademicYearOptions("pay");
    invoiceOptions();
    updatePaymentSummary();

    $("paymentFormWrap").scrollIntoView({ behavior: "smooth" });
  }

  // =====================================================
  // MESSAGE TO STUDENT AFTER INVOICE CREATION
  // =====================================================

  function phoneDigits(raw) {
    let d = String(raw || "").replace(/[^\d+]/g, "");
    if (!d) return "";
    if (d.startsWith("+")) return d.slice(1);
    if (d.startsWith("00")) return d.slice(2);
    if (d.startsWith("0")) return "252" + d.slice(1);
    return d;
  }

  function invoiceMessageText(st, inv) {
    const due = inv.due_date ? ` Fadlan ku bixi ugu dambayn ${inv.due_date}.` : "";

    return (
      `Salaan ${st.full_name}, invoice cusub (${inv.invoice_number || "—"}) ayaa laguu sameeyay: ` +
      `${inv.description}. Lacagta lagaa rabo: ${cash(inv.amount, "USD")}.` +
      due +
      ` Mahadsanid — GAAWOW Academy.`
    );
  }

  async function sendInAppNotice(st, inv, text) {
    if (!st.profile_id) return "Ardaygan akoon (profile) lagu xiray ma laha, fariinta app-ka lama diri karo.";

    try {
      const { error } = await db.from("notifications").insert({
        institution_id: st.institution_id,
        user_id: st.profile_id,
        title: "Invoice cusub — lacag lagaa rabo",
        message: text,
        type: "invoice"
      });

      if (error) throw error;
      return "✔ Fariin app-ka (Notifications) ayaa loo diray ardayga.";
    } catch (e) {
      console.warn("In-app notification not sent:", e);
      return "Fariinta app-ka lama diri karin (" + (e.message || "notifications table") + "). Isticmaal WhatsApp / SMS.";
    }
  }

  async function offerStudentMessage(st, inv) {
    const text = invoiceMessageText(st, inv);
    const phone = phoneDigits(st.phone);

    const old = $("studentMessageModal");
    if (old) old.remove();

    const modal = document.createElement("div");
    modal.id = "studentMessageModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:rgba(5,15,45,.72);" +
      "display:flex;align-items:center;justify-content:center;padding:15px;overflow-y:auto";

    modal.innerHTML = `
      <div style="width:100%;max-width:520px;background:#fff;border-radius:16px;padding:22px;
        box-shadow:0 15px 50px rgba(0,0,0,.25);color:#0B1E63;margin:auto">
        <div style="display:flex;justify-content:space-between;align-items:center;
          border-bottom:2px solid #D4AF37;padding-bottom:10px;margin-bottom:14px">
          <div>
            <h3 style="margin:0">Fariin u dir ardayga</h3>
            <small>${esc(st.full_name)} • ${esc(st.phone || "taleefan ma jiro")}</small>
          </div>
          <button type="button" id="msgClose" aria-label="Close"
            style="border:0;background:none;font-size:25px;cursor:pointer">&times;</button>
        </div>

        <textarea id="msgText" rows="6"
          style="width:100%;padding:12px;border:1px solid #CBD5E1;border-radius:8px;
          font-family:inherit;font-size:14px;box-sizing:border-box">${esc(text)}</textarea>

        <div id="msgStatus" style="margin:10px 0;font-size:12px;color:#475569">Fariinta app-ka waa la diraya...</div>

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" id="msgWa" ${phone ? "" : "disabled"}
            style="flex:1;min-width:120px;background:#16A34A;color:#fff;border:0;border-radius:8px;padding:11px;font-weight:700;cursor:pointer">
            WhatsApp</button>
          <button type="button" id="msgSms" ${phone ? "" : "disabled"}
            style="flex:1;min-width:120px;background:#0B4DA2;color:#fff;border:0;border-radius:8px;padding:11px;font-weight:700;cursor:pointer">
            SMS</button>
          <button type="button" id="msgCopy"
            style="flex:1;min-width:120px;background:#D4AF37;color:#111827;border:0;border-radius:8px;padding:11px;font-weight:700;cursor:pointer">
            Copy</button>
        </div>
      </div>`;

    document.body.appendChild(modal);

    const close = () => modal.remove();
    const current = () => modal.querySelector("#msgText").value;

    modal.querySelector("#msgClose").onclick = close;
    modal.addEventListener("click", e => { if (e.target === modal) close(); });

    modal.querySelector("#msgWa").onclick = () =>
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(current())}`, "_blank", "noopener");

    modal.querySelector("#msgSms").onclick = () => {
      window.location.href = `sms:+${phone}?body=${encodeURIComponent(current())}`;
    };

    modal.querySelector("#msgCopy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(current());
        msg("Fariinta waa la koobiyeeyay.");
      } catch {
        msg("Koobiyeynta way fashilantay.", "err");
      }
    };

    sendInAppNotice(st, inv, text).then(result => {
      const el = modal.querySelector("#msgStatus");
      if (el) el.textContent = result;
    });
  }

  // =====================================================
  // CREATE INVOICE
  // =====================================================

  async function saveInvoice(event) {
    event.preventDefault();

    const institution_id = $("invInst")?.value || "";
    const academic_year_id = $("invYear")?.value || "";
    const class_id = $("invClass")?.value || "";
    const student_id = $("invStudent")?.value || "";
    const description = $("invDescription")?.value.trim() || "";
    const amount = Number($("invAmount")?.value);
    const due_date = $("invDueDate")?.value || null;

    const st = student(student_id);

    if (
      !institutionAllowed(institution_id) ||
      !academic_year_id ||
      !class_id ||
      !st ||
      String(st.institution_id) !== String(institution_id) ||
      !description ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return msg(
        "Hubi machadka, sannad-dugsiyeedka, fasalka, ardayga, sharaxaadda iyo lacagta.",
        "err"
      );
    }

    if (!isStudentInSelectedClass("inv", student_id)) {
      return msg(
        "Ardayga kuma jiro fasalka iyo sannad-dugsiyeedka aad dooratay.",
        "err"
      );
    }

    const btn = $("saveInvoiceBtn");
    if (btn) btn.disabled = true;

    try {
      const { data, error } = await db
        .from("invoices")
        .insert({
          institution_id,
          student_id,
          description,
          amount,
          paid_amount: 0,
          due_date,
          status: "unpaid"
        })
        .select("id,invoice_number")
        .single();

      if (error) throw error;

      if ($("invoiceForm")) $("invoiceForm").reset();

      if (isInstitutionUser()) {
        setValue("invInst", S.profile.institution_id);
        setValue("payFormInst", S.profile.institution_id);
      }

      hideForms();

      try {
        await loadInvoices();
        render();
      } catch (refreshError) {
        console.error("Invoice saved but refresh failed:", refreshError);
        renderInvoices();
      }

      msg(
        "Invoice waa la sameeyay. Number: " +
        (data?.invoice_number || "Database assigned")
      );

      offerStudentMessage(st, {
        invoice_number: data?.invoice_number,
        description,
        amount,
        due_date
      });

    } catch (e) {
      console.error("SAVE INVOICE ERROR:", e);
      msg("Invoice lama kaydin: " + e.message, "err");

    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // =====================================================
  // CREATE PENDING PAYMENT
  // =====================================================

  async function savePayment(event) {
    event.preventDefault();

    const institution_id = $("payFormInst")?.value || "";
    const academic_year_id = $("payYear")?.value || "";
    const class_id = $("payClass")?.value || "";
    const student_id = $("payStudent")?.value || "";
    const invoice_id = $("payInvoice")?.value || null;
    const amount = Number($("payAmount")?.value);
    const currency = $("payCurrency")?.value || "USD";
    const payment_method = $("payMethod")?.value || "";
    const transaction_reference =
      $("payReference")?.value.trim() || null;
    const payer_phone = $("payerPhone")?.value.trim() || null;
    const provider = $("payProvider")?.value.trim() || null;
    const sender_account = $("senderAccount")?.value.trim() || null;
    const receiver_account = $("receiverAccount")?.value.trim() || null;
    const payment_date = $("payDate")?.value || null;
    const notes = $("payNotes")?.value.trim() || null;

    const st = student(student_id);
    const iv = invoice(invoice_id);

    if (
      !institutionAllowed(institution_id) ||
      !academic_year_id ||
      !class_id ||
      !st ||
      String(st.institution_id) !== String(institution_id) ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !payment_method
    ) {
      return msg(
        "Hubi machadka, sannad-dugsiyeedka, fasalka, ardayga, lacagta iyo payment method.",
        "err"
      );
    }

    if (!isStudentInSelectedClass("pay", student_id)) {
      return msg(
        "Ardayga kuma jiro fasalka iyo sannad-dugsiyeedka aad dooratay.",
        "err"
      );
    }

    if (
      invoice_id &&
      (
        !iv ||
        String(iv.student_id) !== String(student_id) ||
        String(iv.institution_id) !== String(institution_id) ||
        String(iv.status || "").toLowerCase() === "cancelled"
      )
    ) {
      return msg(
        "Invoice-ka waa inuu la mid yahay ardayga iyo machadka, mana noqon karo cancelled.",
        "err"
      );
    }

    if (invoice_id && currency !== "USD") {
      return msg(
        "Invoice-ka hadda USD ayuu ku salaysan yahay. SOS payment ku diiwaangeli adigoon invoice ku xirin.",
        "err"
      );
    }

    if (invoice_id && amount > balance(iv) + 0.001) {
      if (!confirm(
        "Lacagtu waxay ka badan tahay balance-ka invoice-ka. Ma sii wadaysaa?"
      )) return;
    }

    if (transaction_reference) {
      const duplicate = S.payments.some(p => {
        const existing = String(
          p.transaction_reference || p.provider_transaction_id || ""
        ).trim().toLowerCase();

        return (
          existing === transaction_reference.toLowerCase() &&
          String(p.status).toLowerCase() !== "failed"
        );
      });

      if (duplicate) {
        return msg(
          "Transaction reference-kan horay ayuu u diiwaangashan yahay.",
          "err"
        );
      }
    }

    const metadata = {
      source: "GAAWOW EMS Financial Management",
      provider,
      sender_account,
      receiver_account,
      payment_date,
      notes,
      manually_verified: false,
      recorded_by: S.user.id,
      recorded_by_name: S.profile.full_name || "Financial Administrator",
      recorded_at: new Date().toISOString()
    };

    const payload = {
      institution_id,
      student_id,
      invoice_id,
      amount,
      currency,
      payment_method,
      status: "pending",
      payer_phone,
      transaction_reference,
      paid_at: null,
      metadata
    };

    const btn = $("savePaymentBtn");
    if (btn) btn.disabled = true;

    try {
      const { data, error } = await db
        .from("payments")
        .insert(payload)
        .select("id,payment_reference,status")
        .single();

      if (error) throw error;

      if ($("paymentForm")) $("paymentForm").reset();

      if (isInstitutionUser()) {
        setValue("invInst", S.profile.institution_id);
        setValue("payFormInst", S.profile.institution_id);
      }

      setValue("payDate", new Date().toISOString().slice(0, 10));

      hideForms();

      try {
        await loadPayments();
        await loadInvoices();
        render();
      } catch (refreshError) {
        console.error("Payment saved but refresh failed:", refreshError);
      }

      setTab("payPanel");

      msg(
        "Payment waxaa loo kaydiyay PENDING. Reference: " +
        (data?.payment_reference || data?.id) +
        ". Ansixin ayaa loo baahan yahay."
      );

    } catch (e) {
      console.error("SAVE PAYMENT ERROR:", e);
      msg("Payment lama kaydin: " + e.message, "err");

    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // =====================================================
  // REVIEW PAYMENT
  // =====================================================

  function closeReview() {
    if ($("reviewModal")) {
      $("reviewModal").classList.remove("show");
    }

    S.editingPayment = null;
  }

  function openReview(id) {
    if (!canEditPayments()) return msg("Ma lihid oggolaanshaha Review.", "err");
    const p = payment(id);

    if (!p) return msg("Payment lama helin.", "err");

    if (!institutionAllowed(p.institution_id)) {
      return msg("Ma lihid oggolaanshaha payment-kan.", "err");
    }

    if (String(p.status).toLowerCase() !== "pending") {
      return msg("Kaliya payment pending ah ayaa la review-gareyn karaa.", "err");
    }

    const m = meta(p);
    S.editingPayment = id;

    if ($("reviewPaymentInfo")) {
      $("reviewPaymentInfo").innerHTML = `
        <b>Payment Reference:</b> ${esc(p.payment_reference || p.id)}<br>
        <b>Student:</b> ${esc(studentLabel(p.student_id))}<br>
        <b>Amount:</b> ${cash(p.amount, p.currency || "USD")}<br>
        <b>Method:</b> ${esc(p.payment_method || "—")}<br>
        <b>Provider:</b> ${esc(m.provider || "—")}<br>
        <b>Sender:</b> ${esc(m.sender_account || p.payer_phone || "—")}<br>
        <b>Receiver:</b> ${esc(m.receiver_account || "—")}<br>
        <b>Transaction:</b> ${esc(p.transaction_reference || "—")}<br>
        <b>Date:</b> ${esc(fmtDate(p.created_at))}
      `;
    }

    setValue("reviewStatus", "");
    setValue("reviewNote", "");

    if ($("reviewModal")) {
      $("reviewModal").classList.add("show");
    }
  }

  async function saveReview(event) {
    event.preventDefault();
    if (!canEditPayments()) return msg("Ma lihid oggolaanshaha Review.", "err");

    const p = payment(S.editingPayment);

    if (!p || !institutionAllowed(p.institution_id)) {
      return msg("Payment-kan lama helin ama ma lihid oggolaanshihiisa.", "err");
    }

    if (String(p.status).toLowerCase() !== "pending") {
      return msg("Payment-kan hadda pending ma aha. Refresh samee.", "err");
    }

    const status = $("reviewStatus")?.value || "";
    const review_note = $("reviewNote")?.value.trim() || "";

    if (!["successful", "failed", "cancelled"].includes(status)) {
      return msg("Dooro go'aan sax ah.", "err");
    }

    if (
      status === "successful" &&
      !confirm("Ma xaqiijisay in lacagta dhabta ah lagu helay account-ka GAAWOW Academy?")
    ) return;

    if (
      status !== "successful" &&
      !review_note &&
      !confirm("Review note lama gelin. Ma sii wadaysaa?")
    ) return;

    const btn = $("saveReviewBtn");
    if (btn) btn.disabled = true;

    try {
      const { data, error } = await db.functions.invoke("review-payment", {
        body: {
          payment_id: p.id,
          status,
          review_note
        }
      });

      if (error) throw error;

      if (!data || data.success !== true) {
        throw new Error(data?.message || "Payment review was not completed.");
      }

      if (status === "successful") {
        if (data.official_receipt_issued) {
          msg(
            "Payment waa la ansixiyay. Official Receipt: " +
            (data.payment?.receipt_number || "Issued")
          );
        } else {
          msg(
            "Payment waa la ansixiyay laakiin receipt number lama soo celin. Fadlan xaqiiji database-ka.",
            "err"
          );
        }
      } else {
        msg("Payment review waa la dhammeeyay: " + status);
      }

      closeReview();
      await reload();

    } catch (e) {
      console.error("PAYMENT REVIEW ERROR:", e);
      msg("Payment review failed: " + e.message, "err");

    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // =====================================================
  // RECEIPTS (preview + print)
  // =====================================================

  let receiptsLoading = null;

  function receiptsReady() {
    if (window.GaawowReceipt) return Promise.resolve(true);
    if (receiptsLoading) return receiptsLoading;

    receiptsLoading = new Promise(resolve => {
      const sc = document.createElement("script");
      sc.src = "receipts.js?v=" + Date.now();

      sc.onload = () => resolve(!!window.GaawowReceipt);

      sc.onerror = () => {
        receiptsLoading = null;
        msg(
          "receipts.js lama helin. Hubi inuu ku jiro isla galka financial.html.",
          "err"
        );
        resolve(false);
      };

      document.head.appendChild(sc);
    });

    return receiptsLoading;
  }

  async function printInvoice(id) {
    const i = invoice(id);
    if (!i) return msg("Invoice lama helin.", "err");
    if (!(await receiptsReady())) return;

    window.GaawowReceipt.invoice(invoiceDocData(i));
  }

  async function printReceipt(id) {
    const p = payment(id);
    if (!p) return msg("Payment lama helin.", "err");

    const successful = String(p.status).toLowerCase() === "successful";

    if (successful && !p.receipt_number) {
      return msg(
        "Payment waa successful laakiin receipt number ma laha. Marka hore database-ka xaqiiji.",
        "err"
      );
    }

    if (!(await receiptsReady())) return;

    window.GaawowReceipt.payment(paymentReceiptData(p));
  }

  // =====================================================
  // TABS
  // =====================================================

  function setTab(id) {
    const allowedTabs = ["invPanel", "payPanel", "sccPanel"];

    if (!allowedTabs.includes(id)) id = "invPanel";
    if (id === "sccPanel" && !canViewScc()) id = "invPanel";

    S.tab = id;

    allowedTabs.forEach(x => {
      if ($(x)) $(x).classList.toggle("active", x === id);
    });

    document.querySelectorAll("[data-tab]").forEach(b => {
      b.classList.toggle("active", b.dataset.tab === id);
    });

    if (id === "sccPanel") renderScc();
  }

  // =====================================================
  // EVENTS
  // =====================================================

  function events() {
    on("backDashboard", "click", () => {
      if (isFinanceManager()) return;

      location.href = isSuperAdmin()
        ? "dashboard.html"
        : "school-dashboard.html";
    });

    on("logout", "click", async () => {
      if (!confirm("Ma hubtaa inaad ka baxayso GAAWOW EMS?")) return;

      const { error } = await db.auth.signOut();

      if (error) {
        msg(error.message, "err");
        return;
      }

      location.href = "index.html";
    });

    on("newInvoiceBtn", "click", openInvoiceForm);
    on("newPaymentBtn", "click", openPaymentForm);

    on("closeInvoiceForm", "click", hideForms);
    on("cancelInvoiceBtn", "click", hideForms);
    on("closePaymentForm", "click", hideForms);
    on("cancelPaymentBtn", "click", hideForms);

    on("invoiceForm", "submit", saveInvoice);
    on("paymentForm", "submit", savePayment);
    on("reviewForm", "submit", saveReview);

    on("closeReviewModal", "click", closeReview);
    on("cancelReviewBtn", "click", closeReview);

    on("reviewModal", "click", e => {
      if (e.target === $("reviewModal")) closeReview();
    });

    document.querySelectorAll("[data-tab]").forEach(b => {
      b.onclick = () => setTab(b.dataset.tab);
    });

    on("invoiceSearch", "input", renderInvoices);
    on("paymentSearch", "input", renderPayments);
    on("paymentStatusFilter", "change", renderPayments);

    // Delegated download listener (receipts + invoices).
    // Works even after table rows are re-rendered.
    document.addEventListener("click", async event => {
      const target = event.target;

      if (!target || typeof target.closest !== "function") return;

      const receiptBtn = target.closest("[data-download-receipt]");
      const docBtn = target.closest("[data-doc-download]");
      const btn = receiptBtn || docBtn;

      if (!btn || btn.disabled) return;

      const format = receiptBtn
        ? btn.dataset.downloadReceipt
        : btn.dataset.docDownload;

      if (!["png", "pdf"].includes(format)) return;

      const originalText = btn.textContent;

      btn.disabled = true;
      btn.textContent = "Preparing...";

      try {
        if (receiptBtn) {
          if (!btn.dataset.paymentId) return;
          await downloadOfficialReceipt(btn.dataset.paymentId, format);
          msg(`Official Receipt ${format.toUpperCase()} waa la soo dejiyay.`);
        } else {
          if (!btn.dataset.docId) return;
          await downloadInvoiceDoc(btn.dataset.docId, format);
          msg(`Invoice ${format.toUpperCase()} waa la soo dejiyay.`);
        }

      } catch (error) {
        console.error("DOWNLOAD ERROR:", error);

        msg(
          "Download failed: " + (error.message || "Unknown error"),
          "err"
        );

      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });

    on("filterInst", "change", async () => {
      const btn = $("refreshInvoices");
      if (btn) btn.disabled = true;

      try {
        await loadInvoices();
        renderInvoices();
        renderStats();
        invoiceOptions();

        if (canViewScc()) {
          await loadSccRequests();
          renderScc();
        }
      } catch (e) {
        renderInvoices();
        msg("Invoice error: " + e.message, "err");
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    on("payInst", "change", async () => {
      try {
        await loadPayments();
        renderPayments();
        renderStats();
        updatePaymentSummary();
      } catch (e) {
        renderPayments();
        msg("Payment error: " + e.message, "err");
      }
    });

    // INVOICE CASCADE
    on("invInst", "change", () => {
      populateAcademicYearOptions("inv");
    });

    on("invYear", "change", () => {
      populateClasses("inv");
    });

    on("invClass", "change", () => {
      populateClassStudents("inv");
    });

    // PAYMENT CASCADE
    on("payFormInst", "change", () => {
      populateAcademicYearOptions("pay");
    });

    on("payYear", "change", () => {
      populateClasses("pay");
    });

    on("payClass", "change", () => {
      populateClassStudents("pay");
    });

    on("payStudent", "change", () => {
      invoiceOptions();
      updatePaymentSummary();
    });

    on("payInvoice", "change", updatePaymentSummary);

    on("refreshInvoices", "click", async () => {
      const btn = $("refreshInvoices");
      if (btn) btn.disabled = true;

      try {
        await loadInvoices();
        renderInvoices();
        renderStats();
        invoiceOptions();
        msg("Invoices waa la cusbooneysiiyay.");
      } catch (e) {
        renderInvoices();
        msg("Invoice refresh failed: " + e.message, "err");
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    on("refreshPayments", "click", async () => {
      const btn = $("refreshPayments");
      if (btn) btn.disabled = true;

      try {
        await loadPayments();
        renderPayments();
        renderStats();
        updatePaymentSummary();
        msg("Payments waa la cusbooneysiiyay.");
      } catch (e) {
        renderPayments();
        msg("Payment refresh failed: " + e.message, "err");
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    on("refreshScc", "click", async () => {
      const btn = $("refreshScc");

      if (!canViewScc()) {
        return msg("SCC access looma oggola role-kan.", "err");
      }

      if (btn) btn.disabled = true;

      try {
        await loadSccRequests();
        renderScc();
        msg("SCC requests waa la cusbooneysiiyay.");
      } catch (e) {
        renderScc();
        msg("SCC refresh failed: " + e.message, "err");
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  // =====================================================
  // INITIALIZATION
  // =====================================================

  async function init() {
    try {
      const authenticated = await auth();
      if (!authenticated) return;

      ensurePaymentEditModal();

      events();
      ensureSccRecordButton();

      if (isFinanceManager() && $("backDashboard")) {
        $("backDashboard").classList.add("hidden");
      }

      if (!canViewScc() && $("sccTab")) {
        $("sccTab").classList.add("hidden");
      }

      try {
        await loadInstitutions();
      } catch (e) {
        console.error("INSTITUTIONS ERROR:", e);
        msg("Institutions error: " + e.message, "err");
      }

      try {
        await loadStudents();
      } catch (e) {
        console.error("STUDENTS ERROR:", e);
        S.students = [];
        msg("Students error: " + e.message, "err");
      }

      try {
        await loadAcademicClassData();
      } catch (e) {
        console.error("ACADEMIC DATA ERROR:", e);
        S.academicYears = [];
        S.classes = [];
        S.enrollments = [];
        S.academicDataError = e.message || "Academic data could not load";
        msg("Academic Year / Class data error: " + e.message, "err");
      }

      try {
        await loadInvoices();
      } catch (e) {
        console.error("INVOICES ERROR:", e);
      }

      try {
        await loadPayments();
      } catch (e) {
        console.error("PAYMENTS ERROR:", e);
        S.payments = [];
        S.paymentError = e.message || "Unable to load payments";
      }

      if (canViewScc()) {
        try {
          await loadSccRequests();
        } catch (e) {
          console.error("SCC INITIAL LOAD ERROR:", e);
          S.sccRequests = [];
          S.sccSteps = [];
          S.sccError = e.message || "Unable to load SCC requests";
        }
      }

      render();

      const requested = sessionStorage.getItem("gaawowFinanceTab");
      const hash = location.hash.toLowerCase();

      let initialTab = "invPanel";

      if (hash.includes("scc") || requested === "sccPanel") {
        initialTab = "sccPanel";
      } else if (hash.includes("payment") || requested === "payPanel") {
        initialTab = "payPanel";
      }

      setTab(initialTab);
      sessionStorage.removeItem("gaawowFinanceTab");

      if (S.invoiceError) {
        msg("Invoice loading failed: " + S.invoiceError, "err");
      } else if (S.academicDataError) {
        msg(
          "Financial Management waa furmay, laakiin Academic Data lama helin: " +
          S.academicDataError,
          "err"
        );
      } else {
        msg("GAAWOW EMS Financial Management V2 is connected.");
      }

    } catch (e) {
      console.error("Financial Management initialization:", e);
      msg("Portal setup error: " + e.message, "err");
    }
  }

  init();
})();
