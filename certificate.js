/* =========================================================
   GAAWOW EMS
   CERTIFICATE GENERATOR V10
   CLEAN-TEMPLATE / DATABASE-SAFE
   + Template dropdown (V10 default, V9 still available)
   + Editable design colours (name / course colour, info text colour)
   + Financial clearance gate (gaawow_student_financially_cleared)

   Uses existing certificates schema only. No schema changes.
   Supabase connection, auth, save and regenerate logic are unchanged.
   ========================================================= */

const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
const SUPABASE_KEY = "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

/* Optional: full public site address used inside the QR code, e.g.
   "https://gaawowacademy.com/". Leave "" to use the folder this page is in. */
const VERIFY_BASE_URL = "";

/* Footer + signature defaults (director / academic head can also be typed
   in the form fields directorName / academicHeadName).
   NOTE: the V10 template already has the footer printed on it. */
const CONTACT = {
  address: "Burhakaba, Bay, Somalia",
  phones: ["+252 615 228 824", "+252 625 228 824"]
};
const DEFAULT_DIRECTOR = "Abdirahman H. Mohamed";
const DEFAULT_ACADEMIC_HEAD = "Hodan Yusuf";

/* Supabase storage buckets tried when photo_url is only a file path. */
const PHOTO_BUCKETS = ["student-photos", "student_photos", "students", "photos", "avatars", "profile-photos", "uploads"];

/* Layout coordinates are in the 1536x1024 template space.
   The canvas is rendered at SCALE x for a sharper HD export. */
const W = 1536;
const H = 1024;
const SCALE = 2;

const DEFAULT_NAVY = "#0A1A44";
const DEFAULT_INK = "#111827";
const SANS = "Arial, Helvetica, sans-serif";
const SCRIPT = '"Great Vibes", "Snell Roundhand", cursive';          // student name
const SIGNATURE = '"Allura", "Great Vibes", "Snell Roundhand", cursive'; // signatures
const SERIF = '"Cinzel", Georgia, "Times New Roman", serif';             // course title
const INFO = '"Montserrat", Arial, Helvetica, sans-serif';               // info column + status

/* Layout of the official V9 template (unchanged). */
const LAYOUT_V9 = {
  // left information column (baseline y)
  fieldX: 120,
  fieldSize: 18,
  fieldMaxWidth: 255,
  studentIdY: 488,
  certificateIdY: 558,
  courseY: 627,
  dateStartedY: 692,
  dateCompletedY: 755,
  dateIssuedY: 818,

  // status pill
  pill: { x: 120, y: 866, w: 145, h: 31, r: 4 },

  // centre block
  centerX: 812,
  nameY: 550,
  nameSize: 78,
  nameMaxWidth: 610,
  courseMainY: 691,
  courseMainSize: 40,
  courseMainMaxWidth: 425,

  // student photo (circle inside the gold ring, cut by the ribbon)
  photo: { cx: 211, cy: 299, r: 109, cutY: 386, x: 102, y: 190, w: 218, h: 196 },

  // QR (inside the gold frame, above the VERIFY CERTIFICATE button)
  qr: { x: 1284, y: 424, size: 158 },

  // signatures (names sit on the gold line, labels stay in the template)
  directorX: 528,
  academicHeadX: 1080,
  signatureY: 858,
  signatureSize: 32,
  directorMaxWidth: 240,
  academicHeadMaxWidth: 190,

  // footer (white text on the navy bar)
  footerSize: 15,
  addressX: 149,
  addressY: 997,
  addressMaxWidth: 190,
  phoneX: 437,
  phoneY1: 987,
  phoneY2: 1005,
  phoneMaxWidth: 185,

  drawFooter: true,
  drawSignatures: true
};

/* Layout of the V10 template (certificate-template-v10.png).
   Footer (address / phones / email) is already printed on the image,
   so drawFooter is false. */
const LAYOUT_V10 = {
  // values sit just under each label, above its gold line
  fieldX: 122,
  fieldSize: 12,
  fieldMaxWidth: 205,
  studentIdY: 486,
  certificateIdY: 543,
  courseY: 598,
  dateStartedY: 655,
  dateCompletedY: 712,
  dateIssuedY: 769,

  // status pill (next to the STATUS label)
  pill: { x: 205, y: 786, w: 125, h: 28, r: 5 },

  // centre block
  centerX: 810,
  nameY: 513,
  nameSize: 58,
  nameMaxWidth: 660,
  courseMainY: 618,
  courseMainSize: 26,
  courseMainMaxWidth: 650,

  // student photo (gold ring, cut by the ribbon)
  photo: { cx: 204, cy: 296, r: 107, cutY: 376, x: 97, y: 189, w: 214, h: 214 },

  // QR inside the gold frame above VERIFY CERTIFICATE
  qr: { x: 1296, y: 410, size: 140 },

  // signatures
  directorX: 510,
  academicHeadX: 1080,
  signatureY: 806,
  signatureSize: 27,
  directorMaxWidth: 250,
  academicHeadMaxWidth: 230,

  // footer is already printed on the V10 template
  drawFooter: false,
  drawSignatures: true
};

/* =========================================================
   TEMPLATE REGISTRY  (feeds the "Certificate Template" dropdown)

   To add another design:
   1. Upload the PNG (1536 x 1024, clean: no student values printed on it)
      next to certificate.html.
   2. Add one entry below. If the new design has the same field positions
      as V10, use  layout: LAYOUT_V10.
      If a few positions differ, override only those, e.g.
        layout: { ...LAYOUT_V10, nameY: 490, qr: { x: 1280, y: 400, size: 150 } }
   ========================================================= */
const TEMPLATES = [
  {
    key: "official_v10",
    label: "GAAWOW Official Certificate (V10)",
    files: ["./certificate-template-v10.png", "./certificate-template-v10-1.png"],
    layout: LAYOUT_V10
  },
  {
    key: "official_v9",
    label: "GAAWOW Official Certificate (V9)",
    files: [
      "./certificate-template-v9.png",
      "./certificate-template-v9-1.png",
      "./certificate-template-v9-2.png",
      "./certificate-template-v9 (1).png"
    ],
    layout: LAYOUT_V9
  }
];

