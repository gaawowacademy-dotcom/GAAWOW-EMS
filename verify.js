/* =========================================================
   GAAWOW EMS — verify-mobile.js
   Mobile bottom navigation + QR scanner for verify.html
   Does NOT modify verify.js. Fills #codeInput and submits
   the existing #verifyForm.
   ========================================================= */

(function () {
  "use strict";

  var JSQR_SRC =
    "https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js";

  var state = {
    stream: null,
    timer: null,
    detector: null,
    found: false
  };


  /* ---------- STYLES ---------- */

  function injectStyles() {

    var css = [
      ".vm-nav{display:none}",

      "@media(max-width:700px){",
        "body{padding-bottom:calc(72px + env(safe-area-inset-bottom))}",
        ".vm-nav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:1000;",
          "background:#0B1E63;padding:6px 6px calc(6px + env(safe-area-inset-bottom));",
          "box-shadow:0 -6px 20px rgba(11,30,99,.25)}",
        ".vm-nav button{flex:1;min-height:52px;border:0;background:transparent;",
          "color:#cbd5e1;font-size:11px;font-weight:700;display:flex;flex-direction:column;",
          "align-items:center;justify-content:center;gap:3px;border-radius:12px;",
          "cursor:pointer;padding:0;white-space:nowrap}",
        ".vm-nav button span{font-size:20px;line-height:1}",
        ".vm-nav button:active{background:rgba(255,255,255,.1)}",
      "}",

      "#vmOverlay{position:fixed;inset:0;z-index:2000;background:rgba(2,6,23,.92);",
        "display:flex;align-items:center;justify-content:center;padding:16px}",
      "#vmOverlay[hidden]{display:none}",

      ".vm-box{width:min(480px,100%);background:#fff;border-radius:16px;padding:16px;",
        "text-align:center;color:#1F2937}",

      ".vm-head{display:flex;justify-content:space-between;align-items:center;",
        "margin-bottom:12px;color:#0B1E63;font-size:16px}",

      ".vm-close{width:auto;min-height:auto;border:0;background:transparent;",
        "color:#64748b;font-size:28px;line-height:1;padding:0 6px;cursor:pointer;",
        "border-radius:0;margin:0}",

      "#vmVideo{display:block;width:100%;max-height:60vh;background:#000;",
        "border-radius:12px;object-fit:cover}",

      "#vmStatus{font-size:13px;color:#475569;margin-top:12px;line-height:1.5}"
    ].join("");

    var style = document.createElement("style");
    style.id = "vmStyles";
    style.textContent = css;
    document.head.appendChild(style);
  }


  /* ---------- UI ---------- */

  function buildUi() {

    var overlay = document.createElement("div");
    overlay.id = "vmOverlay";
    overlay.hidden = true;

    overlay.innerHTML =
      '<div class="vm-box" role="dialog" aria-modal="true" aria-labelledby="vmTitle">' +
        '<div class="vm-head">' +
          '<strong id="vmTitle">Scan Certificate QR</strong>' +
          '<button type="button" class="vm-close" id="vmClose" aria-label="Close">×</button>' +
        '</div>' +
        '<video id="vmVideo" playsinline muted></video>' +
        '<canvas id="vmCanvas" hidden></canvas>' +
        '<p id="vmStatus"></p>' +
      '</div>';

    document.body.appendChild(overlay);

    var nav = document.createElement("nav");
    nav.className = "vm-nav";
    nav.setAttribute("aria-label", "Main navigation");

    nav.innerHTML =
      '<button type="button" id="vmNavVerify"><span>✅</span>Verify</button>' +
      '<button type="button" id="vmNavScan"><span>📷</span>Scan QR</button>' +
      '<button type="button" id="vmNavTop"><span>⬆</span>Top</button>';

    document.body.appendChild(nav);
  }

  function setStatus(text) {

    var el = document.getElementById("vmStatus");

    if (el) el.textContent = text;
  }


  /* ---------- SCANNER ---------- */

  function loadJsQR() {

    if (window.jsQR) {
      return Promise.resolve(window.jsQR);
    }

    return new Promise(function (resolve, reject) {

      var script = document.createElement("script");

      script.src = JSQR_SRC;

      script.onload = function () {
        resolve(window.jsQR);
      };

      script.onerror = function () {
        reject(new Error("jsQR failed to load"));
      };

      document.head.appendChild(script);
    });
  }

  function closeScanner() {

    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }

    if (state.stream) {
      state.stream.getTracks().forEach(function (track) {
        track.stop();
      });
    }

    state.stream = null;

    var video = document.getElementById("vmVideo");

    if (video) {
      video.srcObject = null;
    }

    var overlay = document.getElementById("vmOverlay");

    if (overlay) {
      overlay.hidden = true;
    }
  }

  function onFound(rawValue) {

    if (state.found) return;

    state.found = true;

    var value = String(rawValue || "").trim();

    closeScanner();

    var input = document.getElementById("codeInput");
    var form = document.getElementById("verifyForm");

    if (!input || !form || !value) {
      state.found = false;
      return;
    }

    input.value = value;

    /* verify.js reads the submit event and normalizes the URL or code */

    if (typeof form.requestSubmit === "function") {
      form.requestSubmit();
    } else {
      form.dispatchEvent(
        new Event("submit", { cancelable: true, bubbles: true })
      );
    }

    state.found = false;
  }

  function scheduleNext() {

    if (!state.stream) return;

    state.timer = setTimeout(scanFrame, 200);
  }

  function scanFrame() {

    if (!state.stream) return;

    var video = document.getElementById("vmVideo");

    if (!video) return;

    /* Native detector (Chrome on Android) */

    if (state.detector) {

      state.detector.detect(video)
        .then(function (codes) {

          if (!state.stream) return;

          if (codes && codes.length) {
            onFound(codes[0].rawValue);
            return;
          }

          scheduleNext();
        })
        .catch(scheduleNext);

      return;
    }

    /* Fallback: jsQR on a canvas frame */

    var canvas = document.getElementById("vmCanvas");

    if (
      window.jsQR &&
      canvas &&
      video.readyState >= 2 &&
      video.videoWidth > 0
    ) {

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      var ctx = canvas.getContext("2d", {
        willReadFrequently: true
      });

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      var image = ctx.getImageData(
        0, 0, canvas.width, canvas.height
      );

      var hit = window.jsQR(
        image.data,
        image.width,
        image.height,
        { inversionAttempts: "dontInvert" }
      );

      if (hit && hit.data) {
        onFound(hit.data);
        return;
      }
    }

    scheduleNext();
  }

  async function openScanner() {

    var overlay = document.getElementById("vmOverlay");

    overlay.hidden = false;

    state.found = false;

    setStatus("Kamarada waa la furayaa...");

    if (
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setStatus(
        "Browser-kan kamarada ma taageero. Geli code-ka gacanta."
      );
      return;
    }

    try {

      state.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });

    } catch (error) {

      console.error("Camera error:", error);

      setStatus(
        error && error.name === "NotAllowedError"
          ? "Ogolaansho kamarada lama siin. Ogolow camera-ga settings-ka browser-ka."
          : "Kamarada lama furi karo. Geli code-ka gacanta."
      );

      return;
    }

    var video = document.getElementById("vmVideo");

    video.srcObject = state.stream;

    try {
      await video.play();
    } catch (_) {}

    if ("BarcodeDetector" in window) {
      try {
        state.detector =
          new BarcodeDetector({ formats: ["qr_code"] });
      } catch (_) {
        state.detector = null;
      }
    }

    if (!state.detector) {

      try {
        await loadJsQR();
      } catch (error) {
        console.error(error);
        closeScanner();
        setStatus(
          "Scanner-ka lama soo dejin. Geli code-ka gacanta."
        );
        return;
      }
    }

    setStatus("QR code-ka kamarada ku hagaaji.");

    scanFrame();
  }


  /* ---------- INIT ---------- */

  function init() {

    if (!document.getElementById("verifyForm")) return;

    injectStyles();
    buildUi();

    document
      .getElementById("vmNavVerify")
      .addEventListener("click", function () {

        window.scrollTo({ top: 0, behavior: "smooth" });

        var input = document.getElementById("codeInput");

        if (input) input.focus();
      });

    document
      .getElementById("vmNavScan")
      .addEventListener("click", openScanner);

    document
      .getElementById("vmNavTop")
      .addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

    document
      .getElementById("vmClose")
      .addEventListener("click", closeScanner);

    /* Release the camera when the page is hidden */

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) closeScanner();
    });

    window.addEventListener("pagehide", closeScanner);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

})();
