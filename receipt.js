/* =========================================================
   GAAWOW EMS — RECEIPT GENERATOR V1
   Official receipt (Rasiid) drawn on a canvas, HD PNG / PDF / Print.
   Allowed roles: super_admin, school_admin.
   Reads: profiles, institutions, students, courses, invoices and
   (optionally) payments. Nothing is written to the database.
   ========================================================= */

const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
const SUPABASE_KEY = "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const LOGO_URL = "https://i.ibb.co/4ZCRpm30/gaawow-logo.png";
const CONTACT = {
  address: "Burhakaba, Bay, Somalia",
  phones: ["+252 615 228 824", "+252 625 228 824"],
  email: "info@gaawowacademy.com"
};

/* Page: A4 portrait ratio, drawn at SCALE x for HD export */
const W = 1240, H = 1754, SCALE = 2;
const PAGE_W_MM = 210, PAGE_H_MM = 297;

const NAVY = "#0A1A44", NAVY2 = "#0B3A8C", GOLD = "#D4AF37", GOLD_D = "#A8821A";
const INK = "#111827", MUTED = "#5B6475", LINE = "#E5D9AE";
const SANS = '"Montserrat", Arial, Helvetica, sans-serif';
const SERIF = '"Cinzel", Georgia, "Times New Roman", serif';
const SCRIPT = '"Great Vibes", "Snell Roundhand", cursive';

let currentUser = null, currentProfile = null;
let students = [], invoices = [], payments = [];
let institutionName = "Gaawow Academy";
let logoImg = null;
let generated = false, lastData = null;

const $ = id => document.getElementById(id);
const role = () => String(currentProfile?.role || "").toLowerCase().trim();
const canUse = () => ["super_admin", "school_admin"].includes(role());
const isSuperAdmin = () => role() === "super_admin";

function showMessage(t, type = "info") { const e = $("message"); if (e) { e.textContent = t; e.className = `message ${type}`; } }
function hideMessage() { const e = $("message"); if (e) { e.textContent = ""; e.className = "message"; } }
function setStatus(t) { const e = $("previewStatus"); if (e) e.textContent = t; }
function todayISO() { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
function formatDate(v) {
  if (!v) return "—";
  const d = new Date(String(v).length <= 10 ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function money(n, cur) { return `${cur || "USD"} ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
function safeName(v) { return String(v || "receipt").replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80); }
function valueOf(id, fb = "") { return $(id)?.value?.trim() || fb; }

/* ---------------- AUTH / DATA ---------------- */

async function loadAuth() {
  const { data, error } = await supabaseClient.auth.getUser();
  if (error) throw new Error(`Authentication error: ${error.message}`);
  if (!data?.user) { window.location.href = "index.html"; return false; }
  currentUser = data.user; return true;
}

async function loadProfile() {
  const { data, error } = await supabaseClient.from("profiles")
    .select("id,full_name,role,institution_id,is_active").eq("id", currentUser.id).maybeSingle();
  if (error) throw new Error(`Profile database error: ${error.message}`);
  if (!data) throw new Error("Your EMS profile was not found.");
  if (data.is_active === false) throw new Error("Your EMS account is inactive.");
  currentProfile = data;
  if (!canUse()) throw new Error("Only Super Admin and Admin can create receipts.");
}

async function loadInstitutionName() {
  const id = currentProfile?.institution_id; if (!id) return;
  const { data } = await supabaseClient.from("institutions").select("name").eq("id", id).maybeSingle();
  if (data?.name) institutionName = data.name;
}

async function loadStudents() {
  let q = supabaseClient.from("students")
    .select("id,institution_id,student_id,full_name,phone,photo_url").order("full_name", { ascending: true });
  if (!isSuperAdmin() && currentProfile?.institution_id) q = q.eq("institution_id", currentProfile.institution_id);
  const { data, error } = await q;
  if (error) throw new Error(`Students database error: ${error.message}`);
  students = data || [];
  const sel = $("studentSelect"); sel.innerHTML = `<option value="">Select student</option>`;
  for (const s of students) {
    const o = document.createElement("option"); o.value = s.id;
    o.textContent = `${s.full_name || "Unnamed"} — ${s.student_id || s.id}`; sel.appendChild(o);
  }
}

async function loadInvoices(studentUuid) {
  const sel = $("invoiceSelect"); invoices = [];
  sel.innerHTML = `<option value="">Loading invoices...</option>`;
  const { data, error } = await supabaseClient.from("invoices").select("*")
    .eq("student_id", studentUuid).order("created_at", { ascending: false });
  if (error) { sel.innerHTML = `<option value="">Invoices failed</option>`; throw new Error(`Invoices database error: ${error.message}`); }
  invoices = (data || []).filter(i => String(i.status) !== "cancelled");
  sel.innerHTML = `<option value="">${invoices.length ? "Select invoice" : "No invoices found"}</option>`;
  for (const i of invoices) {
    const o = document.createElement("option"); o.value = i.id;
    o.textContent = `${i.invoice_number || "Invoice"} — ${money(i.amount, i.currency)}`; sel.appendChild(o);
  }
}

/* Payments table is optional. Column names are read defensively. */
async function loadPayments(invoiceUuid) {
  const sel = $("paymentSelect"); payments = [];
  sel.innerHTML = `<option value="all">Whole invoice (all payments)</option>`;
  try {
    const { data, error } = await supabaseClient.from("payments").select("*").eq("invoice_id", invoiceUuid);
    if (error) throw error;
    payments = (data || []).sort((a, b) => String(payDate(a)).localeCompare(String(payDate(b))));
    payments.forEach((p, idx) => {
      const o = document.createElement("option"); o.value = p.id;
      o.textContent = `#${idx + 1} — ${formatDate(payDate(p))} — ${money(payAmount(p), p.currency)}`; sel.appendChild(o);
    });
  } catch (e) { console.warn("Payments table not available, using invoice totals:", e?.message || e); }
}