let currentTemplate = TEMPLATES[0];
let LAYOUT = currentTemplate.layout;
let loadedTemplateName = "certificate-template-v10.png";

const STATUS_STYLES = {
  valid:     { text: "VALID",     color: "#166534", border: "#1D8B33" },
  graduated: { text: "GRADUATED", color: "#166534", border: "#1D8B33" },
  pending:   { text: "PENDING",   color: "#92400E", border: "#D97706" },
  expired:   { text: "EXPIRED",   color: "#4B5563", border: "#6B7280" },
  revoked:   { text: "REVOKED",   color: "#991B1B", border: "#DC2626" }
};

let currentUser = null;
let currentProfile = null;
let institutions = [];
let students = [];
let courses = [];
let templateImage = null;
let generated = false;
let saved = false;

/* Set when this page was opened as .../certificate.html?regen=<certificates.id>
   from the Certificates list, to redraw an existing certificate rather than
   issuing a new one. The certificate_no / certificate_id / verify_code are
   kept exactly as they were, so the QR code and any link already shared
   keeps working. */
let regenerateId = null;
let regenerateRow = null;

const $ = id => document.getElementById(id);

function showMessage(text, type = "info") {
  const el = $("message");
  if (!el) return;
  el.textContent = text;
  el.className = `message ${type}`;
}

function hideMessage() {
  const el = $("message");
  if (el) {
    el.textContent = "";
    el.className = "message";
  }
}

function setPreviewStatus(text) {
  const el = $("previewStatus");
  if (el) el.textContent = text;
}

function todayISO() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function safeFileName(value) {
  return String(value || "certificate")
    .replace(/[^\w\-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100);
}

function role() {
  return String(currentProfile?.role || "").toLowerCase().trim();
}

function isSuperAdmin() {
  return role() === "super_admin";
}

function canGenerate() {
  return ["super_admin", "school_admin"].includes(role());
}

function verificationUrlFor(code) {
  let base = VERIFY_BASE_URL
    ? VERIFY_BASE_URL.replace(/\/?$/, "/")
    : `${window.location.origin}${window.location.pathname.replace(/[^/]+$/, "")}`;
  return `${base}verify.html?code=${encodeURIComponent(code)}`;
}

/* ---------------- DESIGN COLOURS ---------------- */

function validHex(v) {
  return /^#[0-9A-Fa-f]{6}$/.test(String(v || ""));
}

/* Colour of student name, course name and signatures */
function navyColor() {
  const v = $("nameColor")?.value;
  return validHex(v) ? v : DEFAULT_NAVY;
}

/* Colour of the left information column */
function inkColor() {
  const v = $("infoColor")?.value;
  return validHex(v) ? v : DEFAULT_INK;
}

function resetDesignColors() {
  if ($("nameColor")) $("nameColor").value = DEFAULT_NAVY;
  if ($("infoColor")) $("infoColor").value = DEFAULT_INK;
  markDirty();
}

/* ---------------- TEMPLATE DROPDOWN ---------------- */

function findTemplate(key) {
  return TEMPLATES.find(t => t.key === key) || TEMPLATES[0];
}

function populateTemplateSelect() {
  const select = $("templateSelect");
  if (!select) return;

  select.innerHTML = "";
  for (const tpl of TEMPLATES) {
    const opt = document.createElement("option");
    opt.value = tpl.key;
    opt.textContent = tpl.label;
    select.appendChild(opt);
  }
  select.value = currentTemplate.key;
}

/* Finds which registered template a saved certificate used, from its
   template_url, so regenerating redraws it on the same design. */
function templateKeyFromUrl(url) {
  const name = String(url || "").split("?")[0].split("/").pop().toLowerCase();
  if (!name) return null;
  for (const tpl of TEMPLATES) {
    for (const f of tpl.files) {
      if (f.split("/").pop().toLowerCase() === name) return tpl.key;
    }
  }
  return null;
}

/* ---------------- REGENERATE (from Certificates list) ---------------- */

function readRegenerateId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("regen") || null;
}

async function loadRegenerateRow(id) {
  const { data, error } = await supabaseClient
    .from("certificates")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Certificate lookup failed: ${error.message}`);
  if (!data) throw new Error("That certificate record was not found.");

  return data;
}

/* Pre-selects institution / student / course and locks the identifying
   numbers so the redraw matches the original certificate exactly.
   NOTE: does its own course loading rather than calling syncStudent(),
   because syncStudent() kicks off loadCourses() without awaiting it,
   which would otherwise wipe out the course selection made here. */
async function applyRegenerateRow(row) {
  if ($("institutionSelect")) $("institutionSelect").value = row.institution_id || "";
  if ($("studentSelect")) $("studentSelect").value = row.student_id || "";

  const student = selectedStudent();
  if (student) {
    $("studentName").value = student.full_name || "";
    if (student.photo_url) {
      $("studentPhotoPreview").src = student.photo_url;
      $("photoBox").style.display = "block";
    }
  }

  await loadCourses(row.institution_id);
  if ($("courseSelect")) $("courseSelect").value = row.course_id || "";
  syncCourse();

  $("certificateNo").value = row.certificate_no || "";
  $("certificateId").value = row.certificate_id || "";
  $("verifyCode").value = row.verify_code || "";
  $("issueDate").value = row.issue_date || todayISO();
  $("dateCompleted").value = row.issue_date || "";
  $("expiryDate").value = row.expiry_date || "";
  $("status").value = row.status || "valid";
  if ($("certificateType")) {
    const urlType = new URLSearchParams(window.location.search).get("type");
    $("certificateType").value = row.certificate_type || urlType || "certificate";
  }

  /* Redraw on the same template the certificate was originally saved with */
  const savedKey = templateKeyFromUrl(row.template_url);
  if (savedKey && savedKey !== currentTemplate.key) {
    try {
      await loadOfficialTemplate(savedKey);
      if ($("templateSelect")) $("templateSelect").value = savedKey;
    } catch (e) {
      console.warn("Original template unavailable, using current one:", e);
    }
  }

  if ($("formTitle")) $("formTitle").textContent = "Regenerate Certificate";
  const saveBtn = $("saveBtn");
  if (saveBtn) saveBtn.textContent = "Update Certificate";

  showMessage(
    `Regenerating certificate ${row.certificate_no || ""} for ${row.student_name_snapshot || "this student"}. ` +
    `Saving will update the existing record, not create a new one.`,
    "info"
  );
}

/* ---------------- AUTH ---------------- */

async function loadAuth() {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error) throw new Error(`Authentication error: ${error.message}`);

  if (!data?.user) {
    window.location.href = "index.html";
    return false;
  }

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

  if (!canGenerate()) {
    throw new Error("You do not have permission to generate certificates.");
  }
}

/* ---------------- TEMPLATE + FONTS ---------------- */

function loadImage(url, crossOrigin = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image could not be loaded: ${url}`));
    img.src = url;
  });
}

