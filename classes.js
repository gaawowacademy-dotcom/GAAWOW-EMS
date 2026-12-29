
/* =========================================================
   GAAWOW EMS — CLASSES MANAGEMENT V2
   SUPER ADMIN + SCHOOL ADMIN
   INSTITUTION-BASED ACCESS
   SUPABASE JS V2
========================================================= */


/* =========================================================
   1. SUPABASE CONFIGURATION
========================================================= */

const SUPABASE_URL =
  "https://mytyvqwrxnxpxnxpiicj.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

const db = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);


/* =========================================================
   2. GLOBAL VARIABLES
========================================================= */

let currentUser = null;
let currentProfile = null;

let institutions = [];
let courses = [];
let teachers = [];
let classes = [];

let isSaving = false;
let isUpdating = false;


/* =========================================================
   3. ROLE HELPERS
========================================================= */

function isSuperAdmin() {
  return currentProfile?.role === "super_admin";
}

function isSchoolAdmin() {
  return currentProfile?.role === "school_admin";
}

function hasAccess() {
  return isSuperAdmin() || isSchoolAdmin();
}

function getInstitutionId() {
  return currentProfile?.institution_id || null;
}

function canManageClass(item) {

  if (!item || !hasAccess()) {
    return false;
  }

  if (isSuperAdmin()) {
    return true;
  }

  return (
    isSchoolAdmin() &&
    item.institution_id === getInstitutionId()
  );
}


/* =========================================================
   4. INITIALIZATION
========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  async function () {

    bindEvents();

    await checkAccess();

  }
);


function bindEvents() {

  const searchInput =
    document.getElementById("searchInput");

  const institutionFilter =
    document.getElementById("institutionFilter");

  const courseFilter =
    document.getElementById("courseFilter");

  const statusFilter =
    document.getElementById("statusFilter");

  const institutionSelect =
    document.getElementById("institutionId");

  const courseForm =
    document.getElementById("classForm");


  if (searchInput) {
    searchInput.addEventListener(
      "input",
      renderClasses
    );
  }

  if (institutionFilter) {
    institutionFilter.addEventListener(
      "change",
      renderClasses
    );
  }

  if (courseFilter) {
    courseFilter.addEventListener(
      "change",
      renderClasses
    );
  }

  if (statusFilter) {
    statusFilter.addEventListener(
      "change",
      renderClasses
    );
  }

  if (institutionSelect) {

    institutionSelect.addEventListener(
      "change",
      function () {

        updateModalCourses();

        populateTeacherSelect(
          institutionSelect.value
        );

      }
    );
  }

  if (courseForm) {

    courseForm.addEventListener(
      "submit",
      saveClass
    );
  }

  window.addEventListener(
    "click",
    function (event) {

      const modal =
        document.getElementById("classModal");

      if (modal && event.target === modal) {
        closeModal();
      }

    }
  );
}


/* =========================================================
   5. AUTHENTICATION AND ACCESS
========================================================= */

async function checkAccess() {

  try {

    const {
      data: { user },
      error
    } = await db.auth.getUser();

    if (error || !user) {

      window.location.href = "index.html";

      return;
    }

    currentUser = user;


    const {
      data: profile,
      error: profileError
    } = await db
      .from("profiles")
      .select(`
        id,
        full_name,
        role,
        institution_id,
        is_active
      `)
      .eq("id", user.id)
      .single();


    if (profileError || !profile) {

      console.error(profileError);

      showMessage(
        "Unable to load your profile.",
        "error"
      );

      return;
    }


    currentProfile = profile;


    if (profile.is_active === false) {

      alert("Your account is inactive.");

      await db.auth.signOut();

      window.location.href = "index.html";

      return;
    }


    if (!hasAccess()) {

      alert(
        "Access denied. Authorized administrators only."
      );

      window.location.href = "index.html";

      return;
    }


    if (
      isSchoolAdmin() &&
      !profile.institution_id
    ) {

      showMessage(
        "Your account has no assigned institution. Contact Super Admin.",
        "error"
      );

      return;
    }


    configureDashboard();


    await loadInstitutions();

    if (!institutions.length) {
      return;
    }

    await loadCourses();

    await loadTeachers();

    await loadClasses();


  } catch (error) {

    console.error(error);

    showMessage(
      "Unexpected error: " + error.message,
      "error"
    );

  }
}


