/* Ku dar authentication-letter.html, ka dib script-ka weyn: <script src="verify-letter-signature.js?v=1"></script> */
(function () {
  "use strict";
  var code = (new URLSearchParams(location.search).get("code") || "").trim().toUpperCase();
  var anchor = document.getElementById("status");
  if (!code || !anchor) return;
  var box = document.createElement("div");
  box.setAttribute("aria-live", "polite");
  box.style.cssText = "margin:0 22px 16px;text-align:center;font-weight:700;overflow-wrap:anywhere;white-space:pre-line;font-size:13px";
  anchor.parentNode.insertBefore(box, anchor.nextSibling);
  var body = new FormData(); body.append("code", code);
  fetch("https://mytyvqwrxnxpxnxpiicj.supabase.co/functions/v1/certificates", { method: "POST", body: body })
    .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
    .then(function (d) {
      if (d.outcome === "NOT_SIGNED") { box.textContent = "Warqaddan weli dijitaal looma saxiixin."; return; }
      box.style.color = d.outcome === "VALID" ? "#166534" : "#991b1b";
      box.textContent = "Saxiixa dijitaalka: " + d.outcome.replace("_", " ") +
        (d.signer ? "\n" + d.signer + ", " + d.signed_at.slice(0, 10) + "\nSHA-256: " + d.sha256 : "");
    }).catch(function () { box.textContent = "Saxiixa hadda lama hubin karo."; });
})();