/* Loads the chosen template. currentTemplate / LAYOUT / templateImage are
   only replaced after the image loads, so a missing file never leaves the
   page half-switched. */
async function loadOfficialTemplate(key = currentTemplate.key) {
  const tpl = findTemplate(key);
  let lastError = null;

  for (const path of tpl.files) {
    try {
      const url = new URL(path, document.baseURI).href;
      const img = await loadImage(url, false);

      templateImage = img;
      currentTemplate = tpl;
      LAYOUT = tpl.layout;
      loadedTemplateName = path.replace("./", "");

      setPreviewStatus(`Template loaded: ${tpl.label}`);
      drawTemplateOnly();
      return;
    } catch (e) {
      console.warn("Template load failed:", path, e);
      lastError = e;
    }
  }

  throw new Error(
    `Template "${tpl.label}" (${tpl.files[0].replace("./", "")}) was not found next to certificate.html. ` +
    `Upload it to the GAAWOW-EMS root. (${lastError?.message || ""})`
  );
}

/* Canvas does not download web fonts by itself. Without this the name and
   course are drawn in a fallback font on the first render. */
async function ensureFonts() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.all([
      document.fonts.load('400 78px "Great Vibes"', "Student Name"),
      document.fonts.load('400 36px "Allura"', "Signature Name"),
      document.fonts.load('800 40px "Cinzel"', "COURSE NAME"),
      document.fonts.load('700 40px "Cinzel"', "COURSE NAME"),
      document.fonts.load('600 14px "Montserrat"', "GA-2026-000121"),
      document.fonts.load('700 14px "Montserrat"', "VALID")
    ]);
    await document.fonts.ready;
  } catch (e) {
    console.warn("Font preload failed, fallback fonts will be used:", e);
  }
}

