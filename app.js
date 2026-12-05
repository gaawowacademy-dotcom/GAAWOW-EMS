GAAWOW EMS - app.js (Secure Login V2)

Ku beddel dhammaan koodhka ku jira file-ka "app.js" kan:

/* =========================================================
   GAAWOW EMS — app.js
   Secure Login V2
   ---------------------------------------------------------
   STAFF:
   Email + Password

   STUDENTS:
   Student ID or Username + Password

   Student login uses:
   Supabase Edge Function:
   student-username-login

   Security:
   - Active profiles only
   - Active students only
   - account_enabled must be true
   - Student profile and institution verified
   - Suspended/withdrawn students blocked
   - No internal Auth email exposed
   - Existing Auth IDs and passwords preserved

   Password visibility is handled by index.html.
   ========================================================= */

(() => {
  "use strict";

  /* =======================================================
     CONFIGURATION
     ======================================================= */

  const SUPABASE_URL =
    "https://mytyvqwrxnxpxnxpiicj.supabase.co";

  const SUPABASE_KEY =
    "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

  const STUDENT_LOGIN_FUNCTION =
    "student-username-login";

  const ROLE_ROUTES = Object.freeze({
    super_admin: "dashboard.html",
    school_admin: "school-dashboard.html",
    teacher: "teacher-portal.html",
    parent: "parent.html",
    student: "student.html",
    finance_manager: "finance-dashboard.html"
  });

  const EMAIL_RE =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const STUDENT_ID_RE =
    /^GA-[0-9]{4}-[0-9]{6,7}$/i;

  const USERNAME_RE =
    /^[a-z0-9._-]{3,40}$/;

  const MAX_PASSWORD_LENGTH = 256;

  let client = null;
  let busy = false;

  const $ = (id) =>
    document.getElementById(id);


  /* =======================================================
     SUPABASE CLIENT
     ======================================================= */

  function getClient() {
    if (client) return client;

    if (
      !window.supabase ||
      typeof window.supabase.createClient !== "function"
    ) {
      throw new Error(
        "Supabase library lama soo dejin. Refresh samee."
      );
    }

    client = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );

    return client;
  }


  /* =======================================================
     MESSAGE DISPLAY
     ======================================================= */

  function showMessage(text, type = "info") {
    const box = $("message");

    if (!box) return;

    box.textContent = text;
    box.className = type;
  }


  /* =======================================================
     LOADING STATE
     ======================================================= */

  function setLoading(on) {
    const btn = $("loginButton");

    if (!btn) return;

    if (!btn.dataset.label) {
      btn.dataset.label =
        btn.textContent.trim() || "LOGIN";
    }

    btn.disabled = on;

    btn.textContent = on
      ? "CHECKING..."
      : btn.dataset.label;

    btn.setAttribute(
      "aria-busy",
      String(on)
    );
  }


  /* =======================================================
     ROLE NORMALIZATION
     ======================================================= */

  function normalizeRole(role) {
    return String(role || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }


  /* =======================================================
     PROFILE AUTHORIZATION
     ======================================================= */

  async function loadAuthorizedProfile(userId) {
    const { data, error } = await getClient()
      .from("profiles")
      .select(
        "id, full_name, role, is_active, institution_id"
      )
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error(
        "Profile lookup failed:",
        error.code || "unknown"
      );

      throw new Error(
        "Profile-ka lama akhrin karo. La xiriir Super Admin."
      );
    }

    if (!data) {
      throw new Error(
        "Profile-ka lama helin. La xiriir Super Admin."
      );
    }

    if (data.id !== userId) {
      throw new Error(
        "Aqoonsiga profile-ka lama xaqiijin."
      );
    }

    if (data.is_active !== true) {
      throw new Error(
        "Akoonkan waa la joojiyey. La xiriir maamulka GAAWOW EMS."
      );
    }

    const role = normalizeRole(data.role);

    if (
      !Object.prototype.hasOwnProperty.call(
        ROLE_ROUTES,
        role
      )
    ) {
      throw new Error(
        "Doorka akoonka lama aqoonsan. La xiriir Super Admin."
      );
    }

    if (
      role === "finance_manager" &&
      !data.institution_id
    ) {
      throw new Error(
        "Finance Manager-ka machad looma qoondeyn. La xiriir Super Admin."
      );
    }

    return {
      id: data.id,
      role,
      institution_id: data.institution_id,
      route: ROLE_ROUTES[role]
    };
  }


  /* =======================================================
     STUDENT ACCESS VERIFICATION
     ======================================================= */

  async function verifyStudentAccess(userId, profile) {
    if (!profile || profile.role !== "student") {
      throw new Error(
        "Akoonkan ma aha Student Account."
      );
    }

    const { data: student, error } = await getClient()
      .from("students")
      .select(
        "id, student_id, login_username, auth_user_id, institution_id, status, account_enabled"
      )
      .eq("auth_user_id", userId)
      .maybeSingle();

    if (error) {
      console.error(
        "Student verification failed:",
        error.code || "unknown"
      );

      throw new Error(
        "Xaqiijinta akoonka ardayga way fashilantay. La xiriir maamulka."
      );
    }

    if (!student) {
      throw new Error(
        "Diiwaanka ardayga lama helin. La xiriir maamulka."
      );
    }

    if (student.auth_user_id !== userId) {
      throw new Error(
        "Xiriirka akoonka ardayga lama xaqiijin."
      );
    }

    if (student.status !== "active") {
      throw new Error(
        "Akoonka ardaygan hadda lama oggola. La xiriir maamulka GAAWOW Academy."
      );
    }

    if (student.account_enabled !== true) {
      throw new Error(
        "Akoonka ardayga waa la xiray. La xiriir maamulka."
      );
    }

    if (
      !student.institution_id ||
      student.institution_id !== profile.institution_id
    ) {
      throw new Error(
        "Machadka akoonka ardayga lama xaqiijin."
      );
    }

    return student;
  }


  /* =======================================================
     STAFF EMAIL LOGIN
     ======================================================= */

  async function loginStaff(email, password) {
    const sb = getClient();

    const { data: auth, error: authError } =
      await sb.auth.signInWithPassword({
        email,
        password
      });

    if (authError) {
      console.error(
        "Staff sign-in failed:",
        authError.code || authError.status || "unknown"
      );

      throw new Error(
        authErrorMessage(authError)
      );
    }

    if (
      !auth ||
      !auth.user ||
      !auth.session
    ) {
      throw new Error(
        "Login-ka lama xaqiijin. Isku day mar kale."
      );
    }

    let profile;

    try {
      profile = await loadAuthorizedProfile(
        auth.user.id
      );

      /*
       * Students must not use Gmail/email login.
       * Their login method is Student ID or Username.
       */
      if (profile.role === "student") {
        throw new Error(
          "Ardaydu waa inay ku galaan Student ID ama Username, ma aha Gmail."
        );
      }

    } catch (error) {
      await sb.auth.signOut();

      throw error;
    }

    return profile;
  }


  /* =======================================================
     STUDENT USERNAME / STUDENT ID LOGIN
     ======================================================= */

  async function loginStudent(identifier, password) {
    const sb = getClient();

    /*
     * The Edge Function performs trusted database checks
     * and verifies the password through Supabase Auth.
     *
     * Do not query internal Auth emails from the browser.
     */

    const { data, error } =
      await sb.functions.invoke(
        STUDENT_LOGIN_FUNCTION,
        {
          body: {
            identifier,
            password
          }
        }
      );

    if (error) {
      console.error(
        "Student login function failed:",
        error.status || "unknown"
      );

      if (error.status === 429) {
        throw new Error(
          "Isku day badan. Sug wax yar kadibna mar kale isku day."
        );
      }

      throw new Error(
        "Student ID/Username ama Password waa khaldan yihiin, ama akoonka lama heli karo."
      );
    }

    if (
      !data ||
      data.success !== true ||
      !data.session ||
      !data.session.access_token ||
      !data.session.refresh_token
    ) {
      throw new Error(
        "Login-ka ardayga lama xaqiijin. Mar kale isku day."
      );
    }

    /*
     * Establish the normal Supabase session.
     * Auth ID and password are not changed.
     */

    const { data: sessionData, error: sessionError } =
      await sb.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token
      });

    if (
      sessionError ||
      !sessionData ||
      !sessionData.user ||
      !sessionData.session
    ) {
      console.error(
        "Student session setup failed:",
        sessionError?.code || "unknown"
      );

      await sb.auth.signOut();

      throw new Error(
        "Session-ka ardayga lama dejin karin. Mar kale isku day."
      );
    }

    const userId = sessionData.user.id;

    /*
     * Verify profile again after session establishment.
     */

    try {
      const profile =
        await loadAuthorizedProfile(userId);

      if (profile.role !== "student") {
        throw new Error(
          "Akoonkan looma oggola Student Portal."
        );
      }

      await verifyStudentAccess(
        userId,
        profile
      );

      return profile;

    } catch (error) {
      // Never leave an unauthorized session active.
      await sb.auth.signOut();

      throw error;
    }
  }


  /* =======================================================
     AUTH ERROR MESSAGES
     ======================================================= */

  function authErrorMessage(err) {
    const msg = String(
      (err && err.message) || ""
    );

    if (
      /invalid login credentials/i.test(msg)
    ) {
      return "Email ama Password waa khaldan yahay.";
    }

    if (
      /email not confirmed/i.test(msg)
    ) {
      return "Email-kaaga weli lama xaqiijin. La xiriir maamulka.";
    }

    if (
      err &&
      err.status === 429
    ) {
      return "Isku day badan. Sug daqiiqad, kadibna mar kale isku day.";
    }

    if (
      err &&
      err.status >= 500
    ) {
      return "Server-ka cilad ayaa qaba. Mar kale isku day.";
    }

    return "Login-ka waa fashilmay. Hubi internet-ka, kadibna isku day mar kale.";
  }


  /* =======================================================
     IDENTIFIER VALIDATION
     ======================================================= */

  function classifyIdentifier(value) {
    const identifier = String(value || "").trim();

    if (!identifier) {
      throw new Error(
        "Fadlan geli Email, Student ID ama Username."
      );
    }

    if (identifier.length > 254) {
      throw new Error(
        "Aqoonsiga aad gelisay aad buu u dheer yahay."
      );
    }

    /*
     * Email login is reserved for administrators
     * and other staff accounts.
     */

    if (identifier.includes("@")) {
      const email = identifier.toLowerCase();

      if (!EMAIL_RE.test(email)) {
        throw new Error(
          "Fadlan geli email sax ah."
        );
      }

      return {
        type: "email",
        value: email
      };
    }

    /*
     * Student ID format:
     * GA-2026-000119
     * GA-2026-0000117
     */

    if (/^GA-/i.test(identifier)) {
      const studentId = identifier.toUpperCase();

      if (!STUDENT_ID_RE.test(studentId)) {
        throw new Error(
          "Student ID-ga aad gelisay ma saxna."
        );
      }

      return {
        type: "student",
        value: studentId
      };
    }

    /*
     * Username format:
     * maxamed119
     * mokhtaar008
     */

    const username = identifier.toLowerCase();

    if (!USERNAME_RE.test(username)) {
      throw new Error(
        "Username-ka aad gelisay ma saxna."
      );
    }

    return {
      type: "student",
      value: username
    };
  }


  /* =======================================================
     MAIN LOGIN HANDLER
     ======================================================= */

  async function handleLogin(event) {
    event.preventDefault();

    if (busy) return;

    const identifierEl = $("email");
    const passwordEl = $("password");

    if (!identifierEl || !passwordEl) {
      showMessage(
        "Foomka login lama helin. Hubi index.html.",
        "error"
      );
      return;
    }

    const rawIdentifier =
      identifierEl.value.trim();

    const password =
      passwordEl.value;

    if (!rawIdentifier || !password) {
      showMessage(
        "Fadlan geli aqoonsigaaga iyo Password-ka.",
        "error"
      );
      return;
    }

    if (password.length > MAX_PASSWORD_LENGTH) {
      showMessage(
        "Password-ka aad gelisay ma saxna.",
        "error"
      );
      return;
    }

    let loginIdentity;

    try {
      loginIdentity =
        classifyIdentifier(rawIdentifier);

    } catch (validationError) {
      showMessage(
        validationError.message,
        "error"
      );
      return;
    }

    busy = true;

    setLoading(true);
    showMessage("", "info");

    try {
      getClient();

      let profile;

      if (loginIdentity.type === "email") {

        // Staff, administration and parent login.
        profile = await loginStaff(
          loginIdentity.value,
          password
        );

      } else {

        // Student ID or username login.
        profile = await loginStudent(
          loginIdentity.value,
          password
        );

      }

      showMessage(
        "Login waa guulaystay. Waxaa lagu gelinayaa boggaaga...",
        "success"
      );

      /*
       * Redirect to the authorized role dashboard.
       */

      window.location.replace(
        profile.route
      );

    } catch (error) {
      console.error(
        "GAAWOW EMS login failed:",
        error && error.message
      );

      showMessage(
        (error && error.message) ||
        "Khalad lama filaan ah ayaa dhacay.",
        "error"
      );

      busy = false;
      setLoading(false);
    }
  }


  /* =======================================================
     INITIALIZATION
     ======================================================= */

  function init() {
    const form = $("loginForm");

    if (!form) {
      console.error(
        "GAAWOW EMS: #loginForm not found."
      );
      return;
    }

    if (form.dataset.gaawowLoginReady === "true") {
      return;
    }

    form.dataset.gaawowLoginReady = "true";

    form.addEventListener(
      "submit",
      handleLogin
    );

    console.info(
      "GAAWOW EMS Secure Login V2 ready."
    );
  }


  /* =======================================================
     START APPLICATION
     ======================================================= */

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      init,
      { once: true }
    );
  } else {
    init();
  }

})();