/* =========================================================
   6. DASHBOARD CONFIGURATION
========================================================= */

function configureDashboard() {

  const backButton =
    document.querySelector(".back-btn");

  const institutionFilter =
    document.getElementById("institutionFilter");

  if (isSchoolAdmin()) {

    if (backButton) {

      backButton.href =
        "school-dashboard.html";

      backButton.textContent =
        "← Back to Dashboard";
    }

    if (institutionFilter) {
      institutionFilter.style.display = "none";
    }

  } else {

    if (backButton) {
      backButton.href = "super-admin.html";
    }

    if (institutionFilter) {
      institutionFilter.style.display = "block";
    }
  }
}


/* =========================================================
   7. INSTITUTIONS
========================================================= */

async function loadInstitutions() {

  let query = db
    .from("institutions")
    .select("id, name")
    .order("name");


  if (isSchoolAdmin()) {

    query = query.eq(
      "id",
      getInstitutionId()
    );
  }


  const {
    data,
    error
  } = await query;


  if (error) {

    console.error(error);

    showMessage(
      "Failed to load institutions: " + error.message,
      "error"
    );

    return;
  }


  institutions = data || [];


  const filter =
    document.getElementById("institutionFilter");

  const modalSelect =
    document.getElementById("institutionId");


  if (filter) {

    filter.innerHTML =
      `<option value="">All Institutions</option>`;
  }


  if (modalSelect) {

    modalSelect.innerHTML =
      `<option value="">Select Institution</option>`;
  }


  institutions.forEach(inst => {

    if (filter) {

      filter.innerHTML += `
        <option value="${inst.id}">
          ${escapeHtml(inst.name)}
        </option>
      `;
    }

    if (modalSelect) {

      modalSelect.innerHTML += `
        <option value="${inst.id}">
          ${escapeHtml(inst.name)}
        </option>
      `;
    }

  });


  if (isSchoolAdmin() && modalSelect) {

    const institutionId =
      getInstitutionId();

    if (!institutions.some(
      i => i.id === institutionId
    )) {

      showMessage(
        "Your assigned institution could not be loaded.",
        "error"
      );

      institutions = [];

      return;
    }

    modalSelect.value = institutionId;

    modalSelect.disabled = true;
  }

}


/* =========================================================
   8. COURSES
========================================================= */

async function loadCourses() {

  let query = db
    .from("courses")
    .select(`
      id,
      institution_id,
      name,
      code,
      is_active
    `)
    .order("name");


  if (isSchoolAdmin()) {

    query = query.eq(
      "institution_id",
      getInstitutionId()
    );
  }


  const {
    data,
    error
  } = await query;


  if (error) {

    console.error(error);

    courses = [];

    showMessage(
      "Failed to load courses: " + error.message,
      "error"
    );

    return;
  }


  courses = data || [];


  const filter =
    document.getElementById("courseFilter");


  if (filter) {

    filter.innerHTML =
      `<option value="">All Courses</option>`;

    courses.forEach(course => {

      filter.innerHTML += `
        <option value="${course.id}">
          ${escapeHtml(course.name)}
          (${escapeHtml(course.code)})
        </option>
      `;
    });
  }


  updateModalCourses();

}


/* =========================================================
   9. TEACHERS
========================================================= */