function prepareCanvas() {
  const canvas = $("certificateCanvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;

  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(templateImage, 0, 0, W, H);
  return { canvas, ctx };
}

function drawTemplateOnly() {
  if (!templateImage || !$("certificateCanvas")) return;
  prepareCanvas();
}

/* ---------------- DATA ---------------- */

async function loadInstitutions() {
  const select = $("institutionSelect");
  select.innerHTML = `<option value="">Select institution</option>`;

  let query = supabaseClient
    .from("institutions")
    .select("id,name")
    .order("name", { ascending: true });

  if (!isSuperAdmin() && currentProfile?.institution_id) {
    query = query.eq("id", currentProfile.institution_id);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Institutions database error: ${error.message}`);

  institutions = data || [];

  for (const item of institutions) {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = item.name;
    select.appendChild(opt);
  }

  if (currentProfile?.institution_id) {
    select.value = currentProfile.institution_id;
  }

  select.disabled = !isSuperAdmin();
}

async function loadStudents() {
  const select = $("studentSelect");
  select.innerHTML = `<option value="">Loading students...</option>`;

  let query = supabaseClient
    .from("students")
    .select(`
      id,
      institution_id,
      profile_id,
      student_id,
      full_name,
      gender,
      date_of_birth,
      phone,
      email,
      address,
      photo_url,
      admission_date,
      status
    `)
    .order("full_name", { ascending: true });

  if (!isSuperAdmin() && currentProfile?.institution_id) {
    query = query.eq("institution_id", currentProfile.institution_id);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Students database error: ${error.message}`);

  students = data || [];
  populateStudentSelect();
}

function populateStudentSelect() {
  const select = $("studentSelect");
  select.innerHTML = `<option value="">Select student</option>`;

  for (const student of students) {
    const opt = document.createElement("option");
    opt.value = student.id;
    opt.textContent = `${student.full_name || "Unnamed"} — ${student.student_id || student.id}`;
    select.appendChild(opt);
  }
}

async function loadCourses(institutionId) {
  const select = $("courseSelect");
  if (!select) return;

  select.innerHTML = `<option value="">Loading courses...</option>`;
  select.disabled = true;

  try {
    let query = supabaseClient
      .from("courses")
      .select("id,institution_id,name,code,description,is_active")
      .order("name", { ascending: true });

    if (institutionId) {
      query = query.eq("institution_id", institutionId);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Courses database error: ${error.message}`);

    courses = (data || []).filter(c => c.is_active !== false);

    select.innerHTML = `<option value="">${courses.length ? "Select course" : "No active courses found"}</option>`;

    for (const course of courses) {
      const opt = document.createElement("option");
      opt.value = course.id;
      opt.textContent = course.code ? `${course.name} (${course.code})` : course.name;
      select.appendChild(opt);
    }

    select.disabled = false;

    if (!courses.length) {
      showMessage(
        institutionId
          ? "No active courses were found for the selected institution."
          : "No active courses were found.",
        "info"
      );
    }
  } catch (e) {
    courses = [];
    select.innerHTML = `<option value="">Course loading failed</option>`;
    select.disabled = false;
    throw e;
  }
}

/* ---------------- ID GENERATION ---------------- */

function randomCode(length = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateCertificateNumbers() {
  const year = new Date().getFullYear();
  const stamp = String(Date.now()).slice(-6);

  $("certificateNo").value = `CERT-${year}-${stamp}`;
  $("certificateId").value = `CERT_GA_${year}_${stamp}_${randomCode(5)}`;
  $("verifyCode").value = `GAW-${year}-${randomCode(8)}`;
}

/* ---------------- FORM ---------------- */

function selectedStudent() {
  return students.find(s => s.id === $("studentSelect").value) || null;
}

function selectedCourse() {
  return courses.find(c => c.id === $("courseSelect").value) || null;
}

function institutionForCertificate() {
  const selected = $("institutionSelect").value;
  if (selected) return selected;
  return currentProfile?.institution_id || null;
}

function syncStudent() {
  const student = selectedStudent();

  if (!student) {
    renderClearance("hidden");
    setClearanceButtons(false);
    $("studentName").value = "";
    $("dateStarted").value = "";
    $("photoBox").style.display = "none";
    $("studentPhotoPreview").removeAttribute("src");
    return;
  }

  $("studentName").value = student.full_name || "";
  $("dateStarted").value = student.admission_date || "";
  updateClearance();

  if (student.photo_url) {
    $("studentPhotoPreview").src = student.photo_url;
    $("photoBox").style.display = "block";
  } else {
    $("photoBox").style.display = "none";
  }

  if (student.institution_id) {
    if (isSuperAdmin()) {
      $("institutionSelect").value = student.institution_id;
    }
    loadCourses(student.institution_id).catch(e => {
      console.error("Student course load failed:", e);
      showMessage(e.message || "Unable to load courses for this student.", "error");
    });
  }
}

function syncCourse() {
  const course = selectedCourse();
  $("courseName").value = course?.name || "";
}

function setDefaultDates() {
  const today = todayISO();
  if (!$("issueDate").value) $("issueDate").value = today;
  if (!$("dateCompleted").value) $("dateCompleted").value = $("issueDate").value || today;
  if (!$("status").value) $("status").value = "valid";
}

/* ---------------- CANVAS HELPERS ---------------- */

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fitSize(ctx, text, maxWidth, startSize, family, weight, minSize = 12) {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 1;
  }
  return size;
}

/* All text is drawn on the ALPHABETIC baseline so it sits on the same
   line as the template labels. */
function drawText(ctx, text, x, baselineY, opts) {
  const {
    size, family, color, weight = "400", align = "left",
    maxWidth = null, minSize = 12,
    stroke = 0,            // extra thickness (px) for a bolder look
    letterSpacing = 0      // px
  } = opts;

  if ("letterSpacing" in ctx) ctx.letterSpacing = `${letterSpacing}px`;

  const finalSize = maxWidth
    ? fitSize(ctx, text, maxWidth, size, family, weight, minSize)
    : size;

  ctx.font = `${weight} ${finalSize}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, baselineY);

  if (stroke > 0) {
    ctx.save();
    ctx.lineWidth = stroke;
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.strokeText(text, x, baselineY);
    ctx.restore();
  }

  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
}

function valueOf(id, fallback = "") {
  return $(id)?.value?.trim() || fallback;
}

function drawField(ctx, text, baselineY) {
  drawText(ctx, text || "—", LAYOUT.fieldX, baselineY, {
    size: LAYOUT.fieldSize,
    family: INFO,
    weight: "600",
    color: inkColor(),
    maxWidth: LAYOUT.fieldMaxWidth,
    minSize: 9
  });
}

function drawStatusPill(ctx, statusValue) {
  const style = STATUS_STYLES[String(statusValue || "valid").toLowerCase()]
    || STATUS_STYLES.valid;
  const p = LAYOUT.pill;

  roundedRect(ctx, p.x + 1, p.y + 1, p.w - 2, p.h - 2, p.r);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = style.border;
  ctx.stroke();

  drawText(ctx, style.text, p.x + p.w / 2, p.y + p.h / 2 + 6, {
    size: 15,
    family: INFO,
    color: style.color,
    weight: "700",
    align: "center",
    maxWidth: p.w - 20
  });
}

/* ---------------- STUDENT PHOTO ---------------- */

function storageRefFromUrl(url) {
  const m = String(url).match(/\/storage\/v1\/object\/(?:public|sign|authenticated)?\/?([^/]+)\/([^?]+)/);
  if (!m) return null;
  return { bucket: m[1], path: decodeURIComponent(m[2]) };
}

/* Fetch as a blob so the canvas never gets tainted, then decode. */
async function loadPhotoFromUrl(url) {
  let blobError = null;

  try {
    const res = await fetch(url, { mode: "cors", credentials: "omit" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (blob.type && !blob.type.startsWith("image/")) {
      throw new Error(`not an image (${blob.type})`);
    }
    const objectUrl = URL.createObjectURL(blob);
    try {
      return await loadImage(objectUrl, false);
    } finally {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    }
  } catch (e) {
    blobError = e;
  }

  // Second chance: plain CORS image element.
  try {
    return await loadImage(url, true);
  } catch (e) {
    const reason = String(blobError?.message || "");
    throw new Error(
      /HTTP \d+/.test(reason) ? reason : `blocked or unreachable (${reason || "CORS/network"})`
    );
  }
}

/* Builds every address worth trying for a stored photo value. */
async function photoCandidates(raw) {
  const value = String(raw || "").trim();
  const out = [];
  const add = u => { if (u && !out.includes(u)) out.push(u); };

  if (/^(https?:|data:|blob:)/i.test(value)) {
    add(value);
    if (/\s/.test(value)) add(encodeURI(value));
    if (value.includes("/storage/v1/object/") &&
        !/\/storage\/v1\/object\/(public|sign|authenticated)\//.test(value)) {
      add(value.replace("/storage/v1/object/", "/storage/v1/object/public/"));
    }
    const ref = storageRefFromUrl(value);
    if (ref) {
      try {
        const { data } = await supabaseClient.storage
          .from(ref.bucket).createSignedUrl(ref.path, 600);
        if (data?.signedUrl) add(data.signedUrl);
      } catch (e) { /* ignore */ }
    }
    return out;
  }

  // Only a storage path was saved (e.g. "student-photos/abc.jpg" or "abc.jpg").
  const path = value.replace(/^\/+/, "");
  const parts = path.split("/");
  const guesses = [];
  if (parts.length > 1) guesses.push({ bucket: parts[0], path: parts.slice(1).join("/") });
  for (const b of PHOTO_BUCKETS) guesses.push({ bucket: b, path });

  for (const g of guesses) {
    try {
      const { data } = supabaseClient.storage.from(g.bucket).getPublicUrl(g.path);
      add(data?.publicUrl);
    } catch (e) { /* ignore */ }
  }
  for (const g of guesses.slice(0, 3)) {
    try {
      const { data } = await supabaseClient.storage
        .from(g.bucket).createSignedUrl(g.path, 600);
      if (data?.signedUrl) add(data.signedUrl);
    } catch (e) { /* ignore */ }
  }
  return out;
}

/* Returns { img } on success or { error } with a readable reason. */
async function loadStudentPhoto(rawUrl) {
  if (!rawUrl) return { img: null, error: null };

  const candidates = await photoCandidates(rawUrl);
  let lastReason = "no usable address";

  for (const url of candidates) {
    try {
      return { img: await loadPhotoFromUrl(url), error: null };
    } catch (e) {
      lastReason = e.message || String(e);
      console.warn("Photo attempt failed:", url, lastReason);
    }
  }
  return { img: null, error: lastReason };
}

/* The photo is cut at cutY so the template ribbon stays visible. */
function drawStudentPhoto(ctx, img) {
  if (!img) return;
  const P = LAYOUT.photo;

  ctx.save();
  ctx.beginPath();
  ctx.arc(P.cx, P.cy, P.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(0, 0, W, P.cutY);
  ctx.clip();

  // "cover" fit, keeping the face (upper part of the picture) visible
  const ratio = Math.max(P.w / img.naturalWidth, P.h / img.naturalHeight);
  const sw = img.naturalWidth * ratio;
  const sh = img.naturalHeight * ratio;
  const dx = P.x + (P.w - sw) / 2;
  const dy = P.y - (sh - P.h) * 0.25;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(P.cx - P.r, P.cy - P.r, P.r * 2, P.r * 2);
  ctx.drawImage(img, dx, dy, sw, sh);
  ctx.restore();
}

/* ---------------- QR CODE ---------------- */

const QR_FALLBACK_SCRIPTS = [
  "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js",
  "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js",
  "https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js"
];

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`Script failed: ${src}`));
    document.head.appendChild(el);
  });
}

