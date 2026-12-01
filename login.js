"use strict";

/* =========================================================
   GAAWOW EMS — SECURE LOGIN V11
   Single System Login
   Supabase Auth + profiles.role
   Six roles, including verified Student login
   ========================================================= */

(() => {
  const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";
  const CLIENT_KEY = "gaawowEMSLoginClient";

  // ROLE-BASED ROUTING (hubi in faylashan ay ku jiraan repo-gaaga)
  const ROLE_ROUTES = Object.freeze({
    super_admin: "dashboard.html",
    school_admin: "school-dashboard.html",
    teacher: "teacher-portal.html",
    parent: "parent.html",
    student: "student-portal.html",
    finance_manager: "financial.html"
  });

  const MESSAGE_IDS = [
    "login-message", "loginMessage", "error-message", "errorMessage", "message"
  ];
  const BUTTON_IDS = [
    "login-button", "loginButton", "submit-login", "submitLogin", "login-btn", "loginBtn"
  ];
  const EMAIL_IDS = ["email", "login-email", "loginEmail", "user-email"];
  const PASSWORD_IDS = ["password", "login-password", "loginPassword", "user-password"];
  const FORM_IDS = ["login-form", "loginForm"];

  let supabaseClient = null;
  let isSubmitting = false;

  function byId(...ids) {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) return el;
    }
    return null;
  }

  // MESSAGES
  function showMessage(message, type = "error") {
    let box = byId(...MESSAGE_IDS);

    if (!box) {
      box = document.createElement("div");
      box.id = "login-message";
      box.setAttribute("role", "alert");
      box.setAttribute("aria-live", "polite");

      const form = byId(...FORM_IDS);
      if (form && form.parentNode) {
        form.parentNode.insertBefore(box, form);
      } else {
        document.body.prepend(box);
      }
    }

    const ok = type === "success";

    box.textContent = message;
    box.style.display = "block";
    box.style.padding = "12px";
    box.style.margin = "12px 0";
    box.style.borderRadius = "8px";
    box.style.fontSize = "14px";
    box.style.lineHeight = "1.5";
    box.style.color = ok ? "#155724" : "#842029";
    box.style.background = ok ? "#d4edda" : "#f8d7da";
    box.style.border = ok ? "1px solid #c3e6cb" : "1px solid #f5c2c7";
  }

  function clearMessage() {
    const box = byId(...MESSAGE_IDS);
    if (box) {
      box.textContent = "";
      box.style.display = "none";
    }
  }

  function setLoading(loading) {
    const button = byId(...BUTTON_IDS);
    if (!button) return;

    if (!button.dataset.originalText) {
      button.dataset.originalText = button.textContent.trim() || "Login";
    }

    button.disabled = loading;
    button.textContent = loading
      ? "Checking credentials..."
      : button.dataset.originalText;
  }

  function normalizeRole(role) {
    return String(role || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }

  // SUPABASE CLIENT
  function getClient() {
    if (supabaseClient) return supabaseClient;

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase library lama soo dejin. Hubi index.html.");
    }

    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });

    window[CLIENT_KEY] = supabaseClient;
    return supabaseClient;
  }

  // PROFILE + ROLE
  async function getAuthorizedProfile(userId) {
    const client = getClient();

    const { data, error } = await client
      .from("profiles")
      .select("id, full_name, role, is_active, institution_id")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Profile lookup failed:", error);
      throw new Error(
        "Akoonka waa la xaqiijiyey, laakiin profile-ka lama akhrin karin. Hubi profiles RLS iyo xogta profile-ka."
      );
    }

    if (!data) {
      throw new Error("Profile-ka isticmaalaha lama helin. La xiriir Super Admin.");
    }

    if (data.is_active === false) {
      throw new Error("Akoonka waa la joojiyey. La xiriir maamulka GAAWOW EMS.");
    }

    const role = normalizeRole(data.role);

    if (!Object.prototype.hasOwnProperty.call(ROLE_ROUTES, role)) {
      throw new Error("Doorka akoonka lama aqoonsan. La xiriir Super Admin.");
    }

    if (role === "finance_manager" && !data.institution_id) {
      throw new Error(
        "Finance Manager-ka machad looma qoondeyn. La xiriir Super Admin."
      );
    }

    return { ...data, role, route: ROLE_ROUTES[role] };
  }

  // STUDENT VERIFICATION
  async function verifyStudent(userId) {
    const client = getClient();

    const { data, error } = await client
      .from("students")
      .select("id, student_id, full_name, auth_user_id, account_enabled, status")
      .eq("auth_user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Student lookup failed:", error);
      throw new Error(
        "Xogta ardayga lama akhrin karin. Hubi students RLS."
      );
    }

    if (
      !data ||
      data.account_enabled !== true ||
      String(data.status || "").toLowerCase() !== "active"
    ) {
      throw new Error(
        "Akoonka ardayga lama heli karo ama waa la joojiyey. La xiriir iskuulka."
      );
    }

    try {
      sessionStorage.setItem(
        "gaawow_student",
        JSON.stringify({
          id: data.id,
          student_id: data.student_id,
          full_name: data.full_name
        })
      );
    } catch (e) {
      console.warn("Could not store student info.", e);
    }

    return data;
  }

  // AUTH ERROR MESSAGE
  function authErrorMessage(authError) {
    const text = authError.message || "";

    if (/invalid login credentials/i.test(text)) {
      return "Email ama Password waa khaldan yahay, ama akoonka lama heli karo.";
    }
    if (/email not confirmed/i.test(text)) {
      return "Email-ka weli lama xaqiijin. Hubi Supabase Auth.";
    }
    if (authError.status === 429) {
      return "Codsiyo badan ayaa la diray. Sug wax yar kadibna isku day.";
    }
    if (authError.status >= 500) {
      return "Supabase server ayaa cilad qaba. Dib u tijaabi.";
    }

    return (
      "Supabase error: " +
      (text || "Sababta lama aqoonsan.") +
      (authError.code ? " (Code: " + authError.code + ")" : "")
    );
  }

  // LOGIN
  async function login(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (isSubmitting) return;

    clearMessage();

    const emailInput = byId(...EMAIL_IDS);
    const passwordInput = byId(...PASSWORD_IDS);

    if (!emailInput || !passwordInput) {
      showMessage(
        "Email ama Password field lama helin. Hubi IDs-ka ku jira index.html."
      );
      return;
    }

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
      showMessage("Fadlan geli Email iyo Password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage("Fadlan geli email sax ah.");
      return;
    }

    isSubmitting = true;
    setLoading(true);

    let redirecting = false;

    try {
      const client = getClient();

      // STEP 1: AUTHENTICATION
      const { data: authData, error: authError } =
        await client.auth.signInWithPassword({ email, password });

      if (authError) {
        console.error("SUPABASE AUTH ERROR:", {
          name: authError.name,
          message: authError.message,
          status: authError.status,
          code: authError.code
        });
        throw new Error(authErrorMessage(authError));
      }

      if (!authData || !authData.user || !authData.session) {
        throw new Error("Supabase ma soo celin user iyo session sax ah.");
      }

      // STEP 2: PROFILE, ROLE, AND STUDENT CHECK
      let profile;

      try {
        profile = await getAuthorizedProfile(authData.user.id);

        if (profile.role === "student") {
          await verifyStudent(authData.user.id);
        }
      } catch (verifyError) {
        await client.auth.signOut();
        throw verifyError;
      }

      // STEP 3: REDIRECT
      showMessage(
        "Login waa guulaystay. Waxaa lagu gelinayaa boggaaga...",
        "success"
      );

      console.info("Authorized login:", {
        role: profile.role,
        route: profile.route
      });

      redirecting = true;
      window.location.replace(profile.route);

    } catch (error) {
      console.error("Login error:", error);
      showMessage(
        error && error.message
          ? error.message
          : "Khalad lama filaan ah ayaa dhacay."
      );

    } finally {
      isSubmitting = false;
      if (!redirecting) setLoading(false);
    }
  }

  // INIT
  function initializeLogin() {
    const form = byId(...FORM_IDS);
    const button = byId(...BUTTON_IDS);

    if (form) {
      form.addEventListener("submit", login);
    } else if (button) {
      button.addEventListener("click", login);
    } else {
      console.error("Login form/button lama helin. Hubi index.html IDs.");
      showMessage("Login button lama helin. Hubi HTML-ka bogga.");
      return;
    }

    const togglePassword = byId("toggle-password", "togglePassword", "show-password");
    const passwordInput = byId(...PASSWORD_IDS);

    if (togglePassword && passwordInput) {
      togglePassword.addEventListener("click", () => {
        const hidden = passwordInput.type === "password";
        passwordInput.type = hidden ? "text" : "password";
        togglePassword.setAttribute("aria-pressed", String(hidden));
      });
    }

    const forgotBtn = byId("forgotPasswordBtn", "forgot-password");

    if (forgotBtn) {
      forgotBtn.addEventListener("click", async () => {
        clearMessage();

        const emailInput = byId(...EMAIL_IDS);
        const email = emailInput ? emailInput.value.trim().toLowerCase() : "";

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showMessage("Marka hore geli email sax ah.");
          return;
        }

        try {
          const { error } = await getClient().auth.resetPasswordForEmail(email, {
            redirectTo:
              "https://gaawowacademy-dotcom.github.io/GAAWOW-EMS/reset-password.html"
          });

          if (error) throw error;

          showMessage(
            "Codsiga dib u dejinta password-ka waa la diray. Hubi Inbox iyo Spam.",
            "success"
          );
        } catch (err) {
          console.error("Password reset error:", err);
          showMessage(err.message || "Email-ka lama diri karo. Dib u tijaabi.");
        }
      });
    }

    console.info("GAAWOW EMS Login V11 initialized.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeLogin, { once: true });
  } else {
    initializeLogin();
  }

  // DIAGNOSTIC ACCESS
  window.GAAWOW_LOGIN = Object.freeze({
    version: "11.0",
    testConnection: async () => {
      try {
        const { data, error } = await getClient().auth.getSession();
        if (error) throw error;
        return {
          ok: true,
          sessionExists: Boolean(data.session),
          message: "Supabase client wuu shaqaynayaa."
        };
      } catch (error) {
        return {
          ok: false,
          message: error.message || "Supabase connection failed."
        };
      }
    }
  });
})();
