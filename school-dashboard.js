
"use strict";

/* =========================================================
   GAAWOW EMS - SCHOOL ADMIN DASHBOARD V2
   Authentication + Institution Verification + Live Statistics
   ========================================================= */

const SUPABASE_URL = "https://mytyvqwrxnxpxnxpiicj.supabase.co";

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

function showNotice(message, type = "info") {
  const notice = document.getElementById("dashboardNotice");
  if (!notice) return;

  notice.textContent = message;
  notice.className = `notice show ${type}`;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function showStatError(id) {
  setText(id, "—");
}

async function countRecords(table, filters = []) {
  let query = supabaseClient
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("institution_id", currentInstitutionId);

  for (const filter of filters) {
    query = query.eq(filter.column, filter.value);
  }

  const { count, error } = await query;

  if (error) {
    console.error(`Count error: ${table}`, error);
    return { count: null, error };
  }

  return { count: count ?? 0, error: null };
}

async function loadDashboardStatistics() {
  if (!currentInstitutionId) return;

  const jobs = [
    {
      id: "studentCount",
      table: "students",
      filters: []
    },
    {
      id: "teacherCount",
      table: "profiles",
      filters: [{ column: "role", value: "teacher" }]
    },
    {
      id: "parentCount",
      table: "profiles",
      filters: [{ column: "role", value: "parent" }]
    },
    {
      id: "departmentCount",
      table: "departments",
      filters: []
    }
  ];

  const results = await Promise.all(
    jobs.map(job => countRecords(job.table, job.filters))
  );

  let failed = false;

  results.forEach((result, index) => {
    const elementId = jobs[index].id;

    if (result.error) {
      showStatError(elementId);
      failed = true;
    } else {
      setText(elementId, result.count.toLocaleString());
    }
  });

  if (failed) {
    showNotice(
      "Some statistics could not be loaded. Please check the table names, institution_id columns and Supabase permissions.",
      "info"
    );
  }
}

async function verifySchoolAdmin() {
  try {
    showNotice("Verifying your account...", "info");

    const {
      data: { session },
      error: sessionError
    } = await supabaseClient.auth.getSession();

    if (sessionError) throw sessionError;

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
      .select("id, full_name, email, role, is_active, institution_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      console.error("Profile verification failed:", profileError);
      await supabaseClient.auth.signOut();
      window.location.replace("login.html");
      return;
    }

    if (profile.role !== "school_admin" || profile.is_active !== true) {
      showNotice("Access denied. Your account is not an active School Administrator.", "error");
      await supabaseClient.auth.signOut();
      setTimeout(() => {
        window.location.replace("login.html");
      }, 1800);
      return;
    }

    if (!profile.institution_id) {
      showNotice("Your account is not connected to an institution.", "error");
      return;
    }

    const {
      data: institution,
      error: institutionError
    } = await supabaseClient
      .from("institutions")
      .select("id, name, code, is_active")
      .eq("id", profile.institution_id)
      .single();

    if (institutionError || !institution) {
      console.error("Institution verification failed:", institutionError);
      showNotice("Unable to verify your institution.", "error");
      return;
    }

    if (institution.is_active !== true) {
      showNotice("This institution is currently inactive. Contact the system administrator.", "error");
      await supabaseClient.auth.signOut();
      return;
    }

    currentInstitutionId = institution.id;

    const adminName = profile.full_name || "Administrator";

    setText("adminName", adminName);
    setText("welcomeName", adminName);
    setText("schoolName", institution.name || "Your Institution");

    window.GAAWOW_SCHOOL_ADMIN = {
      userId: user.id,
      fullName: adminName,
      institutionId: institution.id,
      institutionName: institution.name,
      institutionCode: institution.code
    };

    const notice = document.getElementById("dashboardNotice");
    if (notice) {
      notice.className = "notice";
      notice.textContent = "";
    }

    await loadDashboardStatistics();

  } catch (error) {
    console.error("School dashboard error:", error);

    showNotice(
      error.message || "An unexpected error occurred while loading the dashboard.",
      "error"
    );
  }
}

async function logoutSchoolAdmin() {
  const button = document.getElementById("logoutBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "Logging out...";
  }

  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) throw error;

    window.location.replace("login.html");

  } catch (error) {
    console.error("Logout error:", error);

    showNotice("Logout failed. Please try again.", "error");

    if (button) {
      button.disabled = false;
      button.textContent = "Logout";
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const logoutButton = document.getElementById("logoutBtn");

  if (logoutButton) {
    logoutButton.addEventListener("click", logoutSchoolAdmin);
  }

  verifySchoolAdmin();
});