/* Returns "qrcode" (qrcode@1.5.3), "generator" (qrcode-generator) or null. */
async function ensureQRLibrary() {
  const which = () => {
    if (window.QRCode && typeof window.QRCode.toCanvas === "function") return "qrcode";
    if (typeof window.qrcode === "function") return "generator";
    return null;
  };

  if (which()) return which();

  for (const src of QR_FALLBACK_SCRIPTS) {
    try {
      await loadScript(src);
      if (which()) return which();
    } catch (e) {
      console.warn(e.message);
    }
  }
  return null;
}

/* Draws the QR on a private canvas with a whole number of pixels per module,
   so it is perfectly sharp and scannable at any zoom. */
async function makeQRCanvas(text, targetPx) {
  const lib = await ensureQRLibrary();
  if (!lib) {
    throw new Error("QR code library could not be loaded. Check the internet connection and try again.");
  }

  const canvas = document.createElement("canvas");

  if (lib === "qrcode") {
    await QRCode.toCanvas(canvas, text, {
      width: targetPx,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" }
    });
    return canvas;
  }

  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 2;
  const cell = Math.max(1, Math.floor(targetPx / (n + quiet * 2)));
  const size = cell * (n + quiet * 2);
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, size, size);
  c.fillStyle = "#000000";
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      if (qr.isDark(r, col)) c.fillRect((col + quiet) * cell, (r + quiet) * cell, cell, cell);
    }
  }
  return canvas;
}

async function drawQR(ctx, code) {
  if (!code) throw new Error("Verify code is missing, QR code cannot be created.");

  const Q = LAYOUT.qr;
  const qrCanvas = await makeQRCanvas(verificationUrlFor(code), Q.size * SCALE);

  ctx.save();
  ctx.imageSmoothingEnabled = false;   // keep QR modules razor sharp
  ctx.drawImage(qrCanvas, Q.x, Q.y, Q.size, Q.size);
  ctx.restore();
}

/* ---------------- FINANCIAL CLEARANCE ----------------
   Uses the existing database function
     public.gaawow_student_financially_cleared(p_student_id, p_scope)
   with scope "certificates". That function is STRICT for certificates:
   any unpaid balance blocks issuing, and financial exceptions are NOT
   accepted. No exception/override is offered here for that reason.

   Only NEW certificates are gated. Regenerating an already issued
   certificate (?regen=...) is not blocked.
   All document types (certificate, diploma, authentication letter) are
   gated. Edit CLEARANCE_REQUIRED_TYPES to change that. */

const CLEARANCE_RPC = "gaawow_student_financially_cleared";
const CLEARANCE_SCOPE = "certificates";
const CLEARANCE_REQUIRED_TYPES = ["certificate", "diploma", "training", "authentication_letter"];
const CLEARANCE_BUTTONS = ["generateBtn", "saveBtn", "pngBtn", "pdfBtn", "printBtn"];

let clearanceToken = 0;

function clearanceRequired() {
  if (regenerateId) return false;
  return CLEARANCE_REQUIRED_TYPES.includes(
    normalizeCertificateType($("certificateType")?.value)
  );
}

async function fetchClearance(studentUuid) {
  const { data, error } = await supabaseClient.rpc(CLEARANCE_RPC, {
    p_student_id: studentUuid,
    p_scope: CLEARANCE_SCOPE
  });
  if (error) throw new Error(`Clearance check failed: ${error.message}`);
  return data === true;
}

/* Display only. The real decision always comes from the database function. */
async function fetchOutstandingInvoices(studentUuid) {
  const { data, error } = await supabaseClient
    .from("invoices")
    .select("invoice_number,description,amount,paid_amount,currency,status,due_date")
    .eq("student_id", studentUuid)
    .order("due_date", { ascending: true });

  if (error) {
    console.warn("Invoice list unavailable:", error.message);
    return [];
  }

  return (data || []).filter(i =>
    String(i.status) !== "cancelled" &&
    Number(i.amount || 0) - Number(i.paid_amount || 0) > 0
  );
}

function setClearanceButtons(blocked) {
  for (const id of CLEARANCE_BUTTONS) {
    const el = $(id);
    if (el) el.disabled = blocked;
  }
}

