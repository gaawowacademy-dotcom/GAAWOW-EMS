/* =========================================================
   GAAWOW EMS — app.js (Secure Login)
   Supabase Auth + profiles.role routing
   Works with index.html (ids: loginForm, email, password,
   loginButton, message). Password show/hide is handled in
   index.html, not here.
   ========================================================= */

(() => {
  "use strict";

  const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

  const ROLE_ROUTES = Object.freeze({
    super_admin: "dashboard.html",
    school_admin: "school-dashboard.html",
    teacher: "teacher-portal.html",
    parent: "parent.html",
    student: "student.html",
    finance_manager: "finance-dashboard.html"
  });

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  let client = null;
  let busy = false;

  const $ = (id) => document.getElementById(id);

  function getClient() {
    if (client) return client;

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase library lama soo dejin. Refresh samee.");
    }

    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });

    return client;
  }

  /* type: "error" | "success" | "info" — matches #message classes in index.html */
  function showMessage(text, type) {
    const box = $("message");
    if (!box) return;
    box.textContent = text;
    box.className = type || "info";
  }

  function setLoading(on) {
    const btn = $("loginButton");
    if (!btn) return;

    if (!btn.dataset.label) {
      btn.dataset.label = btn.textContent.trim() || "LOGIN";
    }

    btn.disabled = on;
    btn.textContent = on ? "CHECKING..." : btn.dataset.label;
    btn.setAttribute("aria-busy", String(on));
  }

  function normalizeRole(role) {
    return String(role || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }

  /* Returns { route, role } only if the account may enter.
     Throws a Somali message otherwise. */
  async function loadAuthorizedProfile(userId) {
    const { data, error } = await getClient()
      .from("profiles")
      .select("id, full_name, role, is_active, institution_id")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Profile lookup failed:", error.code || error.message);
      throw new Error("Profile-ka lama akhrin karo. La xiriir Super Admin.");
    }

    if (!data) {
      throw new Error("Profile-ka lama helin. La xiriir Super Admin.");
    }

    if (data.is_active !== true) {
      throw new Error("Akoonkan waa la joojiyey. La xiriir maamulka GAAWOW EMS.");
    }

    const role = normalizeRole(data.role);

    if (!Object.prototype.hasOwnProperty.call(ROLE_ROUTES, role)) {
      throw new Error("Doorka akoonka lama aqoonsan. La xiriir Super Admin.");
    }

    if (role === "finance_manager" && !data.institution_id) {
      throw new Error("Finance Manager-ka machad looma qoondeyn. La xiriir Super Admin.");
    }

    return { role, route: ROLE_ROUTES[role] };
  }

  /* Turns a Supabase auth error into a clear Somali message.
     Never shows raw server text to the user. */
  function authErrorMessage(err) {
    const msg = String((err && err.message) || "");

    if (/invalid login credentials/i.test(msg)) {
      return "Email ama Password waa khaldan yahay.";
    }
    if (/email not confirmed/i.test(msg)) {
      return "Email-kaaga weli lama xaqiijin. La xiriir maamulka.";
    }
    if (err && err.status === 429) {
      return "Isku day badan. Sug daqiiqad, kadibna mar kale isku day.";
    }
    if (err && err.status >= 500) {
      return "Server-ka cilad ayaa qaba. Mar kale isku day.";
    }
    return "Login-ka waa fashilmay. Hubi internet-ka, kadibna isku day mar kale.";
  }

  async function handleLogin(event) {
    event.preventDefault();

    if (busy) return;

    const emailEl = $("email");
    const passEl = $("password");

    if (!emailEl || !passEl) {
      showMessage("Foomka login lama helin. Hubi index.html.", "error");
      return;
    }

    const email = emailEl.value.trim().toLowerCase();
    const password = passEl.value;

    if (!email || !password) {
      showMessage("Fadlan geli Email iyo Password.", "error");
      return;
    }

    if (!EMAIL_RE.test(email)) {
      showMessage("Fadlan geli email sax ah.", "error");
      return;
    }

    busy = true;
    setLoading(true);
    showMessage("", "info");

    try {
      const sb = getClient();

      const { data: auth, error: authError } =
        await sb.auth.signInWithPassword({ email, password });

      if (authError) {
        console.error("Sign-in failed:", authError.code || authError.status || "unknown");
        throw new Error(authErrorMessage(authError));
      }

      if (!auth || !auth.user || !auth.session) {
        throw new Error("Login-ka lama xaqiijin. Isku day mar kale.");
      }

      let profile;

      try {
        profile = await loadAuthorizedProfile(auth.user.id);
      } catch (profileError) {
        // Signed in, but not allowed to use the system: end the session.
        await sb.auth.signOut();
        throw profileError;
      }

      showMessage("Login waa guulaystay. Waxaa lagu gelinayaa boggaaga...", "success");

      // Page is leaving; keep busy=true so the form cannot be submitted again.
      window.location.replace(profile.route);

    } catch (error) {
      console.error("Login error:", error && error.message);
      showMessage((error && error.message) || "Khalad lama filaan ah ayaa dhacay.", "error");
      busy = false;
      setLoading(false);
    }
  }

  /* If a valid session already exists (for example after a refresh),
     go straight to the right dashboard. Network errors leave the
     session in place, so a short connection drop never logs anyone out. */
  async function restoreSession() {
    try {
      const { data } = await getClient().auth.getSession();

      if (!data || !data.session) return;

      const profile = await loadAuthorizedProfile(data.session.user.id);
      window.location.replace(profile.route);

    } catch (error) {
      console.warn("Existing session not used:", error && error.message);
    }
  }

  function init() {
    const form = $("loginForm");

    if (!form) {
      console.error("GAAWOW EMS: #loginForm not found.");
      return;
    }

    form.addEventListener("submit", handleLogin);
    restoreSession();

    console.info("GAAWOW EMS login ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

})();
