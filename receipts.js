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
let generated = false;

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

/* ---------------- BUILD RECEIPT MODEL ---------------- */

function buildModel() {
  const student = students.find(s => s.id === $("studentSelect").value);
  const invoice = invoices.find(i => i.id === $("invoiceSelect").value);
  if (!student) throw new Error("Please select a student.");
  if (!invoice) throw new Error("Please select an invoice.");

  const cur = invoice.currency || "USD";
  const total = Number(invoice.amount || 0);
  const paidTotal = Number(invoice.paid_amount || 0);
  const chosen = payments.find(p => p.id === $("paymentSelect").value);

  const received = chosen ? payAmount(chosen) : paidTotal;
  const date = chosen ? payDate(chosen) : (invoice.updated_at || todayISO());
  const method = valueOf("methodInput") || (chosen ? payMethod(chosen) : "") || "Cash";
  const reference = valueOf("referenceInput") || (chosen ? payRef(chosen) : "");
  let receiptNo = valueOf("receiptNo");
  if (!receiptNo) receiptNo = (chosen && payReceiptNo(chosen)) ||
    `RCPT-${new Date().getFullYear()}-${String(invoice.invoice_number || invoice.id).replace(/[^\w]/g, "").slice(-8).toUpperCase()}`;
  $("receiptNo").value = receiptNo;

  return {
    receiptNo, cur, total, received, paidTotal,
    balance: Math.max(0, total - paidTotal),
    date, method, reference,
    description: invoice.description || "Tuition / training fee",
    invoiceNo: invoice.invoice_number || "—",
    studentName: student.full_name || "—",
    studentId: student.student_id || "—",
    phone: student.phone || "",
    institution: institutionName,
    receivedBy: valueOf("receivedBy", currentProfile?.full_name || ""),
    note: valueOf("noteInput")
  };
}

/* ---------------- CANVAS HELPERS ---------------- */

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
}
function fit(ctx, text, maxW, size, family, weight, min = 12) {
  let s = size; while (s > min) { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) return s; s--; } return s;
}
function T(ctx, text, x, y, o) {
  const { size = 24, family = SANS, color = INK, weight = "500", align = "left", maxWidth = null, min = 12, ls = 0, stroke = 0 } = o || {};
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${ls}px`;
  const fs = maxWidth ? fit(ctx, String(text), maxWidth, size, family, weight, min) : size;
  ctx.font = `${weight} ${fs}px ${family}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic";
  ctx.fillText(String(text), x, y);
  if (stroke) { ctx.save(); ctx.lineWidth = stroke; ctx.strokeStyle = color; ctx.lineJoin = "round"; ctx.strokeText(String(text), x, y); ctx.restore(); }
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
}
function goldGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#9A7412"); g.addColorStop(.35, "#F2D472"); g.addColorStop(.6, "#D4AF37"); g.addColorStop(1, "#8A650E"); return g;
}
function wrapLines(ctx, text, maxW, font) {
  ctx.font = font; const words = String(text).split(/\s+/); const lines = []; let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width <= maxW) cur = t; else { if (cur) lines.push(cur); cur = w; } }
  if (cur) lines.push(cur); return lines;
}

function amountWords(n) {
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? "-" + a[x % 10] : "");
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : "");
  let v = Math.floor(Math.abs(n)); if (v === 0) return "Zero";
  const parts = []; const units = [[1e9, "Billion"], [1e6, "Million"], [1e3, "Thousand"], [1, ""]];
  for (const [u, name] of units) { const q = Math.floor(v / u); if (q) { parts.push(three(q) + (name ? " " + name : "")); v %= u; } }
  const cents = Math.round((Math.abs(n) - Math.floor(Math.abs(n))) * 100);
  return parts.join(" ") + (cents ? ` and ${cents}/100` : "");
}

/* ---------------- DRAW ---------------- */

