"use strict";

// Waxay shaqeysaa adigoon financial.js wax ka beddelin.
// Marka review-payment guulaysto, waxay abuurtaa sawirka rasiidka,
// u geliysaa Storage (bucket: receipts) oo ku kaydisaa payments.receipt_path.
// Waa in lagu soo shubaa KAHOR financial.js.

(function () {
  if (!window.supabase || !window.supabase.createClient) return;

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const cash = (n, cur) => {
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" })
        .format(Number(n || 0));
    } catch {
      return Number(n || 0).toFixed(2) + " " + (cur || "USD");
    }
  };

  const fmt = v => {
    const d = v ? new Date(v) : new Date();
    return isNaN(d.getTime()) ? "—" : d.toLocaleString();
  };

  function warn(text) {
    setTimeout(() => {
      const box = document.getElementById("alertBox");
      if (!box) return;
      box.textContent = text;
      box.className = "alert show error";
    }, 400);
  }

  async function issueReceiptImage(db, paymentId) {
    if (!window.html2canvas) throw new Error("html2canvas lama soo shubin.");

    const { data: p, error: pe } = await db
      .from("payments")
      .select("id,institution_id,student_id,amount,currency,payment_method,transaction_reference,paid_at,receipt_number,status")
      .eq("id", paymentId)
      .single();
    if (pe) throw pe;
    if (p.status !== "successful" || !p.receipt_number) {
      throw new Error("Payment-ku ma lahan receipt number.");
    }

    const [{ data: s }, { data: inst }] = await Promise.all([
      db.from("students").select("full_name,student_id").eq("id", p.student_id).maybeSingle(),
      db.from("institutions").select("name").eq("id", p.institution_id).maybeSingle()
    ]);

    const box = document.createElement("div");
    box.style.cssText =
      "position:fixed;left:-9999px;top:0;width:600px;padding:30px;" +
      "background:#fff;color:#0B1E63;font-family:Arial,sans-serif;" +
      "font-size:15px;line-height:1.9;border:3px solid #D4AF37;";

    box.innerHTML = `
      <div style="text-align:center;border-bottom:2px solid #D4AF37;margin-bottom:14px;padding-bottom:10px">
        <h2 style="margin:0">GAAWOW ACADEMY</h2>
        <div>Official Receipt</div>
      </div>
      <b>Receipt No:</b> ${esc(p.receipt_number)}<br>
      <b>Student:</b> ${esc(s?.full_name || "—")} (${esc(s?.student_id || "—")})<br>
      <b>Institution:</b> ${esc(inst?.name || "—")}<br>
      <b>Amount:</b> ${esc(cash(p.amount, p.currency))}<br>
      <b>Method:</b> ${esc(p.payment_method || "—")}<br>
      <b>Reference:</b> ${esc(p.transaction_reference || "—")}<br>
      <b>Date:</b> ${esc(fmt(p.paid_at))}
    `;
    document.body.appendChild(box);

    try {
      const canvas = await window.html2canvas(box, { scale: 2, backgroundColor: "#ffffff" });
      const blob = await new Promise((res, rej) =>
        canvas.toBlob(b => (b ? res(b) : rej(new Error("Sawirka lama abuuri karin."))), "image/png")
      );

      const path = `${p.student_id}/${p.id}.png`;

      const up = await db.storage.from("receipts")
        .upload(path, blob, { contentType: "image/png", upsert: true });
      if (up.error) throw up.error;

      const rpc = await db.rpc("set_receipt_path", { p_payment_id: p.id, p_path: path });
      if (rpc.error) throw rpc.error;
    } finally {
      box.remove();
    }
  }

  // Ku xidh client-ka Supabase ee financial.js abuurayo
  const originalCreate = window.supabase.createClient.bind(window.supabase);

  window.supabase.createClient = function (...args) {
    const client = originalCreate(...args);

    try {
      const originalInvoke = client.functions.invoke.bind(client.functions);

      client.functions.invoke = async function (name, options) {
        const result = await originalInvoke(name, options);

        try {
          const body = options && options.body;
          if (
            name === "review-payment" &&
            body && body.status === "successful" &&
            !result.error && result.data && result.data.success === true &&
            result.data.official_receipt_issued
          ) {
            await issueReceiptImage(client, body.payment_id);
          }
        } catch (err) {
          console.error("RECEIPT IMAGE ERROR:", err);
          warn("Payment waa la ansixiyay, laakiin sawirka rasiidka lama kaydin: " + err.message);
        }

        return result;
      };
    } catch (e) {
      console.error("Receipt hook setup failed:", e);
    }

    return client;
  };
})();