function renderClearance(state, invoices = [], detail = "") {
  const box = $("clearanceBox");
  if (!box) return;

  box.className = "clearance-box";
  box.innerHTML = "";

  if (state === "hidden") {
    box.style.display = "none";
    return;
  }

  box.style.display = "block";

  const title = document.createElement("div");
  title.className = "clearance-title";

  const note = document.createElement("div");
  note.className = "clearance-note";

  if (state === "checking") {
    box.classList.add("checking");
    title.textContent = "Checking financial clearance...";
  } else if (state === "cleared") {
    box.classList.add("cleared");
    title.textContent = "✔ Financially cleared";
    note.textContent = "No outstanding balance. Certificate can be issued.";
  } else if (state === "blocked") {
    box.classList.add("blocked");
    title.textContent = "✖ Not cleared — outstanding balance";
    note.textContent =
      "Certificate cannot be generated or saved until all invoices are paid.";
  } else {
    box.classList.add("blocked");
    title.textContent = "✖ Clearance could not be verified";
    note.textContent = detail || "Try again. Certificate issuing stays blocked.";
  }

  box.append(title);
  if (note.textContent) box.append(note);

  if (state === "blocked" && invoices.length) {
    const list = document.createElement("div");
    list.className = "clearance-list";
    for (const inv of invoices) {
      const balance = Number(inv.amount || 0) - Number(inv.paid_amount || 0);
      const row = document.createElement("div");
      row.className = "clearance-row";
      row.textContent =
        `${inv.invoice_number || "Invoice"} — ` +
        `${balance.toFixed(2)} ${inv.currency || ""} due` +
        (inv.due_date ? ` (${formatDate(inv.due_date)})` : "");
      list.append(row);
    }
    box.append(list);
  }
}

/* Refreshes the clearance panel for the selected student.
   Returns true (cleared / not required), false (blocked or unknown). */
async function updateClearance() {
  const token = ++clearanceToken;
  const student = selectedStudent();

  if (!student || !clearanceRequired()) {
    renderClearance("hidden");
    setClearanceButtons(false);
    return true;
  }

  renderClearance("checking");
  setClearanceButtons(true);

  try {
    const cleared = await fetchClearance(student.id);
    if (token !== clearanceToken) return cleared;   // a newer check is running

    if (cleared) {
      renderClearance("cleared");
      setClearanceButtons(false);
      return true;
    }

    const invoices = await fetchOutstandingInvoices(student.id);
    if (token !== clearanceToken) return false;
    renderClearance("blocked", invoices);
    setClearanceButtons(true);
    return false;
  } catch (e) {
    console.error("Clearance error:", e);
    if (token === clearanceToken) {
      renderClearance("error", [], e.message);
      setClearanceButtons(true);
    }
    return false;   // fail closed
  }
}

/* Called right before rendering and before saving. */
async function assertCleared() {
  if (!clearanceRequired() || !selectedStudent()) return;

  const ok = await updateClearance();
  if (!ok) {
    throw new Error(
      "Financial clearance required: this student has an unpaid balance or " +
      "clearance could not be verified. Certificate was not issued."
    );
  }
}

/* ---------------- RENDER ---------------- */

async function renderCertificate() {
  if (!templateImage) {
    throw new Error("Certificate template is not loaded.");
  }

  const student = selectedStudent();
  const course = selectedCourse();

  if (!student) throw new Error("Please select a student.");
  if (!course) throw new Error("Please select a course.");

  await assertCleared();

  await ensureFonts();

  // The template is clean, so we simply draw on top of it.
  const { ctx } = prepareCanvas();

  const NAVY = navyColor();

  /* Student photo (ribbon stays visible) */
  const photo = await loadStudentPhoto(student.photo_url);
  drawStudentPhoto(ctx, photo.img);

  /* Left information column */
  drawField(ctx, student.student_id, LAYOUT.studentIdY);
  drawField(ctx, $("certificateId").value, LAYOUT.certificateIdY);
  drawField(ctx, course.name, LAYOUT.courseY);
  drawField(ctx, formatDate($("dateStarted").value), LAYOUT.dateStartedY);
  drawField(ctx, formatDate($("dateCompleted").value), LAYOUT.dateCompletedY);
  drawField(ctx, formatDate($("issueDate").value), LAYOUT.dateIssuedY);

  /* Status */
  drawStatusPill(ctx, $("status").value);

  /* Student name */
  drawText(ctx, student.full_name || "Student Name", LAYOUT.centerX, LAYOUT.nameY, {
    size: LAYOUT.nameSize,
    family: SCRIPT,
    color: NAVY,
    weight: "400",
    stroke: 1.4,
    align: "center",
    maxWidth: LAYOUT.nameMaxWidth,
    minSize: 30
  });

  /* Course name */
  drawText(ctx, (course.name || "Course Name").toUpperCase(), LAYOUT.centerX, LAYOUT.courseMainY, {
    size: LAYOUT.courseMainSize,
    family: SERIF,
    color: NAVY,
    weight: "800",
    letterSpacing: 1.2,
    align: "center",
    maxWidth: LAYOUT.courseMainMaxWidth,
    minSize: 18
  });

  /* ---------------- OFFICIAL DIGITAL SIGNATURES ---------------- */

  if (LAYOUT.drawSignatures !== false) {
    const directorSignatureName =
      valueOf("directorName", DEFAULT_DIRECTOR);

    const academicHeadSignatureName =
      valueOf("academicHeadName", DEFAULT_ACADEMIC_HEAD);

    /* Founder & Director signature */
    drawText(ctx, directorSignatureName, LAYOUT.directorX, LAYOUT.signatureY, {
      size: LAYOUT.signatureSize || 36,
      family: SIGNATURE,
      color: NAVY,
      weight: "400",
      stroke: 0.6,
      align: "center",
      maxWidth: LAYOUT.directorMaxWidth,
      minSize: 18
    });

    /* Academic Head signature */
    drawText(ctx, academicHeadSignatureName, LAYOUT.academicHeadX, LAYOUT.signatureY, {
      size: LAYOUT.signatureSize || 36,
      family: SIGNATURE,
      color: NAVY,
      weight: "400",
      stroke: 0.6,
      align: "center",
      maxWidth: LAYOUT.academicHeadMaxWidth,
      minSize: 18
    });
  }

  /* Footer contact (white on the navy bar) — only for templates that do
     not already have the footer printed on the image (V9). */
  if (LAYOUT.drawFooter !== false) {
    drawText(ctx, CONTACT.address, LAYOUT.addressX, LAYOUT.addressY, {
      size: LAYOUT.footerSize, family: SANS, color: "#ffffff",
      maxWidth: LAYOUT.addressMaxWidth
    });
    drawText(ctx, CONTACT.phones[0], LAYOUT.phoneX, LAYOUT.phoneY1, {
      size: LAYOUT.footerSize, family: SANS, color: "#ffffff",
      maxWidth: LAYOUT.phoneMaxWidth
    });
    if (CONTACT.phones[1]) {
      drawText(ctx, CONTACT.phones[1], LAYOUT.phoneX, LAYOUT.phoneY2, {
        size: LAYOUT.footerSize, family: SANS, color: "#ffffff",
        maxWidth: LAYOUT.phoneMaxWidth
      });
    }
  }

  /* QR code */
  let qrError = null;
  try {
    await drawQR(ctx, $("verifyCode").value);
  } catch (e) {
    console.error("QR error:", e);
    qrError = e.message || "QR code could not be created.";
  }

  generated = !qrError;
  saved = false;

  if (qrError) {
    setPreviewStatus("QR code failed.");
    throw new Error(qrError);
  }

  if (student.photo_url && !photo.img) {
    setPreviewStatus("Preview generated, but the student photo could not be loaded.");
    showMessage(
      `Student photo could not be loaded: ${photo.error}. ` +
      `Stored value: ${String(student.photo_url).slice(0, 90)}`,
      "error"
    );
    return false;
  }

  setPreviewStatus("Certificate preview generated successfully.");
  return true;
}

