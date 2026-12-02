
/* =========================================================
   GAAWOW EMS - PUBLIC CERTIFICATE VERIFICATION
   File: verify.js
   RPC: verify_certificate_with_results
   ========================================================= */

(() => {
  "use strict";

  const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
  const SUPABASE_KEY =
    "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

  const RPC_NAME = "verify_certificate_with_results";

  const form = document.getElementById("verifyForm");
  const codeInput = document.getElementById("codeInput");
  const resultBox = document.getElementById("result");

  if (!form || !codeInput || !resultBox) {
    console.error("GAAWOW EMS: Verification form elements are missing.");
    return;
  }

  if (!window.supabase || !window.supabase.createClient) {
    showError("Supabase library lama soo dejin. Fadlan dib u cusboonaysii bogga.");
    return;
  }

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function normalizeCode(value) {
    let code = String(value || "").trim();

    // QR code may contain the complete verification URL.
    try {
      if (/^https?:\/\//i.test(code)) {
        const url = new URL(code);
        code =
          url.searchParams.get("code") ||
          url.searchParams.get("verify_code") ||
          code;
      }
    } catch (error) {
      console.warn("Could not parse verification URL.", error);
    }

    return code.trim().replace(/\s+/g, "").toUpperCase();
  }

  function showLoading() {
    resultBox.innerHTML = `
      <div class="ga-verify-message">
        <div class="ga-spinner"></div>
        <p>Checking certificate...</p>
        <small>Fadlan sug inta xogta la xaqiijinayo.</small>
      </div>
    `;
    resultBox.style.display = "block";
  }

  function showError(message) {
    resultBox.innerHTML = `
      <div class="ga-verify-message ga-error">
        <h3>Verification Unsuccessful</h3>
        <p>${escapeHTML(message)}</p>
      </div>
    `;
    resultBox.style.display = "block";
  }

  function statusInfo(status) {
    const value = String(status || "").toLowerCase();

    const statuses = {
      valid: ["VALID", "Certificate is valid", "success"],
      graduated: ["GRADUATED", "Student has graduated", "success"],
      pending: ["PENDING", "Certificate is pending", "warning"],
      expired: ["EXPIRED", "Certificate has expired", "danger"],
      revoked: ["REVOKED", "Certificate has been revoked", "danger"]
    };

    return statuses[value] || [
      value ? value.toUpperCase() : "UNKNOWN",
      "Please contact GAAWOW Academy for confirmation.",
      "warning"
    ];
  }

  function renderCertificate(data) {
    const certificate = data.certificate || {};
    const student = data.student || {};
    const results = Array.isArray(data.academic_results)
      ? data.academic_results
      : [];
    const summary = data.summary || {};

    const status = statusInfo(certificate.status);

    const resultRows = results.length
      ? results.map(item => `
          <tr>
            <td>${escapeHTML(item.subject_name || "-")}</td>
            <td>${escapeHTML(item.score ?? "-")}</td>
            <td>${escapeHTML(item.max_score ?? "-")}</td>
            <td>${escapeHTML(item.percentage ?? "-")}%</td>
            <td>${escapeHTML(item.grade || "-")}</td>
            <td>${escapeHTML(item.remarks || "-")}</td>
          </tr>
        `).join("")
      : `<tr><td colspan="6">No published academic results available.</td></tr>`;

    resultBox.innerHTML = `
      <style>
        .ga-verify-card {
          font-family: Arial, sans-serif;
          color: #172033;
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          overflow: hidden;
          margin-top: 20px;
          box-shadow: 0 5px 20px rgba(0,0,0,.07);
        }
        .ga-verify-head {
          background: linear-gradient(120deg,#0B1E63,#0B4DA2);
          color: white;
          padding: 20px;
        }
        .ga-verify-head h2 { margin: 0 0 8px; font-size: 20px; }
        .ga-verify-head p { margin: 0; opacity: .9; }
        .ga-verify-body { padding: 18px; }
        .ga-verify-status {
          display: inline-block;
          padding: 7px 13px;
          border-radius: 30px;
          font-weight: 700;
          font-size: 12px;
          background: #dcfce7;
          color: #166534;
          margin-bottom: 15px;
        }
        .ga-verify-status.warning { background:#fef3c7;color:#92400e; }
        .ga-verify-status.danger { background:#fee2e2;color:#991b1b; }
        .ga-verify-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(180px,1fr));
          gap: 12px;
        }
        .ga-verify-field {
          background:#f8fafc;
          border:1px solid #e5e7eb;
          border-radius:9px;
          padding:12px;
          min-width:0;
          overflow-wrap:anywhere;
        }
        .ga-verify-field small {
          display:block;color:#64748b;margin-bottom:5px;
        }
        .ga-verify-field strong { color:#0B1E63; }
        .ga-verify-section {
          color:#0B1E63;
          margin:22px 0 12px;
          font-size:17px;
        }
        .ga-verify-table-wrap { overflow-x:auto; }
        .ga-verify-table {
          width:100%;border-collapse:collapse;font-size:13px;
          min-width:620px;
        }
        .ga-verify-table th {
          background:#0B1E63;color:white;text-align:left;
        }
        .ga-verify-table th,.ga-verify-table td {
          padding:10px;border:1px solid #e2e8f0;
        }
        .ga-verify-table tr:nth-child(even) { background:#f8fafc; }
        .ga-verify-footer {
          padding:13px 18px;background:#f8fafc;
          color:#64748b;font-size:12px;
        }
        .ga-verify-message {
          padding:20px;text-align:center;background:#f8fafc;
          border-radius:12px;margin-top:15px;
        }
        .ga-error { background:#fff1f2;color:#9f1239; }
        .ga-spinner {
          width:28px;height:28px;border:3px solid #dbeafe;
          border-top-color:#0B4DA2;border-radius:50%;
          animation:gaSpin .8s linear infinite;margin:0 auto 12px;
        }
        @keyframes gaSpin { to { transform:rotate(360deg); } }
        @media(max-width:480px) {
          .ga-verify-body { padding:12px; }
          .ga-verify-head { padding:16px; }
        }
      </style>

      <div class="ga-verify-card">
        <div class="ga-verify-head">
          <h2>GAAWOW ACADEMY</h2>
          <p>Certificate Verification Result</p>
        </div>

        <div class="ga-verify-body">
          <span class="ga-verify-status ${status[2] === "success" ? "" : status[2]}">
            ${escapeHTML(status[0])}
          </span>

          <p>${escapeHTML(status[1])}</p>

          <h3 class="ga-verify-section">Certificate Information</h3>
          <div class="ga-verify-grid">
            <div class="ga-verify-field">
              <small>Certificate Number</small>
              <strong>${escapeHTML(certificate.certificate_no || certificate.certificate_id || "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Verification Code</small>
              <strong>${escapeHTML(certificate.verify_code || "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Student Name</small>
              <strong>${escapeHTML(student.full_name || certificate.student_name || "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Student ID</small>
              <strong>${escapeHTML(student.student_id || "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Course / Program</small>
              <strong>${escapeHTML(certificate.course_name || "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Certificate Type</small>
              <strong>${escapeHTML(certificate.certificate_type || "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Issue Date</small>
              <strong>${escapeHTML(certificate.issue_date || "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Expiry Date</small>
              <strong>${escapeHTML(certificate.expiry_date || "N/A")}</strong>
            </div>
          </div>

          <h3 class="ga-verify-section">Academic Results</h3>
          <div class="ga-verify-table-wrap">
            <table class="ga-verify-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Score</th>
                  <th>Max Score</th>
                  <th>Percentage</th>
                  <th>Grade</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>${resultRows}</tbody>
            </table>
          </div>

          <h3 class="ga-verify-section">Academic Summary</h3>
          <div class="ga-verify-grid">
            <div class="ga-verify-field">
              <small>Total Score</small>
              <strong>${escapeHTML(summary.total_score ?? "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Total Maximum Score</small>
              <strong>${escapeHTML(summary.total_max_score ?? "-")}</strong>
            </div>
            <div class="ga-verify-field">
              <small>Average</small>
              <strong>${escapeHTML(summary.average ?? "-")}${summary.average != null ? "%" : ""}</strong>
            </div>
          </div>
        </div>

        <div class="ga-verify-footer">
          Official verification service | GAAWOW Academy, Somalia
        </div>
      </div>
    `;

    resultBox.style.display = "block";
  }

  async function verifyCertificate(rawCode) {
    const code = normalizeCode(rawCode);

    if (!code) {
      showError("Fadlan geli Certificate Verification Code.");
      codeInput.focus();
      return;
    }

    codeInput.value = code;
    showLoading();

    try {
      const { data, error } = await db.rpc(RPC_NAME, {
        p_verify_code: code
      });

      if (error) {
        console.error("Certificate verification RPC error:", error);
        showError(
          "Xaqiijinta way fashilantay. Fadlan hubi RPC-ga iyo Supabase settings-ka."
        );
        return;
      }

      let payload = Array.isArray(data) ? data[0] : data;

      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch (_) {}
      }

      if (!payload || payload.success === false || !payload.certificate) {
        showError("Shahaadadan lama helin. Hubi Verification Code-ka.");
        return;
      }

      renderCertificate(payload);

    } catch (error) {
      console.error("Unexpected verification error:", error);
      showError("Cilad ayaa dhacday. Fadlan mar kale isku day.");
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    verifyCertificate(codeInput.value);
  });

  // Automatically verify QR links containing ?code=...
  const params = new URLSearchParams(window.location.search);
  const urlCode = params.get("code") || params.get("verify_code");

  if (urlCode) {
    codeInput.value = normalizeCode(urlCode);
    verifyCertificate(urlCode);
  }

  console.log("GAAWOW EMS certificate verification initialized.");
})();
