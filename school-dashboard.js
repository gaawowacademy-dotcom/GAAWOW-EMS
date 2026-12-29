
/* =====================================================
   GAAWOW EMS
   SCHOOL ADMIN DASHBOARD
   Version: 2.0 - LIVE STATISTICS
   ===================================================== */

(() => {
  "use strict";

  // 1. SUPABASE CONFIGURATION
  const SUPABASE_URL =
    "https://mytyvqwrxnxpxnxpiicj.supabase.co";

  const SUPABASE_KEY =
    "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

  const LOGIN_PAGE = "index.html";

  // 2. INITIALIZE SUPABASE
  if (!window.supabase) {
    showFatalError("Supabase library could not be loaded.");
    return;
  }

  const db = window.supabase.createClient(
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

  // 3. HTML ELEMENTS
  const adminNameElement =
    document.getElementById("adminName");

  const schoolNameElement =
    document.getElementById("schoolName");

  const logoutBtn =
    document.getElementById("logoutBtn");

  const noticeElement =
    document.getElementById("dashboardNotice");

  let currentInstitutionId = null;

  // 4. NOTIFICATIONS
  function showNotice(message, type = "info") {
    if (!noticeElement) return;

    noticeElement.textContent = message;
    noticeElement.className = `notice show ${type}`;
  }

  function hideNotice() {
    if (!noticeElement) return;

    noticeElement.textContent = "";
    noticeElement.className = "notice";
  }

  function showFatalError(message) {
    const container = document.querySelector(".container");

    if (!container) return;

    const section = document.createElement("section");
    section.style.cssText =
      "background:white;padding:25px;border-radius:12px;" +
      "border:1px solid #f2caca;color:#a32323;margin-top:25px";

    const heading = document.createElement("h2");
    heading.textContent = "GAAWOW EMS Error";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    const button = document.createElement("button");
    button.textContent = "Retry";
    button.style.cssText =
      "background:#0B1E63;color:white;border:0;" +
      "padding:10px 18px;border-radius:7px;cursor:pointer";

    button.addEventListener("click", () => location.reload());

    section.append(heading, paragraph, button);

    container.replaceChildren(section);
  }

  function redirectToLogin() {
    window.location.replace(LOGIN_PAGE);
  }

  // 5. UPDATE STATISTIC DISPLAY
  function updateStat(elementId, value) {
    const element = document.getElementById(elementId);

    if (element) {
      element.textContent =
        value === null ? "—" : Number(value).toLocaleString();
    }
  }

  function resetStats() {
    [
      "studentCount",
      "teacherCount",
      "parentCount",
      "departmentCount"
    ].forEach(id => updateStat(id, null));
  }

  // 6. COUNT INSTITUTION RECORDS
  async function countRecords(table, filters = []) {
    let query = db
      .from(table)
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("institution_id", currentInstitutionId);

    filters.forEach(([column, value]) => {
      query = query.eq(column, value);
    });

    const { count, error } = await query;

    if (error) {
      console.error(`Statistics error (${table}):`, error);
      return null;
    }

    return count ?? 0;
  }

  // 7. LOAD LIVE DASHBOARD STATISTICS
  async function loadDashboardStats() {
    resetStats();

    const results = await Promise.all([
      countRecords("students"),
      countRecords("profiles", [["role", "teacher"]]),
      countRecords("profiles", [["role", "parent"]]),
      countRecords("departments")
    ]);

    updateStat("studentCount", results[0]);
    updateStat("teacherCount", results[1]);
    updateStat("parentCount", results[2]);
    updateStat("departmentCount", results[3]);

    const failed = results.filter(value => value === null).length;

    if (failed > 0) {
      showNotice(
        `${failed} dashboard statistic(s) could not be loaded. Check table permissions and schema.`,
        "info"
      );
    } else {
      hideNotice();
    }

    console.log("GAAWOW EMS live statistics loaded.");
  }

  // 8. VERIFY SCHOOL ADMIN
  async function verifySchoolAdmin() {
    try {
      showNotice("Verifying your account...", "info");

      const {
        data: sessionData,
        error: sessionError
      } = await db.auth.getSession();

      if (sessionError) throw sessionError;

      if (!sessionData.session) {
        redirectToLogin();
        return;
      }

      const {
        data: userData,
        error: userError
      } = await db.auth.getUser();

      if (userError || !userData.user) {
        await db.auth.signOut();
        redirectToLogin();
        return;
      }

      const user = userData.user;

      // 9. LOAD PROFILE
      const {
        data: profile,
        error: profileError
      } = await db
        .from("profiles")
        .select(`
          id,
          full_name,
          email,
          role,
          is_active,
          institution_id
        `)
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        console.error("Profile error:", profileError);
        showFatalError("Unable to verify your profile. Check Supabase permissions.");
        return;
      }

      if (!profile) {
        await db.auth.signOut();
        redirectToLogin();
        return;
      }

      // 10. CHECK ROLE
      if (profile.role !== "school_admin") {
        showNotice("Access denied. School Admin accounts only.", "error");
        await db.auth.signOut();
        setTimeout(redirectToLogin, 2000);
        return;
      }

      // 11. CHECK ACCOUNT STATUS
      if (profile.is_active !== true) {
        showNotice("Your account is inactive. Contact Super Admin.", "error");
        await db.auth.signOut();
        setTimeout(redirectToLogin, 2500);
        return;
      }

      // 12. CHECK INSTITUTION
      if (!profile.institution_id) {
        showFatalError("Your account has not been assigned to an institution.");
        return;
      }

      const {
        data: institution,
        error: institutionError
      } = await db
        .from("institutions")
        .select("id,name,code,is_active")
        .eq("id", profile.institution_id)
        .maybeSingle();

      if (institutionError || !institution) {
        console.error("Institution error:", institutionError);
        showFatalError("Unable to load your institution.");
        return;
      }

      if (institution.is_active === false) {
        showFatalError("Your institution is currently inactive.");
        return;
      }

      // 13. DISPLAY ADMIN INFORMATION
      if (adminNameElement) {
        adminNameElement.textContent =
          profile.full_name || user.email || "School Admin";
      }

      if (schoolNameElement) {
        schoolNameElement.textContent =
          institution.name || "Institution";
      }

      currentInstitutionId = institution.id;

      window.GAAWOW_SCHOOL_ADMIN = {
        userId: user.id,
        fullName: profile.full_name,
        institutionId: institution.id,
        institutionName: institution.name,
        institutionCode: institution.code
      };

      // 14. LOAD LIVE STATISTICS
      await loadDashboardStats();

      console.log("GAAWOW School Admin initialized.");

    } catch (error) {
      console.error("School Dashboard Error:", error);

      showFatalError(
        error.message ||
        "An unexpected error occurred."
      );
    }
  }

  // 15. LOGOUT
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (!confirm("Are you sure you want to logout?")) return;

      logoutBtn.disabled = true;
      logoutBtn.textContent = "Logging out...";

      try {
        const { error } = await db.auth.signOut();

        if (error) throw error;

        redirectToLogin();

      } catch (error) {
        console.error("Logout error:", error);

        logoutBtn.disabled = false;
        logoutBtn.textContent = "Logout";

        showNotice("Logout failed. Please try again.", "error");
      }
    });
  }

  // 16. START DASHBOARD
  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      verifySchoolAdmin,
      { once: true }
    );
  } else {
    verifySchoolAdmin();
  }

})();
