/* GAAWOW EMS: official PDFs, vector, print quality.
   Designs: completion, training, diploma, seminar (A4 landscape), authentication (A4 portrait).
   Needs jsPDF 2.5.1 (window.jspdf) and qrcode-generator 1.4.4 (window.qrcode). */
(function (root) {
  "use strict";
  var SITE = "https://gaawowacademy-dotcom.github.io/GAAWOW-EMS/";
  var DIRECTOR = { name: "Dr Osmaan Mohamed Ibraahin", title: "Founder & Director", org: "GAAWOW Academy" };
  var DEFAULT_REGISTRAR = "Eng. Moscab Osmaan Mohamed";
  var NAVY = [11, 30, 99], BLUE = [11, 77, 162], GOLD = [212, 175, 55], GOLDTXT = [150, 114, 12], GREY = [90, 100, 120], INK = [20, 28, 50];
  var FOOT = "Burhakaba, Bay, Somalia   |   +252 615 228 824 / +252 625 228 824   |   www.gaawowacademy.com";
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var KINDS = {
    completion: { land: 1, a: "CERTIFICATE", b: "OF COMPLETION", lead: "has successfully completed the programme of study in", tail: ["with dedication and excellence.", "We congratulate them on this achievement."], badge: ["EXCELLENCE", "IN EDUCATION &", "EMPOWERMENT"] },
    training:   { land: 1, a: "CERTIFICATE", b: "OF TRAINING", lead: "has successfully completed the training programme in", tail: ["and has demonstrated the required competencies.", "We congratulate them on this achievement."], badge: ["PRACTICAL", "SKILLS &", "COMPETENCE"] },
    diploma:    { land: 1, ribbon: "DIPLOMA", sub: "", lead: "has satisfied all requirements of the programme of study in", tail: ["and is awarded this Diploma by GAAWOW Academy."], badge: ["EXCELLENCE", "IN EDUCATION"] },
    seminar:    { land: 1, ribbon: "CERTIFICATE", sub: "OF SEMINAR PARTICIPATION", lead: "has successfully participated in and completed the seminar on", tail: ["organized by GAAWOW ACADEMY."], badge: ["ACADEMIC", "SEMINAR"], blue: 1 },
    authentication: { land: 0 }
  };

  function fmt(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? (+m[3]) + " " + MONTHS[+m[2] - 1] + " " + m[1] : ""; }
  function clean(s) {
    s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    if (/[^\u0020-\u007E\u00A0-\u00FF\u2018\u2019\u201C\u201D\u2013\u2014]/.test(s)) throw new Error("This text has characters the PDF font cannot print (for example Arabic script): " + s);
    return s;
  }
  function kindFor(sourceType, row) {
    if (sourceType === "seminar") return "seminar";
    var t = String(row.certificate_type || "").toLowerCase();
    return t === "diploma" ? "diploma" : t === "training" ? "training" : t === "authentication_letter" ? "authentication" : "completion";
  }
  function urlFor(kind, code, uuid) {
    if (kind === "seminar") return SITE + "verify.html?s=" + encodeURIComponent(code);
    if (kind === "authentication") return SITE + "authentication-letter.html?code=" + encodeURIComponent(code) + (uuid ? "&id=" + encodeURIComponent(uuid) : "");
    return SITE + "verify.html?code=" + encodeURIComponent(code);
  }
  var col = function (d, c, t) { (t === "draw" ? d.setDrawColor : t === "text" ? d.setTextColor : d.setFillColor).call(d, c[0], c[1], c[2]); };

  /* ---------- drawing helpers ---------- */
  function path(d, start, segs, style) {   // absolute coords: ["L",x,y] or ["C",x1,y1,x2,y2,x,y]
    var cx = start[0], cy = start[1], rel = segs.map(function (s) {
      var r = s[0] === "L" ? [s[1] - cx, s[2] - cy] : [s[1] - cx, s[2] - cy, s[3] - cx, s[4] - cy, s[5] - cx, s[6] - cy];
      cx = s[s.length - 2]; cy = s[s.length - 1]; return r;
    });
    d.lines(rel, start[0], start[1], [1, 1], style, true);
  }
  function diamond(d, x, y, r, c) { col(d, c); path(d, [x, y - r], [["L", x + r, y], ["L", x, y + r], ["L", x - r, y]], "F"); }
  function swoosh(d, W, H, fx, fy, s, c) {
    var X = function (x) { return fx ? W - x : x; }, Y = function (y) { return fy ? H - y : y; };
    col(d, c); path(d, [X(0), Y(0)], [["L", X(s), Y(0)], ["C", X(s * .66), Y(s * .08), X(s * .28), Y(s * .33), X(0), Y(s)]], "F");
    col(d, GOLD); path(d, [X(s), Y(0)], [["C", X(s * .66), Y(s * .08), X(s * .28), Y(s * .33), X(0), Y(s)], ["L", X(0), Y(s * 1.09)], ["C", X(s * .31), Y(s * .38), X(s * .69), Y(s * .11), X(s * 1.09), Y(0)]], "F");
    col(d, GOLD, "draw"); d.setLineWidth(0.5);
    path(d, [X(s * 1.17), Y(0)], [["C", X(s * .73), Y(s * .14), X(s * .35), Y(s * .44), X(0), Y(s * 1.18)]], "S");
  }
  function text(d, t, x, y, size, font, style, c, o) {
    d.setFont(font, style); d.setFontSize(size); col(d, c, "text"); o = o || {};
    var cs = o.cs || 0; d.text(t, x - (o.align === "center" || !o.align ? 0 : 0) - ((o.align || "center") === "center" ? t.length * cs / 2 : 0), y, { align: o.align || "center", charSpace: cs });
  }
  function fit(d, t, maxW, size, min, font, style, cs) {
    d.setFont(font, style);
    while (size > min) { d.setFontSize(size); if (d.getTextWidth(t) + t.length * (cs || 0) <= maxW) break; size -= 0.5; }
    return size;
  }
  function qr(d, t, x, y, size, frame) {
    var q = root.qrcode(0, "M"); q.addData(t); q.make();
    var n = q.getModuleCount(), quiet = 2, cell = size / (n + quiet * 2);
    col(d, [255, 255, 255]); d.rect(x, y, size, size, "F"); col(d, NAVY);
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d.rect(x + (c + quiet) * cell, y + (r + quiet) * cell, cell + 0.02, cell + 0.02, "F");
    if (frame !== false) { col(d, GOLD, "draw"); d.setLineWidth(0.5); d.rect(x - 0.6, y - 0.6, size + 1.2, size + 1.2, "S"); }
  }
  function ribbonTails(d, x, y, c, L) {
    L = L || 17;
    col(d, c); path(d, [x - 9, y], [["L", x - 2, y], ["L", x - 5, y + L], ["L", x - 9, y + L * .76], ["L", x - 13, y + L]], "F");
    path(d, [x + 2, y], [["L", x + 9, y], ["L", x + 13, y + L], ["L", x + 9, y + L * .76], ["L", x + 5, y + L]], "F");
  }
  function badge(d, x, y, r, lines, c) {
    ribbonTails(d, x, y + r * .6, GOLD);
    col(d, GOLD); for (var i = 0; i < 28; i++) { var a = i * Math.PI / 14; d.circle(x + (r + .6) * Math.cos(a), y + (r + .6) * Math.sin(a), 1.25, "F"); }
    d.circle(x, y, r, "F"); col(d, [250, 235, 170]); d.circle(x, y, r - 1.6, "F"); col(d, c); d.circle(x, y, r - 2.6, "F");
    lines.forEach(function (l, i) { text(d, l, x, y + (i - (lines.length - 1) / 2) * 3.2 + 1, 5.6, "helvetica", "bold", [255, 255, 255]); });
    col(d, GOLD); diamond(d, x, y - r + 5, 1.1, GOLD);
  }
  function seal(d, x, y, logo) {
    ribbonTails(d, x, y + 8, GOLD, 11);
    col(d, GOLD); for (var i = 0; i < 30; i++) { var a = i * Math.PI / 15; d.circle(x + 11.6 * Math.cos(a), y + 11.6 * Math.sin(a), 1.3, "F"); }
    d.circle(x, y, 11, "F"); col(d, [255, 255, 255]); d.circle(x, y, 9.4, "F");
    if (logo) d.addImage(logo, "PNG", x - 8.2, y - 8.2, 16.4, 16.4);
  }
  function photo(d, img, x, y, r, rect) {   // circular (r) or portrait rectangle (r = width)
    if (rect) {
      var w = r, h = r * 1.28; col(d, GOLD, "draw"); d.setLineWidth(0.9); col(d, [238, 242, 250]);
      d.roundedRect(x, y, w, h, 2, 2, "FD");
      if (img) d.addImage(img, "JPEG", x + 1, y + 1, w - 2, h - 2);
      else { col(d, [150, 170, 205]); d.circle(x + w / 2, y + h * .38, w * .17, "F"); d.ellipse(x + w / 2, y + h * .78, w * .3, h * .17, "F"); text(d, "STUDENT PHOTO", x + w / 2, y + h - 4, 6, "helvetica", "bold", [120, 140, 180]); }
      return;
    }
    col(d, GOLD); d.circle(x, y, r + 2.2, "F"); col(d, NAVY); d.circle(x, y, r + 1.2, "F"); col(d, [235, 238, 245]); d.circle(x, y, r, "F");
    if (img) d.addImage(img, "PNG", x - r, y - r, 2 * r, 2 * r);
    else { col(d, [150, 150, 160]); d.circle(x, y - r * .22, r * .3, "F"); d.ellipse(x, y + r * .66, r * .52, r * .26, "F"); }
  }
  function footer(d, W, H, h) {
    col(d, NAVY); d.rect(0, H - h, W, h, "F"); col(d, GOLD); d.rect(0, H - h, W, .8, "F");
    text(d, FOOT, W / 2, H - h / 2 + 1.2, 8.2, "helvetica", "normal", [255, 255, 255], { cs: .1 });
  }
  function sigBlock(d, cx, y, assets, name, title, org, withImg) {
    if (withImg && assets && assets.signature) {
      var ip = d.getImageProperties(assets.signature), sc = Math.min(38 / ip.width, 14 / ip.height), iw = ip.width * sc, ih = ip.height * sc;
      d.addImage(assets.signature, "PNG", cx - iw / 2, y - 1 - ih, iw, ih);
    }
    col(d, NAVY, "draw"); d.setLineWidth(.35); d.line(cx - 30, y, cx + 30, y);
    text(d, name, cx, y + 5, 9.6, "times", "bold", NAVY);
    text(d, title, cx, y + 9.4, 8, "times", "bold", GOLDTXT);
    if (org) text(d, org, cx, y + 13, 7.6, "times", "italic", GREY);
  }
  function lines(d, arr, x, y, size, font, style, c, lh, w) {
    d.setFont(font, style); d.setFontSize(size); col(d, c, "text");
    var out = []; arr.forEach(function (s) { out = out.concat(d.splitTextToSize(s, w)); });
    out.forEach(function (l, i) { d.text(l, x, y + i * lh); }); return out.length;
  }

  /* ---------- landscape designs ---------- */
  function sidePanel(d, rec, k, A, url) {
    var W = 297, H = 210, cx = 158;
    col(d, [251, 250, 246]); d.rect(0, 0, W, H, "F");
    swoosh(d, W, H, 0, 0, 78, NAVY); swoosh(d, W, H, 1, 1, 52, NAVY);
    col(d, GOLD, "draw"); d.setLineWidth(.3); d.rect(4, 4, W - 8, H - 8, "S");
    footer(d, W, H, 12);
    if (A.logo) d.addImage(A.logo, "PNG", 88, 9, 21, 21);
    text(d, "GAAWOW ACADEMY", cx + 12, 24, 30, "helvetica", "bold", NAVY, { cs: .6 });
    text(d, "Ilayska Aqoonta iyo Xirfadda", cx + 12, 32, 14, "times", "italic", GOLDTXT);
    col(d, GOLD, "draw"); d.setLineWidth(.4); d.line(cx - 40, 36, cx + 64, 36); diamond(d, cx + 12, 36, 1.4, GOLD);
    badge(d, 268, 24, 12, k.badge, NAVY);
    text(d, k.a, cx, 60, 46, "times", "bold", NAVY, { cs: 3 });
    text(d, k.b, cx, 72, 22, "times", "bold", GOLDTXT, { cs: 2.4 });
    col(d, GOLD, "draw"); d.line(cx - 78, 70, cx - 50, 70); d.line(cx + 50, 70, cx + 78, 70);
    text(d, "THIS IS TO CERTIFY THAT", cx, 86, 10.5, "helvetica", "bold", NAVY, { cs: .6 });
    var ns = fit(d, rec.name, 146, 34, 16, "times", "bolditalic"); text(d, rec.name, cx, 101, ns, "times", "bolditalic", NAVY);
    col(d, GOLD, "draw"); d.line(cx - 70, 105.5, cx + 70, 105.5); diamond(d, cx, 105.5, 1.3, GOLD);
    text(d, k.lead, cx, 114, 11.5, "helvetica", "normal", INK);
    var ts = fit(d, rec.title, 146, 19, 11, "times", "bold"), tl = d.splitTextToSize(rec.title, 146).slice(0, 2); d.setFontSize(tl.length > 1 ? Math.min(ts, 15) : ts);
    tl.forEach(function (l, i) { text(d, l, cx, 125 + i * 7, tl.length > 1 ? Math.min(ts, 15) : ts, "times", "bold", NAVY); });
    var y = 125 + (tl.length - 1) * 7 + 9; k.tail.forEach(function (t, i) { text(d, t, cx, y + i * 6, 11, "helvetica", "normal", INK); });
    /* left column */
    photo(d, A.photo, 42, 62, 22);
    var rows = [["STUDENT ID", rec.student_code || "-"], ["CERTIFICATE NO", rec.certificate_no], ["PROGRAMME", rec.title], ["DATE STARTED", fmt(rec.date_started)], ["DATE ISSUED", fmt(rec.issue_date)], ["VERIFICATION", "Scan the QR code"]]
      .filter(function (r) { return r[1]; }), yy = 98;
    rows.forEach(function (r) {
      text(d, r[0], 16, yy, 7, "helvetica", "bold", NAVY, { align: "left", cs: .3 });
      var n = lines(d, [r[1]], 16, yy + 5, 9, "helvetica", "normal", INK, 4, 52); if (n > 2) n = 2;
      col(d, GOLD, "draw"); d.setLineWidth(.25); d.line(15, yy + 5 + n * 4 - 1, 68, yy + 5 + n * 4 - 1); yy += 9 + n * 4 + 1.2;
    });
    col(d, GOLD, "draw"); d.line(76, 98, 76, 178);
    /* right column */
    qr(d, url, 245, 92, 36); col(d, NAVY); d.roundedRect(243, 132, 40, 7, 1.5, 1.5, "F");
    text(d, "VERIFY CERTIFICATE", 263, 136.8, 7.2, "helvetica", "bold", [255, 255, 255]);
    text(d, "Code: " + rec.verify_code, 263, 144, 7.2, "helvetica", "bold", NAVY);
    d.setFont("helvetica", "normal"); d.setFontSize(6.6); col(d, GREY, "text");
    d.splitTextToSize("Scan the QR code or open the link printed below to check this certificate online.", 38).forEach(function (l, i) { d.text(l, 263, 149 + i * 3.4, { align: "center" }); });
    /* bottom */
    sigBlock(d, 106, 178, A, DIRECTOR.name, DIRECTOR.title, DIRECTOR.org, true);
    seal(d, 158, 166, A.logo);
    sigBlock(d, 210, 178, A, rec.registrar || DEFAULT_REGISTRAR, "Academic Head", DIRECTOR.org, false);
    text(d, url, 158, 195.4, 6.2, "helvetica", "normal", GREY);
  }

  function ribbonDesign(d, rec, k, A, url) {
    var W = 297, H = 210, cx = W / 2, pri = k.blue ? BLUE : NAVY;
    col(d, pri); d.rect(0, 0, W, H, "F"); col(d, GOLD); d.rect(5, 5, W - 10, H - 10, "F"); col(d, [255, 255, 255]); d.rect(6.4, 6.4, W - 12.8, H - 12.8, "F");
    col(d, pri, "draw"); d.setLineWidth(.35); d.rect(9, 9, W - 18, H - 18, "S");
    swoosh(d, W, H, 0, 0, 42, pri); swoosh(d, W, H, 1, 1, 42, pri);
    if (A.logo) d.addImage(A.logo, "PNG", 21, 17, 30, 30);
    text(d, "GAAWOW ACADEMY", cx, 28, 32, "times", "bold", NAVY, { cs: .6 });
    text(d, "ILAYSKA AQOONTA IYO XIRFADDA", cx, 38, 15, "times", "bold", NAVY, { cs: .6 });
    col(d, GOLD, "draw"); d.setLineWidth(.6); d.line(cx - 85, 43, cx + 85, 43);
    /* ribbon banner */
    var by = 49, bh = k.sub ? 20 : 16;
    col(d, [8, 22, 76]); path(d, [cx - 78, by + 3], [["L", cx - 60, by + 3], ["L", cx - 60, by + bh + 3], ["L", cx - 78, by + bh + 3], ["L", cx - 71, by + bh / 2 + 3]], "F");
    path(d, [cx + 78, by + 3], [["L", cx + 60, by + 3], ["L", cx + 60, by + bh + 3], ["L", cx + 78, by + bh + 3], ["L", cx + 71, by + bh / 2 + 3]], "F");
    col(d, pri); d.rect(cx - 66, by, 132, bh, "F"); col(d, GOLD, "draw"); d.setLineWidth(.5); d.rect(cx - 64.5, by + 1.5, 129, bh - 3, "S");
    text(d, k.ribbon, cx, by + (k.sub ? 10.5 : 11.2), k.sub ? 22 : 28, "times", "bold", GOLD, { cs: 2 });
    if (k.sub) text(d, k.sub, cx, by + 16.4, 9.5, "times", "bold", [255, 255, 255], { cs: 1.4 });
    diamond(d, cx - 58, by + bh / 2, 1.6, GOLD); diamond(d, cx + 58, by + bh / 2, 1.6, GOLD);
    badge(d, 38, 100, 14, k.badge, pri);
    photo(d, A.photo, 259, 98, 19);
    text(d, "This is to certify that", cx, 80 + (k.sub ? 4 : 0), 17, "times", "bolditalic", NAVY);
    var ny = 93 + (k.sub ? 4 : 0), nm = rec.name.toUpperCase(), ns = fit(d, nm, 150, 27, 14, "times", "bold", 1);
    text(d, nm, cx, ny, ns, "times", "bold", NAVY, { cs: 1 });
    col(d, GOLD, "draw"); d.setLineWidth(.4); d.line(cx - 90, ny + 4, cx + 90, ny + 4); diamond(d, cx, ny + 4, 1.4, GOLD);
    text(d, k.lead, cx, ny + 13, 12.5, "times", "bolditalic", INK);
    var ts = fit(d, rec.title, 160, 18, 11, "times", "bold"), tl = d.splitTextToSize(rec.title, 160).slice(0, 2), s2 = tl.length > 1 ? Math.min(ts, 14) : ts;
    tl.forEach(function (l, i) { text(d, l, cx, ny + 22 + i * 6.5, s2, "times", "bold", NAVY); });
    var ty = ny + 22 + (tl.length - 1) * 6.5 + 8; k.tail.forEach(function (t, i) { text(d, t, cx, ty + i * 6, 12, "times", "bolditalic", INK); });
    /* info columns */
    var iy = 142, items = rec.kind === "seminar"
      ? [["Date of Seminar", fmt(rec.seminar_date) || "-"], ["Venue", rec.venue || "-"], ["Certificate No", rec.certificate_no]]
      : [["Date of Issue", fmt(rec.issue_date)], ["Certificate No", rec.certificate_no], ["Verification Code", rec.verify_code]];
    items.forEach(function (it, i) {
      var x = 70 + i * 62; text(d, it[0], x, iy, 8, "times", "italic", GREY, { align: "left" });
      var v = d.splitTextToSize(String(it[1]), 52)[0]; text(d, v, x, iy + 5.2, 10.5, "times", "bold", NAVY, { align: "left" });
      if (i) { col(d, GOLD, "draw"); d.setLineWidth(.4); d.line(x - 6, iy - 4, x - 6, iy + 7); }
    });
    qr(d, url, 250, 141, 26);
    text(d, "Scan to verify", 263, 171.5, 6.6, "helvetica", "normal", GREY);
    sigBlock(d, 82, 178, A, rec.registrar || DEFAULT_REGISTRAR, rec.kind === "seminar" ? "Academic Registrar" : "Academic Head", DIRECTOR.org, false);
    seal(d, cx, 169, A.logo);
    sigBlock(d, 214, 178, A, DIRECTOR.name, "Director / Founder", DIRECTOR.org, true);
    text(d, FOOT, cx, 196.2, 7.2, "helvetica", "normal", NAVY);
  }

  /* ---------- portrait: authentication letter ---------- */
  function letter(d, rec, A, url) {
    var W = 210, H = 297, M = 12;
    col(d, [250, 251, 254]); d.rect(0, 0, W, H, "F");
    col(d, NAVY); path(d, [0, 0], [["L", W, 0], ["L", W, 22], ["C", 150, 36, 60, 36, 0, 22]], "F");
    col(d, GOLD); path(d, [0, 22], [["C", 60, 36, 150, 36, W, 22], ["L", W, 25], ["C", 150, 40, 60, 40, 0, 25]], "F");
    col(d, [255, 255, 255]); d.circle(W / 2, 26, 15, "F"); col(d, GOLD); d.circle(W / 2, 26, 15.6, "S");
    col(d, GOLD, "draw"); d.setLineWidth(.8); d.circle(W / 2, 26, 15, "S");
    if (A.logo) d.addImage(A.logo, "PNG", W / 2 - 13, 13, 26, 26);
    text(d, "GAAWOW ACADEMY", W / 2, 53, 23, "times", "bold", NAVY);
    text(d, "Ilayska Aqoonta iyo Xirfadda", W / 2, 59.5, 12, "times", "bolditalic", GOLDTXT);
    text(d, "Burhakaba, Bay, Somalia", W / 2, 65, 9.5, "times", "bold", NAVY);
    text(d, "AUTHENTICATION LETTER", W / 2, 80, 27, "times", "bold", NAVY);
    col(d, GOLD, "draw"); d.setLineWidth(.5); d.line(40, 71, 170, 71); d.line(40, 85, 170, 85); diamond(d, W / 2, 71, 1.5, GOLD); diamond(d, W / 2, 85, 1.5, GOLD);
    function box(x, y, w, h) { col(d, GOLD, "draw"); d.setLineWidth(.5); col(d, [255, 255, 255]); d.roundedRect(x, y, w, h, 2, 2, "FD"); }
    function tab(y, t) { col(d, NAVY); path(d, [M, y], [["L", 92, y], ["L", 98, y + 4.5], ["L", 92, y + 9], ["L", M, y + 9]], "F"); col(d, GOLD); path(d, [92, y], [["L", 96, y], ["L", 101, y + 4.5], ["L", 96, y + 9], ["L", 92, y + 9], ["L", 98, y + 4.5]], "F"); text(d, t, M + 5, y + 6.2, 10.5, "times", "bold", [255, 255, 255], { align: "left", cs: .3 }); }
    function field(x, y, w, label, val) {
      text(d, label, x, y, 8.3, "times", "bold", NAVY, { align: "left" });
      col(d, [240, 246, 255]); col(d, BLUE, "draw"); d.setLineWidth(.2); d.roundedRect(x, y + 1.6, w, 6.2, 1, 1, "FD");
      var v = String(val || "-"), sz = fit(d, v, w - 3, 9.5, 6.5, "helvetica", "bold"); text(d, v, x + 2, y + 6.4, sz, "helvetica", "bold", INK, { align: "left" });
    }
    box(M, 90, W - 2 * M, 16);
    [["Reference No.", rec.certificate_no], ["Date Issued", fmt(rec.issue_date)], ["Verification Code", rec.verify_code], ["Status", "Verify online"]].forEach(function (f, i) { field(M + 4 + i * 47.5, 95, 41, f[0], f[1]); });
    tab(109, "STUDENT INFORMATION"); box(M, 118, W - 2 * M, 51);
    photo(d, A.photo, 16, 122, 33, true);
    var cx1 = 56, cw = 70, cx2 = 133, y0 = 124;
    field(cx1, y0, cw, "Student Name", rec.name); field(cx1, y0 + 12, cw, "Student ID", rec.student_code); field(cx1, y0 + 24, cw, "Program / Course", rec.title); field(cx1, y0 + 36, cw, "Course Code", rec.course_code);
    field(cx2, y0, 62, "Date Started", fmt(rec.date_started)); field(cx2, y0 + 12, 62, "Date Completed", fmt(rec.date_completed)); field(cx2, y0 + 24, 62, "Grade", rec.grade);
    tab(172, "TO WHOM IT MAY CONCERN,"); box(M, 181, W - 2 * M, 26);
    var body = rec.body || "This letter confirms that the person named above is recorded in the GAAWOW Academy student records for the programme shown. The details were taken from the Academy's records on the date of issue. Use the QR code or verification code on this letter to check it online. Its current status is shown only by the online check.";
    lines(d, [body], M + 5, 188, 9, "helvetica", "normal", INK, 4.3, W - 2 * M - 10);
    tab(210, "OFFICIAL AUTHENTICATION"); box(M, 219, W - 2 * M, 29);
    sigBlock(d, 44, 236, A, rec.director || DIRECTOR.name, "FOUNDER & DIRECTOR", "", true);
    col(d, GOLD, "draw"); d.setLineDashPattern([1.6, 1.2], 0); d.roundedRect(80, 223, 50, 17, 1.5, 1.5, "S"); d.setLineDashPattern([], 0);
    text(d, "OFFICIAL GAAWOW ACADEMY", 105, 230, 6.4, "helvetica", "bold", BLUE); text(d, "STAMP HERE", 105, 234, 6.4, "helvetica", "bold", BLUE);
    sigBlock(d, 166, 236, A, rec.academic_head || DEFAULT_REGISTRAR, "AWARDING AUTHORITY", "", false);
    tab(250, "VERIFICATION"); box(M, 259, W - 2 * M, 25);
    qr(d, url, 16, 261, 21);
    field(44, 263, 92, "Verification Code", rec.verify_code);
    d.setFont("helvetica", "normal"); d.setFontSize(6.8); col(d, GREY, "text");
    d.splitTextToSize("Check this letter online: " + url, 92).slice(0, 3).forEach(function (l, i) { d.text(l, 44, 276 + i * 3.3); });
    col(d, [244, 248, 255]); col(d, BLUE, "draw"); d.setLineWidth(.3); d.roundedRect(144, 262, 50, 19, 1.5, 1.5, "FD");
    text(d, "SCAN TO VERIFY", 169, 270, 8.5, "helvetica", "bold", NAVY); text(d, "Authentic  \u2022  Secure  \u2022  Trusted", 169, 275, 6.4, "helvetica", "normal", BLUE);
    col(d, NAVY); d.rect(0, 286, W, 11, "F"); col(d, GOLD); d.rect(0, 286, W, .7, "F");
    text(d, FOOT, W / 2, 292.6, 6.6, "helvetica", "normal", [255, 255, 255]);
  }

  /* ---------- build ---------- */
  function build(rec, A) {
    var k = KINDS[rec.kind]; if (!k) throw new Error("Unknown certificate design"); A = A || {};
    ["name", "title", "certificate_no", "verify_code", "venue", "student_code", "grade", "course_code", "registrar", "director", "academic_head", "body"].forEach(function (f) { if (rec[f]) rec[f] = clean(rec[f]); });
    rec = Object.assign({}, rec);
    if (!rec.name || !rec.title || !rec.certificate_no || !rec.verify_code || !fmt(rec.issue_date)) throw new Error("Name, title, number, code and issue date are required");
    var url = urlFor(rec.kind, rec.verify_code, rec.certificate_uuid);
    var d = new root.jspdf.jsPDF({ orientation: k.land ? "landscape" : "portrait", unit: "mm", format: "a4", compress: true });
    d.setProperties({ title: rec.kind.toUpperCase() + " " + rec.certificate_no, subject: "GAAWOW Academy " + rec.kind + " " + rec.certificate_no, author: "GAAWOW Academy", creator: "GAAWOW EMS" });
    if (rec.kind === "authentication") letter(d, rec, A, url);
    else if (k.ribbon) ribbonDesign(d, rec, k, A, url); else sidePanel(d, rec, k, A, url);
    return { bytes: d.output("arraybuffer"), filename: rec.kind + "-" + rec.certificate_no.replace(/[^A-Za-z0-9._-]/g, "_") + ".pdf", verifyUrl: url };
  }

  /* ---------- browser asset loading ---------- */
  function blobToData(b) { return new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.readAsDataURL(b); }); }
  function dataUrl(src) { return fetch(src, { cache: "no-store" }).then(function (r) { return r.ok ? r.blob().then(blobToData) : null; }).catch(function () { return null; }); }
  function loadPhoto(src, circle) {   // returns cropped square PNG (circle) or 3:4 JPEG
    if (!src) return Promise.resolve(null);
    return dataUrl(src).then(function (u) {
      if (!u) return null;
      return new Promise(function (ok) {
        var im = new Image(); im.onerror = function () { ok(null); };
        im.onload = function () {
          var ar = circle ? 1 : 0.78125, w = im.width, h = im.height, sw = w, sh = w / ar; if (sh > h) { sh = h; sw = h * ar; }
          var c = document.createElement("canvas"); c.width = circle ? 400 : 390; c.height = circle ? 400 : 500; var x = c.getContext("2d");
          if (circle) { x.beginPath(); x.arc(200, 200, 200, 0, 6.2832); x.clip(); } else { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(im, (w - sw) / 2, (h - sh) / 3, sw, sh, 0, 0, c.width, c.height);
          ok(c.toDataURL(circle ? "image/png" : "image/jpeg", .9));
        };
        im.src = u;
      });
    });
  }
  function loadAssets(photoUrl, kind) {
    var circle = kind !== "authentication";
    return Promise.all([dataUrl("logo.png"), dataUrl("director-signature.png"), loadPhoto(photoUrl, circle)]).then(function (a) { return { logo: a[0], signature: a[1], photo: a[2] }; });
  }
  root.GAAWOW_CERT = { build: build, kindFor: kindFor, loadAssets: loadAssets, urlFor: urlFor, KINDS: Object.keys(KINDS) };
})(typeof window !== "undefined" ? window : globalThis);