async function loadTeachers() {

  let query = db
    .from("profiles")
    .select(`
      id,
      full_name,
      institution_id,
      role,
      is_active
    `)
    .eq("role", "teacher")
    .order("full_name");


  if (isSchoolAdmin()) {

    query = query.eq(
      "institution_id",
      getInstitutionId()
    );
  }


  const {
    data,
    error
  } = await query;


  if (error) {

    console.error(
      "Teacher loading error:",
      error
    );

    teachers = [];

    showMessage(
      "Failed to load teachers: " + error.message,
      "error"
    );

    return;
  }


  teachers = data || [];

}


/* =========================================================
   10. MODAL COURSES
========================================================= */

function updateModalCourses() {

  const institutionSelect =
    document.getElementById("institutionId");

  const courseSelect =
    document.getElementById("courseId");


  if (!institutionSelect || !courseSelect) {
    return;
  }


  const institutionId =
    isSchoolAdmin()
      ? getInstitutionId()
      : institutionSelect.value;


  courseSelect.innerHTML =
    `<option value="">Select Course</option>`;


  const filteredCourses =
    courses.filter(course => {

      return (
        course.institution_id === institutionId &&
        course.is_active !== false
      );

    });


  filteredCourses.forEach(course => {

    courseSelect.innerHTML += `
      <option value="${course.id}">
        ${escapeHtml(course.name)}
        (${escapeHtml(course.code)})
      </option>
    `;

  });

}


/* =========================================================
   11. CLASS DATA
========================================================= */

async function loadClasses() {

  const tbody =
    document.getElementById("classesTableBody");


  if (tbody) {

    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="loading">
          Loading classes...
        </td>
      </tr>
    `;
  }


  let query = db
    .from("classes")
    .select(`
      id,
      institution_id,
      course_id,
      name,
      code,
      academic_year,
      teacher_id,
      room,
      start_date,
      end_date,
      is_active,
      created_at,
      updated_at
    `)
    .order("name");


  if (isSchoolAdmin()) {

    query = query.eq(
      "institution_id",
      getInstitutionId()
    );
  }


  const {
    data,
    error
  } = await query;


  if (error) {

    console.error(error);

    classes = [];


    if (tbody) {

      tbody.innerHTML = `
        <tr>
          <td colspan="10" class="empty">
            Failed to load classes.
          </td>
        </tr>
      `;
    }


    showMessage(
      "Failed to load classes: " + error.message,
      "error"
    );

    return;
  }


  classes = data || [];


  updateStats();

  renderClasses();

}


/* =========================================================
   12. RENDER CLASSES
========================================================= */

function renderClasses() {

  const tbody =
    document.getElementById("classesTableBody");

  if (!tbody) return;


  const search =
    document
      .getElementById("searchInput")
      .value
      .trim()
      .toLowerCase();


  const institutionId =
    isSchoolAdmin()
      ? getInstitutionId()
      : document.getElementById(
          "institutionFilter"
        ).value;


  const courseId =
    document.getElementById(
      "courseFilter"
    ).value;


  const status =
    document.getElementById(
      "statusFilter"
    ).value;


  const filtered =
    classes.filter(item => {

      const matchesSearch =
        !search ||
        String(item.name || "")
          .toLowerCase()
          .includes(search) ||
        String(item.code || "")
          .toLowerCase()
          .includes(search);


      const matchesInstitution =
        !institutionId ||
        item.institution_id === institutionId;


      const matchesCourse =
        !courseId ||
        item.course_id === courseId;


      const matchesStatus =
        status === "" ||
        String(item.is_active) === status;


      return (
        matchesSearch &&
        matchesInstitution &&
        matchesCourse &&
        matchesStatus
      );

    });


  if (!filtered.length) {

    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="empty">
          No classes found.
        </td>
      </tr>
    `;

    return;
  }


  tbody.innerHTML =
    filtered.map(item => {

      const institution =
        institutions.find(
          i => i.id === item.institution_id
        );


      const course =
        courses.find(
          c => c.id === item.course_id
        );


      const teacher =
        teachers.find(
          t => t.id === item.teacher_id
        );


      const schedule =
        formatSchedule(
          item.start_date,
          item.end_date
        );


      return `
        <tr>

          <td>
            <div class="class-name">
              ${escapeHtml(item.name)}
            </div>
          </td>

          <td>
            <span class="code">
              ${escapeHtml(item.code)}
            </span>
          </td>

          <td>
            ${
              institution
                ? escapeHtml(institution.name)
                : "—"
            }
          </td>

          <td>
            ${
              course
                ? escapeHtml(course.name)
                : "—"
            }
          </td>

          <td>
            ${escapeHtml(item.academic_year || "—")}
          </td>

          <td>
            ${
              teacher
                ? escapeHtml(teacher.full_name)
                : "Not assigned"
            }
          </td>

          <td>
            ${escapeHtml(item.room || "—")}
          </td>

          <td>
            ${schedule}
          </td>

          <td>
            <span class="status ${
              item.is_active ? "active" : "inactive"
            }">
              ${
                item.is_active
                  ? "Active"
                  : "Inactive"
              }
            </span>
          </td>

          <td>
            <div class="actions">

              <button
                class="action-btn edit-btn"
                onclick="editClass('${item.id}')"
              >
                Edit
              </button>

              <button
                class="action-btn toggle-btn"
                onclick="toggleClass('${item.id}', ${Boolean(item.is_active)})"
              >
                ${
                  item.is_active
                    ? "Deactivate"
                    : "Activate"
                }
              </button>

            </div>
          </td>

        </tr>
      `;

    }).join("");

}