/* The database only accepts these certificate_type values
   (constraint certificates_certificate_type_check). */
const CERTIFICATE_TYPES = ["certificate", "diploma", "training", "authentication_letter"];

function normalizeCertificateType(value) {
  const v = String(value || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (CERTIFICATE_TYPES.includes(v)) return v;
  if (v.includes("diploma")) return "diploma";
  if (v.includes("training")) return "training";
  if (v.includes("auth")) return "authentication_letter";
  return "certificate";   // "Certificate of Completion" and anything else
}

/* ---------------- SAVE ---------------- */

async function saveCertificate() {
  await assertCleared();
  if (!generated) await renderCertificate();

  const student = selectedStudent();
  const course = selectedCourse();
  const institutionId = institutionForCertificate();

  if (!student || !course) {
    throw new Error("Student and course are required.");
  }

  if (!institutionId) {
    throw new Error("Institution is required.");
  }

  const issueDate = $("issueDate").value || todayISO();
  const expiryDate = $("expiryDate").value || null;
  // When regenerating, keep the original numbers so the QR / any shared
  // link keeps pointing at the same verify code.
  const certificateNo = regenerateRow?.certificate_no || $("certificateNo").value;
  const certificateId = regenerateRow?.certificate_id || $("certificateId").value;
  const verifyCode = regenerateRow?.verify_code || $("verifyCode").value;

  const verificationUrl = verificationUrlFor(verifyCode);

  const hashSource = [
    certificateNo,
    certificateId,
    verifyCode,
    student.id,
    student.student_id || "",
    course.id,
    issueDate,
    expiryDate || "",
    institutionId
  ].join("|");

  const hashCode = await sha256(hashSource);

  const payload = {
    institution_id: institutionId,
    student_id: student.id,
    course_id: course.id,
    certificate_no: certificateNo,
    certificate_id: certificateId,
    verify_code: verifyCode,
    hash_code: hashCode,
    issue_date: issueDate,
    expiry_date: expiryDate,
    status: $("status").value,
    certificate_url: null,
    pdf_url: null,
    qr_url: verificationUrl,
    student_name_snapshot: student.full_name || "",
    course_name_snapshot: course.name || "",
    issued_by: currentUser.id,
    certificate_type: normalizeCertificateType($("certificateType")?.value),
    template_url: new URL(loadedTemplateName, window.location.href).href,
    student_photo_url: student.photo_url || null,
    verification_url: verificationUrl
  };

  let data, error;

  if (regenerateId) {
    // Regenerating: update the existing row instead of inserting a new one.
    ({ data, error } = await supabaseClient
      .from("certificates")
      .update(payload)
      .eq("id", regenerateId)
      .select("*")
      .single());
  } else {
    ({ data, error } = await supabaseClient
      .from("certificates")
      .insert(payload)
      .select("*")
      .single());
  }

  if (error) {
    console.error("Certificate save error:", error);
    throw new Error(`Certificate save failed: ${error.message}`);
  }

  saved = true;
  showMessage(
    regenerateId
      ? `Certificate updated successfully — ${data.certificate_no || certificateNo}`
      : `Certificate saved successfully — ${data.certificate_no || certificateNo}`,
    "success"
  );
  setPreviewStatus(
    regenerateId
      ? "Certificate updated in Supabase successfully."
      : "Certificate saved to Supabase successfully."
  );

  return data;
}

/* ---------------- DOWNLOAD ---------------- */

/* The template is 3:2 (1536x1024), so the PDF/print page uses the same
   ratio (297 x 198 mm). A4 (297 x 210) would stretch the design. */
const PAGE_W_MM = 297;
const PAGE_H_MM = 198;

function downloadCanvas(filename = "GAAWOW-Certificate.png") {
  const canvas = $("certificateCanvas");

  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png", 1.0);
  link.click();
}

async function downloadPDF() {
  if (!generated) await renderCertificate();

  const canvas = $("certificateCanvas");
  const image = canvas.toDataURL("image/png", 1.0);

  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [PAGE_W_MM, PAGE_H_MM],
    compress: true
  });

  pdf.addImage(image, "PNG", 0, 0, PAGE_W_MM, PAGE_H_MM, undefined, "FAST");
  pdf.save(
    `${safeFileName($("studentName").value)}-${safeFileName($("courseName").value)}.pdf`
  );
}

