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
  const W = 1240, H = 1754, SCALE = 2, MM_W = 210, MM_H = 297;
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
      subtitle: official ? "RASIIDKA LACAG-BIXINTA" : "XOGTA LACAG-BIXINTA — MA AHA RASIID RASMI AH",
      numLabel: official ? "RECEIPT NO" : "REFERENCE",
      num: official ? d.receipt_number : (d.payment_reference || "—"),
      date: d.payment_date, party: d.student_name, partyLabel: "RECEIVED FROM",
      cols: [["STUDENT ID", d.student_id_number || "—"], ["INVOICE NO", d.invoice_number || "—"], ["PHONE", d.payer_phone || "—"]],
      heads: ["DESCRIPTION", "PAYMENT METHOD", "AMOUNT"],
      desc: d.description || "Payment received", mid: d.payment_method || "—",
      midSub: d.transaction_reference ? `Ref: ${d.transaction_reference}` : "", amountText: money(amount, cur),
      summary: hasInv ? [["Invoice Total", money(total, cur), INK], ["Total Paid to Date", money(paid, cur), INK], ["Balance Due", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534"]] : [],
      bannerLabel: official ? "AMOUNT RECEIVED" : "AMOUNT", bannerSub: cur === "USD" ? "US Dollars" : cur,
      bannerAmount: money(amount, cur), words: `${words(amount)} ${cur === "USD" ? "dollars" : cur} only`,
      stamp, note: d.notes || "",
      sigLeft: d.finance_manager_name || d.reviewed_by || "", leftLabel: "RECEIVED BY", rightLabel: "PAYER SIGNATURE", rightName: d.payer_name || d.student_name || "",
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
      party: d.student_name, partyLabel: "BILLED TO",
      cols: [["STUDENT ID", d.student_id_number || "—"], ["INSTITUTION", d.institution_name || "—"], ["DUE DATE", fdate(d.due_date)]],
      heads: ["DESCRIPTION", "STATUS", "AMOUNT"], desc: d.description || "Education fees", mid: (d.status || "—").toString().toUpperCase(), midSub: "",
      amountText: money(amount, cur),
      summary: [["Invoice Total", money(amount, cur), INK], ["Paid to Date", money(paid, cur), "#166534"], ["Balance Due", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534"]],
      bannerLabel: "BALANCE DUE", bannerSub: cur === "USD" ? "US Dollars" : cur, bannerAmount: money(bal, cur),
      words: `${words(bal)} ${cur === "USD" ? "dollars" : cur} only`, stamp, note: d.notes || "",
      sigLeft: d.finance_manager_name || "", leftLabel: "ISSUED BY", rightLabel: "STUDENT / PARENT", rightName: d.payer_name || d.student_name || "",
      institution: d.institution_name || "Gaawow Academy"
    };
  }

  /* ---------- draw ---------- */
  function draw(ctx, m, logo) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#FFFFFF"); bg.addColorStop(1, "#FFFCF2"); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.06;
    if (logo) ctx.drawImage(logo, W / 2 - 330, 640, 660, 660); else { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(W / 2, 970, 300, 0, 7); ctx.fill(); }
    ctx.restore();

    const hg = ctx.createLinearGradient(0, 0, W, 0); hg.addColorStop(0, NAVY); hg.addColorStop(1, NAVY2);
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, 250);
    ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(0, 250, W, 12);
    ctx.fillStyle = gold(ctx, W - 420, 0, W, 250);
    ctx.beginPath(); ctx.moveTo(W - 240, 0); ctx.lineTo(W - 190, 0); ctx.lineTo(W - 380, 250); ctx.lineTo(W - 430, 250); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = .55; ctx.beginPath(); ctx.moveTo(W - 140, 0); ctx.lineTo(W - 115, 0); ctx.lineTo(W - 305, 250); ctx.lineTo(W - 330, 250); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;

    ctx.save(); ctx.beginPath(); ctx.arc(150, 125, 82, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = gold(ctx, 70, 40, 230, 210); ctx.stroke(); ctx.clip();
    if (logo) ctx.drawImage(logo, 82, 57, 136, 136); else T(ctx, "G", 150, 160, { size: 110, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.restore();
    T(ctx, "GAAWOW ACADEMY", 270, 118, { size: 58, family: SERIF, color: "#fff", weight: "800", ls: 2, maxWidth: 600 });
    T(ctx, "Ilayska Aqoonta iyo Xirfadda", 272, 166, { size: 28, color: "#F2D472", weight: "600", maxWidth: 560 });
    T(ctx, m.institution, 272, 206, { size: 20, color: "#C9D4F2", weight: "500", maxWidth: 520 });

    T(ctx, m.title, W / 2, 345, { size: 66, family: SERIF, color: NAVY, weight: "800", align: "center", ls: 3, maxWidth: W - 160 });
    T(ctx, m.subtitle, W / 2, 392, { size: 26, family: SERIF, color: GOLD_D, weight: "700", align: "center", ls: 4, maxWidth: W - 160, min: 14 });
    ctx.fillStyle = gold(ctx, 300, 0, 940, 0); ctx.fillRect(W / 2 - 260, 410, 520, 3);
    ctx.save(); ctx.translate(W / 2, 411.5); ctx.rotate(Math.PI / 4); ctx.fillRect(-8, -8, 16, 16); ctx.restore();

    rr(ctx, 70, 445, W - 140, 86, 14); ctx.fillStyle = "#F4F6FB"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
    T(ctx, m.numLabel, 100, 481, { size: 17, color: MUTED, weight: "700", ls: 2 });
    T(ctx, m.num, 100, 515, { size: 30, color: NAVY, weight: "800", maxWidth: 560 });
    T(ctx, "DATE", W - 100, 481, { size: 17, color: MUTED, weight: "700", align: "right", ls: 2 });
    T(ctx, fdate(m.date), W - 100, 515, { size: 30, color: NAVY, weight: "800", align: "right" });

    T(ctx, m.partyLabel, 70, 590, { size: 19, color: GOLD_D, weight: "800", ls: 3 });
    rr(ctx, 70, 606, W - 140, 190, 16); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = gold(ctx, 70, 606, W, 800); ctx.stroke();
    T(ctx, m.party || "—", 105, 668, { size: 46, family: SCRIPT, color: NAVY, weight: "400", stroke: 1.2, maxWidth: 700, min: 28 });
    m.cols.forEach((c, i) => { const x = 105 + i * 345; T(ctx, c[0], x, 725, { size: 15, color: MUTED, weight: "700", ls: 2 }); T(ctx, c[1], x, 762, { size: 25, color: INK, weight: "700", maxWidth: 320, min: 13 }); });

    const ty = 840;
    rr(ctx, 70, ty, W - 140, 58, 12); ctx.fillStyle = hg; ctx.fill();
    T(ctx, m.heads[0], 100, ty + 37, { size: 18, color: "#fff", weight: "700", ls: 2 });
    T(ctx, m.heads[1], 700, ty + 37, { size: 18, color: "#fff", weight: "700", ls: 2 });
    T(ctx, m.heads[2], W - 100, ty + 37, { size: 18, color: "#fff", weight: "700", ls: 2, align: "right" });
    wrap(ctx, m.desc, 540, `600 25px ${SANS}`).slice(0, 2).forEach((l, i) => T(ctx, l, 100, ty + 108 + i * 34, { size: 25, color: INK, weight: "600" }));
    T(ctx, m.mid, 700, ty + 108, { size: 25, color: INK, weight: "600", maxWidth: 260 });
    if (m.midSub) T(ctx, m.midSub, 700, ty + 142, { size: 19, color: MUTED, weight: "500", maxWidth: 300 });
    T(ctx, m.amountText, W - 100, ty + 108, { size: 27, color: NAVY, weight: "800", align: "right", maxWidth: 260 });
    ctx.fillStyle = LINE; ctx.fillRect(70, ty + 172, W - 140, 2);

    const sy = ty + 205;
    m.summary.forEach((r, i) => { const y = sy + i * 50; T(ctx, r[0], 700, y + 30, { size: 22, color: MUTED, weight: "600" }); T(ctx, r[1], W - 100, y + 30, { size: 24, color: r[2], weight: "800", align: "right" }); ctx.fillStyle = "#EEE6C6"; ctx.fillRect(700, y + 44, W - 800, 1.5); });

    const by = sy + 175;
    rr(ctx, 70, by, W - 140, 120, 18); ctx.fillStyle = gold(ctx, 70, by, W, by + 120); ctx.fill();
    T(ctx, m.bannerLabel, 110, by + 48, { size: 22, color: NAVY, weight: "800", ls: 3 });
    T(ctx, m.bannerSub, 110, by + 86, { size: 20, color: "#4B3A06", weight: "600" });
    T(ctx, m.bannerAmount, W - 110, by + 82, { size: 62, family: SERIF, color: NAVY, weight: "800", align: "right", maxWidth: 640, min: 30 });
    T(ctx, m.words, 70, by + 152, { size: 21, color: MUTED, weight: "600", maxWidth: W - 140, min: 12 });

    ctx.save(); ctx.translate(250, sy + 70); ctx.rotate(-0.22); ctx.lineWidth = 7; ctx.strokeStyle = m.stamp.c; ctx.globalAlpha = .88;
    rr(ctx, -165, -52, 330, 104, 14); ctx.stroke(); ctx.lineWidth = 2.5; rr(ctx, -156, -43, 312, 86, 10); ctx.stroke();
    T(ctx, m.stamp.t, 0, 12, { size: 40, family: SERIF, color: m.stamp.c, weight: "800", align: "center", ls: 2, maxWidth: 290, min: 18 });
    ctx.restore();

    if (m.note) { T(ctx, "NOTE", 70, by + 190, { size: 15, color: GOLD_D, weight: "800", ls: 3 }); wrap(ctx, m.note, W - 180, `500 20px ${SANS}`).slice(0, 2).forEach((l, i) => T(ctx, l, 70, by + 216 + i * 26, { size: 20, color: INK, weight: "500" })); }

    const gy = 1512;
    ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(110, gy, 360, 3); ctx.fillRect(W - 470, gy, 360, 3);
    if (m.sigLeft) T(ctx, m.sigLeft, 290, gy - 14, { size: 42, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: .8, maxWidth: 340, min: 22 });
    T(ctx, m.leftLabel, 290, gy + 36, { size: 19, color: NAVY, weight: "800", align: "center", ls: 2 });
    T(ctx, "Gaawow Academy", 290, gy + 62, { size: 18, color: MUTED, weight: "500", align: "center" });
    T(ctx, m.rightLabel, W - 290, gy + 36, { size: 19, color: NAVY, weight: "800", align: "center", ls: 2 });
    T(ctx, m.rightName, W - 290, gy + 62, { size: 18, color: MUTED, weight: "500", align: "center", maxWidth: 340, min: 11 });

    ctx.save(); ctx.translate(W / 2, gy - 20); ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fillStyle = gold(ctx, -70, -70, 70, 70); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke(); ctx.clip();
    if (logo) ctx.drawImage(logo, -48, -48, 96, 96); else T(ctx, "G", 0, 24, { size: 76, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.restore();

    T(ctx, "This is a computer-generated document and is valid without a physical stamp.", W / 2, 1636, { size: 17, color: MUTED, weight: "500", align: "center" });
    ctx.fillStyle = hg; ctx.fillRect(0, 1650, W, 104); ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(0, 1650, W, 5);
    T(ctx, `📍 ${CONTACT.address}`, 70, 1715, { size: 20, color: "#fff", maxWidth: 330 });
    T(ctx, `📞 ${CONTACT.phones.join(" | ")}`, W / 2, 1715, { size: 20, color: "#fff", align: "center", maxWidth: 440 });
    T(ctx, `✉ ${CONTACT.email}`, W - 70, 1715, { size: 20, color: "#fff", align: "right", maxWidth: 330 });
    ctx.lineWidth = 4; ctx.strokeStyle = gold(ctx, 0, 0, W, H); ctx.strokeRect(10, 10, W - 20, H - 20);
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
      const J = await getJsPdf(); const pdf = new J({ orientation: "portrait", unit: "mm", format: [MM_W, MM_H], compress: true });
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
    render, download
  };
})();
