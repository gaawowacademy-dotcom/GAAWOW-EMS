
/* =========================================================
   GAAWOW EMS — app.js
   Secure Login V2.4

   STAFF:
   Email + Password

   STUDENTS:
   Student ID or Username + Password

   FIRST LOGIN:
   Mandatory password change.

   EDGE FUNCTIONS:
   - student-username-login
   - student-change-password

   SECURITY:
   - Active profiles only
   - Active students only
   - account_enabled must be true
   - profile_id must equal auth_user_id
   - Student institution verified
   - Server-controlled app_metadata flag
   - First-login session preserved
   - No internal Auth email exposed
   ========================================================= */

(() => {
  "use strict";

  /* =======================================================
     1. CONFIGURATION
     ======================================================= */

  const SUPABASE_URL =
    "https://mytyvqwrxnxpxnxpiicj.supabase.co";

  const SUPABASE_KEY =
    "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

  const STUDENT_LOGIN_FUNCTION =
    "student-username-login";

  const STUDENT_PASSWORD_FUNCTION =
    "student-change-password";

  const ROLE_ROUTES = Object.freeze({
    super_admin: "dashboard.html",
    school_admin: "school-dashboard.html",
    teacher: "teacher-portal.html",
    parent: "parent.html",
    student: "student.html",
    finance_manager: "finance-dashboard.html"
  });

  const ROLES_NEED_INSTITUTION = Object.freeze([
    "finance_manager",
    "school_admin",
    "teacher"
  ]);

  const EMAIL_RE =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const STUDENT_ID_RE =
    /^GA-[0-9]{4}-[0-9]{6,7}$/i;

  const USERNAME_RE =
    /^[a-z0-9._-]{3,40}$/;

  const MAX_PASSWORD_LENGTH = 256;
  const MIN_NEW_PASSWORD_LENGTH = 12;

  let client = null;
  let busy = false;

  let initializationPromise =
    Promise.resolve();

  const $ = (id) =>
    document.getElementById(id);


  /* =======================================================
     2. SUPABASE CLIENT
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
     3. SAFE SIGN OUT
     ======================================================= */

  async function safeSignOut() {

    try {

      const { error } =
        await getClient().auth.signOut();

      if (error) {
        console.error(
          "Sign-out failed:",
          error.code || "unknown"
        );

        return false;
      }

      return true;

    } catch (error) {

      console.error(
        "Sign-out failed:",
        error && error.message
      );

      return false;
    }
  }


  /* =======================================================
     4. MESSAGE DISPLAY
     ======================================================= */

  function showMessage(text, type = "info") {

    const box = $("message");

    if (!box) return;

    box.textContent = text;
    box.className = type;
  }


  /* =======================================================
     5. LOGIN BUTTON STATE
     ======================================================= */

  function setLoading(on, label) {

    const btn = $("loginButton");

    if (!btn) return;

    if (!btn.dataset.label) {
      btn.dataset.label =
        btn.textContent.trim() || "LOGIN";
    }

    btn.disabled = on;

    btn.textContent = on
      ? (label || "CHECKING...")
      : btn.dataset.label;

    btn.setAttribute(
      "aria-busy",
      String(on)
    );
  }


  /* =======================================================
     6. ROLE NORMALIZATION
     ======================================================= */

  function normalizeRole(role) {

    return String(role || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }


  /* =======================================================
     7. PROFILE AUTHORIZATION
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
      ROLES_NEED_INSTITUTION.includes(role) &&
      !data.institution_id
    ) {
      throw new Error(
        "Akoonkaaga machad looma qoondeyn. La xiriir Super Admin."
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
     8. STUDENT ACCESS VERIFICATION
     ======================================================= */

  async function verifyStudentAccess(userId, profile) {

    if (!profile || profile.role !== "student") {
      throw new Error(
        "Akoonkan ma aha Student Account."
      );
    }

    const { data: student, error } =
      await getClient()
        .from("students")
        .select(`
          id,
          student_id,
          login_username,
          auth_user_id,
          profile_id,
          institution_id,
          status,
          account_enabled
        `)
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

    if (
      student.auth_user_id !== userId ||
      student.profile_id !== userId
    ) {
      throw new Error(
        "Xiriirka Auth ID iyo Profile ID lama xaqiijin. La xiriir maamulka."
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
     9. STAFF EMAIL LOGIN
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

    try {

      const profile =
        await loadAuthorizedProfile(auth.user.id);

      if (profile.role === "student") {
        throw new Error(
          "Ardaydu waa inay ku galaan Student ID ama Username, ma aha Gmail."
        );
      }

      return profile;

    } catch (error) {

      await safeSignOut();

      throw error;
    }
  }


  /* =======================================================
     10. STUDENT ID / USERNAME LOGIN
     ======================================================= */

  async function loginStudent(identifier, password) {

    const sb = getClient();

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

      const status =
        (error.context && error.context.status) ||
        error.status;

      console.error(
        "Student login function failed:",
        status || "unknown"
      );

      if (status === 429) {
        throw new Error(
          "Isku day badan. Sug wax yar kadibna mar kale isku day."
        );
      }

      if (status && status >= 500) {
        throw new Error(
          "Server-ka cilad ayaa qaba. Mar kale isku day."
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

      await safeSignOut();

      throw new Error(
        "Session-ka ardayga lama dejin karin. Mar kale isku day."
      );
    }

    const userId = sessionData.user.id;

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

      /*
       * The Edge Function is the primary signal.
       * app_metadata is also checked as a server-controlled
       * secondary signal from the authenticated session.
       */

      const serverFlag =
        data.must_change_password === true;

      const sessionFlag =
        sessionData.user.app_metadata?.must_change_password === true;

      profile.must_change_password =
        serverFlag || sessionFlag;

      return profile;

    } catch (error) {

      await safeSignOut();

      throw error;
    }
  }


  /* =======================================================
     11. CREATE PASSWORD CHANGE SCREEN
     ======================================================= */

  function createPasswordChangeScreen() {

    const existing =
      $("firstLoginPasswordSection");

    if (existing) return existing;

    const section =
      document.createElement("section");

    section.id =
      "firstLoginPasswordSection";

    section.setAttribute(
      "aria-labelledby",
      "firstPasswordTitle"
    );

    section.style.cssText =
      "text-align:left;margin-top:8px;";

    const heading =
      document.createElement("h2");

    heading.id = "firstPasswordTitle";
    heading.className = "form-heading";
    heading.textContent = "Change Your Password";

    const description =
      document.createElement("p");

    description.className = "form-description";

    description.textContent =
      "Amniga akoonkaaga awgiis, waa inaad beddeshaa password-kii ku-meelgaarka ahaa ka hor intaadan gelin Student Portal.";

    const form =
      document.createElement("form");

    form.id = "firstLoginPasswordForm";
    form.autocomplete = "on";

    const newGroup =
      document.createElement("div");

    newGroup.className = "form-group";

    const newLabel =
      document.createElement("label");

    newLabel.htmlFor = "newStudentPassword";
    newLabel.textContent = "New Password";

    const newInput =
      document.createElement("input");

    newInput.id = "newStudentPassword";
    newInput.name = "new-password";
    newInput.type = "password";
    newInput.autocomplete = "new-password";
    newInput.minLength = MIN_NEW_PASSWORD_LENGTH;
    newInput.maxLength = MAX_PASSWORD_LENGTH;
    newInput.required = true;
    newInput.placeholder = "Enter a new password";

    const confirmGroup =
      document.createElement("div");

    confirmGroup.className = "form-group";

    const confirmLabel =
      document.createElement("label");

    confirmLabel.htmlFor = "confirmStudentPassword";
    confirmLabel.textContent = "Confirm New Password";

    const confirmInput =
      document.createElement("input");

    confirmInput.id = "confirmStudentPassword";
    confirmInput.name = "confirm-password";
    confirmInput.type = "password";
    confirmInput.autocomplete = "new-password";
    confirmInput.minLength = MIN_NEW_PASSWORD_LENGTH;
    confirmInput.maxLength = MAX_PASSWORD_LENGTH;
    confirmInput.required = true;
    confirmInput.placeholder =
      "Enter the new password again";

    const help =
      document.createElement("p");

    help.textContent =
      "Password-ku waa inuu ahaadaa ugu yaraan 12 xaraf.";

    help.style.cssText =
      "color:#64748b;font-size:12px;line-height:1.6;margin:-7px 0 16px;";

    const submit =
      document.createElement("button");

    submit.id = "changeStudentPasswordButton";
    submit.type = "submit";
    submit.className = "submit-btn";
    submit.textContent = "SAVE NEW PASSWORD";

    const back =
      document.createElement("button");

    back.type = "button";
    back.textContent = "Sign out";

    back.style.cssText = [
      "display:block",
      "width:100%",
      "margin-top:12px",
      "padding:11px",
      "border:1px solid #d7dce5",
      "border-radius:10px",
      "background:#fff",
      "color:#0B1E63",
      "font-weight:700",
      "cursor:pointer"
    ].join(";");

    newGroup.appendChild(newLabel);
    newGroup.appendChild(newInput);

    confirmGroup.appendChild(confirmLabel);
    confirmGroup.appendChild(confirmInput);

    form.appendChild(newGroup);
    form.appendChild(confirmGroup);
    form.appendChild(help);
    form.appendChild(submit);

    section.appendChild(heading);
    section.appendChild(description);
    section.appendChild(form);
    section.appendChild(back);

    back.addEventListener(
      "click",
      async () => {

        if (busy) return;

        busy = true;
        back.disabled = true;

        const signedOut =
          await safeSignOut();

        if (!signedOut) {

          showMessage(
            "Ka bixitaanka akoonka wuu fashilmay. Mar kale isku day.",
            "error"
          );

          busy = false;
          back.disabled = false;

          return;
        }

        section.hidden = true;

        const loginSection =
          $("systemLoginSection");

        if (loginSection) {
          loginSection.hidden = false;
        }

        const identifier = $("email");
        const password = $("password");

        if (identifier) identifier.value = "";
        if (password) password.value = "";

        showMessage(
          "Waad ka baxday akoonka. Mar kale ayaad geli kartaa.",
          "info"
        );

        busy = false;
        back.disabled = false;

        setLoading(false);
      }
    );

    form.addEventListener(
      "submit",
      handleFirstPasswordChange
    );

    const loginSection =
      $("systemLoginSection");

    if (
      loginSection &&
      loginSection.parentNode
    ) {
      loginSection.parentNode.insertBefore(
        section,
        loginSection.nextSibling
      );
    }

    return section;
  }


  /* =======================================================
     12. SHOW MANDATORY PASSWORD CHANGE
     ======================================================= */

  function showFirstLoginPasswordChange() {

    const loginSection =
      $("systemLoginSection");

    const section =
      createPasswordChangeScreen();

    if (loginSection) {
      loginSection.hidden = true;
    }

    section.hidden = false;

    /*
     * Important:
     * Restore the hidden login button state.
     * This prevents a disabled LOGIN button when
     * the student signs out and returns to login.
     */

    setLoading(false);

    const newPassword =
      $("newStudentPassword");

    const confirmPassword =
      $("confirmStudentPassword");

    if (newPassword) {
      newPassword.value = "";
      newPassword.focus();
    }

    if (confirmPassword) {
      confirmPassword.value = "";
    }

    showMessage(
      "Amniga akoonkaaga awgiis, marka hore beddel password-ka.",
      "info"
    );
  }


  /* =======================================================
     13. FIRST LOGIN PASSWORD CHANGE
     ======================================================= */

  async function handleFirstPasswordChange(event) {

    event.preventDefault();

    if (busy) return;

    const newPasswordEl =
      $("newStudentPassword");

    const confirmPasswordEl =
      $("confirmStudentPassword");

    const submitButton =
      $("changeStudentPasswordButton");

    if (
      !newPasswordEl ||
      !confirmPasswordEl ||
      !submitButton
    ) {
      showMessage(
        "Password form lama helin. Refresh samee.",
        "error"
      );

      return;
    }

    const newPassword =
      newPasswordEl.value;

    const confirmPassword =
      confirmPasswordEl.value;

    if (
      newPassword.length < MIN_NEW_PASSWORD_LENGTH
    ) {
      showMessage(
        "Password cusub waa inuu ugu yaraan 12 xaraf ahaadaa.",
        "error"
      );

      newPasswordEl.focus();

      return;
    }

    if (
      newPassword.length > MAX_PASSWORD_LENGTH
    ) {
      showMessage(
        "Password-ka aad gelisay aad buu u dheer yahay.",
        "error"
      );

      return;
    }

    if (
      newPassword !== confirmPassword
    ) {
      showMessage(
        "Labada password isma laha. Fadlan mar kale hubi.",
        "error"
      );

      confirmPasswordEl.focus();

      return;
    }

    busy = true;

    submitButton.disabled = true;
    submitButton.textContent = "SAVING...";

    showMessage(
      "Password-kaaga si ammaan ah ayaa loo beddelayaa...",
      "info"
    );

    try {

      const sb = getClient();

      // -----------------------------------------------
      // A. Verify local session exists
      // -----------------------------------------------

      const {
        data: sessionData,
        error: sessionError
      } = await sb.auth.getSession();

      if (
        sessionError ||
        !sessionData ||
        !sessionData.session ||
        !sessionData.session.user
      ) {
        throw new Error(
          "Session-kaagu wuu dhammaaday. Dib u gal."
        );
      }

      /*
       * Do not make a final security decision from
       * browser metadata. The Edge Function verifies
       * the actual user and mandatory flag server-side.
       */

      // -----------------------------------------------
      // B. Call secure password-change Edge Function
      // -----------------------------------------------

      const {
        data,
        error
      } = await sb.functions.invoke(
        STUDENT_PASSWORD_FUNCTION,
        {
          body: {
            new_password: newPassword
          }
        }
      );

      if (error) {

        const status =
          (error.context && error.context.status) ||
          error.status;

        console.error(
          "Password change function failed:",
          status || "unknown"
        );

        if (status === 401) {
          throw new Error(
            "Session-kaagu wuu dhammaaday. Dib u gal."
          );
        }

        if (status === 403) {
          throw new Error(
            "Xaqiijinta first-login way fashilantay. La xiriir maamulka."
          );
        }

        if (status === 429) {
          throw new Error(
            "Isku day badan. Sug wax yar kadibna mar kale isku day."
          );
        }

        if (status && status >= 500) {
          throw new Error(
            "Server-ku weli ma xaqiijin dhammeystirka hawsha. Session-kaagu waa sii jirayaa; isku day mar kale."
          );
        }

        throw new Error(
          "Password-ka lama beddeli karin. Hubi password-ka cusub kadibna isku day."
        );
      }

      if (
        !data ||
        data.success !== true ||
        data.password_updated !== true
      ) {
        throw new Error(
          (data && data.message) ||
          "Password change lama xaqiijin."
        );
      }

      // -----------------------------------------------
      // C. Sign out only after confirmed success
      // -----------------------------------------------

      const signedOut =
        await safeSignOut();

      if (!signedOut) {

        /*
         * Password has been changed and the server
         * confirmed success. Do not report failure.
         * Tell the student to sign in again.
         */

        console.warn(
          "Password changed but local sign-out failed."
        );
      }

      // -----------------------------------------------
      // D. Return to normal login screen
      // -----------------------------------------------

      const section =
        $("firstLoginPasswordSection");

      if (section) {
        section.hidden = true;
      }

      const loginSection =
        $("systemLoginSection");

      if (loginSection) {
        loginSection.hidden = false;
      }

      const identifier = $("email");
      const password = $("password");

      if (identifier) identifier.value = "";
      if (password) password.value = "";

      showMessage(
        "Hambalyo! Password-kaaga si guul leh ayaa loo beddelay. Hadda ku gal Student ID/Username iyo password-ka cusub.",
        "success"
      );

    } catch (error) {

      console.error(
        "First login password change failed:",
        error && error.message
      );

      showMessage(
        (error && error.message) ||
        "Cilad ayaa dhacday. Mar kale isku day.",
        "error"
      );

    } finally {

      busy = false;

      /*
       * Restore button even after an error.
       * The student can retry without refreshing.
       */

      submitButton.disabled = false;
      submitButton.textContent =
        "SAVE NEW PASSWORD";
    }
  }


  /* =======================================================
     14. AUTH ERROR MESSAGES
     ======================================================= */

  function authErrorMessage(err) {

    const msg = String(
      (err && err.message) || ""
    );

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


  /* =======================================================
     15. IDENTIFIER VALIDATION
     ======================================================= */

  function classifyIdentifier(value) {

    const identifier =
      String(value || "").trim();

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

    if (identifier.includes("@")) {

      const email =
        identifier.toLowerCase();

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

    const upper =
      identifier.toUpperCase();

    if (STUDENT_ID_RE.test(upper)) {
      return {
        type: "student",
        value: upper
      };
    }

    const username =
      identifier.toLowerCase();

    if (!USERNAME_RE.test(username)) {
      throw new Error(
        /^GA-/i.test(identifier)
          ? "Student ID-ga aad gelisay ma saxna."
          : "Username-ka aad gelisay ma saxna."
      );
    }

    return {
      type: "student",
      value: username
    };
  }


  /* =======================================================
     16. MAIN LOGIN HANDLER
     ======================================================= */

  async function handleLogin(event) {

    event.preventDefault();

    if (busy) return;

    const identifierEl =
      $("email");

    const passwordEl =
      $("password");

    if (
      !identifierEl ||
      !passwordEl
    ) {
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

    if (
      !rawIdentifier ||
      !password
    ) {
      showMessage(
        "Fadlan geli aqoonsigaaga iyo Password-ka.",
        "error"
      );

      return;
    }

    if (
      password.length > MAX_PASSWORD_LENGTH
    ) {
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

      // Wait for initial session verification.
      await initializationPromise;

      getClient();

      let profile;

      if (loginIdentity.type === "email") {

        profile = await loginStaff(
          loginIdentity.value,
          password
        );

      } else {

        profile = await loginStudent(
          loginIdentity.value,
          password
        );
      }

      if (
        profile.role === "student" &&
        profile.must_change_password === true
      ) {

        showFirstLoginPasswordChange();

        return;
      }

      showMessage(
        "Login waa guulaystay. Waxaa lagu gelinayaa boggaaga...",
        "success"
      );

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

    } finally {

      busy = false;

      /*
       * Always restore login button.
       * It may be hidden, but it must not remain disabled.
       */

      setLoading(false);
    }
  }


  /* =======================================================
     17. EXISTING SESSION INITIALIZATION
     ======================================================= */

  async function initializeExistingSession() {

    try {

      const {
        data,
        error
      } = await getClient().auth.getSession();

      if (error) {
        console.error(
          "Session initialization failed:",
          error.code || "unknown"
        );

        return;
      }

      const session =
        data && data.session;

      if (!session) return;

      const user =
        session.user;

      if (!user) {
        await safeSignOut();
        return;
      }

      /*
       * Preserve ONLY an authenticated student session
       * whose server-controlled first-login flag is true.
       */

      const mustChangePassword =
        user.app_metadata?.must_change_password === true;

      if (mustChangePassword) {

        try {

          const profile =
            await loadAuthorizedProfile(user.id);

          if (profile.role !== "student") {
            throw new Error(
              "First-login flag is not valid for this role."
            );
          }

          await verifyStudentAccess(
            user.id,
            profile
          );

          // Keep the session alive.
          showFirstLoginPasswordChange();

          showMessage(
            "Waa inaad beddeshaa password-kaaga ka hor intaadan gelin Student Portal.",
            "info"
          );

          return;

        } catch (validationError) {

          console.error(
            "First-login session validation failed:",
            validationError && validationError.message
          );

          await safeSignOut();

          showMessage(
            "Xaqiijinta akoonka ardayga way fashilantay. La xiriir maamulka GAAWOW EMS.",
            "error"
          );

          return;
        }
      }

      /*
       * Normal old sessions are cleared as before.
       * Staff login behavior remains unchanged.
       */

      await safeSignOut();

    } catch (error) {

      console.error(
        "Existing session initialization error:",
        error && error.message
      );
    }
  }


  /* =======================================================
     18. APPLICATION INITIALIZATION
     ======================================================= */

  function init() {

    const form =
      $("loginForm");

    if (!form) {

      console.error(
        "GAAWOW EMS: #loginForm not found."
      );

      return;
    }

    if (
      form.dataset.gaawowLoginReady === "true"
    ) {
      return;
    }

    form.dataset.gaawowLoginReady = "true";

    form.addEventListener(
      "submit",
      handleLogin
    );

    /*
     * Inspect existing session first.
     * Do not automatically sign out a student
     * who still needs mandatory password change.
     */

    initializationPromise =
      initializeExistingSession();

    console.info(
      "GAAWOW EMS Secure Login V2.4 ready."
    );
  }


  /* =======================================================
     19. START APPLICATION
     ======================================================= */

  if (
    document.readyState === "loading"
  ) {

    document.addEventListener(
      "DOMContentLoaded",
      init,
      { once: true }
    );

  } else {

    init();
  }

})();
