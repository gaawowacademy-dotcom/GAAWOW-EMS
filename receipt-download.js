
"use strict";

/*
 GAAWOW EMS — RECEIPT DOWNLOAD V2
 PDF + PNG
 Secure Supabase Storage signed URLs
 No database writes
*/

(function (global) {
  "use strict";

  const BUCKET = "receipts";
  const SIGNED_URL_SECONDS = 60;
  const PAGE_WIDTH = 297;
  const PAGE_HEIGHT = 210;

  let db = null;

  const clean = value =>
    String(value || "Receipt")
      .replace(/[^\w-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 90);

  function notify(message, type = "info") {
    const box = document.getElementById("alertBox");

    if (box) {
      box.textContent = message;
      box.className = "alert show " +
        (type === "error" ? "error" : "success");
    } else {
      console.log("[GAAWOW RECEIPT]", message);
    }
  }

  function requireClient() {
    if (!db) {
      throw new Error("Supabase client lama diyaarin.");
    }
  }

  async function getReceipt(paymentId) {
    requireClient();

    if (!paymentId) {
      throw new Error("Payment ID waa maqan yahay.");
    }

    const { data, error } = await db
      .from("payments")
      .select(
        "id,receipt_number,receipt_path,status,student_id"
      )
      .eq("id", paymentId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error(
        "Rasiidkan lama helin ama ma lihid oggolaansho."
      );
    }

    if (data.status !== "successful") {
      throw new Error(
        "Rasiidka waxaa la soo dejisan karaa marka payment-ku guuleysto."
      );
    }

    if (!data.receipt_path) {
      throw new Error(
        "Rasiidka weli Storage laguma kaydin."
      );
    }

    return data;
  }

  async function getReceiptBlob(path) {
    const { data, error } = await db.storage
      .from(BUCKET)
      .createSignedUrl(path, SIGNED_URL_SECONDS);

    if (error) throw error;

    if (!data?.signedUrl) {
      throw new Error("Signed URL lama helin.");
    }

    const response = await fetch(data.signedUrl);

    if (!response.ok) {
      throw new Error("Rasiidka lama soo dejin karin.");
    }

    return await response.blob();
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.style.display = "none";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function toDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () =>
        reject(new Error("Sawirka lama akhrin karin."));

      reader.readAsDataURL(blob);
    });
  }

  async function download(paymentId, format) {
    try {
      if (!["pdf", "png"].includes(format)) {
        throw new Error("Download format sax ma aha.");
      }

      const receipt = await getReceipt(paymentId);
      const blob = await getReceiptBlob(receipt.receipt_path);

      const filename =
        "GAAWOW-" +
        clean(receipt.receipt_number || receipt.id);

      if (format === "png") {
        if (
          blob.type !== "image/png" &&
          blob.type !== "image/jpeg"
        ) {
          throw new Error("Receipt image format lama aqoonsan.");
        }

        const extension =
          blob.type === "image/jpeg" ? "jpg" : "png";

        saveBlob(blob, filename + "." + extension);

        notify("PNG Receipt si guul leh ayaa loo soo dejiyey.");
        return;
      }

      if (!global.jspdf?.jsPDF) {
        throw new Error(
          "jsPDF lama soo shubin. Fadlan ku dar jsPDF library."
        );
      }

      const imageURL = await toDataURL(blob);

      const image = new Image();

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () =>
          reject(new Error("Receipt image lama furi karin."));
        image.src = imageURL;
      });

      const pdf = new global.jspdf.jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
        compress: true
      });

      const ratio = Math.min(
        PAGE_WIDTH / image.width,
        PAGE_HEIGHT / image.height
      );

      const width = image.width * ratio;
      const height = image.height * ratio;

      const x = (PAGE_WIDTH - width) / 2;
      const y = (PAGE_HEIGHT - height) / 2;

      const imageFormat =
        blob.type === "image/jpeg" ? "JPEG" : "PNG";

      pdf.addImage(
        imageURL,
        imageFormat,
        x,
        y,
        width,
        height,
        undefined,
        "FAST"
      );

      pdf.save(filename + ".pdf");

      notify("PDF Receipt si guul leh ayaa loo soo dejiyey.");

    } catch (error) {
      console.error("GAAWOW DOWNLOAD ERROR:", error);
      notify(
        error.message || "Receipt download wuu fashilmay.",
        "error"
      );
    }
  }

  function buttons(paymentId) {
    const id = String(paymentId || "");

    if (!id) return "";

    return `
      <div class="gaawow-receipt-actions"
           data-payment-id="${id.replace(/[^a-zA-Z0-9-]/g, "")}">

        <button type="button"
          class="gaawow-download-btn"
          data-format="pdf">
          ⬇ Download PDF
        </button>

        <button type="button"
          class="gaawow-download-btn png"
          data-format="png">
          ⬇ Download PNG
        </button>

      </div>
    `;
  }

  function init(client, container = document) {
    if (!client) {
      throw new Error("Supabase client waa loo baahan yahay.");
    }

    db = client;

    if (container.dataset.gaawowReceiptReady === "true") {
      return;
    }

    container.dataset.gaawowReceiptReady = "true";

    container.addEventListener("click", async event => {
      const button = event.target.closest(
        ".gaawow-download-btn"
      );

      if (!button || !container.contains(button)) return;

      const parent = button.closest(
        ".gaawow-receipt-actions"
      );

      const paymentId = parent?.dataset.paymentId;
      const format = button.dataset.format;

      if (!paymentId) {
        notify("Payment ID lama helin.", "error");
        return;
      }

      if (parent.dataset.busy === "true") return;

      parent.dataset.busy = "true";

      const originalText = button.textContent;

      try {
        button.disabled = true;
        button.textContent = "Preparing...";

        await download(paymentId, format);

      } finally {
        button.disabled = false;
        button.textContent = originalText;
        parent.dataset.busy = "false";
      }
    });
  }

  global.GAAWOWReceiptDownloads = {
    init,
    buttons,
    download
  };

})(window);
