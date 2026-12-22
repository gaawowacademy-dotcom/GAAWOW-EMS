"use strict";

/* =========================================================
   GAAWOW EMS — My Fees (view only)
   Students see ONLY their own invoices / payments / receipts.
   Super Admin, School Admin and Finance Manager can view any
   student (their own institution; Super Admin: all).
   Nothing is written to the database.
   ========================================================= */
(() => {
  const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = id => document.getElementById(id);

  const S = { user: null, profile: null, student: null, students: [], invoices: [], payments: [], instName: "Gaawow Academy" };

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cash = (n, c = "USD") => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: c }).format(Number(n || 0)); } catch { return Number(n || 0).toFixed(2) + " " + c; } };
  const fdate = v => { if (!v) return "—"; const d = new Date(v); return isNaN(d) ? "—" : d.toLocaleDateString("en-GB"); };
  const bal = i => Math.max(Number(i.amount || 0) - Number(i.paid_amount || 0), 0);
  const role = () => String(S.profile?.role || "").toLowerCase().replace(/[\s-]+/g, "_");
  const isStudent = () => role() === "student";
  const isStaff = () => ["super_admin", "school_admin", "finance_manager"].includes(role());

  function msg(t, k = "info") { const e = $("message"); e.textContent = t; e.className = "message " + k; }

  async function auth() {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    if (!data?.session?.user) { location.href = "login.html"; return false; }
    S.user = data.session.user;
    const { data: p, error: pe } = await db.from("profiles").select("id,full_name,role,institution_id,is_active").eq("id", S.user.id).maybeSingle();
    if (pe) throw pe;
    if (!p || p.is_active === false) throw new Error("Akoonkaaga ma shaqeynayo.");
    S.profile = p;
    if (!isStudent() && !isStaff()) throw new Error("Doorkaaga ma lihid oggolaanshaha bogga.");
    return true;
  }

  async function loadStudentList() {
    let q = db.from("students").select("id,institution_id,profile_id,student_id,full_name,phone").order("full_name").limit(3000);
    if (isStudent()) q = q.eq("profile_id", S.user.id);
    else if (role() !== "super_admin" && S.profile.institution_id) q = q.eq("institution_id", S.profile.institution_id);
    const { data, error } = await q;
    if (error) throw error;
    S.students = data || [];
  }

  async function loadFees() {
    const st = S.student;
    const [inv, pay, inst] = await Promise.all([
      db.from("invoices").select("id,institution_id,student_id,invoice_number,description,amount,paid_amount,due_date,status,created_at").eq("student_id", st.id).order("created_at", { ascending: false }),
      db.from("payments").select("id,institution_id,invoice_id,student_id,amount,currency,payment_method,transaction_reference,payer_phone,status,paid_at,created_at,payment_reference,receipt_number,metadata").eq("student_id", st.id).order("created_at", { ascending: false }),
      db.from("institutions").select("name").eq("id", st.institution_id).maybeSingle()
    ]);
    if (inv.error) throw inv.error;
    if (pay.error) throw pay.error;
    S.invoices = (inv.data || []).filter(i => String(i.status).toLowerCase() !== "cancelled");
    S.payments = pay.data || [];
    S.instName = inst.data?.name || "Gaawow Academy";
  }

  function history(invoiceId, currentId) {
    return S.payments
      .filter(x => String(x.invoice_id) === String(invoiceId) && (String(x.status).toLowerCase() === "successful" || String(x.id) === String(currentId)))
      .sort((a, b) => String(a.paid_at || a.created_at).localeCompare(String(b.paid_at || b.created_at)))
      .map(x => ({ date: x.paid_at || x.created_at, method: x.payment_method || "", reference: x.transaction_reference || "", receipt_no: x.receipt_number || "", amount: Number(x.amount || 0), current: String(x.id) === String(currentId) }));
  }

  function payData(p) {
    const st = S.student, iv = S.invoices.find(i => i.id === p.invoice_id);
    const official = String(p.status).toLowerCase() === "successful" && !!p.receipt_number;
    const m = p.metadata && typeof p.metadata === "object" ? p.metadata : {};
    return {
      receipt_number: official ? p.receipt_number : "NOT ISSUED", payment_reference: p.payment_reference || p.id,
      student_name: st.full_name, student_id_number: st.student_id, institution_name: S.instName,
      payer_phone: m.sender_account || p.payer_phone || st.phone || "", payment_method: p.payment_method || "—",
      transaction_reference: p.transaction_reference || "", payment_date: p.paid_at || p.created_at,
      invoice_number: iv?.invoice_number || "No invoice linked", invoice_amount: iv ? Number(iv.amount || 0) : null, invoice_paid: iv ? Number(iv.paid_amount || 0) : null,
      history: iv ? history(iv.id, p.id) : [], currency: p.currency || "USD", amount: Number(p.amount || 0),
      description: iv?.description || "Payment received", status: p.status, finance_manager_name: m.reviewed_by_name || "", payer_name: st.full_name
    };
  }
  function invData(i) {
    const st = S.student;
    return {
      invoice_number: i.invoice_number, student_name: st.full_name, student_id_number: st.student_id, institution_name: S.instName,
      issue_date: i.created_at, due_date: i.due_date, currency: "USD", description: i.description, amount: Number(i.amount || 0),
      paid_amount: Number(i.paid_amount || 0), balance: bal(i), status: i.status, history: history(i.id, null), payer_name: st.full_name
    };
  }

  function render() {
    const st = S.student;
    if (!st) { $("who").textContent = "Dooro arday"; $("sub").textContent = ""; $("invList").innerHTML = $("payList").innerHTML = '<div class="empty">—</div>'; ["tReq", "tPaid", "tBal"].forEach(i => $(i).textContent = "—"); return; }
    $("who").textContent = st.full_name;
    $("sub").textContent = `${st.student_id} • ${S.instName}`;
    const req = S.invoices.reduce((s, i) => s + Number(i.amount || 0), 0);
    const paid = S.invoices.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
    $("tReq").textContent = cash(req); $("tPaid").textContent = cash(paid); $("tBal").textContent = cash(Math.max(req - paid, 0));

    $("invList").innerHTML = S.invoices.length ? S.invoices.map(i => `
      <div class="card"><div class="row"><div><b>${esc(i.invoice_number || "Invoice")}</b><div class="muted">${esc(i.description || "")} • Due: ${esc(i.due_date || "—")}</div></div>
      <div style="text-align:right"><b>${cash(i.amount)}</b><div class="muted">Paid ${cash(i.paid_amount)} • Lagarawo <b style="color:${bal(i) > 0 ? "#B91C1C" : "#166534"}">${cash(bal(i))}</b></div></div></div>
      <div style="margin-top:8px"><span class="badge ${esc(String(i.status).toLowerCase())}">${esc(i.status)}</span></div>
      <div class="actions"><button class="btn btn-blue" data-v="inv" data-id="${esc(i.id)}">View</button>
      ${isStaff() ? `<button class="btn btn-green" data-d="inv" data-f="png" data-id="${esc(i.id)}">Download PNG</button>
      <button class="btn btn-gold" data-d="inv" data-f="pdf" data-id="${esc(i.id)}">Download PDF</button>` : ""}</div></div>`).join("")
      : '<div class="empty">Invoice ma jiro.</div>';

    $("payList").innerHTML = S.payments.length ? S.payments.map(p => {
      const official = String(p.status).toLowerCase() === "successful" && !!p.receipt_number;
      return `<div class="card"><div class="row"><div><b>${esc(p.payment_reference || p.id)}</b><div class="muted">${esc(p.payment_method || "—")} • ${fdate(p.paid_at || p.created_at)}</div></div>
      <div style="text-align:right"><b>${cash(p.amount, p.currency || "USD")}</b></div></div>
      <div style="margin-top:8px"><span class="badge ${esc(String(p.status).toLowerCase())}">${esc(p.status)}</span> ${official ? `<span class="muted">Receipt: ${esc(p.receipt_number)}</span>` : ""}</div>
      <div class="actions"><button class="btn btn-blue" data-v="pay" data-id="${esc(p.id)}">${official ? "View Receipt" : "View Record"}</button>
      ${official && isStaff() ? `<button class="btn btn-green" data-d="pay" data-f="png" data-id="${esc(p.id)}">Download PNG</button><button class="btn btn-gold" data-d="pay" data-f="pdf" data-id="${esc(p.id)}">Download PDF</button>` : ""}</div></div>`;
    }).join("") : '<div class="empty">Payment ma jiro.</div>';
  }

  async function pickStudent(id) {
    S.student = S.students.find(s => s.id === id) || null;
    if (!S.student) { S.invoices = []; S.payments = []; render(); return; }
    msg("Loading...", "info");
    await loadFees(); $("message").className = "message"; render();
  }

  document.addEventListener("click", async e => {
    const b = e.target.closest("button[data-id]"); if (!b || b.disabled) return;
    if (isStudent() && b.dataset.d) return msg("Ardayga wuxuu arki karaa oo keliya — download lama oggola.", "error");
    const kind = b.dataset.v || b.dataset.d, id = b.dataset.id;
    const item = kind === "inv" ? S.invoices.find(i => i.id === id) : S.payments.find(p => p.id === id);
    if (!item || !window.GaawowReceipt) return msg("receipts.js lama soo shubin.", "error");
    const data = kind === "inv" ? invData(item) : payData(item), type = kind === "inv" ? "invoice" : "payment";
    const old = b.textContent; b.disabled = true;
    const opts = isStudent() ? { viewOnly: true, watermark: `VIEW ONLY • ${S.student.full_name} • ${S.student.student_id} • ${new Date().toLocaleString("en-GB")}` } : {};
    try { if (b.dataset.v) await GaawowReceipt[type](data, opts); else { b.textContent = "Preparing..."; await GaawowReceipt.download(type, data, b.dataset.f); } }
    catch (err) { msg(err.message || "Failed", "error"); } finally { b.disabled = false; b.textContent = old; }
  });

  /* Deterrents for student view (a browser cannot truly block screenshots). */
  function protectStudentPage() {
    document.body.classList.add("student-view");
    const stop = e => { if (!e.target.closest("input,textarea")) e.preventDefault(); };
    ["contextmenu", "copy", "cut", "dragstart", "selectstart"].forEach(t => document.addEventListener(t, stop));
    document.addEventListener("keydown", e => {
      const k = String(e.key || "").toLowerCase();
      if (k === "printscreen") { try { navigator.clipboard.writeText("GAAWOW — screenshots are not allowed."); } catch (x) { /* ignore */ } e.preventDefault(); }
      if ((e.ctrlKey || e.metaKey) && ["p", "s", "c", "u"].includes(k)) e.preventDefault();
    }, true);
    const main = document.querySelector("main");
    const hide = () => { main.style.filter = "blur(24px)"; };
    const show = () => { if (document.visibilityState === "visible" && document.hasFocus()) main.style.filter = "none"; };
    window.addEventListener("blur", hide); window.addEventListener("focus", show);
    document.addEventListener("visibilitychange", () => (document.hidden ? hide() : show()));
  }

  $("logoutBtn").onclick = async () => { await db.auth.signOut(); location.href = "login.html"; };
  $("studentPick").onchange = e => pickStudent(e.target.value).catch(err => msg(err.message, "error"));

  (async () => {
    try {
      if (!(await auth())) return;
      if (isStudent()) protectStudentPage();
      await loadStudentList();
      if (isStaff()) {
        $("pickBox").style.display = "block";
        $("studentPick").innerHTML = '<option value="">Select student</option>' + S.students.map(s => `<option value="${esc(s.id)}">${esc(s.full_name)} — ${esc(s.student_id)}</option>`).join("");
        const q = new URLSearchParams(location.search).get("student");
        if (q) { $("studentPick").value = q; await pickStudent(q); } else render();
      } else {
        if (!S.students.length) throw new Error("Akoonkaaga lagama helin diiwaan arday. La xiriir maamulka.");
        await pickStudent(S.students[0].id);
      }
    } catch (e) { console.error(e); msg(e.message || "Unable to load.", "error"); $("who").textContent = "—"; }
  })();
})();