function drawReceipt(ctx, m, logo) {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);

  /* soft paper tint + watermark */
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#FFFFFF"); bg.addColorStop(1, "#FFFCF2");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.06;
  if (logo) ctx.drawImage(logo, W / 2 - 330, 640, 660, 660);
  else { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(W / 2, 970, 300, 0, 7); ctx.fill(); }
  ctx.restore();

  /* header */
  const hg = ctx.createLinearGradient(0, 0, W, 0); hg.addColorStop(0, NAVY); hg.addColorStop(1, NAVY2);
  ctx.fillStyle = hg; ctx.fillRect(0, 0, W, 250);
  ctx.fillStyle = goldGrad(ctx, 0, 0, W, 0);
  ctx.beginPath(); ctx.moveTo(0, 250); ctx.lineTo(W, 250); ctx.lineTo(W, 262); ctx.lineTo(0, 262); ctx.fill();
  ctx.fillStyle = goldGrad(ctx, W - 420, 0, W, 250);
  ctx.beginPath(); ctx.moveTo(W - 240, 0); ctx.lineTo(W - 190, 0); ctx.lineTo(W - 380, 250); ctx.lineTo(W - 430, 250); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = .55; ctx.beginPath(); ctx.moveTo(W - 140, 0); ctx.lineTo(W - 115, 0); ctx.lineTo(W - 305, 250); ctx.lineTo(W - 330, 250); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;

  /* logo disc */
  ctx.save(); ctx.beginPath(); ctx.arc(150, 125, 82, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = goldGrad(ctx, 70, 40, 230, 210); ctx.stroke(); ctx.clip();
  if (logo) ctx.drawImage(logo, 82, 57, 136, 136);
  else T(ctx, "G", 150, 160, { size: 110, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
  ctx.restore();

  T(ctx, "GAAWOW ACADEMY", 270, 118, { size: 58, family: SERIF, color: "#fff", weight: "800", ls: 2, maxWidth: 600 });
  T(ctx, "Ilayska Aqoonta iyo Xirfadda", 272, 166, { size: 28, family: SANS, color: "#F2D472", weight: "600", maxWidth: 560 });
  T(ctx, m.institution, 272, 206, { size: 20, family: SANS, color: "#C9D4F2", weight: "500", maxWidth: 520 });

  /* title */
  T(ctx, "OFFICIAL RECEIPT", W / 2, 345, { size: 66, family: SERIF, color: NAVY, weight: "800", align: "center", ls: 3 });
  T(ctx, "RASIIDKA LACAG-BIXINTA", W / 2, 392, { size: 26, family: SERIF, color: GOLD_D, weight: "700", align: "center", ls: 5 });
  ctx.fillStyle = goldGrad(ctx, 300, 0, 940, 0); ctx.fillRect(W / 2 - 260, 410, 520, 3);
  ctx.save(); ctx.translate(W / 2, 411.5); ctx.rotate(Math.PI / 4); ctx.fillRect(-8, -8, 16, 16); ctx.restore();

  /* receipt no / date strip */
  rr(ctx, 70, 445, W - 140, 86, 14); ctx.fillStyle = "#F4F6FB"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
  T(ctx, "RECEIPT NO", 100, 481, { size: 17, color: MUTED, weight: "700", ls: 2 });
  T(ctx, m.receiptNo, 100, 515, { size: 30, color: NAVY, weight: "800", maxWidth: 520 });
  T(ctx, "DATE", W - 100, 481, { size: 17, color: MUTED, weight: "700", align: "right", ls: 2 });
  T(ctx, formatDate(m.date), W - 100, 515, { size: 30, color: NAVY, weight: "800", align: "right" });

  /* received from card */
  T(ctx, "RECEIVED FROM", 70, 590, { size: 19, color: GOLD_D, weight: "800", ls: 3 });
  rr(ctx, 70, 606, W - 140, 190, 16); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = goldGrad(ctx, 70, 606, W, 800); ctx.stroke();
  T(ctx, m.studentName, 105, 668, { size: 46, family: SCRIPT, color: NAVY, weight: "400", stroke: 1.2, maxWidth: 560, min: 28 });
  const rows = [["STUDENT ID", m.studentId], ["INVOICE NO", m.invoiceNo], ["PHONE", m.phone || "—"]];
  rows.forEach((r, i) => {
    const x = 105 + i * 345;
    T(ctx, r[0], x, 725, { size: 15, color: MUTED, weight: "700", ls: 2 });
    T(ctx, r[1], x, 762, { size: 25, color: INK, weight: "700", maxWidth: 320, min: 14 });
  });

  /* payment table */
  const ty = 840;
  rr(ctx, 70, ty, W - 140, 58, 12); ctx.fillStyle = hg; ctx.fill();
  T(ctx, "DESCRIPTION", 100, ty + 37, { size: 18, color: "#fff", weight: "700", ls: 2 });
  T(ctx, "PAYMENT METHOD", 700, ty + 37, { size: 18, color: "#fff", weight: "700", ls: 2 });
  T(ctx, "AMOUNT", W - 100, ty + 37, { size: 18, color: "#fff", weight: "700", ls: 2, align: "right" });
  const dl = wrapLines(ctx, m.description, 520, `600 25px ${SANS}`).slice(0, 2);
  dl.forEach((l, i) => T(ctx, l, 100, ty + 108 + i * 34, { size: 25, color: INK, weight: "600" }));
  T(ctx, m.method, 700, ty + 108, { size: 25, color: INK, weight: "600", maxWidth: 260 });
  if (m.reference) T(ctx, `Ref: ${m.reference}`, 700, ty + 142, { size: 19, color: MUTED, weight: "500", maxWidth: 300 });
  T(ctx, money(m.received, m.cur), W - 100, ty + 108, { size: 27, color: NAVY, weight: "800", align: "right" });
  ctx.fillStyle = LINE; ctx.fillRect(70, ty + 172, W - 140, 2);

  /* summary (right) + stamp (left) */
  const sy = ty + 205;
  const sum = [["Invoice Total", money(m.total, m.cur)], ["Total Paid to Date", money(m.paidTotal, m.cur)], ["Balance Due", money(m.balance, m.cur)]];
  sum.forEach((r, i) => {
    const y = sy + i * 50; T(ctx, r[0], 700, y + 30, { size: 22, color: MUTED, weight: "600" });
    T(ctx, r[1], W - 100, y + 30, { size: 24, color: i === 2 && m.balance > 0 ? "#B91C1C" : INK, weight: "800", align: "right" });
    ctx.fillStyle = "#EEE6C6"; ctx.fillRect(700, y + 44, W - 800, 1.5);
  });

  /* amount received banner */
  const by = sy + 175;
  rr(ctx, 70, by, W - 140, 120, 18); ctx.fillStyle = goldGrad(ctx, 70, by, W, by + 120); ctx.fill();
  T(ctx, "AMOUNT RECEIVED", 110, by + 48, { size: 22, color: NAVY, weight: "800", ls: 3 });
  T(ctx, m.cur === "USD" ? "US Dollars" : m.cur, 110, by + 86, { size: 20, color: "#4B3A06", weight: "600" });
  T(ctx, money(m.received, m.cur), W - 110, by + 82, { size: 62, family: SERIF, color: NAVY, weight: "800", align: "right", maxWidth: 640, min: 30 });
  T(ctx, `${amountWords(m.received)} ${m.cur === "USD" ? "dollars" : m.cur} only`, 70, by + 152, { size: 21, color: MUTED, weight: "600", maxWidth: W - 140 });

  /* status stamp */
  const full = m.balance <= 0;
  const stCol = full ? "#166534" : "#B45309", stTxt = full ? "PAID IN FULL" : "PARTIAL PAYMENT";
  ctx.save(); ctx.translate(250, sy + 70); ctx.rotate(-0.22);
  ctx.lineWidth = 7; ctx.strokeStyle = stCol; ctx.fillStyle = stCol; ctx.globalAlpha = .88;
  rr(ctx, -165, -52, 330, 104, 14); ctx.stroke(); ctx.lineWidth = 2.5; rr(ctx, -156, -43, 312, 86, 10); ctx.stroke();
  T(ctx, stTxt, 0, 12, { size: 40, family: SERIF, color: stCol, weight: "800", align: "center", ls: 2, maxWidth: 290, min: 20 });
  ctx.restore();

  /* note */
  if (m.note) {
    const nl = wrapLines(ctx, m.note, W - 180, `500 20px ${SANS}`).slice(0, 2);
    T(ctx, "NOTE", 70, by + 190, { size: 15, color: GOLD_D, weight: "800", ls: 3 });
    nl.forEach((l, i) => T(ctx, l, 70, by + 216 + i * 26, { size: 20, color: INK, weight: "500" }));
  }

  /* signatures */
  const gy = 1512;
  ctx.fillStyle = goldGrad(ctx, 0, 0, W, 0);
  ctx.fillRect(110, gy, 360, 3); ctx.fillRect(W - 470, gy, 360, 3);
  if (m.receivedBy) T(ctx, m.receivedBy, 290, gy - 14, { size: 42, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: .8, maxWidth: 340, min: 22 });
  T(ctx, "RECEIVED BY", 290, gy + 36, { size: 19, color: NAVY, weight: "800", align: "center", ls: 2 });
  T(ctx, "Gaawow Academy", 290, gy + 62, { size: 18, color: MUTED, weight: "500", align: "center" });
  T(ctx, "PAYER SIGNATURE", W - 290, gy + 36, { size: 19, color: NAVY, weight: "800", align: "center", ls: 2 });
  T(ctx, m.studentName, W - 290, gy + 62, { size: 18, color: MUTED, weight: "500", align: "center", maxWidth: 340, min: 11 });

  /* gold seal (centre) */
  ctx.save(); ctx.translate(W / 2, gy - 20); ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7);
  ctx.fillStyle = goldGrad(ctx, -70, -70, 70, 70); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke(); ctx.clip();
  if (logo) ctx.drawImage(logo, -48, -48, 96, 96); else T(ctx, "G", 0, 24, { size: 76, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
  ctx.restore();

  /* footer */
  T(ctx, "This is a computer-generated receipt and is valid without a physical stamp.", W / 2, 1636, { size: 17, color: MUTED, weight: "500", align: "center" });
  ctx.fillStyle = hg; ctx.fillRect(0, 1650, W, 104);
  ctx.fillStyle = goldGrad(ctx, 0, 0, W, 0); ctx.fillRect(0, 1650, W, 5);
  T(ctx, `📍 ${CONTACT.address}`, 70, 1715, { size: 20, color: "#fff", weight: "500", maxWidth: 330 });
  T(ctx, `📞 ${CONTACT.phones.join(" | ")}`, W / 2, 1715, { size: 20, color: "#fff", weight: "500", align: "center", maxWidth: 440 });
  T(ctx, `✉ ${CONTACT.email}`, W - 70, 1715, { size: 20, color: "#fff", weight: "500", align: "right", maxWidth: 330 });
  /* outer frame */
  ctx.lineWidth = 4; ctx.strokeStyle = goldGrad(ctx, 0, 0, W, H); ctx.strokeRect(10, 10, W - 20, H - 20);
}

/* ---------------- LOGO + FONTS ---------------- */

function loadImage(url, cors = false) {
  return new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("img")); i.src = url; });
}
async function loadLogo() {
  try {
    const r = await fetch(LOGO_URL, { mode: "cors", credentials: "omit" }); if (!r.ok) throw 0;
    const u = URL.createObjectURL(await r.blob()); const img = await loadImage(u); setTimeout(() => URL.revokeObjectURL(u), 10000); return img;
  } catch (e) { try { return await loadImage(LOGO_URL, true); } catch (e2) { return null; } }
}
async function ensureFonts() {
  if (!document.fonts?.load) return;
  try {
    await Promise.all([
      document.fonts.load('800 40px "Cinzel"', "RECEIPT"), document.fonts.load('700 40px "Cinzel"', "RASIID"),
      document.fonts.load('400 40px "Great Vibes"', "Name"),
      document.fonts.load('500 20px "Montserrat"', "Text"), document.fonts.load('700 20px "Montserrat"', "Text"), document.fonts.load('800 20px "Montserrat"', "Text")
    ]); await document.fonts.ready;
  } catch (e) { console.warn("Font preload failed", e); }
}

