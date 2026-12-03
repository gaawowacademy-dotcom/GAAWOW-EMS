/* =========================================================
   GAAWOW EMS — install-prompt.js
   Shows an "Install" banner on Android (native prompt),
   iPhone (Share instructions) and other browsers (menu steps).
   ========================================================= */

(function () {
  "use strict";

  var DISMISS_KEY = "gaawowInstallDismissed";
  var DISMISS_DAYS = 7;
  var deferredPrompt = null;
  var banner = null;

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
  }

  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }

  function wasDismissedRecently() {
    var t = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return t > 0 && Date.now() - t < DISMISS_DAYS * 864e5;
  }

  function hasBottomNav() {
    return !!document.querySelector(".bn, .vm-nav");
  }

  function buildBanner() {
    if (banner) return banner;

    banner = document.createElement("div");
    banner.id = "gaawowInstallBanner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Install GAAWOW EMS");
    banner.style.cssText =
      "position:fixed;left:12px;right:12px;z-index:99998;display:none;" +
      "background:#0B1E63;color:#fff;padding:14px 16px;border-radius:14px;" +
      "box-shadow:0 10px 30px rgba(0,0,0,.35);font-family:Arial,sans-serif;" +
      "bottom:" + (hasBottomNav() ? "86px" : "16px");

    banner.innerHTML =
      '<div style="font-weight:800;font-size:15px;margin-bottom:4px">Ku rakib GAAWOW EMS</div>' +
      '<div id="gaawowInstallText" style="font-size:13px;line-height:1.5;opacity:.95"></div>' +
      '<div style="display:flex;gap:8px;margin-top:12px">' +
        '<button id="gaawowInstallBtn" type="button" style="flex:1;padding:11px;border:0;border-radius:9px;' +
          'background:#D4AF37;color:#0B1E63;font-weight:800;font-size:14px;cursor:pointer">INSTALL</button>' +
        '<button id="gaawowInstallClose" type="button" style="padding:11px 14px;border:1px solid #ffffff55;' +
          'border-radius:9px;background:transparent;color:#fff;font-weight:700;font-size:13px;cursor:pointer">Hadda maya</button>' +
      '</div>';

    document.body.appendChild(banner);

    document.getElementById("gaawowInstallClose").addEventListener("click", function () {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
      hide();
    });

    document.getElementById("gaawowInstallBtn").addEventListener("click", async function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (_) {}
      deferredPrompt = null;
      hide();
    });

    return banner;
  }

  function show(mode) {
    if (isStandalone() || wasDismissedRecently()) return;

    buildBanner();

    var text = document.getElementById("gaawowInstallText");
    var btn = document.getElementById("gaawowInstallBtn");

    if (mode === "prompt") {
      text.textContent = "Riix INSTALL si app-kan shaashadaada ugu soo darto.";
      btn.style.display = "block";
    } else if (mode === "ios") {
      text.innerHTML =
        "Riix <b>Share</b> (icon-ka □↑) hoosta Safari, kadibna dooro <b>Add to Home Screen</b>.";
      btn.style.display = "none";
    } else {
      text.innerHTML =
        "Riix menu-ga browser-ka <b>⋮</b> (ama ☰), kadibna dooro <b>Install app</b> ama <b>Add to Home screen</b>.";
      btn.style.display = "none";
    }

    banner.style.display = "block";
  }

  function hide() {
    if (banner) banner.style.display = "none";
  }

  /* Android / Chrome / Samsung Internet: native prompt */
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    show("prompt");
  });

  window.addEventListener("appinstalled", function () {
    localStorage.removeItem(DISMISS_KEY);
    hide();
  });

  function init() {
    if (isStandalone()) return;

    if (isIOS()) {
      setTimeout(function () { show("ios"); }, 2500);
      return;
    }

    /* If no native prompt arrives, show manual steps */
    setTimeout(function () {
      if (!deferredPrompt) show("manual");
    }, 5000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
