/* =========================================================
   GAAWOW EMS — receipts.js  (V2, new design)
   window.GaawowReceipt.payment(data, opts)   -> preview. opts.viewOnly = no download/print (students), opts.watermark = tracing text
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

  const DEFAULT_DIRECTOR = "Dr. Osmaan Mohamed Ibraahin";
  const autoRef = d => "REF-" + String(d.receipt_number || d.payment_reference || d.invoice_number || "").replace(/[^A-Za-z0-9]/g, "").slice(-10).toUpperCase();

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

  /* ---------- verification QR ---------- */
  function verifyUrlFor(d) {
    if (d.verify_url) return d.verify_url;
    try {
      const u = new URL("verify-receipt.html", location.href);
      return `${u.origin}${u.pathname}?no=${encodeURIComponent(d.receipt_number)}`;
    } catch (e) { return ""; }
  }
  function loadScript(src) { return new Promise((res, rej) => { const el = document.createElement("script"); el.src = src; el.onload = res; el.onerror = () => rej(new Error("script")); document.head.appendChild(el); }); }
  async function getQR(text) {
    if (!text) return null;
    if (typeof window.qrcode !== "function") {
      for (const src of ["https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js", "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"]) {
        try { await loadScript(src); if (typeof window.qrcode === "function") break; } catch (e) { /* try next */ }
      }
    }
    if (typeof window.qrcode !== "function") return null;
    const q = window.qrcode(0, "M"); q.addData(text); q.make(); return q;
  }
  function drawQR(ctx, q, x, y, size) {
    rr(ctx, x - 6, y - 6, size + 12, size + 12, 10); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
    const n = q.getModuleCount(), cell = size / n; ctx.fillStyle = NAVY;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(x + c * cell, y + r * cell, cell + 0.6, cell + 0.6);
  }
  function arcText(ctx, text, cx, cy, radius, font, color) {
    ctx.save(); ctx.font = font; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const chars = [...text], widths = chars.map(c => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0), extra = (2 * Math.PI * radius - total) / chars.length;
    let ang = -Math.PI / 2;
    chars.forEach((c, i) => {
      const w = widths[i] + extra, a = ang + (w / 2) / radius;
      ctx.save(); ctx.translate(cx + radius * Math.cos(a), cy + radius * Math.sin(a)); ctx.rotate(a + Math.PI / 2); ctx.fillText(c, 0, 0); ctx.restore();
      ang += w / radius;
    });
    ctx.restore();
  }

  /* ---------- models (official receipt = invoice + payment) ---------- */
  function historyRows(d, cur, officialNo) {
    const h = Array.isArray(d.history) ? d.history : [];
    const rows = h.map(x => ({ date: fdate(x.date), method: x.method || "—", ref: x.reference || (x.receipt_no ? "REF-" + String(x.receipt_no).replace(/[^A-Za-z0-9]/g, "").slice(-10).toUpperCase() : "—"), rno: x.receipt_no || "—", amount: money(x.amount, cur), current: !!x.current }));
    return rows;
  }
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
    let rows = historyRows(d, cur);
    if (!rows.length) rows = [{ date: fdate(d.payment_date), method: d.payment_method || "—", ref: d.transaction_reference || "—", rno: official ? d.receipt_number : "—", amount: money(amount, cur), current: true }];
    const ref = d.transaction_reference || d.payment_reference || autoRef(d);
    const summary = [];
    if (hasInv) { summary.push(["Amount Required", money(total, cur), INK]); summary.push(["Total Paid to Date", money(paid, cur), "#166534"]); }
    summary.push([official ? "This Payment" : "Payment Amount", money(amount, cur), NAVY, true]);
    if (hasInv) summary.push(["Remaining (Lagarawo)", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534", false, true]);
    return {
      verifyUrl: official ? verifyUrlFor(d) : "",
      title: official ? "OFFICIAL RECEIPT" : "PAYMENT RECORD", subtitle: official ? "RASIIDKA LACAG-BIXINTA" : "XOGTA LACAG-BIXINTA",
      num: official ? d.receipt_number : (d.payment_reference || "—"), numLabel: official ? "RECEIPT NO" : "REFERENCE",
      boxes: [
        { label: "RECEIVED FROM", name: d.student_name || "—", lines: [["Student ID", d.student_id_number || "—"], ["Phone", d.payer_phone || "—"]] },
        { label: "INVOICE DETAILS", lines: [["Invoice No", d.invoice_number || "—"], ["For", d.description || "Payment received"], ["Institution", d.institution_name || "—"]] },
        { label: "PAYMENT DETAILS", lines: [["Date", fdate(d.payment_date)], ["Method", d.payment_method || "—"], ["Reference", ref]] }
      ],
      tableTitle: "PAYMENT HISTORY — THIS INVOICE", rows, summaryTitle: "ACCOUNT SUMMARY", summary,
      banner: { l1: official ? "AMOUNT RECEIVED" : "AMOUNT", a1: money(amount, cur), l2: hasInv ? "REMAINING (LAGARAWO)" : "", a2: hasInv ? (bal > 0 ? money(bal, cur) : "CLEARED ✓") : "", c2: bal > 0 ? "#B91C1C" : "#166534", words: `${words(amount)} ${cur === "USD" ? "US dollars" : cur} only` },
      stamp, note: d.notes || "", sigLeft: d.director_name || DEFAULT_DIRECTOR, leftLabel: "FOUNDER & DIRECTOR", leftSub: d.finance_manager_name ? `Processed by: ${d.finance_manager_name}` : "Gaawow Academy",
      sigRight: d.payer_name || d.student_name || "", rightLabel: "STUDENT / PAYER", rightName: "Gaawow Academy Student",
      institution: d.institution_name || "Gaawow Academy"
    };
  }
  function invoiceModel(d) {
    const cur = d.currency || "USD", amount = Number(d.amount || 0), paid = Number(d.paid_amount || 0);
    const bal = d.balance !== undefined ? Number(d.balance) : Math.max(0, amount - paid);
    const st = String(d.status || "").toLowerCase();
    const stamp = bal <= 0 || st === "paid" ? { t: "PAID", c: "#166534" } : paid > 0 ? { t: "PARTIAL", c: "#B45309" } : { t: "UNPAID", c: "#B91C1C" };
    let rows = historyRows(d, cur);
    if (!rows.length) rows = [{ date: "—", method: "No payments yet", ref: "—", rno: "—", amount: money(0, cur), current: false }];
    return {
      title: "INVOICE", subtitle: "FAATUURADDA LACAGTA", num: d.invoice_number || "—", numLabel: "INVOICE NO",
      boxes: [
        { label: "BILLED TO", name: d.student_name || "—", lines: [["Student ID", d.student_id_number || "—"], ["Institution", d.institution_name || "—"]] },
        { label: "INVOICE DETAILS", lines: [["Invoice No", d.invoice_number || "—"], ["For", d.description || "Education fees"], ["Status", String(d.status || "—").toUpperCase()]] },
        { label: "DATES", lines: [["Issued", fdate(d.issue_date)], ["Due", fdate(d.due_date)], ["Currency", cur]] }
      ],
      tableTitle: "PAYMENTS RECEIVED", rows, summaryTitle: "ACCOUNT SUMMARY",
      summary: [["Amount Required", money(amount, cur), INK], ["Total Paid to Date", money(paid, cur), "#166534"], ["Remaining (Lagarawo)", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534", true, true]],
      banner: { l1: "TOTAL PAID", a1: money(paid, cur), l2: "REMAINING (LAGARAWO)", a2: bal > 0 ? money(bal, cur) : "CLEARED ✓", c2: bal > 0 ? "#B91C1C" : "#166534", words: `${words(bal)} ${cur === "USD" ? "US dollars" : cur} still due` },
      stamp, note: d.notes || "", sigLeft: d.director_name || DEFAULT_DIRECTOR, leftLabel: "FOUNDER & DIRECTOR", leftSub: d.finance_manager_name ? `Issued by: ${d.finance_manager_name}` : "Gaawow Academy",
      sigRight: d.payer_name || d.student_name || "", rightLabel: "STUDENT / PARENT", rightName: "Gaawow Academy Student",
      institution: d.institution_name || "Gaawow Academy"
    };
  }

  /* ---------- draw: formal landscape receipt ---------- */
  function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); }

  function draw(ctx, m, logo, opts) {
    opts = opts || {};
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.04; if (logo) ctx.drawImage(logo, 780 - 260, 560 - 260, 520, 520); ctx.restore();

    /* header band */
    const hg = ctx.createLinearGradient(0, 0, W, 0); hg.addColorStop(0, "#0A1A44"); hg.addColorStop(1, "#0B3A8C");
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, 168);
    ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(0, 168, W, 6);
    ctx.fillStyle = gold(ctx, 900, 0, 1100, 168); ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.moveTo(1010, 0); ctx.lineTo(1040, 0); ctx.lineTo(950, 168); ctx.lineTo(920, 168); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = .5; ctx.beginPath(); ctx.moveTo(1070, 0); ctx.lineTo(1082, 0); ctx.lineTo(992, 168); ctx.lineTo(980, 168); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    ctx.save(); ctx.beginPath(); ctx.arc(112, 84, 58, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = gold(ctx, 54, 26, 170, 142); ctx.stroke(); ctx.clip();
    if (logo) ctx.drawImage(logo, 58, 30, 108, 108); else T(ctx, "G", 112, 118, { size: 84, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.restore();
    T(ctx, "GAAWOW ACADEMY", 192, 76, { size: 48, family: SERIF, color: "#fff", weight: "800", ls: 1.5, maxWidth: 600 });
    T(ctx, "Ilayska Aqoonta iyo Xirfadda", 194, 110, { size: 23, color: "#F2D472", weight: "700", maxWidth: 520 });
    T(ctx, m.institution, 194, 140, { size: 17, color: "#C9D4F2", weight: "500", maxWidth: 520 });
    T(ctx, m.title, W - 50, 74, { size: 50, family: SERIF, color: "#fff", weight: "800", align: "right", ls: 2, maxWidth: 480, min: 24 });
    T(ctx, m.subtitle, W - 50, 106, { size: 19, color: "#F2D472", weight: "700", align: "right", ls: 3, maxWidth: 420, min: 11 });
    T(ctx, `${m.numLabel}:  ${m.num}`, W - 50, 144, { size: 22, color: "#fff", weight: "800", align: "right", maxWidth: 520, min: 12 });

    /* three info cards */
    const cardY = 198, cardH = 142, xs = [50, 546, 1042], ws = [470, 470, 444];
    m.boxes.forEach((b, i) => {
      const x = xs[i], w = ws[i];
      rr(ctx, x, cardY, w, cardH, 12); ctx.fillStyle = "#FFFEF9"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
      ctx.fillStyle = NAVY; rr(ctx, x, cardY, 8, cardH, 4); ctx.fill();
      T(ctx, b.label, x + 28, cardY + 30, { size: 15, color: GOLD_D, weight: "800", ls: 2.5 });
      let ly = cardY + 64;
      if (b.name) { T(ctx, b.name, x + 28, cardY + 70, { size: 38, family: SCRIPT, color: NAVY, weight: "400", stroke: .9, maxWidth: w - 50, min: 22 }); ly = cardY + 102; }
      b.lines.forEach((l, j) => {
        const yy = ly + j * 29;
        T(ctx, l[0].toUpperCase(), x + 28, yy, { size: 12.5, color: MUTED, weight: "700", ls: 1 });
        T(ctx, l[1], x + 132, yy, { size: 17, color: INK, weight: "700", maxWidth: w - 156, min: 10 });
      });
    });

    /* payment history table */
    const tx = 50, tw = 960, ty = 388;
    T(ctx, m.tableTitle, tx, ty - 12, { size: 15, color: GOLD_D, weight: "800", ls: 2.5 });
    rr(ctx, tx, ty, tw, 42, 8); ctx.fillStyle = hg; ctx.fill();
    const cx = [tx + 20, tx + 72, tx + 232, tx + 452, tx + 662, tx + tw - 20];
    ["#", "DATE", "METHOD", "REFERENCE", "RECEIPT NO", "AMOUNT"].forEach((h, i) => T(ctx, h, cx[i], ty + 27, { size: 14, color: "#fff", weight: "800", ls: 1.5, align: i === 5 ? "right" : "left" }));
    let rows = m.rows, extra = 0; if (rows.length > 5) { extra = rows.length - 5; rows = rows.slice(-5); }
    const rh = 46;
    rows.forEach((r, i) => {
      const y = ty + 42 + i * rh;
      if (r.current) { ctx.fillStyle = "#FFF3CC"; ctx.fillRect(tx, y, tw, rh); ctx.fillStyle = GOLD; ctx.fillRect(tx, y, 6, rh); }
      else if (i % 2) { ctx.fillStyle = "#F7F9FC"; ctx.fillRect(tx, y, tw, rh); }
      const wt = r.current ? "800" : "600";
      T(ctx, String(extra + i + 1), cx[0], y + 30, { size: 17, color: r.current ? GOLD_D : MUTED, weight: "800" });
      T(ctx, r.date, cx[1], y + 30, { size: 17, color: INK, weight: wt });
      T(ctx, r.method, cx[2], y + 30, { size: 17, color: INK, weight: wt, maxWidth: 205, min: 10 });
      T(ctx, r.ref, cx[3], y + 30, { size: 17, color: INK, weight: wt, maxWidth: 200, min: 9 });
      T(ctx, r.rno, cx[4], y + 30, { size: 15, color: INK, weight: wt, maxWidth: 190, min: 8 });
      T(ctx, r.amount, cx[5], y + 30, { size: 18, color: NAVY, weight: "800", align: "right", maxWidth: 150, min: 10 });
      ctx.fillStyle = "#EDE6CB"; ctx.fillRect(tx, y + rh - 1, tw, 1);
    });
    if (extra) T(ctx, `+ ${extra} earlier payment${extra > 1 ? "s" : ""}`, tx + 20, ty + 42 + rows.length * rh + 22, { size: 14, color: MUTED, weight: "600" });
    ctx.lineWidth = 2; ctx.strokeStyle = LINE; rr(ctx, tx, ty, tw, 42 + 5 * rh, 8); ctx.stroke();

    /* account summary */
    const sx = 1042, sw = 444;
    rr(ctx, sx, ty, sw, 42, 8); ctx.fillStyle = hg; ctx.fill();
    T(ctx, m.summaryTitle, sx + 20, ty + 27, { size: 14, color: "#fff", weight: "800", ls: 2 });
    const sh = 42 + 5 * rh; rr(ctx, sx, ty, sw, sh, 8); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
    const n = m.summary.length, srh = Math.min(62, (sh - 42) / n);
    m.summary.forEach((r, i) => {
      const y = ty + 42 + i * srh;
      if (r[3]) { ctx.fillStyle = "#FFF3CC"; ctx.fillRect(sx + 1, y, sw - 2, srh); }
      if (r[4]) { ctx.fillStyle = "#F4F6FB"; ctx.fillRect(sx + 1, y, sw - 2, srh); }
      T(ctx, r[0], sx + 22, y + srh / 2 + 7, { size: 19, color: MUTED, weight: "700", maxWidth: 190 });
      T(ctx, r[1], sx + sw - 22, y + srh / 2 + 8, { size: r[4] ? 26 : 22, color: r[2], weight: "800", align: "right", maxWidth: 220, min: 12 });
      ctx.fillStyle = "#EDE6CB"; ctx.fillRect(sx, y + srh - 1, sw, 1);
    });

    /* amount banner: received | remaining | stamp */
    const by = 672, bh = 100;
    rr(ctx, 50, by, W - 100, bh, 14); const bg = ctx.createLinearGradient(50, by, W - 50, by); bg.addColorStop(0, "#FFF8E1"); bg.addColorStop(1, "#F8E7A8"); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = gold(ctx, 50, by, W, by + bh); ctx.stroke();
    ctx.fillStyle = gold(ctx, 50, by, 70, by + bh); rr(ctx, 50, by, 10, bh, 5); ctx.fill();
    T(ctx, m.banner.l1, 86, by + 32, { size: 16, color: NAVY, weight: "800", ls: 3 });
    T(ctx, m.banner.a1, 86, by + 80, { size: 46, family: SERIF, color: NAVY, weight: "800", maxWidth: 380, min: 20 });
    if (m.banner.l2) {
      ctx.fillStyle = GOLD; ctx.fillRect(500, by + 16, 2, bh - 32);
      T(ctx, m.banner.l2, 530, by + 32, { size: 16, color: NAVY, weight: "800", ls: 3 });
      T(ctx, m.banner.a2, 530, by + 80, { size: 46, family: SERIF, color: m.banner.c2, weight: "800", maxWidth: 380, min: 20 });
      ctx.fillStyle = GOLD; ctx.fillRect(950, by + 16, 2, bh - 32);
    }
    T(ctx, "STATUS", 1220, by + 32, { size: 16, color: NAVY, weight: "800", ls: 3, align: "center" });
    T(ctx, m.stamp.t, 1220, by + 76, { size: 34, family: SERIF, color: m.stamp.c, weight: "800", align: "center", ls: 1, maxWidth: 440, min: 16 });
    T(ctx, `In words: ${m.banner.words}`, 50, by + bh + 28, { size: 18, color: NAVY, weight: "700", maxWidth: W - 100, min: 10 });
    if (m.note) T(ctx, `Note: ${m.note}`, 50, by + bh + 54, { size: 15, color: MUTED, weight: "600", maxWidth: W - 100, min: 9 });

    /* signatures (automatic) + seal */
    const gy = 892;
    ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(70, gy, 340, 3); ctx.fillRect(W - 410, gy, 340, 3);
    T(ctx, m.sigLeft, 240, gy - 10, { size: 36, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: .7, maxWidth: 330, min: 16 });
    T(ctx, m.leftLabel, 240, gy + 26, { size: 16, color: NAVY, weight: "800", align: "center", ls: 1.5 });
    T(ctx, m.leftSub, 240, gy + 48, { size: 14, color: MUTED, weight: "500", align: "center", maxWidth: 330, min: 9 });
    T(ctx, m.sigRight, W - 240, gy - 10, { size: 36, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: .7, maxWidth: 330, min: 16 });
    T(ctx, m.rightLabel, W - 240, gy + 26, { size: 16, color: NAVY, weight: "800", align: "center", ls: 1.5 });
    T(ctx, m.sigRight, W - 240, gy + 48, { size: 14, color: MUTED, weight: "500", align: "center", maxWidth: 330, min: 9 });
    /* centre stamp: professional golden seal (scalloped edge, double ring, arc text, logo, status ribbon) */
    ctx.save(); ctx.translate(780, gy - 40); ctx.rotate(-0.08);
    ctx.shadowColor = "rgba(120,85,10,.35)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.beginPath();
    for (let i = 0; i < 96; i++) { const r = i % 2 ? 76 : 82, a = (Math.PI * 2 * i) / 96; ctx.lineTo(r * Math.cos(a), r * Math.sin(a)); }
    ctx.closePath(); ctx.fillStyle = gold(ctx, -82, -82, 82, 82); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fillStyle = gold(ctx, 70, -70, -70, 70); ctx.fill();
    const face = ctx.createRadialGradient(-14, -18, 6, 0, 0, 66); face.addColorStop(0, "#FFF9E0"); face.addColorStop(1, "#F2DC8E");
    ctx.beginPath(); ctx.arc(0, 0, 65, 0, 7); ctx.fillStyle = face; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = "#8A650E"; ctx.beginPath(); ctx.arc(0, 0, 65, 0, 7); ctx.stroke();
    arcText(ctx, "GAAWOW ACADEMY ★ OFFICIAL RECEIPT ★ ", 0, 0, 54, `800 11px ${SANS}`, "#6B4D08");
    ctx.lineWidth = 1.2; ctx.strokeStyle = "#8A650E"; ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 61, 0, 7); ctx.lineWidth = 0.8; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 41, 0, 7); ctx.clip(); ctx.fillStyle = "#FFFDF3"; ctx.fillRect(-41, -41, 82, 82);
    ctx.globalAlpha = 0.92;
    if (logo) ctx.drawImage(logo, -39, -42, 78, 78); else T(ctx, "G", 0, 18, { size: 58, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.restore();
    const word = /^PAID/.test(m.stamp.t) ? "PAID" : /^PARTIAL/.test(m.stamp.t) ? "PARTIAL" : m.stamp.t;
    ctx.translate(0, 26); ctx.rotate(-0.12);
    ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.beginPath(); ctx.moveTo(-76, -17); ctx.lineTo(76, -17); ctx.lineTo(68, 0); ctx.lineTo(76, 17); ctx.lineTo(-76, 17); ctx.lineTo(-68, 0); ctx.closePath();
    ctx.fillStyle = m.stamp.c; ctx.fill(); ctx.shadowColor = "transparent";
    ctx.lineWidth = 2; ctx.strokeStyle = gold(ctx, -76, -17, 76, 17); ctx.stroke();
    T(ctx, word, 0, 8, { size: 23, family: SERIF, color: "#fff", weight: "800", align: "center", ls: 3, maxWidth: 108, min: 11 });
    ctx.restore();

    /* verification QR (official receipts) */
    if (opts.qr) {
      drawQR(ctx, opts.qr, 520, 800, 96);
      T(ctx, "SCAN TO VERIFY", 568, 922, { size: 12, color: NAVY, weight: "800", align: "center", ls: 1.5 });
    }
    T(ctx, "Thank you for your payment • Computer-generated document, valid without a physical stamp.", 780, 948, { size: 13, color: MUTED, weight: "500", align: "center", maxWidth: 900, min: 9 });

    /* footer */
    ctx.fillStyle = hg; ctx.fillRect(0, H - 62, W, 62); ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(0, H - 66, W, 4);
    T(ctx, `📍 ${CONTACT.address}`, 60, H - 24, { size: 19, color: "#fff", maxWidth: 400 });
    T(ctx, `📞 ${CONTACT.phones.join(" | ")}`, W / 2, H - 24, { size: 19, color: "#fff", align: "center", maxWidth: 480 });
    T(ctx, `✉ ${CONTACT.email}`, W - 60, H - 24, { size: 19, color: "#fff", align: "right", maxWidth: 400 });
    ctx.lineWidth = 3; ctx.strokeStyle = gold(ctx, 0, 0, W, H); ctx.strokeRect(8, 8, W - 16, H - 16);

    /* tracing watermark (view-only copies): who looked at it and when */
    if (opts.watermark) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      ctx.globalAlpha = 0.085; ctx.fillStyle = NAVY; ctx.font = `800 20px ${SANS}`; ctx.textBaseline = "middle";
      const tw = ctx.measureText(opts.watermark).width + 70;
      ctx.rotate(-0.42);
      for (let y = -400, row = 0; y < H + 600; y += 86, row++) for (let x = -700 + (row % 2) * tw / 2; x < W + 700; x += tw) ctx.fillText(opts.watermark, x, y);
      ctx.restore();
    }
  }

  /* ---------- public: render / download ---------- */
  async function render(kind, data, opts) {
    opts = opts || {};
    await ensureFonts();
    const logo = await getLogo();
    const m = kind === "invoice" ? invoiceModel(data || {}) : paymentModel(data || {});
    const canvas = document.createElement("canvas"); canvas.width = W * SCALE; canvas.height = H * SCALE;
    const ctx = canvas.getContext("2d", { alpha: false }); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const qr = m.verifyUrl ? await getQR(m.verifyUrl) : null;
    draw(ctx, m, logo, { qr, watermark: opts.watermark || "" }); canvas._model = m; return canvas;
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
  async function preview(kind, data, opts) {
    opts = opts || {};
    const viewOnly = !!opts.viewOnly;
    const old = document.getElementById("gaawowReceiptOverlay"); if (old) old.remove();
    const ov = document.createElement("div"); ov.id = "gaawowReceiptOverlay";
    ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(5,15,45,.88);overflow:auto;padding:14px;font-family:Arial,sans-serif" + (viewOnly ? ";-webkit-user-select:none;user-select:none;-webkit-touch-callout:none" : "");
    const btn = (a, bg, fg, label) => `<button data-a="${a}" style="flex:1;min-width:100px;border:0;border-radius:8px;padding:12px;font-weight:800;background:${bg};color:${fg};cursor:pointer">${label}</button>`;
    ov.innerHTML = `
      <div style="max-width:980px;margin:0 auto">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;position:sticky;top:0;z-index:2;background:rgba(5,15,45,.95);padding:8px 0">
          ${viewOnly ? `<div style="flex:3;color:#F2D472;font-weight:700;font-size:12px;align-self:center">👁 View only — download, print iyo screenshot lama oggola.</div>` : btn("png", "#16A34A", "#fff", "⬇ Download PNG") + btn("pdf", "#D4AF37", "#111827", "⬇ Download PDF") + btn("print", "#e5e7eb", "#111827", "Print")}
          ${btn("close", "#B91C1C", "#fff", "Close")}
        </div>
        <div id="gaawowReceiptBody" style="background:#fff;border-radius:10px;overflow:hidden;min-height:200px;display:flex;align-items:center;justify-content:center;color:#0B1E63;font-weight:700">Preparing...</div>
      </div>`;
    document.body.appendChild(ov);

    let canvas = null, shown = null;
    const cleanups = [];
    const close = () => { cleanups.forEach(f => f()); ov.remove(); };

    if (viewOnly) {
      const stop = e => e.preventDefault();
      ["contextmenu", "dragstart", "selectstart", "copy", "cut"].forEach(t => { ov.addEventListener(t, stop); });
      const keys = e => {
        const k = String(e.key || "").toLowerCase();
        if (k === "printscreen") { try { navigator.clipboard.writeText("GAAWOW — screenshots are not allowed."); } catch (x) { /* ignore */ } e.preventDefault(); }
        if ((e.ctrlKey || e.metaKey) && ["p", "s", "c", "u"].includes(k)) e.preventDefault();
      };
      document.addEventListener("keydown", keys, true); cleanups.push(() => document.removeEventListener("keydown", keys, true));
      /* hide the document whenever the page loses focus (screen-capture tools, app switcher, devtools overlays) */
      const hide = () => { if (shown) shown.style.filter = "blur(28px)"; };
      const reveal = () => { if (shown && document.visibilityState === "visible" && document.hasFocus()) shown.style.filter = "none"; };
      window.addEventListener("blur", hide); window.addEventListener("focus", reveal);
      document.addEventListener("visibilitychange", () => (document.hidden ? hide() : reveal()));
      cleanups.push(() => { window.removeEventListener("blur", hide); window.removeEventListener("focus", reveal); });
      const style = document.createElement("style"); style.textContent = "@media print{body *{display:none!important}}";
      ov.appendChild(style);
    }

    ov.addEventListener("click", async e => {
      if (e.target === ov) return close();
      const a = e.target?.dataset?.a; if (!a) return;
      if (a === "close") return close();
      if (!canvas || viewOnly) return;
      const b = e.target, txt = b.textContent; b.disabled = true;
      try {
        if (a === "print") printCanvas(canvas);
        else await download(kind, data, a);
      } catch (err) { alert(err.message || "Failed"); } finally { b.disabled = false; b.textContent = txt; }
    });

    try {
      canvas = await render(kind, data, { watermark: opts.watermark || "" });
      const body = ov.querySelector("#gaawowReceiptBody"); body.innerHTML = "";
      if (viewOnly) {
        /* a <canvas> (not an <img>) so there is no "save image" menu */
        const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
        c.getContext("2d").drawImage(canvas, 0, 0);
        c.style.cssText = "width:100%;height:auto;display:block;pointer-events:none;transition:filter .15s";
        body.appendChild(c); shown = c;
        canvas = null;   /* keep no downloadable copy reachable from the UI */
      } else {
        const img = new Image(); img.src = canvas.toDataURL("image/png"); img.style.cssText = "width:100%;height:auto;display:block"; body.appendChild(img);
      }
    } catch (err) { ov.querySelector("#gaawowReceiptBody").textContent = "Failed: " + (err.message || err); }
  }

  window.GaawowReceipt = {
    payment: (d, o) => preview("payment", d, o),
    invoice: (d, o) => preview("invoice", d, o),
    render, download,
    print: async (kind, data) => printCanvas(await render(kind, data))
  };
})();