/* =========================================================
   13. STATISTICS
========================================================= */

function updateStats() {

  const total = classes.length;

  const active = classes.filter(
    item => item.is_active === true
  ).length;

  const inactive = total - active;


  const totalElement =
    document.getElementById("totalClasses");

  const activeElement =
    document.getElementById("activeClasses");

  const inactiveElement =
    document.getElementById("inactiveClasses");


  if (totalElement) {
    totalElement.textContent = total;
  }

  if (activeElement) {
    activeElement.textContent = active;
  }

  if (inactiveElement) {
    inactiveElement.textContent = inactive;
  }

}


/* =========================================================
   14. ADD CLASS
========================================================= */

function openAddModal() {

  if (!hasAccess()) {
    alert("Access denied.");
    return;
  }


  const form =
    document.getElementById("classForm");

  form.reset();


  document.getElementById(
    "classId"
  ).value = "";


  document.getElementById(
    "modalTitle"
  ).textContent = "Add Class";


  document.getElementById(
    "isActive"
  ).value = "true";


  const institutionSelect =
    document.getElementById("institutionId");


  if (isSchoolAdmin()) {

    institutionSelect.value =
      getInstitutionId();

    institutionSelect.disabled = true;
  }


  updateModalCourses();

  populateTeacherSelect(
    institutionSelect.value
  );


  document.getElementById(
    "classModal"
  ).style.display = "block";

}


/* =========================================================
   15. EDIT CLASS
========================================================= */

function editClass(id) {

  const item =
    classes.find(c => c.id === id);


  if (!item) {

    alert("Class not found.");

    return;
  }


  if (!canManageClass(item)) {

    alert(
      "You cannot edit another institution's class."
    );

    return;
  }


  const institutionSelect =
    document.getElementById("institutionId");


  institutionSelect.value =
    item.institution_id;


  institutionSelect.disabled =
    isSchoolAdmin();


  updateModalCourses();

  populateTeacherSelect(
    item.institution_id
  );


  document.getElementById("classId").value =
    item.id;


  document.getElementById("courseId").value =
    item.course_id || "";


  document.getElementById("className").value =
    item.name || "";


  document.getElementById("classCode").value =
    item.code || "";


  document.getElementById("academicYear").value =
    item.academic_year || "";


  document.getElementById("teacherId").value =
    item.teacher_id || "";


  document.getElementById("room").value =
    item.room || "";


  document.getElementById("startDate").value =
    item.start_date || "";


  document.getElementById("endDate").value =
    item.end_date || "";


  document.getElementById("isActive").value =
    String(item.is_active);


  document.getElementById("modalTitle").textContent =
    "Edit Class";


  document.getElementById("classModal").style.display =
    "block";

}


