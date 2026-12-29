
"use strict";

/* =========================================================
   GAAWOW EMS - SCHOOL ADMIN DASHBOARD V2
   Authentication
   Institution Verification
   Profile Image
   Live Dashboard Statistics
   ========================================================= */

const SUPABASE_URL =
  "https://mytyvqwrxnxpxnxpiicj.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

const supabaseClient = window.supabase.createClient(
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

let currentInstitutionId = null;


/* =========================================================
   1. GENERAL UI FUNCTIONS
   ========================================================= */

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function showNotice(message, type = "info") {
  const notice = document.getElementById("dashboardNotice");

  if (!notice) return;

  notice.textContent = message;
  notice.className = `notice show ${type}`;
}

function clearNotice() {
  const notice = document.getElementById("dashboardNotice");

  if (!notice) return;

  notice.textContent = "";
  notice.className = "notice";
}


/* =========================================================
   2. ADMIN PROFILE IMAGE
   Requires profiles.avatar_url
   ========================================================= */

async function loadAdminProfileImage(userId, fullName) {
  const avatar = document.getElementById("adminAvatar");
  const fallback = document.getElementById("avatarFallback");

  if (!avatar || !fallback) return;

  fallback.textContent =
    (fullName || "A").trim().charAt(0).toUpperCase();

  avatar.style.display = "none";
  fallback.style.display = "block";
  avatar.removeAttribute("src");

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("avatar_url")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.warn("Profile image query failed:", error.message);
    return;
  }

  const imageUrl = data?.avatar_url;

  if (!imageUrl) return;

  avatar.onload = () => {
    avatar.style.display = "block";
    fallback.style.display = "none";
  };

  avatar.onerror = () => {
    avatar.style.display = "none";
    fallback.style.display = "block";
    console.warn("Admin profile image could not be loaded.");
  };

  avatar.src = imageUrl;
}


/* =========================================================
   3. DASHBOARD STATISTICS
   ========================================================= */

async function countRecords(table, filters = []) {
  let query = supabaseClient
    .from(table)
    .select("id", {
      count: "exact",
      head: true
    })
    .eq("institution_id", currentInstitutionId);

  filters.forEach(filter => {
    query = query.eq(filter.column, filter.value);
  });

  const { count, error } = await query;

  if (error) {
    console.error(`${table} count error:`, error);
    return {
      count: null,
      error
    };
  }

  return {
    count: count ?? 0,
    error: null
  };
}

async function loadDashboardStatistics() {
  if (!currentInstitutionId) return;

  const statistics = [
    {
      elementId: "studentCount",
      table: "students",
      filters: []
    },
    {
      elementId: "teacherCount",
      table: "profiles",
      filters: [
        { column: "role", value: "teacher" }
      ]
    },
    {
      elementId: "parentCount",
      table: "profiles",
      filters: [
        { column: "role", value: "parent" }
      ]
    },
    {
      elementId: "departmentCount",
      table: "departments",
      filters: []
    }
  ];

  const results = await Promise.all(
    statistics.map(item =>
      countRecords(item.table, item.filters)
    )
  );

  let hasErrors = false;

  results.forEach((result, index) => {
    const elementId = statistics[index].elementId;

    if (result.error) {
      setText(elementId, "—");
      hasErrors = true;
    } else {
      setText(
        elementId,
        result.count.toLocaleString()
      );
    }
  });

  if (hasErrors) {
    showNotice(
      "Some statistics could not be loaded. Check database table names, institution_id columns and Supabase permissions.",
      "info"
    );
  }
}


/* =========================================================
   4. SCHOOL ADMIN AUTHENTICATION
   ========================================================= */

async function verifySchoolAdmin() {
  try {
    showNotice("Verifying your account...", "info");

    const {
      data: { session },
      error: sessionError
    } = await supabaseClient.auth.getSession();

    if (sessionError) {
      throw sessionError;
    }

    if (!session) {
      window.location.replace("login.html");
      return;
    }

    const user = session.user;

    const {
      data: profile,
      error: profileError
    } = await supabaseClient
      .from("profiles")
      .select(
        "id, full_name, email, role, is_active, institution_id"
      )
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      console.error("Profile verification failed:", profileError);

      await supabaseClient.auth.signOut();

      window.location.replace("login.html");
      return;
    }

    if (
      profile.role !== "school_admin" ||
      profile.is_active !== true
    ) {
      showNotice(
        "Access denied. Your account is not an active School Administrator.",
        "error"
      );

      await supabaseClient.auth.signOut();

      setTimeout(() => {
        window.location.replace("login.html");
      }, 1800);

      return;
    }

    if (!profile.institution_id) {
      showNotice(
        "Your account is not connected to an institution.",
        "error"
      );
      return;
    }


    /* Verify institution */

    const {
      data: institution,
      error: institutionError
    } = await supabaseClient
      .from("institutions")
      .select("id, name, code, is_active")
      .eq("id", profile.institution_id)
      .single();

    if (institutionError || !institution) {
      console.error(
        "Institution verification failed:",
        institutionError
      );

      showNotice(
        "Unable to verify your institution.",
        "error"
      );

      return;
    }

    if (institution.is_active !== true) {
      showNotice(
        "This institution is currently inactive. Contact the system administrator.",
        "error"
      );

      await supabaseClient.auth.signOut();
      return;
    }


    /* Save institution context */

    currentInstitutionId = institution.id;


    /* Display administrator information */

    const adminName =
      profile.full_name || "Administrator";

    setText("adminName", adminName);
    setText("welcomeName", adminName);
    setText(
      "schoolName",
      institution.name || "Your Institution"
    );


    /* Load administrator profile image */

    await loadAdminProfileImage(
      user.id,
      adminName
    );


    /* Global school admin context */

    window.GAAWOW_SCHOOL_ADMIN = {
      userId: user.id,
      fullName: adminName,
      institutionId: institution.id,
      institutionName: institution.name,
      institutionCode: institution.code
    };


    clearNotice();


    /* Load dashboard numbers */

    await loadDashboardStatistics();

  } catch (error) {
    console.error(
      "School dashboard error:",
      error
    );

    showNotice(
      error.message ||
      "An unexpected error occurred while loading the dashboard.",
      "error"
    );
  }
}


/* =========================================================
   5. LOGOUT
   ========================================================= */

async function logoutSchoolAdmin() {
  const button = document.getElementById("logoutBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "Logging out...";
  }

  try {
    const { error } =
      await supabaseClient.auth.signOut();

    if (error) throw error;

    window.location.replace("login.html");

  } catch (error) {
    console.error("Logout error:", error);

    showNotice(
      "Logout failed. Please try again.",
      "error"
    );

    if (button) {
      button.disabled = false;
      button.textContent = "Logout";
    }
  }
}


/* =========================================================
   6. INITIALIZE DASHBOARD
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  const logoutButton =
    document.getElementById("logoutBtn");

  if (logoutButton) {
    logoutButton.addEventListener(
      "click",
      logoutSchoolAdmin
    );
  }

  verifySchoolAdmin();
});
