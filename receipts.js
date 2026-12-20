/* =========================================================
   GAAWOW EMS
   RECEIPT GENERATOR V1
   Payment receipt (rasiid) drawn on a canvas in the GAAWOW design.
   Allowed roles: super_admin, school_admin (and "admin").
   Reads existing tables only. Nothing is written to the database.

   invoices   : id, student_id, invoice_number, description, amount,
                paid_amount, currency, status, due_date ...
   payments   : OPTIONAL. If a "payments" table with invoice_id exists the
                payment lines are listed on the receipt, otherwise the
                receipt shows one summary line from invoices.paid_amount.
   ========================================================= */

const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
const SUPABASE_KEY = "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const ALLOWED_ROLES = ["super_admin", "school_admin", "admin"];

const CONTACT = {
  address: "Burhakaba, Bay, Somalia",
  phones: "+252 615 228 824 | +252 625 228 824",
  email: "info@gaawowacademy.com"
};

/* Tried in order. Same-folder file first, then the EMS logo on ibb.co.
   If neither loads, a drawn gold "G" seal is used instead. */
const LOGO_URLS = [
  "./gaawow-logo.png",
  "https://i.ibb.co/4ZCRpm30/gaawow-logo.png"
];

/* Page: 1000 x 1414 (A4 ratio), rendered at SCALE x for HD export. */
const W = 1000;
const H = 1414;
const SCALE = 2;
const PAGE_W_MM = 210;
const PAGE_H_MM = 297;

const NAVY = "#0A1A44";
const NAVY2 = "#0B3A8C";
const GOLD = "#D4AF37";
const GOLD_DARK = "#A67C00";
const CREAM = "#FFF9E8";
const INK = "#111827";
const GRAY = "#6B7280";

const SANS = '"Montserrat", Arial, Helvetica, sans-serif';
const SERIF = '"Cinzel", Georgia, "Times New Roman", serif';
const SCRIPT = '"Allura", "Great Vibes", "Snell Roundhand", cursive';

const STATUS_STAMPS = {
  PAID:      { color: "#15803D", text: "PAID" },
  PARTIAL:   { color: "#B45309", text: "PARTIAL" },
  UNPAID:    { color: "#B91C1C", text: "UNPAID" },
  CANCELLED: { color: "#6B7280", text: "CANCELLED" }
};

let currentUser = null;
let currentProfile = null;
let students = [];
let invoices = [];
let payments = [];
let logoImg = null;
let generated = false;

const $ = id => document.getElementById(id);

/* ---------------- small helpers ---------------- */

function showMessage(text, type = "info") {
  const el = $("message");
  if (!el) return;
  el.textContent = text;
  el.className = `message ${type}`;
}
function hideMessage() {
  const el = $("message");
  if (el) { el.textContent = ""; el.className = "message"; }
}
function setPreviewStatus(t) { const el = $("previewStatus"); if (el) el.textContent = t; }