async function renderReceipt() {
  const m = buildModel();
  await ensureFonts();
  if (!logoImg) logoImg = await loadLogo();
  const canvas = $("receiptCanvas"); canvas.width = W * SCALE; canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  drawReceipt(ctx, m, logoImg);
  generated = true; setStatus("Receipt preview generated successfully.");
  return m;
}

/* ---------------- DOWNLOAD ---------------- */

function fileBase() { return `Receipt-${safeName($("receiptNo").value)}-${safeName(students.find(s => s.id === $("studentSelect").value)?.full_name)}`; }
function downloadPNG() { const a = document.createElement("a"); a.download = `${fileBase()}.png`; a.href = $("receiptCanvas").toDataURL("image/png", 1.0); a.click(); }
async function downloadPDF() {
  if (!generated) await renderReceipt();
  const { jsPDF } = window.jspdf; const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [PAGE_W_MM, PAGE_H_MM], compress: true });
  pdf.addImage($("receiptCanvas").toDataURL("image/png", 1.0), "PNG", 0, 0, PAGE_W_MM, PAGE_H_MM, undefined, "FAST"); pdf.save(`${fileBase()}.pdf`);
}
function printReceipt() {
  if (!generated) { showMessage("Generate the receipt first.", "error"); return; }
  const img = $("receiptCanvas").toDataURL("image/png", 1.0);
  const win = window.open("", "_blank", "noopener,noreferrer"); if (!win) { showMessage("Popup blocked. Please allow popups for printing.", "error"); return; }
  win.document.write(`<!doctype html><html><head><title>GAAWOW Receipt</title><style>@page{size:${PAGE_W_MM}mm ${PAGE_H_MM}mm;margin:0}html,body{margin:0;background:#fff}img{display:block;width:${PAGE_W_MM}mm;height:${PAGE_H_MM}mm}</style></head><body><img src="${img}"><script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>`);
  win.document.close();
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
  $("pngBtn").addEventListener("click", () => guard(async () => { if (!generated) await renderReceipt(); downloadPNG(); }, "HD PNG downloaded."));
  $("pdfBtn").addEventListener("click", () => guard(async () => { await downloadPDF(); }, "HD PDF downloaded."));
  $("printBtn").addEventListener("click", printReceipt);
  $("backBtn").addEventListener("click", () => { window.location.href = "dashboard.html"; });
}

async function init() {
  try {
    showMessage("Loading Receipt Generator...", "info");
    if (!(await loadAuth())) return;
    await loadProfile(); await loadInstitutionName(); await loadStudents();
    $("receivedBy").value = currentProfile?.full_name || "";
    setupEvents(); ensureFonts(); loadLogo().then(i => { logoImg = i; });
    hideMessage(); setStatus("Ready. Select a student and invoice, then Generate Preview.");
  } catch (e) {
    console.error(e); showMessage(e.message || "Unable to initialize Receipt Generator.", "error"); setStatus("Generator initialization failed.");
    ["generateBtn", "pngBtn", "pdfBtn", "printBtn"].forEach(id => { if ($(id)) $(id).disabled = true; });
  }
}
document.addEventListener("DOMContentLoaded", init);
