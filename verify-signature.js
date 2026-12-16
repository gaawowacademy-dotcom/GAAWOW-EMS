/* Ku dar verify.html, kadib verify-seminar.js */
(function () {
  "use strict";
  var API = "https://mytyvqwrxnxpxnxpiicj.supabase.co/functions/v1/certificates";
  var form = document.getElementById("verifyForm"), input = document.getElementById("codeInput");
  var card = document.getElementById("result");
  if (!form || !input || !card) return;
  var box = document.createElement("div");
  box.setAttribute("aria-live", "polite");
  box.style.cssText = "margin-top:14px;text-align:center;font-weight:700;overflow-wrap:anywhere;white-space:pre-line";
  card.parentNode.appendChild(box);
  var latest = 0;
  function check() {
    var code = input.value.trim().toUpperCase(), turn = ++latest;
    box.textContent = "";
    if (!code || /^HTTPS?:/.test(code)) return;
    var body = new FormData();
    body.append("code", code);
    fetch(API, { method: "POST", body: body }).then(function (r) {
      if (!r.ok) throw new Error();
      return r.json();
    }).then(function (d) {
      if (turn !== latest) return;
      if (d.outcome === "NOT_SIGNED") { box.textContent = "Shahaadadan weli dijitaal looma saxiixin."; return; }
      box.style.color = d.outcome === "VALID" ? "#166534" : "#991b1b";
      box.textContent = "Saxiixa dijitaalka: " + d.outcome.replace("_", " ") +
        (d.signer ? "\n" + d.signer + ", " + d.signed_at.slice(0, 10) + "\n" + d.name + ", " + d.certificate_no +
          "\nSHA-256: " + d.sha256 : "");
    }).catch(function () {
      if (turn === latest) box.textContent = "Saxiixa hadda lama hubin karo.";
    });
  }
  form.addEventListener("submit", check, true);
  if (input.value) check();
})();
