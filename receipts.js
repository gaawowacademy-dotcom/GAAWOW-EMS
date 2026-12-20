/* =========================================================
   GAAWOW EMS — receipts.js  (V2, new design)
   window.GaawowReceipt.payment(data)   -> preview + Download PNG/PDF + Print
   window.GaawowReceipt.invoice(data)   -> same, for invoices
   window.GaawowReceipt.render(kind, data)            -> Promise<canvas>
   window.GaawowReceipt.download(kind, data, "png"|"pdf") -> Promise
   Nothing is stored; the document is drawn from the data passed in.
   ========================================================= */
(() => {
  "use strict";

  const LOGO_URL = "https://i.ibb.co/4ZCRpm30/gaawow-logo.png";
  const CONTACT = { address: "Burhakaba, Bay, Somalia", phones: ["+252 615 228 824", "+252 625 228 824"], email: "info@gaawowacademy.com" };
  const W = 1536, H = 1024, SCALE = 2, MM_W = 297, MM_H = 198;
  const NAVY = "#0A1A44", NAVY2 = "#0B3A8C", GOLD = "#D4AF37", GOLD_D = "#A8821A";
  const INK = "#111827", MUTED = "#5B6475", LINE = "#E5D9AE";
  const SANS = '"Montserrat", Arial, Helvetica, sans-serif';
  const SERIF = '"Cinzel", Georgia, "Times New Roman", serif';
  const SCRIPT = '"Great Vibes", "Snell Roundhand", cursive';
  const FONT_CSS = "https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Great+Vibes&family=Montserrat:wght@500;600;700;800&display=swap";

  let logoPromise = null, jsPdfPromise = null;

  /* ---------- helpers ---------- */
  const money = (n, cur) => `${cur || "USD"} ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  function fdate(v) {
    if (!v) return "—";
    const d = new Date(String(v).length <= 10 ? `${v}T00:00:00` : v);
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  const safe = v => String(v || "document").replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80);

  function words(n) {
    const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
    const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? "-" + a[x % 10] : "");
    const three = x => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : "");
    let v = Math.floor(Math.abs(n)); if (v === 0) return "Zero";
    const out = [];
    for (const [u, name] of [[1e9, "Billion"], [1e6, "Million"], [1e3, "Thousand"], [1, ""]]) { const q = Math.floor(v / u); if (q) { out.push(three(q) + (name ? " " + name : "")); v %= u; } }
    const c = Math.round((Math.abs(n) - Math.floor(Math.abs(n))) * 100);
    return out.join(" ") + (c ? ` and ${c}/100` : "");
  }

  /* ---------- assets ---------- */
  function ensureFontLink() {
    if (document.getElementById("gaawowReceiptFonts")) return;
    const l = document.createElement("link"); l.id = "gaawowReceiptFonts"; l.rel = "stylesheet"; l.href = FONT_CSS; document.head.appendChild(l);
  }
  async function ensureFonts() {
    ensureFontLink();
    if (!document.fonts?.load) return;
    try {
      await Promise.all([
        document.fonts.load('800 40px "Cinzel"', "RECEIPT"), document.fonts.load('700 40px "Cinzel"', "RASIID"),
        document.fonts.load('400 40px "Great Vibes"', "Name"),
        document.fonts.load('500 20px "Montserrat"', "Text"), document.fonts.load('700 20px "Montserrat"', "Text"), document.fonts.load('800 20px "Montserrat"', "Text")
      ]);
      await document.fonts.ready;
    } catch (e) { console.warn("Receipt fonts:", e); }
  }
  function loadImg(url, cors) { return new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("img")); i.src = url; }); }
  function getLogo() {
    if (!logoPromise) logoPromise = (async () => {
      try {
        const r = await fetch(LOGO_URL, { mode: "cors", credentials: "omit" }); if (!r.ok) throw 0;
        const u = URL.createObjectURL(await r.blob()); const img = await loadImg(u); setTimeout(() => URL.revokeObjectURL(u), 10000); return img;
      } catch (e) { try { return await loadImg(LOGO_URL, true); } catch (e2) { return null; } }
    })();
    return logoPromise;
  }
  function getJsPdf() {
    if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!jsPdfPromise) jsPdfPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
      s.onload = () => window.jspdf?.jsPDF ? resolve(window.jspdf.jsPDF) : (jsPdfPromise = null, reject(new Error("jsPDF lama soo shubin.")));
      s.onerror = () => { jsPdfPromise = null; reject(new Error("jsPDF download failed. Internet hubi.")); };
      document.head.appendChild(s);
    });
    return jsPdfPromise;
  }

  /* ---------- canvas helpers ---------- */
  function rr(ctx, x, y, w, h, r) { const q = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q); ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath(); }
  function fitSize(ctx, t, maxW, size, fam, wt, min) { let s = size; while (s > min) { ctx.font = `${wt} ${s}px ${fam}`; if (ctx.measureText(t).width <= maxW) return s; s--; } return s; }
  function T(ctx, text, x, y, o) {
    const { size = 24, family = SANS, color = INK, weight = "500", align = "left", maxWidth = null, min = 12, ls = 0, stroke = 0 } = o || {};
    const s = String(text ?? "");
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${ls}px`;
    const fs = maxWidth ? fitSize(ctx, s, maxWidth, size, family, weight, min) : size;
    ctx.font = `${weight} ${fs}px ${family}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic"; ctx.fillText(s, x, y);
    if (stroke) { ctx.save(); ctx.lineWidth = stroke; ctx.strokeStyle = color; ctx.lineJoin = "round"; ctx.strokeText(s, x, y); ctx.restore(); }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }
  function gold(ctx, x0, y0, x1, y1) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#9A7412"); g.addColorStop(.35, "#F2D472"); g.addColorStop(.6, "#D4AF37"); g.addColorStop(1, "#8A650E"); return g; }
  function wrap(ctx, text, maxW, font) { ctx.font = font; const out = []; let cur = ""; for (const w of String(text).split(/\s+/)) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width <= maxW) cur = t; else { if (cur) out.push(cur); cur = w; } } if (cur) out.push(cur); return out; }

  /* ---------- models ---------- */
  function paymentModel(d) {
    const cur = d.currency || "USD";
    const status = String(d.status || "").toLowerCase();
    const official = status === "successful" && d.receipt_number && d.receipt_number !== "NOT ISSUED";
    const amount = Number(d.amount || 0);
    const hasInv = d.invoice_amount !== undefined && d.invoice_amount !== null && d.invoice_amount !== "";
    const total = Number(d.invoice_amount || 0), paid = Number(d.invoice_paid || 0);
    const bal = Math.max(0, total - paid);
    let stamp;
    if (official) stamp = hasInv ? (bal <= 0 ? { t: "PAID IN FULL", c: "#166534" } : { t: "PARTIAL PAYMENT", c: "#B45309" }) : { t: "PAID", c: "#166534" };
    else stamp = { t: (status || "pending").toUpperCase(), c: status === "pending" ? "#B45309" : "#B91C1C" };
    return {
      title: official ? "OFFICIAL RECEIPT" : "PAYMENT RECORD",
      subtitle: official ? "RASIIDKA LACAG-BIXINTA" : "XOGTA LACAG-BIXINTA",
      numLabel: official ? "RECEIPT NO" : "REFERENCE", num: official ? d.receipt_number : (d.payment_reference || "—"),
      date: d.payment_date, partyLabel: "RECEIVED FROM", party: d.student_name,
      rows: [["STUDENT ID", d.student_id_number || "—"], ["RECEIPT NO", official ? d.receipt_number : (d.payment_reference || "—")], ["INVOICE NO", d.invoice_number || "—"],
             ["PAYMENT METHOD", d.payment_method || "—"], ["REFERENCE", d.transaction_reference || "—"], ["DATE", fdate(d.payment_date)]],
      sumLead: "the sum of", words: `${words(amount)} ${cur === "USD" ? "US dollars" : cur} only`,
      descLead: "being payment for", desc: d.description || "Payment received",
      boxLabel: official ? "AMOUNT RECEIVED" : "AMOUNT", boxAmount: money(amount, cur),
      summary: hasInv ? [["Invoice Total", money(total, cur), INK], ["Paid to Date", money(paid, cur), INK], ["Balance Due", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534"]] : [],
      stamp, note: d.notes || "",
      sigLeft: d.finance_manager_name || d.reviewed_by || "", leftLabel: "RECEIVED BY", rightLabel: "PAYER", rightName: d.payer_name || d.student_name || "",
      institution: d.institution_name || "Gaawow Academy"
    };
  }
  function invoiceModel(d) {
    const cur = d.currency || "USD", amount = Number(d.amount || 0), paid = Number(d.paid_amount || 0);
    const bal = d.balance !== undefined ? Number(d.balance) : Math.max(0, amount - paid);
    const st = String(d.status || "").toLowerCase();
    const stamp = bal <= 0 || st === "paid" ? { t: "PAID", c: "#166534" } : paid > 0 ? { t: "PARTIAL", c: "#B45309" } : { t: "UNPAID", c: "#B91C1C" };
    return {
      title: "INVOICE", subtitle: "FAATUURADDA LACAGTA", numLabel: "INVOICE NO", num: d.invoice_number || "—", date: d.issue_date,
      partyLabel: "BILLED TO", party: d.student_name,
      rows: [["STUDENT ID", d.student_id_number || "—"], ["INVOICE NO", d.invoice_number || "—"], ["INSTITUTION", d.institution_name || "—"],
             ["ISSUE DATE", fdate(d.issue_date)], ["DUE DATE", fdate(d.due_date)], ["STATUS", String(d.status || "—").toUpperCase()]],
      sumLead: "amount due", words: `${words(bal)} ${cur === "USD" ? "US dollars" : cur} only`,
      descLead: "for", desc: d.description || "Education fees",
      boxLabel: "BALANCE DUE", boxAmount: money(bal, cur),
      summary: [["Invoice Total", money(amount, cur), INK], ["Paid to Date", money(paid, cur), "#166534"], ["Balance Due", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534"]],
      stamp, note: d.notes || "",
      sigLeft: d.finance_manager_name || "", leftLabel: "ISSUED BY", rightLabel: "STUDENT / PARENT", rightName: d.payer_name || d.student_name || "",
      institution: d.institution_name || "Gaawow Academy"
    };
  }

  /* ---------- draw (landscape, same look as the certificate) ---------- */
  function swoosh(ctx, flip) {
    ctx.save();
    if (flip) { ctx.translate(W, H - 74); ctx.rotate(Math.PI); }
    ctx.scale(0.6, 0.6);
    const nv = ctx.createLinearGradient(0, 0, 520, 340); nv.addColorStop(0, "#0A1A44"); nv.addColorStop(1, "#0B3A8C");
    ctx.fillStyle = nv; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(430, 0); ctx.quadraticCurveTo(150, 70, 0, 330); ctx.closePath(); ctx.fill();
    ctx.fillStyle = gold(ctx, 0, 0, 440, 330); ctx.beginPath(); ctx.moveTo(430, 0); ctx.lineTo(500, 0); ctx.quadraticCurveTo(200, 80, 0, 395); ctx.lineTo(0, 330); ctx.quadraticCurveTo(150, 70, 430, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = gold(ctx, 0, 0, 440, 330); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(520, 0); ctx.quadraticCurveTo(225, 95, 0, 425); ctx.stroke();
    ctx.restore();
  }
  function star(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr2 = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(x + rr2 * Math.cos(a), y + rr2 * Math.sin(a)); } ctx.closePath(); ctx.fill(); }
  function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); }

  function draw(ctx, m, logo) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.07;
    if (logo) ctx.drawImage(logo, 780 - 250, 512 - 250, 500, 500);
    ctx.restore();
    swoosh(ctx, false); swoosh(ctx, true);

    /* footer bar */
    const fb = ctx.createLinearGradient(0, 0, W, 0); fb.addColorStop(0, "#0A1A44"); fb.addColorStop(1, "#0B3A8C");
    ctx.fillStyle = fb; ctx.fillRect(0, H - 70, W, 70); ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(0, H - 74, W, 5);
    T(ctx, `📍 ${CONTACT.address}`, 90, H - 28, { size: 20, color: "#fff", maxWidth: 380 });
    T(ctx, `📞 ${CONTACT.phones.join(" | ")}`, W / 2, H - 28, { size: 20, color: "#fff", align: "center", maxWidth: 480 });
    T(ctx, `✉ ${CONTACT.email}`, W - 90, H - 28, { size: 20, color: "#fff", align: "right", maxWidth: 380 });
    ctx.lineWidth = 4; ctx.strokeStyle = gold(ctx, 0, 0, W, H); ctx.strokeRect(10, 10, W - 20, H - 20);

    /* logo + academy name */
    ctx.save(); ctx.beginPath(); ctx.arc(440, 112, 76, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = gold(ctx, 360, 40, 520, 190); ctx.stroke(); ctx.clip();
    if (logo) ctx.drawImage(logo, 376, 48, 128, 128); else T(ctx, "G", 440, 148, { size: 100, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.restore();
    T(ctx, "GAAWOW ACADEMY", 545, 108, { size: 64, family: SERIF, color: NAVY, weight: "800", ls: 1, maxWidth: 660 });
    T(ctx, "Ilayska Aqoonta iyo Xirfadda", 548, 156, { size: 32, color: GOLD_D, weight: "700", maxWidth: 560 });
    ctx.fillStyle = gold(ctx, 540, 0, 1200, 0); ctx.fillRect(540, 182, 300, 3); ctx.fillRect(900, 182, 300, 3);
    ctx.fillStyle = GOLD; [840, 870, 900].forEach(x => diamond(ctx, x, 183.5, 5));

    /* excellence seal (top right) */
    ctx.fillStyle = gold(ctx, 1280, 190, 1480, 330);
    ctx.beginPath(); ctx.moveTo(1330, 190); ctx.lineTo(1300, 300); ctx.lineTo(1352, 275); ctx.lineTo(1372, 215); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(1432, 190); ctx.lineTo(1462, 300); ctx.lineTo(1410, 275); ctx.lineTo(1390, 215); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(1381, 130, 92, 0, 7); ctx.fillStyle = gold(ctx, 1290, 40, 1470, 220); ctx.fill();
    ctx.beginPath(); ctx.arc(1381, 130, 78, 0, 7); ctx.fillStyle = "#0A1A44"; ctx.fill();
    for (let i = 0; i < 5; i++) star(ctx, 1381 + (i - 2) * 22, 78 + Math.abs(i - 2) * 4, 9, "#F2D472");
    ["EXCELLENCE", "IN EDUCATION &", "EMPOWERMENT"].forEach((t, i) => T(ctx, t, 1381, 118 + i * 22, { size: 16, color: "#fff", weight: "700", align: "center", maxWidth: 130 }));

    /* title */
    T(ctx, m.title, 780, 292, { size: 92, family: SERIF, color: NAVY, weight: "800", align: "center", ls: 2, maxWidth: 760, min: 40 });
    ctx.fillStyle = gold(ctx, 400, 0, 1160, 0); ctx.fillRect(430, 338, 110, 3); ctx.fillRect(1020, 338, 110, 3);
    ctx.fillStyle = GOLD; diamond(ctx, 548, 339.5, 6); diamond(ctx, 1012, 339.5, 6);
    T(ctx, m.subtitle, 780, 350, { size: 38, family: SERIF, color: GOLD, weight: "800", align: "center", ls: 3, maxWidth: 440, min: 18 });

    /* left info column */
    const lx = 62, ly0 = 408, pitch = 62;
    m.rows.forEach((r, i) => {
      const y = ly0 + i * pitch;
      ctx.fillStyle = NAVY; rr(ctx, lx, y - 8, 34, 34, 7); ctx.fill(); ctx.fillStyle = GOLD; diamond(ctx, lx + 17, y + 9, 7);
      T(ctx, r[0], lx + 48, y + 6, { size: 14, color: MUTED, weight: "800", ls: 1.5, maxWidth: 260 });
      T(ctx, r[1], lx + 48, y + 28, { size: 19, color: INK, weight: "700", maxWidth: 270, min: 11 });
      ctx.fillStyle = LINE; ctx.fillRect(lx, y + 38, 320, 2);
    });

    /* stamp (left, under header) */
    ctx.save(); ctx.translate(215, 262); ctx.rotate(-0.16); ctx.globalAlpha = .9; ctx.lineWidth = 6; ctx.strokeStyle = m.stamp.c;
    rr(ctx, -130, -44, 260, 88, 12); ctx.stroke(); ctx.lineWidth = 2; rr(ctx, -122, -36, 244, 72, 8); ctx.stroke();
    T(ctx, m.stamp.t, 0, 12, { size: 32, family: SERIF, color: m.stamp.c, weight: "800", align: "center", ls: 1.5, maxWidth: 228, min: 14 });
    ctx.restore();

    /* centre block */
    T(ctx, m.partyLabel, 780, 428, { size: 22, color: GOLD_D, weight: "800", align: "center", ls: 4 });
    T(ctx, m.party || "—", 780, 508, { size: 68, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: 1.4, maxWidth: 640, min: 34 });
    ctx.fillStyle = gold(ctx, 440, 0, 1120, 0); ctx.fillRect(440, 528, 680, 3); ctx.fillStyle = GOLD; diamond(ctx, 780, 529.5, 8);
    T(ctx, m.sumLead, 780, 582, { size: 24, color: MUTED, weight: "600", align: "center" });
    wrap(ctx, m.words, 660, `800 30px ${SANS}`).slice(0, 2).forEach((l, i, a) => T(ctx, l, 780, 622 + i * 38 - (a.length > 1 ? 10 : 0), { size: 30, color: NAVY, weight: "800", align: "center", maxWidth: 680, min: 16 }));
    T(ctx, m.descLead, 780, 700, { size: 24, color: MUTED, weight: "600", align: "center" });
    wrap(ctx, m.desc, 640, `700 28px ${SANS}`).slice(0, 2).forEach((l, i) => T(ctx, l, 780, 738 + i * 34, { size: 28, color: INK, weight: "700", align: "center", maxWidth: 680, min: 14 }));

    /* right: amount box + summary */
    rr(ctx, 1180, 400, 300, 168, 18); ctx.fillStyle = gold(ctx, 1180, 400, 1480, 568); ctx.fill();
    T(ctx, m.boxLabel, 1330, 440, { size: 19, color: NAVY, weight: "800", align: "center", ls: 3 });
    T(ctx, m.boxAmount, 1330, 512, { size: 50, family: SERIF, color: NAVY, weight: "800", align: "center", maxWidth: 268, min: 20 });
    T(ctx, `# ${m.num}`, 1330, 548, { size: 15, color: "#4B3A06", weight: "700", align: "center", maxWidth: 268, min: 9 });
    m.summary.forEach((r, i) => {
      const y = 612 + i * 50;
      T(ctx, r[0], 1186, y + 22, { size: 18, color: MUTED, weight: "600" });
      T(ctx, r[1], 1474, y + 22, { size: 20, color: r[2], weight: "800", align: "right", maxWidth: 170, min: 11 });
      ctx.fillStyle = "#EEE6C6"; ctx.fillRect(1180, y + 34, 300, 1.5);
    });
    if (m.note) wrap(ctx, m.note, 290, `500 16px ${SANS}`).slice(0, 3).forEach((l, i) => T(ctx, l, 1186, 790 + i * 22, { size: 16, color: MUTED, weight: "500" }));

    /* signatures + seal */
    const gy = 858;
    ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(430, gy, 260, 3); ctx.fillRect(870, gy, 260, 3);
    if (m.sigLeft) T(ctx, m.sigLeft, 560, gy - 10, { size: 36, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: .7, maxWidth: 250, min: 18 });
    T(ctx, m.leftLabel, 560, gy + 28, { size: 18, color: NAVY, weight: "800", align: "center", ls: 1.5 });
    T(ctx, "Gaawow Academy", 560, gy + 52, { size: 17, color: MUTED, weight: "500", align: "center" });
    T(ctx, m.rightLabel, 1000, gy + 28, { size: 18, color: NAVY, weight: "800", align: "center", ls: 1.5 });
    T(ctx, m.rightName, 1000, gy + 52, { size: 17, color: MUTED, weight: "500", align: "center", maxWidth: 250, min: 10 });
    ctx.save(); ctx.translate(780, gy - 16); ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fillStyle = gold(ctx, -70, -70, 70, 70); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 59, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke(); ctx.clip();
    if (logo) ctx.drawImage(logo, -50, -50, 100, 100); else T(ctx, "G", 0, 26, { size: 80, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.restore();
    T(ctx, "Computer-generated document — valid without a physical stamp.", 780, 944, { size: 14, color: MUTED, weight: "500", align: "center" });
  }

  /* ---------- public: render / download ---------- */
  async function render(kind, data) {
    await ensureFonts();
    const logo = await getLogo();
    const m = kind === "invoice" ? invoiceModel(data || {}) : paymentModel(data || {});
    const canvas = document.createElement("canvas"); canvas.width = W * SCALE; canvas.height = H * SCALE;
    const ctx = canvas.getContext("2d", { alpha: false }); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    draw(ctx, m, logo); canvas._model = m; return canvas;
  }
  function baseName(kind, canvas, data) {
    const m = canvas._model; return `GAAWOW-${kind === "invoice" ? "Invoice" : "Receipt"}-${safe(m.num)}-${safe(data.student_name)}`;
  }
  function saveBlobUrl(url, name) { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  async function download(kind, data, format) {
    const canvas = await render(kind, data); const base = baseName(kind, canvas, data);
    if (format === "png") { saveBlobUrl(canvas.toDataURL("image/png", 1.0), `${base}.png`); return; }
    if (format === "pdf") {
      const J = await getJsPdf(); const pdf = new J({ orientation: "landscape", unit: "mm", format: [MM_W, MM_H], compress: true });
      pdf.addImage(canvas.toDataURL("image/png", 1.0), "PNG", 0, 0, MM_W, MM_H, undefined, "FAST"); pdf.save(`${base}.pdf`); return;
    }
    throw new Error("Download format lama aqoonsan.");
  }
  function printCanvas(canvas) {
    const img = canvas.toDataURL("image/png", 1.0);
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f); const d = f.contentWindow.document;
    d.open(); d.write(`<!doctype html><html><head><title>GAAWOW</title><style>@page{size:${MM_W}mm ${MM_H}mm;margin:0}html,body{margin:0}img{display:block;width:${MM_W}mm;height:${MM_H}mm}</style></head><body><img id="i" src="${img}"></body></html>`); d.close();
    const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { console.error(e); } setTimeout(() => f.remove(), 60000); };
    const i = d.getElementById("i"); if (i.complete) setTimeout(go, 200); else i.onload = () => setTimeout(go, 200);
  }

  /* ---------- preview overlay ---------- */
  async function preview(kind, data) {
    const old = document.getElementById("gaawowReceiptOverlay"); if (old) old.remove();
    const ov = document.createElement("div"); ov.id = "gaawowReceiptOverlay";
    ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(5,15,45,.88);overflow:auto;padding:14px;font-family:Arial,sans-serif";
    ov.innerHTML = `
      <div style="max-width:820px;margin:0 auto">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;position:sticky;top:0;z-index:2;background:rgba(5,15,45,.95);padding:8px 0">
          <button data-a="png" style="flex:1;min-width:120px;border:0;border-radius:8px;padding:12px;font-weight:800;background:#16A34A;color:#fff;cursor:pointer">⬇ Download PNG</button>
          <button data-a="pdf" style="flex:1;min-width:120px;border:0;border-radius:8px;padding:12px;font-weight:800;background:#D4AF37;color:#111827;cursor:pointer">⬇ Download PDF</button>
          <button data-a="print" style="flex:1;min-width:100px;border:0;border-radius:8px;padding:12px;font-weight:800;background:#e5e7eb;color:#111827;cursor:pointer">Print</button>
          <button data-a="close" style="flex:1;min-width:90px;border:0;border-radius:8px;padding:12px;font-weight:800;background:#B91C1C;color:#fff;cursor:pointer">Close</button>
        </div>
        <div id="gaawowReceiptBody" style="background:#fff;border-radius:10px;overflow:hidden;min-height:200px;display:flex;align-items:center;justify-content:center;color:#0B1E63;font-weight:700">Preparing...</div>
      </div>`;
    document.body.appendChild(ov);
    let canvas = null;
    const close = () => ov.remove();
    ov.addEventListener("click", async e => {
      if (e.target === ov) return close();
      const a = e.target?.dataset?.a; if (!a) return;
      if (a === "close") return close();
      if (!canvas) return;
      const btn = e.target, txt = btn.textContent; btn.disabled = true;
      try {
        if (a === "print") printCanvas(canvas);
        else await download(kind, data, a);
      } catch (err) { alert(err.message || "Failed"); } finally { btn.disabled = false; btn.textContent = txt; }
    });
    try {
      canvas = await render(kind, data);
      const body = ov.querySelector("#gaawowReceiptBody"); body.innerHTML = "";
      const img = new Image(); img.src = canvas.toDataURL("image/png"); img.style.cssText = "width:100%;height:auto;display:block"; body.appendChild(img);
    } catch (err) { ov.querySelector("#gaawowReceiptBody").textContent = "Failed: " + (err.message || err); }
  }

  window.GaawowReceipt = {
    payment: d => preview("payment", d),
    invoice: d => preview("invoice", d),
    render, download,
    print: async (kind, data) => printCanvas(await render(kind, data))
  };
})();