function printCertificate() {
  if (!generated) {
    showMessage("Generate the certificate first.", "error");
    return;
  }

  const canvas = $("certificateCanvas");
  const image = canvas.toDataURL("image/png", 1.0);

  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) {
    showMessage("Popup blocked. Please allow popups for printing.", "error");
    return;
  }

  win.document.write(`
    <!doctype html>
    <html>
    <head>
      <title>GAAWOW Certificate</title>
      <style>
        @page{size:${PAGE_W_MM}mm ${PAGE_H_MM}mm;margin:0}
        html,body{margin:0;padding:0;background:#fff}
        img{display:block;width:${PAGE_W_MM}mm;height:${PAGE_H_MM}mm}
      </style>
    </head>
    <body>
      <img src="${image}" alt="GAAWOW Certificate">
      <script>
        window.onload=function(){
          setTimeout(function(){window.print();},400);
        };
      <\/script>
    </body>
    </html>
  `);
  win.document.close();
}

function verifyOnline() {
  const code = $("verifyCode").value;
  if (!code) {
    showMessage("Verify code is missing.", "error");
    return;
  }
  window.location.href =
    `verify.html?code=${encodeURIComponent(code)}`;
}

/* ---------------- EVENTS ---------------- */

function markDirty() {
  generated = false;
}

function setupEvents() {
  $("studentSelect").addEventListener("change", () => {
    hideMessage();
    syncStudent();
    markDirty();
  });

  $("institutionSelect").addEventListener("change", async () => {
    if (isSuperAdmin()) {
      try {
        await loadCourses($("institutionSelect").value);
      } catch (e) {
        showMessage(e.message || "Unable to load courses.", "error");
      }
      markDirty();
    }
  });

  $("courseSelect").addEventListener("change", () => {
    syncCourse();
    markDirty();
  });

  $("issueDate").addEventListener("change", () => {
    if (!$("dateCompleted").value) {
      $("dateCompleted").value = $("issueDate").value;
    }
    markDirty();
  });

  // Template dropdown: switch design, keep the selected student / course.
  $("templateSelect")?.addEventListener("change", async () => {
    const previous = currentTemplate.key;
    const wanted = $("templateSelect").value;

    try {
      hideMessage();
      setPreviewStatus("Loading template...");
      await loadOfficialTemplate(wanted);
      markDirty();

      if (selectedStudent() && selectedCourse()) {
        const ok = await renderCertificate();
        if (ok) showMessage("Template changed and preview updated.", "success");
      } else {
        showMessage("Template changed. Select a student and course, then Generate Preview.", "info");
      }
    } catch (e) {
      console.error(e);
      $("templateSelect").value = previous;
      showMessage(e.message || "Unable to load this template.", "error");
      setPreviewStatus("Template could not be loaded. Previous template kept.");
    }
  });

  // Design colours
  ["nameColor", "infoColor"].forEach(id => {
    $(id)?.addEventListener("input", markDirty);
    $(id)?.addEventListener("change", markDirty);
  });
  $("resetColorsBtn")?.addEventListener("click", resetDesignColors);

  // Clearance depends on the document type (certificate / diploma / letter)
  $("certificateType")?.addEventListener("change", () => updateClearance());

  // Anything that appears on the certificate invalidates the preview.
  [
    "dateStarted",
    "dateCompleted",
    "status",
    "expiryDate",
    "certificateType",
    "directorName",
    "academicHeadName"
  ].forEach(id => {
    $(id)?.addEventListener("input", markDirty);
    $(id)?.addEventListener("change", markDirty);
  });

  $("generateBtn").addEventListener("click", async () => {
    try {
      hideMessage();
      setPreviewStatus("Generating HD certificate...");
      const ok = await renderCertificate();
      if (ok) showMessage("Certificate preview generated successfully.", "success");
    } catch (e) {
      console.error(e);
      showMessage(e.message || "Unable to generate certificate.", "error");
      setPreviewStatus("Certificate generation failed.");
    }
  });

  $("saveBtn").addEventListener("click", async () => {
    try {
      hideMessage();
      await saveCertificate();
    } catch (e) {
      console.error(e);
      showMessage(e.message || "Unable to save certificate.", "error");
    }
  });

  $("pngBtn").addEventListener("click", async () => {
    try {
      hideMessage();
      if (!generated) await renderCertificate();
      downloadCanvas(
        `${safeFileName($("studentName").value)}-${safeFileName($("courseName").value)}.png`
      );
      showMessage("HD PNG downloaded.", "success");
    } catch (e) {
      showMessage(e.message || "PNG download failed.", "error");
    }
  });

  $("pdfBtn").addEventListener("click", async () => {
    try {
      hideMessage();
      await downloadPDF();
      showMessage("HD PDF downloaded.", "success");
    } catch (e) {
      console.error(e);
      showMessage(e.message || "PDF download failed.", "error");
    }
  });

  $("printBtn").addEventListener("click", () => {
    printCertificate();
  });

  $("verifyBtn").addEventListener("click", verifyOnline);

  $("backBtn").addEventListener("click", () => {
    window.location.href = "certificates.html";
  });
}

/* ---------------- INIT ---------------- */

async function init() {
  try {
    showMessage("Loading Certificate Generator...", "info");

    const authenticated = await loadAuth();
    if (!authenticated) return;

    await loadProfile();
    populateTemplateSelect();
    await loadOfficialTemplate(currentTemplate.key);
    await loadInstitutions();

    await loadStudents();

    const initialInstitution =
      $("institutionSelect").value ||
      currentProfile?.institution_id ||
      "";

    await loadCourses(initialInstitution);

    setupEvents();
    ensureFonts();   // warm the web fonts while the user picks a student

    regenerateId = readRegenerateId();

    if (regenerateId) {
      regenerateRow = await loadRegenerateRow(regenerateId);
      await applyRegenerateRow(regenerateRow);
      setPreviewStatus("Existing certificate loaded. Generate Preview, then Update Certificate.");
    } else {
      generateCertificateNumbers();
      setDefaultDates();
      hideMessage();
      setPreviewStatus("Ready. Select a student and course, then Generate Preview.");
    }
  } catch (e) {
    console.error("Certificate Generator initialization error:", e);
    showMessage(e.message || "Unable to initialize Certificate Generator.", "error");
    setPreviewStatus("Generator initialization failed.");
  }
}

document.addEventListener("DOMContentLoaded", init);