/* =========================================================
   16. TEACHER DROPDOWN
========================================================= */

function populateTeacherSelect(institutionId) {

  const select =
    document.getElementById("teacherId");

  if (!select) return;


  select.innerHTML = `
    <option value="">
      No Teacher Assigned
    </option>
  `;


  const filtered =
    teachers.filter(teacher => {

      return (
        teacher.institution_id === institutionId &&
        teacher.is_active !== false
      );

    });


  filtered.forEach(teacher => {

    select.innerHTML += `
      <option value="${teacher.id}">
        ${escapeHtml(teacher.full_name)}
      </option>
    `;

  });

}


/* =========================================================
   17. SAVE CLASS
========================================================= */

async function saveClass(event) {

  event.preventDefault();


  if (isSaving || !hasAccess()) {
    return;
  }


  const id =
    document.getElementById("classId").value;


  let institution_id =
    document.getElementById("institutionId").value;


  const course_id =
    document.getElementById("courseId").value;


  const name =
    document.getElementById("className")
      .value.trim();


  const code =
    document.getElementById("classCode")
      .value.trim().toUpperCase();


  const academic_year =
    document.getElementById("academicYear")
      .value.trim() || null;


  const teacher_id =
    document.getElementById("teacherId").value || null;


  const room =
    document.getElementById("room")
      .value.trim() || null;


  const start_date =
    document.getElementById("startDate").value || null;


  const end_date =
    document.getElementById("endDate").value || null;


  const is_active =
    document.getElementById("isActive").value === "true";


  // School Admin cannot change institution

  if (isSchoolAdmin()) {

    institution_id =
      getInstitutionId();
  }


  if (!institution_id) {

    alert("Please select an institution.");

    return;
  }


  if (!institutions.some(
    i => i.id === institution_id
  )) {

    alert("Invalid institution.");

    return;
  }


  if (!course_id || !name || !code) {

    alert(
      "Please complete all required fields."
    );

    return;
  }


  if (id) {

    const existing =
      classes.find(c => c.id === id);

    if (!existing || !canManageClass(existing)) {

      alert(
        "You are not authorized to edit this class."
      );

      return;
    }
  }


  // Course must belong to institution

  const validCourse =
    courses.find(course => {

      return (
        course.id === course_id &&
        course.institution_id === institution_id &&
        course.is_active !== false
      );

    });


  if (!validCourse) {

    alert(
      "Selected course does not belong to this institution or is inactive."
    );

    return;
  }


  // Teacher must belong to institution

  if (teacher_id) {

    const validTeacher =
      teachers.find(teacher => {

        return (
          teacher.id === teacher_id &&
          teacher.institution_id === institution_id &&
          teacher.is_active !== false
        );

      });


    if (!validTeacher) {

      alert(
        "Selected teacher does not belong to this institution."
      );

      return;
    }
  }


  // Validate dates

  if (
    start_date &&
    end_date &&
    end_date < start_date
  ) {

    alert(
      "End date cannot be before start date."
    );

    return;
  }


  const payload = {

    institution_id,

    course_id,

    name,

    code,

    academic_year,

    teacher_id,

    room,

    start_date,

    end_date,

    is_active

  };


  const button =
    document.querySelector(".save-btn");


  isSaving = true;


  if (button) {

    button.disabled = true;

    button.textContent = "Saving...";
  }


  try {

    let result;


    if (id) {

      let query = db
        .from("classes")
        .update({

          ...payload,

          updated_at:
            new Date().toISOString()

        })
        .eq("id", id);


      if (isSchoolAdmin()) {

        query = query.eq(
          "institution_id",
          getInstitutionId()
        );
      }


      result = await query;


    } else {

      result = await db
        .from("classes")
        .insert(payload);

    }


    if (result.error) {
      throw result.error;
    }


    closeModal();


    showMessage(
      id
        ? "Class updated successfully."
        : "Class created successfully.",
      "success"
    );


    await loadClasses();


  } catch (error) {

    console.error(error);


    showMessage(
      "Failed to save class: " + error.message,
      "error"
    );


  } finally {

    isSaving = false;


    if (button) {

      button.disabled = false;

      button.textContent = "Save Class";
    }

  }

}


