
const SUPABASE_URL =
  "https://mytyvqwrxnxpxnxpiicj.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

let currentUser = null;
let currentProfile = null;
let currentInstitutionId = null;
let editingId = null;
let allSubjects = [];
let allCourses = [];
let allInstitutions = [];

const institutionSelect = document.getElementById("institutionSelect");
const courseSelect = document.getElementById("courseSelect");
const subjectForm = document.getElementById("subjectForm");
const subjectName = document.getElementById("subjectName");
const subjectCode = document.getElementById("subjectCode");
const maxScore = document.getElementById("maxScore");
const statusSelect = document.getElementById("statusSelect");
const subjectsTable = document.getElementById("subjectsTable");
const searchInput = document.getElementById("searchInput");
const messageBox = document.getElementById("message");

document.addEventListener("DOMContentLoaded", init);


// ======================================
// INITIALIZATION
// ======================================

async function init() {
  try {
    const {
      data: { session },
      error
    } = await supabaseClient.auth.getSession();

    if (error) throw error;

    if (!session) {
      window.location.href = "index.html";
      return;
    }

    currentUser = session.user;

    await checkAccess();
    await loadInstitutions();
    await loadCourses();
    await loadSubjects();

    updateStats();

  } catch (error) {
    console.error(error);
    showMessage(error.message || "Unable to load Subjects.", "error");
  }
}


// ======================================
// ROLE AND PROFILE CHECK
// ======================================

async function checkAccess() {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, full_name, role, institution_id, is_active")
    .eq("id", currentUser.id)
    .single();

  if (error) throw error;
  if (!data) throw new Error("Profile not found.");

  if (data.is_active === false) {
    await supabaseClient.auth.signOut();
    window.location.href = "index.html";
    throw new Error("Your account is inactive.");
  }

  if (!["super_admin", "school_admin"].includes(data.role)) {
    alert("Access denied.");
    window.location.href = "index.html";
    throw new Error("Unauthorized role.");
  }

  if (data.role === "school_admin" && !data.institution_id) {
    throw new Error("Your account is not linked to an institution.");
  }

  currentProfile = data;
  currentInstitutionId = data.institution_id || null;
}


// ======================================
// LOAD INSTITUTIONS
// ======================================

async function loadInstitutions() {
  let query = supabaseClient
    .from("institutions")
    .select("id, name")
    .order("name");

  if (currentProfile.role === "school_admin") {
    query = query.eq("id", currentInstitutionId);
  }

  const { data, error } = await query;
  if (error) throw error;

  allInstitutions = data || [];

  institutionSelect.innerHTML =
    '<option value="">Select institution</option>';

  allInstitutions.forEach(institution => {
    const option = document.createElement("option");
    option.value = institution.id;
    option.textContent = institution.name;
    institutionSelect.appendChild(option);
  });

  if (currentProfile.role === "school_admin") {
    institutionSelect.value = currentInstitutionId;
    institutionSelect.disabled = true;
  } else {
    institutionSelect.disabled = false;
  }
}


// ======================================
// LOAD COURSES
// ======================================

async function loadCourses() {
  let query = supabaseClient
    .from("courses")
    .select("id, institution_id, name, code")
    .order("name");

  if (currentProfile.role === "school_admin") {
    query = query.eq("institution_id", currentInstitutionId);
  }

  const { data, error } = await query;
  if (error) throw error;

  allCourses = data || [];

  renderCourseOptions();

  const totalCourses = document.getElementById("totalCourses");
  if (totalCourses) {
    totalCourses.textContent = allCourses.length;
  }
}


// ======================================
// INSTITUTION CHANGE
// ======================================

institutionSelect.addEventListener("change", () => {
  renderCourseOptions();
});

function getSelectedInstitutionId() {
  return currentProfile.role === "school_admin"
    ? currentInstitutionId
    : institutionSelect.value;
}


// ======================================
// COURSE OPTIONS
// ======================================

function renderCourseOptions(selectedCourseId = "") {
  const institutionId = getSelectedInstitutionId();

  courseSelect.innerHTML =
    '<option value="">Select course (optional)</option>';

  const filteredCourses = allCourses.filter(course =>
    !institutionId || course.institution_id === institutionId
  );

  filteredCourses.forEach(course => {
    const option = document.createElement("option");
    option.value = course.id;
    option.textContent = course.code
      ? `${course.name} (${course.code})`
      : course.name;

    courseSelect.appendChild(option);
  });

  courseSelect.value = selectedCourseId || "";
}


