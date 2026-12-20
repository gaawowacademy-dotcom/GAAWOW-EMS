
"use strict";

/*
 GAAWOW EMS — RECEIPT HOOK V3
 Uses receipts.js V2.
 Does not modify financial.js.
 Only successful, officially numbered payments.
*/

(() => {
  if (!window.supabase?.createClient) return;
  if (window.__gaawowReceiptHookInstalled) return;

  window.__gaawowReceiptHookInstalled = true;

  const originalCreate =
    window.supabase.createClient.bind(window.supabase);

  const warn = message => {
    setTimeout(() => {
      const box = document.getElementById("alertBox");
      if (!box) return;
      box.textContent = message;
      box.className = "alert show error";
    }, 400);
  };

  async function issueReceipt(db, paymentId) {
    if (!window.GaawowReceipt?.render) {
      throw new Error("receipts.js V2 lama soo shubin.");
    }

    const { data: p, error } = await db
      .from("payments")
      .select(`
        id,
        institution_id,
        student_id,
        amount,
        currency,
        payment_method,
        transaction_reference,
        paid_at,
        receipt_number,
        status,
        receipt_path
      `)
      .eq("id", paymentId)
      .single();

    if (error) throw error;

    if (
      p.status !== "successful" ||
      !p.receipt_number ||
      p.receipt_number === "NOT ISSUED"
    ) {
      throw new Error("Payment-ku ma laha rasiid rasmi ah.");
    }

    // Avoid unnecessary regeneration.
    if (p.receipt_path) return;

    const [studentResult, institutionResult] =
      await Promise.all([
        db.from("students")
          .select("full_name,student_id")
          .eq("id", p.student_id)
          .single(),

        db.from("institutions")
          .select("name")
          .eq("id", p.institution_id)
          .single()
      ]);

    if (studentResult.error) throw studentResult.error;
    if (institutionResult.error) throw institutionResult.error;

    const student = studentResult.data;
    const institution = institutionResult.data;

    // Use the official GAAWOW V2 design.
    const receiptData = {
      receipt_number: p.receipt_number,
      status: p.status,
      amount: p.amount,
      currency: p.currency || "USD",

      payment_date: p.paid_at,
      payment_method: p.payment_method,
      transaction_reference: p.transaction_reference,

      student_name: student.full_name,
      student_id_number: student.student_id,
      institution_name: institution.name,

      description: "Official education fee payment",
      payer_name: student.full_name
    };

    const canvas = await window.GaawowReceipt.render(
      "payment",
      receiptData
    );

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        result => result
          ? resolve(result)
          : reject(new Error("PNG lama abuuri karin.")),
        "image/png"
      );
    });

    // students.id is the first folder in the storage path.
    const path = `${p.student_id}/${p.id}.png`;

    const upload = await db.storage
      .from("receipts")
      .upload(path, blob, {
        contentType: "image/png",
        upsert: true
      });

    if (upload.error) throw upload.error;

    // Existing SECURITY DEFINER RPC.
    const saved = await db.rpc("set_receipt_path", {
      p_payment_id: p.id,
      p_path: path
    });

    if (saved.error) throw saved.error;

    console.info("GAAWOW official receipt saved:", path);
  }

  window.supabase.createClient = function (...args) {
    const client = originalCreate(...args);

    if (client.__gaawowReceiptWrapped) return client;
    client.__gaawowReceiptWrapped = true;

    const originalInvoke =
      client.functions.invoke.bind(client.functions);

    client.functions.invoke = async function (name, options) {
      const result = await originalInvoke(name, options);

      try {
        const body = options?.body;
        const data = result.data;

        if (
          name === "review-payment" &&
          body?.status === "successful" &&
          body?.payment_id &&
          !result.error &&
          data?.success === true &&
          data?.official_receipt_issued === true
        ) {
          await issueReceipt(client, body.payment_id);
        }
      } catch (err) {
        console.error("GAAWOW RECEIPT ERROR:", err);

        warn(
          "Payment waa la ansixiyay, laakiin rasiidka PNG " +
          "lama kaydin: " + (err.message || err)
        );
      }

      return result;
    };

    return client;
  };
})();