const payDate = p => p.payment_date || p.paid_at || p.paid_on || p.date || p.created_at || "";
const payAmount = p => Number(p.amount ?? p.amount_paid ?? p.paid_amount ?? 0);
const payMethod = p => p.method || p.payment_method || p.payment_mode || "";
const payRef = p => p.reference || p.reference_no || p.reference_number || p.transaction_id || p.txn_id || "";
const payReceiptNo = p => p.receipt_no || p.receipt_number || "";

/* ---------------- BUILD RECEIPT DATA (for receipts.js) ---------------- */

function buildData() {
  const student = students.find(s => s.id === $("studentSelect").value);
  const invoice = invoices.find(i => i.id === $("invoiceSelect").value);
  if (!student) throw new Error("Please select a student.");
  if (!invoice) throw new Error("Please select an invoice.");

  const chosen = payments.find(p => p.id === $("paymentSelect").value);
  const cur = invoice.currency || "USD";
  const received = chosen ? payAmount(chosen) : Number(invoice.paid_amount || 0);
  const date = chosen ? payDate(chosen) : (invoice.updated_at || todayISO());

  let receiptNo = valueOf("receiptNo");
  if (!receiptNo) receiptNo = (chosen && payReceiptNo(chosen)) ||
    `RCPT-${new Date().getFullYear()}-${String(invoice.invoice_number || invoice.id).replace(/[^\w]/g, "").slice(-8).toUpperCase()}`;
  $("receiptNo").value = receiptNo;

  return {
    receipt_number: receiptNo,
    payment_reference: receiptNo,
    student_name: student.full_name || "—",
    student_id_number: student.student_id || "",
    institution_name: institutionName,
    payer_phone: student.phone || "",
    payment_method: valueOf("methodInput") || (chosen ? payMethod(chosen) : "") || "Cash",
    transaction_reference: valueOf("referenceInput") || (chosen ? payRef(chosen) : "") || ("REF-" + receiptNo.replace(/[^A-Za-z0-9]/g, "").slice(-10).toUpperCase()),
    payment_date: date,
    invoice_number: invoice.invoice_number || "—",
    invoice_amount: Number(invoice.amount || 0),
    invoice_paid: Number(invoice.paid_amount || 0),
    currency: cur,
    amount: received,
    description: invoice.description || "Tuition / training fee",
    history: payments
      .filter(x => x.status === undefined || x.status === null || String(x.status).toLowerCase() === "successful" || (chosen && x.id === chosen.id))
      .map(x => ({
        date: payDate(x), method: payMethod(x), reference: payRef(x),
        receipt_no: payReceiptNo(x), amount: payAmount(x),
        current: !!chosen && x.id === chosen.id
      })),
    notes: valueOf("noteInput"),
    status: "successful",
    director_name: valueOf("receivedBy", "Dr. Osmaan Mohamed Ibraahin"),
    finance_manager_name: currentProfile?.full_name || "",
    payer_name: student.full_name || ""
  };
}

