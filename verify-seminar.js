/* GAAWOW Academy: Seminar certificate verification add-on for verify.html
 * Independent module: does not modify verify.js or any existing certificate logic.
 * - QR codes open  verify.html?s=CODE  and are verified here automatically.
 * - Typing an 8-character seminar code in the form is handled here too;
 *   any other code (or a seminar code that is not found) falls through to verify.js.
 * Add AFTER verify.js in verify.html:
 *   <script src="verify-seminar.js?v=1"></script>
 */
(function () {
  'use strict';
  var SUPABASE_URL = 'https://mytyvqwrxnxpxnxpiicj.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145';
  if (!window.supabase) return;

  var $ = function (id) { return document.getElementById(id); };
  var result = $('result'), input = $('codeInput'), form = $('verifyForm');
  if (!result || !input || !form) return;

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

  var SEM = /^[A-Z0-9]{8}$/;   // seminar verification codes, e.g. 1HHDXG6V (no dashes)
  var bypass = false;          // lets a not-found seminar code fall through to verify.js

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(v) {
    if (!v) return '';
    var s = String(v).slice(0, 10);
    var d = new Date(s + 'T12:00:00');
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  }
  function item(label, value) {
    return value ? '<div class="cert-item"><strong>' + esc(label) + '</strong><span>' + esc(value) + '</span></div>' : '';
  }
  function loading() {
    result.innerHTML = '<div class="panel neutral"><div class="spinner"></div><p>Checking certificate…</p></div>';
  }
  function panel(cls, icon, title, msg) {
    result.innerHTML = '<div class="panel ' + cls + '"><div class="icon">' + icon + '</div><h2>' + esc(title) +
      '</h2><p>' + esc(msg) + '</p></div>';
  }
  function show(row, code) {
    var state = String(row.status || '').toUpperCase();
    var cls = state === 'VALID' ? 'ok' : (/REVOK|CANCEL|INVALID|SUSPEND|VOID/.test(state) ? 'bad' : 'warn');
    var icon = cls === 'ok' ? '✔' : (cls === 'bad' ? '✖' : '⚠');
    var title = cls === 'ok' ? 'Certificate Verified' : 'Certificate Record Found';
    result.innerHTML =
      '<div class="panel ' + cls + '"><div class="icon">' + icon + '</div><h2>' + title + '</h2>' +
      '<span class="badge ' + cls + '">' + esc(state || 'UNKNOWN') + '</span>' +
      '<div class="cert-grid">' +
        item('Recipient', row.student_name) +
        item('Seminar', row.seminar_title) +
        item('Institution', row.institution_name) +
        item('Seminar date', fmtDate(row.seminar_date)) +
        item('Venue', row.venue) +
        item('Certificate no.', row.certificate_no) +
        item('Issue date', fmtDate(row.issue_date)) +
        item('Registrar', row.registrar_name) +
        item('Director', row.director_name) +
      '</div>' +
      '<p class="footnote">Seminar certificate • Verification code: <span class="code">' + esc(code) + '</span></p></div>';
  }

  function lookup(code) {
    return sb.rpc('verify_seminar_certificate', { p_verify_code: code }).then(function (r) {
      if (r.error) return { error: r.error };
      var row = Array.isArray(r.data) ? r.data[0] : r.data;
      return { row: row || null };
    }, function (e) { return { error: e }; });
  }

  function run(code, fallthrough) {
    loading();
    lookup(code).then(function (res) {
      if (res.error) {
        panel('warn', '⚠', 'Verification unavailable', 'The verification service could not be reached. Please try again shortly.');
        return;
      }
      if (res.row) { show(res.row, code); return; }
      if (fallthrough) {                       // not a seminar code: let verify.js handle it
        bypass = true;
        result.innerHTML = '';
        if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event('submit', { cancelable: true }));
        setTimeout(function () { bypass = false; }, 0);
        return;
      }
      panel('bad', '✖', 'Certificate not found', 'This verification code is not registered. Please check the code and try again.');
    });
  }

  function intercept(e) {
    if (bypass) return;
    var code = String(input.value || '').trim().toUpperCase();
    if (!SEM.test(code)) return;               // other certificate formats: untouched
    e.preventDefault();
    e.stopImmediatePropagation();
    run(code, true);
  }
  // Capture phase so this runs before verify.js handlers
  form.addEventListener('submit', intercept, true);
  var btn = form.querySelector('button[type="submit"],button:not([type])');
  if (btn) btn.addEventListener('click', intercept, true);

  // QR link:  verify.html?s=CODE
  var q = new URLSearchParams(location.search).get('s');
  if (q && SEM.test(q.trim().toUpperCase())) {
    var c = q.trim().toUpperCase();
    input.value = c;
    run(c, false);
  } else if (q) {
    panel('bad', '✖', 'Invalid code', 'The verification code in this link is not valid.');
  }
})();