function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function formatDate(value) {
  if (!value) return "—";
  const d = new Date(String(value).length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function money(n, currency) {
  const v = Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency || "USD"} ${v}`;
}
function safeFileName(v) {
  return String(v || "receipt").replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 100);
}
function role() { return String(currentProfile?.role || "").toLowerCase().trim(); }
function isSuperAdmin() { return role() === "super_admin"; }
function canUse() { return ALLOWED_ROLES.includes(role()); }
function valueOf(id, fb = "") { return $(id)?.value?.trim() || fb; }

function selectedStudent() { return students.find(s => s.id === $("studentSelect").value) || null; }
function selectedInvoice() { return invoices.find(i => String(i.id) === $("invoiceSelect").value) || null; }

/* ---------------- auth + data ---------------- */

async function loadAuth() {
  const { data, error } = await supabaseClient.auth.getUser();
  if (error) throw new Error(`Authentication error: ${error.message}`);
  if (!data?.user) { window.location.href = "index.html"; return false; }
  currentUser = data.user;
  return true;
}

async function loadProfile() {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id,full_name,role,institution_id,is_active")
    .eq("id", currentUser.id)
    .maybeSingle();
  if (error) throw new Error(`Profile database error: ${error.message}`);
  if (!data) throw new Error("Your EMS profile was not found.");
  if (data.is_active === false) throw new Error("Your EMS account is inactive.");
  currentProfile = data;
  if (!canUse()) throw new Error("Only Super Admin and Admin can open receipts.");
}

async function loadInstitutions() {
  const select = $("institutionSelect");
  select.innerHTML = `<option value="">Select institution</option>`;
  let q = supabaseClient.from("institutions").select("id,name").order("name", { ascending: true });
  if (!isSuperAdmin() && currentProfile?.institution_id) q = q.eq("id", currentProfile.institution_id);
  const { data, error } = await q;
  if (error) throw new Error(`Institutions database error: ${error.message}`);
  for (const it of data || []) {
    const o = document.createElement("option");
    o.value = it.id; o.textContent = it.name; select.appendChild(o);
  }
  if (currentProfile?.institution_id) select.value = currentProfile.institution_id;
  select.disabled = !isSuperAdmin();
}

async function loadStudents() {
  const select = $("studentSelect");
  select.innerHTML = `<option value="">Loading students...</option>`;
  let q = supabaseClient
    .from("students")
    .select("id,institution_id,student_id,full_name,phone,photo_url")
    .order("full_name", { ascending: true });
  const inst = $("institutionSelect").value || currentProfile?.institution_id;
  if (inst) q = q.eq("institution_id", inst);
  const { data, error } = await q;
  if (error) throw new Error(`Students database error: ${error.message}`);
  students = data || [];
  select.innerHTML = `<option value="">Select student</option>`;
  for (const s of students) {
    const o = document.createElement("option");
    o.value = s.id;
    o.textContent = `${s.full_name || "Unnamed"} — ${s.student_id || s.id}`;
    select.appendChild(o);
  }
}

async function loadInvoices(studentUuid) {
  const select = $("invoiceSelect");
  invoices = []; payments = [];
  select.innerHTML = `<option value="">Loading invoices...</option>`;
  if (!studentUuid) { select.innerHTML = `<option value="">Select invoice</option>`; return; }

  const { data, error } = await supabaseClient
    .from("invoices").select("*").eq("student_id", studentUuid)
    .order("due_date", { ascending: false });
  if (error) throw new Error(`Invoices database error: ${error.message}`);

  invoices = (data || []).filter(i => String(i.status) !== "cancelled");
  select.innerHTML =
    `<option value="">${invoices.length ? "Select invoice" : "No invoices found for this student"}</option>`;
  for (const i of invoices) {
    const o = document.createElement("option");
    o.value = i.id;
    o.textContent = `${i.invoice_number || "Invoice"} — ${money(i.amount, i.currency)} (${i.status || "—"})`;
    select.appendChild(o);
  }
}

/* Optional: payment history. Silently skipped if the table is missing. */
async function loadPayments(invoiceId) {
  payments = [];
  if (!invoiceId) return;
  try {
    const { data, error } = await supabaseClient
      .from("payments").select("*").eq("invoice_id", invoiceId);
    if (!error && Array.isArray(data)) payments = data;
  } catch (e) { /* no payments table: use invoice summary */ }
}

/* ---------------- numbers ---------------- */

function computeTotals(inv) {
  const total = Number(inv?.amount || 0);
  const paid = Number(inv?.paid_amount || 0);
  const balance = Math.max(total - paid, 0);
  let stamp = "UNPAID";
  if (String(inv?.status) === "cancelled") stamp = "CANCELLED";
  else if (total > 0 && balance <= 0) stamp = "PAID";
  else if (paid > 0) stamp = "PARTIAL";
  return { total, paid, balance, stamp, currency: inv?.currency || "USD" };
}

function receiptNumberFor(inv) {
  const base = String(inv?.invoice_number || String(inv?.id || "").slice(0, 8) || "0000")
    .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `RCT-${base}`.toUpperCase();
}

function paymentLines(inv, totals) {
  const lines = payments.map(p => ({
    date: p.paid_at || p.payment_date || p.paid_on || p.created_at || null,
    method: p.method || p.payment_method || "",
    ref: p.reference || p.reference_no || p.receipt_no || "",
    amount: Number(p.amount ?? p.paid_amount ?? 0)
  })).filter(l => l.amount > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  if (lines.length) return lines;
  if (totals.paid > 0) {
    return [{
      date: valueOf("receiptDate", todayISO()),
      method: valueOf("paymentMethod", "Cash"),
      ref: "",
      amount: totals.paid
    }];
  }
  return [];
}

/* ---------------- canvas helpers ---------------- */

function loadImage(url, crossOrigin = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image could not be loaded: ${url}`));
    img.src = url;
  });
}