/* ---------------- RENDER (landscape, same design as the certificate) ---------------- */

async function renderReceipt() {
  if (!window.GaawowReceipt) throw new Error("receipts.js lama soo shubin. Hubi inuu ku jiro isla galka receipt.html.");
  const data = buildData();
  const src = await GaawowReceipt.render("payment", data);
  const canvas = $("receiptCanvas");
  canvas.width = src.width; canvas.height = src.height;
  canvas.getContext("2d").drawImage(src, 0, 0);
  lastData = data; generated = true;
  setStatus("Receipt preview generated successfully.");
  return data;
}

/* ---------------- DOWNLOAD / PRINT ---------------- */

async function downloadAs(fmt) {
  if (!generated) await renderReceipt();
  await GaawowReceipt.download("payment", lastData, fmt);
}
async function printReceipt() {
  if (!generated) await renderReceipt();
  await GaawowReceipt.print("payment", lastData);
}

/* ---------------- EVENTS / INIT ---------------- */

function markDirty() { generated = false; }
async function guard(fn, okMsg) {
  try { hideMessage(); setStatus("Working..."); await fn(); if (okMsg) showMessage(okMsg, "success"); }
  catch (e) { console.error(e); showMessage(e.message || "Something went wrong.", "error"); setStatus("Failed."); }
}

function setupEvents() {
  $("studentSelect").addEventListener("change", () => guard(async () => {
    markDirty(); $("paymentSelect").innerHTML = `<option value="all">Whole invoice (all payments)</option>`;
    const id = $("studentSelect").value; if (!id) { $("invoiceSelect").innerHTML = `<option value="">Select invoice</option>`; return; }
    await loadInvoices(id);
  }));
  $("invoiceSelect").addEventListener("change", () => guard(async () => {
    markDirty(); $("receiptNo").value = ""; const id = $("invoiceSelect").value; if (id) await loadPayments(id);
  }));
  ["paymentSelect", "methodInput", "referenceInput", "receivedBy", "noteInput", "receiptNo"].forEach(id => {
    $(id)?.addEventListener("input", markDirty); $(id)?.addEventListener("change", markDirty);
  });
  $("generateBtn").addEventListener("click", () => guard(async () => { await renderReceipt(); }, "Receipt preview generated successfully."));
  $("pngBtn").addEventListener("click", () => guard(async () => { await downloadAs("png"); }, "HD PNG downloaded."));
  $("pdfBtn").addEventListener("click", () => guard(async () => { await downloadAs("pdf"); }, "HD PDF downloaded."));
  $("printBtn").addEventListener("click", () => guard(async () => { await printReceipt(); }));
  $("backBtn").addEventListener("click", () => { window.location.href = isSuperAdmin() ? "dashboard.html" : "school-dashboard.html"; });
}

async function init() {
  try {
    showMessage("Loading Receipt Generator...", "info");
    if (!(await loadAuth())) return;
    await loadProfile(); await loadInstitutionName(); await loadStudents();
    $("receivedBy").value = "Dr. Osmaan Mohamed Ibraahin";
    setupEvents(); 
    hideMessage(); setStatus("Ready. Select a student and invoice, then Generate Preview.");
  } catch (e) {
    console.error(e); showMessage(e.message || "Unable to initialize Receipt Generator.", "error"); setStatus("Generator initialization failed.");
    ["generateBtn", "pngBtn", "pdfBtn", "printBtn"].forEach(id => { if ($(id)) $(id).disabled = true; });
  }
}
document.addEventListener("DOMContentLoaded", init);