// ======================================
// LOAD SUBJECTS
// ======================================

async function loadSubjects() {
  subjectsTable.innerHTML = `
    <tr>
      <td colspan="7" class="loading">Loading subjects...</td>
    </tr>
  `;

  let query = supabaseClient
    .from("subjects")
    .select(`
      id,
      institution_id,
      course_id,
      name,
      code,
      max_score,
      is_active,
      created_at
    `)
    .order("created_at", { ascending: false });

  if (currentProfile.role === "school_admin") {
    query = query.eq("institution_id", currentInstitutionId);
  }

  const { data, error } = await query;
  if (error) throw error;

  allSubjects = data || [];

  renderSubjects(allSubjects);
  updateStats();
}


// ======================================
// RENDER SUBJECTS
// ======================================

function renderSubjects(subjects) {
  if (!subjects.length) {
    subjectsTable.innerHTML = `
      <tr>
        <td colspan="7" class="loading">No subjects found.</td>
      </tr>
    `;
    return;
  }

  subjectsTable.innerHTML = "";

  subjects.forEach((subject, index) => {
    const course = allCourses.find(
      item => item.id === subject.course_id
    );

    const courseName = course
      ? (course.code
          ? `${course.name} (${course.code})`
          : course.name)
      : "—";

    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${index + 1}</td>
      <td><strong>${escapeHtml(subject.name)}</strong></td>
      <td>${subject.code ? escapeHtml(subject.code) : "—"}</td>
      <td>${escapeHtml(courseName)}</td>
      <td>${Number(subject.max_score) || 0}</td>
      <td>
        <span class="badge ${subject.is_active ? "active" : "inactive"}">
          ${subject.is_active ? "Active" : "Inactive"}
        </span>
      </td>
      <td>
        <div class="actions">
          <button class="edit" onclick="editSubject('${subject.id}')">
            Edit
          </button>
          <button class="danger" onclick="deleteSubject('${subject.id}')">
            Delete
          </button>
        </div>
      </td>
    `;

    subjectsTable.appendChild(row);
  });
}


// ======================================
// SEARCH
// ======================================

searchInput.addEventListener("input", () => {
  const query = searchInput.value.trim().toLowerCase();

  if (!query) {
    renderSubjects(allSubjects);
    return;
  }

  const filtered = allSubjects.filter(subject => {
    const course = allCourses.find(
      item => item.id === subject.course_id
    );

    const text = [
      subject.name || "",
      subject.code || "",
      course ? course.name : ""
    ].join(" ").toLowerCase();

    return text.includes(query);
  });

  renderSubjects(filtered);
});


// ======================================
// SAVE / UPDATE SUBJECT
// ======================================

subjectForm.addEventListener("submit", async event => {
  event.preventDefault();

  const saveBtn = document.getElementById("saveBtn");

  try {
    const institutionId = getSelectedInstitutionId();
    const courseId = courseSelect.value || null;
    const name = subjectName.value.trim();
    const code = subjectCode.value.trim() || null;
    const score = Number(maxScore.value);
    const isActive = statusSelect.value === "true";

    if (!institutionId) {
      throw new Error("Please select an institution.");
    }

    if (
      currentProfile.role === "school_admin" &&
      institutionId !== currentInstitutionId
    ) {
      throw new Error("You cannot manage another institution.");
    }

    if (!name) {
      throw new Error("Subject name is required.");
    }

    if (!Number.isFinite(score) || score <= 0) {
      throw new Error("Max Score must be greater than 0.");
    }

    if (courseId) {
      const selectedCourse = allCourses.find(
        course => course.id === courseId
      );

      if (!selectedCourse ||
          selectedCourse.institution_id !== institutionId) {
        throw new Error("Selected course does not belong to this institution.");
      }
    }

    const payload = {
      institution_id: institutionId,
      course_id: courseId,
      name,
      code,
      max_score: score,
      is_active: isActive,
      updated_at: new Date().toISOString()
    };

    saveBtn.disabled = true;
    saveBtn.textContent = editingId ? "Updating..." : "Saving...";

    if (editingId) {
      const subject = allSubjects.find(
        item => item.id === editingId
      );

      if (!subject || subject.institution_id !== institutionId) {
        throw new Error("Subject not found in your institution.");
      }

      let query = supabaseClient
        .from("subjects")
        .update(payload)
        .eq("id", editingId);

      if (currentProfile.role === "school_admin") {
        query = query.eq("institution_id", currentInstitutionId);
      }

      const { error } = await query;
      if (error) throw error;

      showMessage("Subject updated successfully.", "success");

    } else {
      const { error } = await supabaseClient
        .from("subjects")
        .insert([payload]);

      if (error) throw error;

      showMessage("Subject created successfully.", "success");
    }

    resetForm();
    await loadSubjects();

  } catch (error) {
    console.error(error);
    showMessage(error.message || "Unable to save subject.", "error");

  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = editingId
      ? "Update Subject"
      : "+ Save Subject";
  }
});


// ======================================
// EDIT SUBJECT
// ======================================

window.editSubject = function(id) {
  const subject = allSubjects.find(item => item.id === id);

  if (!subject) return;

  if (
    currentProfile.role === "school_admin" &&
    subject.institution_id !== currentInstitutionId
  ) {
    showMessage("Access denied.", "error");
    return;
  }

  editingId = id;

  document.getElementById("formTitle").textContent = "Edit Subject";
  document.getElementById("saveBtn").textContent = "Update Subject";

  institutionSelect.value = subject.institution_id;

  renderCourseOptions(subject.course_id || "");

  subjectName.value = subject.name || "";
  subjectCode.value = subject.code || "";
  maxScore.value = subject.max_score || 100;
  statusSelect.value = subject.is_active ? "true" : "false";

  window.scrollTo({ top: 0, behavior: "smooth" });
};


// ======================================
// DELETE SUBJECT
// ======================================

window.deleteSubject = async function(id) {
  const subject = allSubjects.find(item => item.id === id);

  if (!subject) return;

  if (
    currentProfile.role === "school_admin" &&
    subject.institution_id !== currentInstitutionId
  ) {
    showMessage("Access denied.", "error");
    return;
  }

  if (!confirm(`Delete subject "${subject.name}"?`)) return;

  try {
    const {
      count,
      error: checkError
    } = await supabaseClient
      .from("results")
      .select("id", { count: "exact", head: true })
      .eq("subject_id", id);

    if (checkError) throw checkError;

    if (count && count > 0) {
      showMessage(
        "This subject has existing results. Set it to Inactive instead.",
        "error"
      );
      return;
    }

    let query = supabaseClient
      .from("subjects")
      .delete()
      .eq("id", id);

    if (currentProfile.role === "school_admin") {
      query = query.eq("institution_id", currentInstitutionId);
    }

    const { error } = await query;
    if (error) throw error;

    showMessage("Subject deleted successfully.", "success");

    await loadSubjects();

  } catch (error) {
    console.error(error);
    showMessage(error.message || "Unable to delete subject.", "error");
  }
};


// ======================================
// RESET FORM
// ======================================

window.resetForm = function() {
  editingId = null;

  subjectForm.reset();

  maxScore.value = 100;
  statusSelect.value = "true";

  document.getElementById("formTitle").textContent =
    "Add New Subject";

  document.getElementById("saveBtn").textContent =
    "+ Save Subject";

  if (currentProfile.role === "school_admin") {
    institutionSelect.value = currentInstitutionId;
  } else {
    institutionSelect.value = "";
  }

  renderCourseOptions();

  searchInput.value = "";
  renderSubjects(allSubjects);
};


// ======================================
// STATISTICS
// ======================================

function updateStats() {
  const total = allSubjects.length;

  const active = allSubjects.filter(
    subject => subject.is_active
  ).length;

  const inactive = total - active;

  document.getElementById("totalSubjects").textContent = total;
  document.getElementById("activeSubjects").textContent = active;
  document.getElementById("inactiveSubjects").textContent = inactive;
  document.getElementById("totalCourses").textContent = allCourses.length;
}


// ======================================
// MESSAGE
// ======================================

function showMessage(message, type) {
  messageBox.textContent = message;
  messageBox.className = `message ${type}`;
  messageBox.style.display = "block";

  setTimeout(() => {
    messageBox.style.display = "none";
  }, 5000);
}


// ======================================
// HTML ESCAPE
// ======================================

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


// ======================================
// DASHBOARD NAVIGATION
// ======================================

window.goDashboard = function() {
  if (currentProfile?.role === "school_admin") {
    window.location.href = "school-dashboard.html";
  } else {
    window.location.href = "super-admin.html";
  }
};
