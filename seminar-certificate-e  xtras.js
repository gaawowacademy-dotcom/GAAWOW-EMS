/* GAAWOW EMS Seminar Certificate: photo + QR + signatures + layout controls (v4).
   Works with seminar-certificate.js, which calls window.GAA_EXTRAS(ctx) at the end of draw(). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "gaawowSeminarLayout4";
  var DEFAULTS = {
    photoOn: true, photoX: 1390, photoY: 388, photoSize: 188,
    qrOn: true, qrX: 1395, qrY: 551, qrSize: 72,
    sigOn: true, regX: 350, regY: 708, dirX: 1195, dirY: 710, sigSize: 54
  };
  var L = {};
  try { L = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { L = Object.assign({}, DEFAULTS); }

  var FONT_REG = "'Mrs Saint Delafield','Brush Script MT',cursive";
  var FONT_DIR = "'Herr Von Muellerhoff','Brush Script MT',cursive";
  var sb = window.supabase ? window.supabase.createClient(
    "https://mytyvqwrxnxpxnxpiicj.supabase.co", "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145") : null;

  var photo = new Image();
  var uploaded = false;
  var IDS = {
    photoOn: "lyPhotoOn", photoX: "lyPhotoX", photoY: "lyPhotoY", photoSize: "lyPhotoSize",
    qrOn: "lyQrOn", qrX: "lyQrX", qrY: "lyQrY", qrSize: "lyQrSize",
    sigOn: "lySigOn", regX: "lyRegX", regY: "lyRegY", dirX: "lyDirX", dirY: "lyDirY",
    sigSize: "lySigSize"
  };

  function redraw() { var t = $("seminarTitle"); if (t) t.dispatchEvent(new Event("input")); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {} }
  photo.onload = redraw;
  photo.onerror = function () { if (!uploaded) redraw(); };

  function ink(name) { return String(name || "").replace(/^(dr|eng|prof|mr|mrs|ms)\.?\s+/i, "").trim(); }

  // Photo fills the circular opening printed in the template and hides "STUDENT PHOTO".
  function drawPhoto(ctx) {
    if (!L.photoOn || !photo.complete || !photo.naturalWidth) return;
    var r = L.photoSize / 2, x = L.photoX, y = L.photoY;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = "#fff"; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    var s = Math.max(2 * r / photo.naturalWidth, 2 * r / photo.naturalHeight);
    var w = photo.naturalWidth * s, h = photo.naturalHeight * s;
    ctx.drawImage(photo, x - w / 2, y - h / 2, w, h);
    ctx.restore();
    // thin gold edge so the photo blends with the printed ring
    ctx.save();
    ctx.lineWidth = 3; ctx.strokeStyle = "#D4AF37";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Real, scannable QR code that points to ?verify=CODE
  function drawQR(ctx) {
    if (!L.qrOn || !window.QRCode || !window.QRCode.create) return;
    var codeEl = $("verifyCode");
    var code = codeEl ? codeEl.value.trim() : "";
    if (!code) return;
    var url = location.origin + location.pathname + "?verify=" + encodeURIComponent(code);
    var qr;
    try { qr = window.QRCode.create(url, { errorCorrectionLevel: "M" }); } catch (e) { return; }
    var n = qr.modules.size, size = L.qrSize, cell = size / n, pad = 6;
    var x0 = L.qrX - size / 2, y0 = L.qrY - size / 2;
    ctx.save();
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#D4AF37"; ctx.lineWidth = 2;
    ctx.fillRect(x0 - pad, y0 - pad, size + 2 * pad, size + 2 * pad);
    ctx.strokeRect(x0 - pad, y0 - pad, size + 2 * pad, size + 2 * pad);
    ctx.fillStyle = "#0A1A44";
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.modules.get(r, c)) {
          ctx.fillRect(x0 + c * cell, y0 + r * cell, cell + 0.4, cell + 0.4);
        }
      }
    }
    ctx.restore();
  }

  // Signatures are drawn straight (no rotation).
  function sign(ctx, text, x, y, family) {
    if (!text) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#10245E"; ctx.textAlign = "center";
    var size = L.sigSize;
    ctx.font = size + "px " + family;
    while (ctx.measureText(text).width > 300 && size > 18) { size -= 2; ctx.font = size + "px " + family; }
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  window.GAA_EXTRAS = function (ctx) {
    drawPhoto(ctx);
    drawQR(ctx);
    if (!L.sigOn) return;
    sign(ctx, ink($("registrar").value.trim()), L.regX, L.regY, FONT_REG);
    sign(ctx, ink($("director").value.trim()), L.dirX, L.dirY, FONT_DIR);
  };

  // Controls
  Object.keys(IDS).forEach(function (k) {
    var el = $(IDS[k]); if (!el) return;
    var out = el.type === "range" ? el.parentNode.querySelector("b") : null;
    if (el.type === "checkbox") el.checked = !!L[k]; else el.value = L[k];
    if (out) out.textContent = L[k];
    el.addEventListener("input", function () {
      L[k] = el.type === "checkbox" ? el.checked : Number(el.value);
      if (out) out.textContent = L[k];
      save(); redraw();
    });
  });
  $("lyReset").addEventListener("click", function () {
    L = Object.assign({}, DEFAULTS); save();
    Object.keys(IDS).forEach(function (k) {
      var el = $(IDS[k]); if (!el) return;
      if (el.type === "checkbox") el.checked = !!L[k]; else el.value = L[k];
      var b = el.type === "range" ? el.parentNode.querySelector("b") : null; if (b) b.textContent = L[k];
    });
    redraw();
  });

  // Photo source: student's saved photo, or an uploaded file
  function useStudentPhoto() {
    uploaded = false;
    var id = $("student").value, wrap = $("photoWrap"), img = $("studentPhoto");
    if (!id || !sb) { photo.removeAttribute("src"); wrap.classList.add("hide"); redraw(); return; }
    sb.from("students").select("photo_url").eq("id", id).maybeSingle().then(function (r) {
      var url = r && r.data && r.data.photo_url;
      if (url && /^https:\/\//i.test(url)) {
        photo.crossOrigin = "anonymous";
        photo.src = url;
        img.src = url; wrap.classList.remove("hide");
      } else { photo.removeAttribute("src"); wrap.classList.add("hide"); redraw(); }
    });
  }
  $("student").addEventListener("change", useStudentPhoto);
  $("photoReset").addEventListener("click", function () { $("photoFile").value = ""; useStudentPhoto(); });
  $("photoFile").addEventListener("change", function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 3 * 1024 * 1024) {
      alert("Choose a JPG, PNG or WEBP photo under 3 MB."); e.target.value = ""; return;
    }
    var fr = new FileReader();
    fr.onload = function () {
      uploaded = true; photo.removeAttribute("crossorigin"); photo.crossOrigin = null;
      photo.src = fr.result; $("studentPhoto").src = fr.result; $("photoWrap").classList.remove("hide");
    };
    fr.readAsDataURL(f);
  });

  // Redraw when handwriting fonts are ready
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load("40px 'Mrs Saint Delafield'"), document.fonts.load("40px 'Herr Von Muellerhoff'")])
      .then(redraw).catch(function () {});
  }
  redraw();
})();