async function loadLogo() {
  for (const url of LOGO_URLS) {
    try {
      const res = await fetch(url, { mode: "cors", credentials: "omit" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const obj = URL.createObjectURL(blob);
      const img = await loadImage(obj, false);
      logoImg = img;
      return;
    } catch (e) { /* try next */ }
  }
  logoImg = null;   // fallback seal is drawn
}

async function ensureFonts() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.all([
      document.fonts.load('800 40px "Montserrat"', "RECEIPT"),
      document.fonts.load('600 20px "Montserrat"', "Receipt"),
      document.fonts.load('800 40px "Cinzel"', "PAYMENT RECEIPT"),
      document.fonts.load('400 36px "Allura"', "Signature")
    ]);
    await document.fonts.ready;
  } catch (e) { console.warn("Font preload failed:", e); }
}

function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function fit(ctx, text, maxW, size, family, weight, min = 10) {
  let s = size;
  while (s > min) {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxW) return s;
    s -= 1;
  }
  return s;
}

function txt(ctx, text, x, y, o) {
  const { size, family = SANS, color = INK, weight = "400", align = "left",
          maxW = null, min = 10, spacing = 0, stroke = 0 } = o;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  const s = maxW ? fit(ctx, String(text), maxW, size, family, weight, min) : size;
  ctx.font = `${weight} ${s}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(String(text), x, y);
  if (stroke > 0) {
    ctx.save(); ctx.lineWidth = stroke; ctx.strokeStyle = color; ctx.lineJoin = "round";
    ctx.strokeText(String(text), x, y); ctx.restore();
  }
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
}

function goldGradient(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#9A7400");
  g.addColorStop(0.3, "#F4D668");
  g.addColorStop(0.55, "#C9A227");
  g.addColorStop(0.8, "#F7E08A");
  g.addColorStop(1, "#A67C00");
  return g;
}

function drawLogo(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (logoImg) {
    ctx.fillStyle = "#fff"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const s = Math.min((r * 2) / logoImg.naturalWidth, (r * 2) / logoImg.naturalHeight);
    const w = logoImg.naturalWidth * s, h = logoImg.naturalHeight * s;
    ctx.drawImage(logoImg, cx - w / 2, cy - h / 2, w, h);
  } else {
    ctx.fillStyle = "#fff"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    txt(ctx, "G", cx, cy + r * 0.38, { size: r * 1.25, family: SERIF, weight: "800", color: GOLD_DARK, align: "center" });
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 5; ctx.strokeStyle = goldGradient(ctx, cx - r, cy - r, cx + r, cy + r); ctx.stroke();
}

function drawDiamondRule(ctx, cx, y, half) {
  ctx.save();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - half, y); ctx.lineTo(cx - 14, y); ctx.moveTo(cx + 14, y); ctx.lineTo(cx + half, y); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath();
  ctx.moveTo(cx, y - 7); ctx.lineTo(cx + 7, y); ctx.lineTo(cx, y + 7); ctx.lineTo(cx - 7, y); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ---------------- drawing the receipt ---------------- */

function drawBackground(ctx) {
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);

  // soft watermark
  ctx.save(); ctx.globalAlpha = 0.06;
  drawLogo(ctx, W / 2, 740, 260);
  ctx.restore();

  // outer gold frame
  ctx.save();
  ctx.lineWidth = 4; ctx.strokeStyle = goldGradient(ctx, 0, 0, W, H);
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.lineWidth = 1.5; ctx.strokeStyle = GOLD;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.restore();
}

function drawHeader(ctx) {
  // navy band with curved bottom
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, NAVY); g.addColorStop(1, NAVY2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(16, 16); ctx.lineTo(W - 16, 16); ctx.lineTo(W - 16, 215);
  ctx.quadraticCurveTo(W / 2, 285, 16, 215); ctx.closePath(); ctx.fill();

  // gold swoosh along the curve
  ctx.save();
  ctx.lineWidth = 7; ctx.strokeStyle = goldGradient(ctx, 0, 200, W, 260);
  ctx.beginPath(); ctx.moveTo(16, 226); ctx.quadraticCurveTo(W / 2, 298, W - 16, 226); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = "#F7E08A";
  ctx.beginPath(); ctx.moveTo(16, 236); ctx.quadraticCurveTo(W / 2, 308, W - 16, 236); ctx.stroke();
  ctx.restore();

  drawLogo(ctx, 130, 118, 72);

  txt(ctx, "GAAWOW ACADEMY", 228, 112, { size: 52, family: SANS, weight: "800", color: "#ffffff", maxW: 690, spacing: 1 });
  txt(ctx, "Ilayska Aqoonta iyo Xirfadda", 230, 152, { size: 26, family: SANS, weight: "600", color: "#F4D668" });
  txt(ctx, "Burhakaba, Bay, Somalia", 230, 184, { size: 18, family: SANS, weight: "500", color: "#DCE6FF" });
}

function drawTitle(ctx) {
  txt(ctx, "PAYMENT RECEIPT", W / 2, 352, { size: 56, family: SERIF, weight: "800", color: NAVY, align: "center", spacing: 3 });
  txt(ctx, "RASIIDKA LACAG-BIXINTA", W / 2, 388, { size: 21, family: SANS, weight: "700", color: GOLD_DARK, align: "center", spacing: 5 });
  drawDiamondRule(ctx, W / 2, 414, 210);
}

function infoBox(ctx, x, y, w, h, label, value, valueOpts = {}) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = CREAM; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();
  txt(ctx, label, x + 22, y + 30, { size: 14, weight: "700", color: GRAY, spacing: 1.5 });
  txt(ctx, value || "—", x + 22, y + h - 20, {
    size: valueOpts.size || 26, weight: "800", color: valueOpts.color || NAVY, maxW: w - 44, min: 14
  });
}

function drawInfoBoxes(ctx, d) {
  infoBox(ctx, 60, 442, 430, 86, "RECEIPT NO", d.receiptNo);
  infoBox(ctx, 510, 442, 430, 86, "RECEIPT DATE", formatDate(d.receiptDate));
}

function drawStudent(ctx, d) {
  const x = 60, y = 552, w = 880, h = 190;
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = goldGradient(ctx, x, y, x + w, y + h); ctx.stroke();

  // left navy tab
  ctx.save(); rr(ctx, x, y, 16, h, 8); ctx.fillStyle = NAVY; ctx.fill(); ctx.restore();

  txt(ctx, "RECEIVED FROM", x + 44, y + 38, { size: 14, weight: "700", color: GRAY, spacing: 2 });
  txt(ctx, d.studentName, x + 44, y + 86, { size: 40, family: SERIF, weight: "800", color: NAVY, maxW: w - 90, min: 20 });

  const col2 = x + 470;
  const row = (lx, ly, label, value) => {
    txt(ctx, label, lx, ly, { size: 13, weight: "700", color: GRAY, spacing: 1.5 });
    txt(ctx, value || "—", lx, ly + 28, { size: 21, weight: "700", color: INK, maxW: 380, min: 12 });
  };
  row(x + 44, y + 122, "STUDENT ID", d.studentId);
  row(col2, y + 122, "INVOICE NO", d.invoiceNo);
}

function drawTable(ctx, d) {
  const x = 60, w = 880;
  let y = 774;

  // header
  rr(ctx, x, y, w, 48, 10);
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, NAVY); g.addColorStop(1, NAVY2);
  ctx.fillStyle = g; ctx.fill();

  const cols = { n: x + 22, desc: x + 70, method: x + 470, date: x + 610, amt: x + w - 22 };
  const head = { size: 14, weight: "800", color: "#ffffff", spacing: 1.5 };
  txt(ctx, "#", cols.n, y + 31, head);
  txt(ctx, "DESCRIPTION", cols.desc, y + 31, head);
  txt(ctx, "METHOD", cols.method, y + 31, head);
  txt(ctx, "DATE", cols.date, y + 31, head);
  txt(ctx, "AMOUNT", cols.amt, y + 31, { ...head, align: "right" });
  y += 48;

  const MAX_ROWS = 5;
  let lines = d.lines;
  let extra = 0;
  if (lines.length > MAX_ROWS) { extra = lines.length - (MAX_ROWS - 1); lines = lines.slice(-(MAX_ROWS - 1)); }
  if (!lines.length) lines = [{ empty: true }];

  lines.forEach((l, i) => {
    const rowH = 58;
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : CREAM;
    ctx.fillRect(x, y, w, rowH);
    ctx.strokeStyle = "rgba(212,175,55,.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y + rowH); ctx.lineTo(x + w, y + rowH); ctx.stroke();

    if (l.empty) {
      txt(ctx, "No payment recorded yet", x + 70, y + 36, { size: 18, weight: "600", color: GRAY });
    } else {
      txt(ctx, String(i + 1 + (extra ? extra : 0)), cols.n, y + 36, { size: 17, weight: "700", color: GRAY });
      txt(ctx, d.description, cols.desc, y + 28, { size: 18, weight: "700", color: INK, maxW: 380, min: 11 });
      if (l.ref) txt(ctx, `Ref: ${l.ref}`, cols.desc, y + 47, { size: 12, weight: "500", color: GRAY, maxW: 380 });
      txt(ctx, l.method || "—", cols.method, y + 36, { size: 17, weight: "600", color: INK, maxW: 125, min: 10 });
      txt(ctx, formatDate(l.date), cols.date, y + 36, { size: 17, weight: "600", color: INK });
      txt(ctx, money(l.amount, d.currency), cols.amt, y + 36, { size: 18, weight: "800", color: NAVY, align: "right", maxW: 190, min: 11 });
    }
    y += rowH;
  });

  if (extra) {
    txt(ctx, `+ ${extra} earlier payment(s) included in the total paid`, x + 70, y + 26, { size: 13, weight: "600", color: GRAY });
    y += 36;
  }
  return y;
}

function drawTotals(ctx, d, topY) {
  const bx = 560, bw = 380;
  let y = Math.max(topY + 26, 1050);

  const line = (label, value, bold, color) => {
    txt(ctx, label, bx + 18, y + 26, { size: 15, weight: "700", color: GRAY, spacing: 1.5 });
    txt(ctx, value, bx + bw - 18, y + 26, { size: bold ? 22 : 20, weight: bold ? "800" : "700", color: color || INK, align: "right", maxW: 220, min: 12 });
    y += 44;
  };

  rr(ctx, bx, y - 6, bw, 44 * 2 + 70, 14);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();

  line("TOTAL AMOUNT", money(d.totals.total, d.currency));
  line("TOTAL PAID", money(d.totals.paid, d.currency), false, "#15803D");

  // balance bar
  const by = y + 2;
  rr(ctx, bx + 8, by, bw - 16, 56, 10);
  ctx.fillStyle = goldGradient(ctx, bx, by, bx + bw, by + 56); ctx.fill();
  txt(ctx, "BALANCE DUE", bx + 26, by + 36, { size: 16, weight: "800", color: NAVY, spacing: 1.5 });
  txt(ctx, money(d.totals.balance, d.currency), bx + bw - 26, by + 37, { size: 24, weight: "800", color: NAVY, align: "right", maxW: 210, min: 12 });

  return by + 56;
}

function drawStamp(ctx, d, cx, cy) {
  const st = STATUS_STAMPS[d.totals.stamp] || STATUS_STAMPS.UNPAID;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.28);
  ctx.globalAlpha = 0.88;
  ctx.strokeStyle = st.color; ctx.fillStyle = st.color;
  ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 84, 0, Math.PI * 2); ctx.stroke();
  txt(ctx, st.text, 0, 14, { size: st.text.length > 6 ? 30 : 44, weight: "800", color: st.color, align: "center", spacing: 3, family: SANS });
  txt(ctx, "GAAWOW ACADEMY", 0, -42, { size: 13, weight: "800", color: st.color, align: "center", spacing: 2 });
  txt(ctx, formatDate(d.receiptDate), 0, 52, { size: 14, weight: "700", color: st.color, align: "center" });
  ctx.restore();
}

function drawNote(ctx, d, y) {
  if (!d.note) return;
  txt(ctx, "NOTE", 70, y + 22, { size: 13, weight: "800", color: GRAY, spacing: 2 });
  // simple wrap in the left column (max 3 lines)
  ctx.font = `600 17px ${SANS}`;
  const words = d.note.split(/\s+/); let line = "", ly = y + 50, n = 0;
  for (const wd of words) {
    const t = line ? `${line} ${wd}` : wd;
    if (ctx.measureText(t).width > 360 && line) {
      txt(ctx, line, 70, ly, { size: 17, weight: "600", color: INK }); ly += 24; line = wd; n++;
      if (n >= 2) break;
    } else line = t;
  }
  if (n < 3 && line) txt(ctx, line, 70, ly, { size: 17, weight: "600", color: INK });
}

function drawSignatures(ctx, d) {
  const y = 1236;
  ctx.strokeStyle = GOLD_DARK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(80, y); ctx.lineTo(340, y); ctx.moveTo(660, y); ctx.lineTo(920, y); ctx.stroke();

  txt(ctx, d.receivedBy, 210, y - 10, { size: 36, family: SCRIPT, color: NAVY, align: "center", maxW: 250, min: 18, stroke: 0.5 });
  txt(ctx, "RECEIVED BY", 210, y + 26, { size: 14, weight: "800", color: NAVY, align: "center", spacing: 2 });
  txt(ctx, "Gaawow Academy", 210, y + 46, { size: 14, weight: "500", color: GRAY, align: "center" });

  txt(ctx, "Authorized Signature", 790, y - 10, { size: 34, family: SCRIPT, color: "rgba(10,26,68,.0)", align: "center" });
  txt(ctx, "AUTHORIZED SIGNATURE", 790, y + 26, { size: 14, weight: "800", color: NAVY, align: "center", spacing: 2 });
  txt(ctx, "Founder & Director", 790, y + 46, { size: 14, weight: "500", color: GRAY, align: "center" });

  // thanks
  drawDiamondRule(ctx, W / 2, 1218, 100);
}

function drawFooter(ctx) {
  const y = 1318;
  ctx.fillStyle = NAVY;
  ctx.fillRect(16, y, W - 32, H - 16 - y);
  ctx.fillStyle = goldGradient(ctx, 0, y, W, y);
  ctx.fillRect(16, y, W - 32, 5);

  txt(ctx, "Thank you for your payment  •  Mahadsanid lacag-bixintaada", W / 2, y + 38, { size: 17, weight: "700", color: "#F4D668", align: "center" });
  txt(ctx, `${CONTACT.address}   |   ${CONTACT.phones}   |   ${CONTACT.email}`, W / 2, y + 68, { size: 14, weight: "500", color: "#ffffff", align: "center", maxW: W - 90, min: 10 });
}

async function renderReceipt() {
  const student = selectedStudent();
  const inv = selectedInvoice();
  if (!student) throw new Error("Please select a student.");
  if (!inv) throw new Error("Please select an invoice.");

  await loadPayments(inv.id);
  await ensureFonts();
  if (logoImg === null) await loadLogo();

  const totals = computeTotals(inv);
  const d = {
    receiptNo: receiptNumberFor(inv),
    receiptDate: valueOf("receiptDate", todayISO()),
    studentName: student.full_name || "Student Name",
    studentId: student.student_id || "",
    invoiceNo: inv.invoice_number || "",
    description: inv.description || "Tuition / Fees payment",
    currency: totals.currency,
    totals,
    lines: paymentLines(inv, totals),
    note: valueOf("receiptNote"),
    receivedBy: valueOf("receivedBy", currentProfile?.full_name || "")
  };
  $("receiptNo").value = d.receiptNo;

  const canvas = $("receiptCanvas");
  canvas.width = W * SCALE; canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";

  drawBackground(ctx);
  drawHeader(ctx);
  drawTitle(ctx);
  drawInfoBoxes(ctx, d);
  drawStudent(ctx, d);
  const tableEnd = drawTable(ctx, d);
  const totalsEnd = drawTotals(ctx, d, tableEnd);
  drawStamp(ctx, d, 250, Math.max(tableEnd + 26, 1050) + 78);
  drawNote(ctx, d, Math.max(tableEnd + 26, 1050) + 150 > 1190 ? 1150 : Math.max(tableEnd + 26, 1050) + 150);
  drawSignatures(ctx, d);
  drawFooter(ctx);

  generated = true;
  setPreviewStatus("Receipt preview generated successfully.");
  return true;
}

/* ---------------- download / print ---------------- */

function fileBase() {
  return `Receipt-${safeFileName($("receiptNo").value)}-${safeFileName(selectedStudent()?.full_name)}`;
}

function downloadPNG() {
  const link = document.createElement("a");
  link.download = `${fileBase()}.png`;
  link.href = $("receiptCanvas").toDataURL("image/png", 1.0);
  link.click();
}

function downloadPDF() {
  const image = $("receiptCanvas").toDataURL("image/png", 1.0);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [PAGE_W_MM, PAGE_H_MM], compress: true });
  pdf.addImage(image, "PNG", 0, 0, PAGE_W_MM, PAGE_H_MM, undefined, "FAST");
  pdf.save(`${fileBase()}.pdf`);
}

function printReceipt() {
  const image = $("receiptCanvas").toDataURL("image/png", 1.0);
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) { showMessage("Popup blocked. Please allow popups for printing.", "error"); return; }
  win.document.write(`<!doctype html><html><head><title>GAAWOW Receipt</title>
<style>@page{size:${PAGE_W_MM}mm ${PAGE_H_MM}mm;margin:0}html,body{margin:0;padding:0;background:#fff}
img{display:block;width:${PAGE_W_MM}mm;height:${PAGE_H_MM}mm}</style></head>
<body><img src="${image}" alt="GAAWOW Receipt">
<script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script></body></html>`);
  win.document.close();
}

/* ---------------- events + init ---------------- */

const ACTION_BUTTONS = ["generateBtn", "pngBtn", "pdfBtn", "printBtn"];
function setButtons(disabled) { for (const id of ACTION_BUTTONS) { const el = $(id); if (el) el.disabled = disabled; } }

async function regenerateSafe(okMessage) {
  try {
    hideMessage();
    setPreviewStatus("Generating HD receipt...");
    await renderReceipt();
    if (okMessage) showMessage(okMessage, "success");
  } catch (e) {
    console.error(e);
    showMessage(e.message || "Unable to generate receipt.", "error");
    setPreviewStatus("Receipt generation failed.");
  }
}

function setupEvents() {
  $("institutionSelect").addEventListener("change", async () => {
    try { await loadStudents(); await loadInvoices(""); } catch (e) { showMessage(e.message, "error"); }
    generated = false;
  });

  $("studentSelect").addEventListener("change", async () => {
    hideMessage(); generated = false;
    try { await loadInvoices($("studentSelect").value); } catch (e) { showMessage(e.message, "error"); }
  });

  $("invoiceSelect").addEventListener("change", async () => {
    generated = false;
    if (selectedInvoice()) await regenerateSafe("Receipt preview generated successfully.");
  });

  ["receiptDate", "paymentMethod", "receiptNote", "receivedBy"].forEach(id => {
    $(id)?.addEventListener("input", () => { generated = false; });
    $(id)?.addEventListener("change", () => { generated = false; });
  });

  $("generateBtn").addEventListener("click", () => regenerateSafe("Receipt preview generated successfully."));

  $("pngBtn").addEventListener("click", async () => {
    try {
      hideMessage();
      if (!generated) await renderReceipt();
      downloadPNG(); showMessage("HD PNG downloaded.", "success");
    } catch (e) { showMessage(e.message || "PNG download failed.", "error"); }
  });

  $("pdfBtn").addEventListener("click", async () => {
    try {
      hideMessage();
      if (!generated) await renderReceipt();
      downloadPDF(); showMessage("HD PDF downloaded.", "success");
    } catch (e) { console.error(e); showMessage(e.message || "PDF download failed.", "error"); }
  });

  $("printBtn").addEventListener("click", async () => {
    try { if (!generated) await renderReceipt(); printReceipt(); }
    catch (e) { showMessage(e.message || "Print failed.", "error"); }
  });

  $("backBtn").addEventListener("click", () => { window.location.href = "dashboard.html"; });
}

async function init() {
  try {
    showMessage("Loading Receipt Generator...", "info");
    if (!(await loadAuth())) return;
    await loadProfile();
    await loadInstitutions();
    await loadStudents();
    $("receiptDate").value = todayISO();
    $("receivedBy").value = currentProfile?.full_name || "";
    setupEvents();
    loadLogo();
    ensureFonts();
    hideMessage();
    setPreviewStatus("Ready. Select a student and an invoice to see the receipt.");
  } catch (e) {
    console.error("Receipt Generator initialization error:", e);
    showMessage(e.message || "Unable to initialize Receipt Generator.", "error");
    setPreviewStatus("Receipt generator failed to start.");
    setButtons(true);
  }
}

document.addEventListener("DOMContentLoaded", init);