/* =========================================================
   18. ACTIVATE / DEACTIVATE
========================================================= */

async function toggleClass(id, currentStatus) {

  const item =
    classes.find(c => c.id === id);


  if (!item || !canManageClass(item)) {

    alert(
      "You are not authorized to manage this class."
    );

    return;
  }


  const action =
    currentStatus
      ? "deactivate"
      : "activate";


  const confirmed =
    confirm(
      `Are you sure you want to ${action} this class?`
    );


  if (!confirmed) {
    return;
  }


  if (isUpdating) {
    return;
  }


  isUpdating = true;


  try {

    let query = db
      .from("classes")
      .update({

        is_active: !currentStatus,

        updated_at:
          new Date().toISOString()

      })
      .eq("id", id);


    if (isSchoolAdmin()) {

      query = query.eq(
        "institution_id",
        getInstitutionId()
      );
    }


    const { error } = await query;


    if (error) {
      throw error;
    }


    showMessage(
      `Class ${action}d successfully.`,
      "success"
    );


    await loadClasses();


  } catch (error) {

    console.error(error);


    showMessage(
      "Failed to update class: " + error.message,
      "error"
    );

  } finally {

    isUpdating = false;

  }

}


/* =========================================================
   19. MODAL
========================================================= */

function closeModal() {

  const modal =
    document.getElementById("classModal");

  if (modal) {

    modal.style.display = "none";
  }


  const institutionSelect =
    document.getElementById("institutionId");

  if (institutionSelect) {

    institutionSelect.disabled =
      isSchoolAdmin();
  }

}


/* =========================================================
   20. MESSAGES
========================================================= */

function showMessage(message, type) {

  const box =
    document.getElementById("message");

  if (!box) {

    console.log(message);

    return;
  }


  box.textContent = message;

  box.style.display = "block";


  if (type === "success") {

    box.style.background = "#DCFCE7";

    box.style.color = "#166534";

  } else {

    box.style.background = "#FEE2E2";

    box.style.color = "#991B1B";
  }


  if (box._hideTimer) {
    clearTimeout(box._hideTimer);
  }


  box._hideTimer = setTimeout(
    () => {

      box.style.display = "none";

    },
    5000
  );

}


/* =========================================================
   21. DATE FORMAT
========================================================= */

function formatSchedule(start, end) {

  if (!start && !end) {
    return "—";
  }

  if (start && end) {

    return `
      ${escapeHtml(start)}
      → 
      ${escapeHtml(end)}
    `;
  }

  return escapeHtml(start || end);

}


/* =========================================================
   22. HTML SECURITY
========================================================= */

function escapeHtml(value) {

  return String(value ?? "")

    .replace(/&/g, "&amp;")

    .replace(/</g, "&lt;")

    .replace(/>/g, "&gt;")

    .replace(/"/g, "&quot;")

    .replace(/'/g, "&#039;");
}


/* =========================================================
   23. GLOBAL FUNCTIONS
========================================================= */

window.openAddModal = openAddModal;

window.editClass = editClass;

window.toggleClass = toggleClass;

window.closeModal = closeModal;
