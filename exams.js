
'use strict';

/* GAAWOW EMS - EXAMS MANAGEMENT
   Roles: super_admin, school_admin
   School Admin is restricted to own institution.
*/

(() => {
  const SUPABASE_URL =
    'https://mytyvqwrxnxpxnxpiicj.supabase.co';

  const SUPABASE_KEY =
    'sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145';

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

  const $ = id => document.getElementById(id);

  const state = {
    user: null,
    profile: null,
    institutions: [],
    courses: [],
    classes: [],
    subjects: [],
    exams: [],
    students: [],
    selectedExam: null,
    studentGrade: { student: null, rows: [] },
    schemaReady: true,
    initialized: false,
    editing: false
  };

  const esc = value =>
    String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));

  const norm = value =>
    String(value ?? '').toLowerCase().trim();

  const errText = error =>
    error?.message ||
    error?.details ||
    error?.hint ||
    String(error || 'Unknown error');

  const isSchoolAdmin = () =>
    state.profile?.role === 'school_admin';

  const ownInstitutionId = () =>
    state.profile?.institution_id || null;

  function checkInstitution(institutionId) {
    if (!institutionId) {
      throw new Error('Institution lama dooran.');
    }

    if (
      isSchoolAdmin() &&
      institutionId !== ownInstitutionId()
    ) {
      throw new Error(
        'Access denied. Institution-kan ma maamuli kartid.'
      );
    }

    return true;
  }

  function toast(message, type = 'success') {
    const el = $('toast');
    if (!el) {
      console.log(message);
      return;
    }

    el.textContent = message;
    el.className = `toast ${type}`;

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      el.classList.add('hidden');
    }, 6500);
  }

  function setBusy(el, busy, text) {
    if (!el) return;

    if (busy) {
      if (!el.dataset.oldText) {
        el.dataset.oldText = el.innerHTML;
      }

      el.disabled = true;
      el.innerHTML =
        text ||
        '<i class="fa-solid fa-spinner fa-spin"></i> Please wait…';
    } else {
      el.disabled = false;

      if (el.dataset.oldText) {
        el.innerHTML = el.dataset.oldText;
        delete el.dataset.oldText;
      }
    }
  }

  function selectOptions(select, rows, labelFn, placeholder) {
    if (!select) return;

    select.innerHTML =
      `<option value="">${esc(placeholder)}</option>` +
      (rows || []).map(row =>
        `<option value="${esc(row.id)}">${esc(labelFn(row))}</option>`
      ).join('');
  }

  const parseType = type =>
    norm(type).replace(/_/g, ' ');

  const gradeFor = percentage =>
    percentage >= 90 ? 'A+' :
    percentage >= 80 ? 'A' :
    percentage >= 70 ? 'B' :
    percentage >= 60 ? 'C' :
    percentage >= 50 ? 'D' : 'F';

  const activeStatus = status =>
    ![
      'withdrawn',
      'cancelled',
      'inactive',
      'completed',
      'suspended'
    ].includes(norm(status));


  // ==========================================
  // SESSION AND ROLE ACCESS
  // ==========================================

  async function checkSession() {
    const {
      data: { session },
      error
    } = await db.auth.getSession();

    if (error) throw error;

    if (!session?.user) {
      location.replace('index.html');
      return false;
    }

    state.user = session.user;

    const {
      data: profile,
      error: profileError
    } = await db
      .from('profiles')
      .select(`
        id,
        full_name,
        email,
        role,
        is_active,
        institution_id
      `)
      .eq('id', session.user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      throw new Error(
        'Profile lama helin. La xiriir maamulka.'
      );
    }

    // Only explicitly inactive accounts are blocked.
    if (profile.is_active === false) {
      await db.auth.signOut();
      location.replace('index.html');
      return false;
    }

    // Allow both administrator roles.
    if (
      !['super_admin', 'school_admin'].includes(profile.role)
    ) {
      alert('Access denied. Administrator only.');
      location.replace('index.html');
      return false;
    }

    if (
      profile.role === 'school_admin' &&
      !profile.institution_id
    ) {
      throw new Error(
        'School Admin account kuma xirna Institution.'
      );
    }

    state.profile = profile;

    if ($('userLabel')) {
      $('userLabel').textContent =
        profile.full_name ||
        profile.email ||
        session.user.email ||
        profile.role;
    }

    return true;
  }


  // ==========================================
  // INSTITUTIONS
  // ==========================================

  async function loadInstitutions() {
    let query = db
      .from('institutions')
      .select('id,name,code')
      .order('name');

    if (isSchoolAdmin()) {
      query = query.eq('id', ownInstitutionId());
    }

    const { data, error } = await query;

    if (error) throw error;

    state.institutions = data || [];

    const label = x =>
      x.code ? `${x.name} (${x.code})` : x.name;

    selectOptions(
      $('institutionSelect'),
      state.institutions,
      label,
      'Select institution'
    );

    selectOptions(
      $('studentInstitutionSelect'),
      state.institutions,
      label,
      'Select institution'
    );

    if (isSchoolAdmin()) {
      $('institutionSelect').value =
        ownInstitutionId();

      $('studentInstitutionSelect').value =
        ownInstitutionId();

      $('institutionSelect').disabled = true;
      $('studentInstitutionSelect').disabled = true;
    } else {
      $('institutionSelect').disabled = false;
      $('studentInstitutionSelect').disabled = false;
    }
  }


  // ==========================================
  // RESET DEPENDENT SELECTORS
  // ==========================================

  function resetDependentSelectors(
    coursePlaceholder = 'Select institution first'
  ) {
    state.courses = [];
    state.classes = [];
    state.subjects = [];

    selectOptions(
      $('courseSelect'),
      [],
      x => x.name,
      coursePlaceholder
    );

    selectOptions(
      $('classSelect'),
      [],
      x => x.name,
      'Select course first'
    );

    selectOptions(
      $('subjectSelect'),
      [],
      x => x.name,
      'Select course first'
    );

    $('courseSelect').disabled = true;
    $('classSelect').disabled = true;
    $('subjectSelect').disabled = true;
  }


  // ==========================================
  // COURSES
  // ==========================================

  async function loadCourses(
    institutionId,
    chosenCourseId = ''
  ) {
    resetDependentSelectors(
      institutionId
        ? 'Loading courses…'
        : 'Select institution first'
    );

    if (!institutionId) return;

    checkInstitution(institutionId);

    const { data, error } = await db
      .from('courses')
      .select('id,institution_id,name,code,is_active')
      .eq('institution_id', institutionId)
      .order('name');

    if (error) throw error;

    state.courses = (data || []).filter(
      x => x.is_active !== false
    );

    selectOptions(
      $('courseSelect'),
      state.courses,
      x => x.code
        ? `${x.name} (${x.code})`
        : x.name,
      'Select course'
    );

    $('courseSelect').disabled = false;

    if (chosenCourseId) {
      $('courseSelect').value = chosenCourseId;

      if ($('courseSelect').value) {
        await onCourseChange();
      }
    }
  }


  // ==========================================
  // CLASSES AND SUBJECTS
  // ==========================================

  async function onCourseChange(
    chosenClassId = '',
    chosenSubjectId = ''
  ) {
    const institutionId =
      $('institutionSelect').value;

    const courseId =
      $('courseSelect').value;

    state.classes = [];
    state.subjects = [];

    selectOptions(
      $('classSelect'),
      [],
      x => x.name,
      courseId ? 'Loading classes…' : 'Select course first'
    );

    selectOptions(
      $('subjectSelect'),
      [],
      x => x.name,
      courseId ? 'Loading subjects…' : 'Select course first'
    );

    $('classSelect').disabled = true;
    $('subjectSelect').disabled = true;

    if (!institutionId || !courseId) return;

    checkInstitution(institutionId);

    const [classResult, subjectResult] =
      await Promise.all([
        db
          .from('classes')
          .select(
            'id,institution_id,course_id,name,code,is_active,status'
          )
          .eq('institution_id', institutionId)
          .eq('course_id', courseId)
          .order('name'),

        db
          .from('subjects')
          .select(
            'id,institution_id,course_id,name,code,max_score,is_active'
          )
          .eq('institution_id', institutionId)
          .eq('course_id', courseId)
          .order('name')
      ]);

    if (classResult.error) throw classResult.error;
    if (subjectResult.error) throw subjectResult.error;

    state.classes = (classResult.data || []).filter(
      x =>
        x.is_active !== false &&
        norm(x.status) !== 'inactive'
    );

    state.subjects = (subjectResult.data || []).filter(
      x => x.is_active !== false
    );

    selectOptions(
      $('classSelect'),
      state.classes,
      x => x.code
        ? `${x.name} (${x.code})`
        : x.name,
      'Select class'
    );

    selectOptions(
      $('subjectSelect'),
      state.subjects,
      x => `${x.name}${x.code ? ` (${x.code})` : ''}`,
      state.subjects.length
        ? 'Select one subject'
        : 'No active subjects'
    );

    $('classSelect').disabled = false;
    $('subjectSelect').disabled = false;

    if (chosenClassId) {
      $('classSelect').value = chosenClassId;
    }

    if (chosenSubjectId) {
      $('subjectSelect').value = chosenSubjectId;
    }

    if (!state.classes.length) {
      toast(
        'Koorsadan fasallo active ah lagama helin.',
        'error'
      );
    }

    if (!state.subjects.length) {
      toast(
        'Koorsadan maadooyin active ah lagama helin.',
        'error'
      );
    }
  }


  // ==========================================
  // LOAD EXAMS
  // ==========================================

  async function loadExams() {
    let query = db
      .from('exams')
      .select(`
        id,
        institution_id,
        course_id,
        class_id,
        subject_id,
        title,
        exam_type,
        exam_date,
        max_score,
        duration_minutes,
        description,
        created_by,
        created_at,
        updated_at
      `);

    if (isSchoolAdmin()) {
      query = query.eq(
        'institution_id',
        ownInstitutionId()
      );
    }

    const { data, error } = await query
      .order('created_at', { ascending: false });

    if (error) {
      if (/subject_id|column/i.test(errText(error))) {
        state.schemaReady = false;

        if ($('schemaWarning')) {
          $('schemaWarning').classList.remove('hidden');
        }

        throw new Error(
          'Column exams.subject_id lama akhrin karo. Hubi database schema.'
        );
      }

      throw error;
    }

    state.schemaReady = true;

    if ($('schemaWarning')) {
      $('schemaWarning').classList.add('hidden');
    }

    state.exams = data || [];

    await enrichExamNames();

    renderExams();
    renderStats();
  }


  // ==========================================
  // EXAM NAMES
  // ==========================================

  async function enrichExamNames() {
    const unique = key => [
      ...new Set(
        state.exams
          .map(x => x[key])
          .filter(Boolean)
      )
    ];

    const institutionIds = unique('institution_id');
    const courseIds = unique('course_id');
    const classIds = unique('class_id');
    const subjectIds = unique('subject_id');

    const [ir, cr, clr, sr] = await Promise.all([
      institutionIds.length
        ? db.from('institutions')
            .select('id,name')
            .in('id', institutionIds)
        : Promise.resolve({ data: [], error: null }),

      courseIds.length
        ? db.from('courses')
            .select('id,name')
            .in('id', courseIds)
        : Promise.resolve({ data: [], error: null }),

      classIds.length
        ? db.from('classes')
            .select('id,name')
            .in('id', classIds)
        : Promise.resolve({ data: [], error: null }),

      subjectIds.length
        ? db.from('subjects')
            .select('id,name')
            .in('id', subjectIds)
        : Promise.resolve({ data: [], error: null })
    ]);

    for (const result of [ir, cr, clr, sr]) {
      if (result.error) throw result.error;
    }

    const map = rows =>
      new Map((rows || []).map(x => [x.id, x.name]));

    const im = map(ir.data);
    const cm = map(cr.data);
    const clm = map(clr.data);
    const sm = map(sr.data);

    state.exams = state.exams.map(x => ({
      ...x,
      institution_name:
        im.get(x.institution_id) || 'Unknown institution',
      course_name:
        cm.get(x.course_id) || 'Unknown course',
      class_name:
        clm.get(x.class_id) || 'No class',
      subject_name:
        sm.get(x.subject_id) || 'Not assigned'
    }));
  }


  // ==========================================
  // STATISTICS
  // ==========================================

  function renderStats() {
    $('totalStat').textContent =
      state.exams.length;

    $('quizStat').textContent =
      state.exams.filter(
        x => norm(x.exam_type) === 'quiz'
      ).length;

    $('midtermStat').textContent =
      state.exams.filter(
        x => norm(x.exam_type) === 'midterm'
      ).length;

    $('finalStat').textContent =
      state.exams.filter(
        x => norm(x.exam_type) === 'final'
      ).length;
  }


  // ==========================================
  // RENDER EXAMS
  // ==========================================

  function renderExams() {
    const q = norm($('examSearch').value);
    const type = norm($('typeFilter').value);

    const rows = state.exams.filter(x =>
      (!type || norm(x.exam_type) === type) &&
      (
        !q ||
        [
          x.title,
          x.subject_name,
          x.course_name,
          x.class_name,
          x.institution_name,
          x.exam_type
        ].some(v => norm(v).includes(q))
      )
    );

    const body = $('examTableBody');

    if (!rows.length) {
      body.innerHTML =
        '<tr><td colspan="7" class="empty">No matching exams found.</td></tr>';
      return;
    }

    body.innerHTML = rows.map(x => `
      <tr>
        <td>
          <strong>${esc(x.title)}</strong>
          <div style="color:#7b8495;margin-top:4px">
            ${esc(x.institution_name)}
          </div>
        </td>

        <td>
          ${esc(x.subject_name)}
          ${x.subject_id ? '' : '<div style="color:#b45309">Legacy record</div>'}
        </td>

        <td>
          ${esc(x.course_name)}
          <div style="color:#7b8495;margin-top:4px">
            ${esc(x.class_name)}
          </div>
        </td>

        <td><span class="tag">${esc(parseType(x.exam_type))}</span></td>
        <td>${esc(x.exam_date || 'Not set')}</td>
        <td>${esc(x.max_score)}</td>

        <td>
          <div class="row-actions">
            <button class="icon-btn"
              data-action="students"
              data-id="${esc(x.id)}"
              title="Load students">
              <i class="fa-solid fa-users"></i>
            </button>

            <button class="icon-btn"
              data-action="edit"
              data-id="${esc(x.id)}"
              title="Edit exam">
              <i class="fa-solid fa-pen"></i>
            </button>

            <button class="icon-btn delete"
              data-action="delete"
              data-id="${esc(x.id)}"
              title="Delete exam">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }


  // ==========================================
  // RESET EXAM FORM
  // ==========================================

  function resetForm() {
    $('examForm').reset();
    $('examId').value = '';
    $('maxScore').value = '100';

    $('formTitle').innerHTML =
      '<i class="fa-solid fa-square-plus"></i> Create Exam';

    $('saveExamBtn').innerHTML =
      '<i class="fa-solid fa-floppy-disk"></i> Save Exam';

    state.editing = false;

    resetDependentSelectors();

    if (isSchoolAdmin()) {
      $('institutionSelect').value =
        ownInstitutionId();
    }
  }


  // ==========================================
  // SAVE EXAM
  // ==========================================

  async function saveExam(event) {
    event.preventDefault();

    if (!state.schemaReady) {
      toast('Database-ka exams.subject_id lama heli karo.', 'error');
      return;
    }

    const institution_id =
      $('institutionSelect').value;

    const course_id =
      $('courseSelect').value;

    const class_id =
      $('classSelect').value;

    const subject_id =
      $('subjectSelect').value;

    const title =
      $('examTitle').value.trim();

    const exam_type =
      $('examType').value;

    const max_score =
      Number($('maxScore').value);

    try {
      checkInstitution(institution_id);

      if (
        !course_id ||
        !class_id ||
        !subject_id ||
        !title
      ) {
        throw new Error(
          'Buuxi institution, course, class, subject iyo exam title.'
        );
      }

      if (!state.courses.some(
        x =>
          x.id === course_id &&
          x.institution_id === institution_id
      )) {
        throw new Error('Course-kan institution-ka kuma jiro.');
      }

      if (!state.subjects.some(
        x =>
          x.id === subject_id &&
          x.institution_id === institution_id &&
          x.course_id === course_id
      )) {
        throw new Error('Maadada la doortay kuma jirto koorsadan.');
      }

      if (!state.classes.some(
        x =>
          x.id === class_id &&
          x.institution_id === institution_id &&
          x.course_id === course_id
      )) {
        throw new Error('Fasalka la doortay kuma jiro koorsadan.');
      }

      if (
        !Number.isFinite(max_score) ||
        max_score <= 0 ||
        max_score > 1000
      ) {
        throw new Error(
          'Maximum Score waa inuu u dhexeeyaa 0 iyo 1000.'
        );
      }

      const payload = {
        institution_id,
        course_id,
        class_id,
        subject_id,
        title,
        exam_type,
        exam_date: $('examDate').value || null,
        max_score,
        duration_minutes:
          $('duration').value
            ? Number($('duration').value)
            : null,
        description:
          $('description').value.trim() || null
      };

      const id = $('examId').value;

      const duplicate = state.exams.find(x =>
        x.id !== id &&
        x.institution_id === institution_id &&
        x.class_id === class_id &&
        x.subject_id === subject_id &&
        norm(x.exam_type) === norm(exam_type) &&
        norm(x.title) === norm(title)
      );

      if (duplicate) {
        throw new Error(
          'Imtixaan isku magac, fasal iyo maado ah horay ayuu u jiraa.'
        );
      }

      if (!id) {
        payload.created_by = state.user.id;
      }

      setBusy(
        $('saveExamBtn'),
        true,
        '<i class="fa-solid fa-spinner fa-spin"></i> Saving…'
      );

      let response;

      if (id) {
        let query = db
          .from('exams')
          .update(payload)
          .eq('id', id);

        if (isSchoolAdmin()) {
          query = query.eq(
            'institution_id',
            ownInstitutionId()
          );
        }

        response = await query.select('id').single();

      } else {
        response = await db
          .from('exams')
          .insert(payload)
          .select('id')
          .single();
      }

      if (response.error) throw response.error;

      const savedExamId = response.data?.id || id;

      toast(
        id
          ? 'Imtixaanka waa la cusboonaysiiyey.'
          : 'Imtixaanka waa la sameeyey.'
      );

      resetForm();

      await loadExams();

      if (savedExamId) {
        await loadStudentsForExam(savedExamId);
      }

    } catch (error) {
      toast(
        `Could not save exam: ${errText(error)}`,
        'error'
      );

    } finally {
      setBusy($('saveExamBtn'), false);
    }
  }


  // ==========================================
  // EDIT EXAM
  // ==========================================

  async function editExam(id) {
    const exam = state.exams.find(x => x.id === id);

    if (!exam) return;

    checkInstitution(exam.institution_id);

    $('examId').value = exam.id;
    $('institutionSelect').value = exam.institution_id;

    await loadCourses(
      exam.institution_id,
      exam.course_id
    );

    await onCourseChange(
      exam.class_id,
      exam.subject_id
    );

    $('examTitle').value = exam.title || '';
    $('examType').value = exam.exam_type || 'quiz';
    $('examDate').value = exam.exam_date || '';
    $('maxScore').value = exam.max_score ?? 100;
    $('duration').value = exam.duration_minutes ?? '';
    $('description').value = exam.description || '';

    $('formTitle').innerHTML =
      '<i class="fa-solid fa-pen"></i> Edit Exam';

    $('saveExamBtn').innerHTML =
      '<i class="fa-solid fa-floppy-disk"></i> Update Exam';

    state.editing = true;

    $('examFormPanel').scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }


  // ==========================================
  // DELETE EXAM
  // ==========================================

  async function deleteExam(id) {
    const exam = state.exams.find(x => x.id === id);

    if (!exam) return;

    checkInstitution(exam.institution_id);

    if (!confirm(
      `Delete "${exam.title}"? Natiijooyinka lama tirtirayo.`
    )) return;

    try {
      const [rr, gr] = await Promise.all([
        db.from('results')
          .select('id', { count: 'exact', head: true })
          .eq('exam_id', id),

        db.from('grades')
          .select('id', { count: 'exact', head: true })
          .eq('exam_id', id)
      ]);

      if (rr.error) throw rr.error;
      if (gr.error) throw gr.error;

      if ((rr.count || 0) > 0 || (gr.count || 0) > 0) {
        toast(
          'Imtixaankan wuxuu leeyahay natiijooyin. Lama tirtirin.',
          'error'
        );
        return;
      }

      let query = db
        .from('exams')
        .delete()
        .eq('id', id);

      if (isSchoolAdmin()) {
        query = query.eq(
          'institution_id',
          ownInstitutionId()
        );
      }

      const { error } = await query;

      if (error) throw error;

      if (state.selectedExam?.id === id) {
        clearStudents();
      }

      toast('Imtixaanka waa la tirtiray.');

      await loadExams();

    } catch (error) {
      toast(
        `Delete failed: ${errText(error)}`,
        'error'
      );
    }
  }


  // ==========================================
  // LOAD STUDENTS FOR EXAM
  // ==========================================

  async function loadStudentsForExam(examId) {
    const exam = state.exams.find(
      x => String(x.id) === String(examId)
    );

    if (!exam) {
      toast('Imtixaanka lama helin.', 'error');
      return;
    }

    checkInstitution(exam.institution_id);

    if (!exam.class_id || !exam.course_id) {
      toast('Imtixaankan class/course kuma xirna.', 'error');
      return;
    }

    state.selectedExam = exam;
    state.students = [];

    $('studentSearch').value = '';

    $('marksExamLabel').textContent =
      `${exam.title}${exam.subject_name ? ` · ${exam.subject_name}` : ''}`;

    $('studentsTableBody').innerHTML =
      '<tr><td colspan="8" class="empty">Loading students…</td></tr>';

    $('studentCount').textContent = 'Loading…';

    $('saveMarksBtn').disabled = true;
    $('publishExamResultsBtn').disabled = true;

    try {
      const exact = await db
        .from('enrollments')
        .select('student_id,status,course_id,class_id,institution_id')
        .eq('institution_id', exam.institution_id)
        .eq('course_id', exam.course_id)
        .eq('class_id', exam.class_id);

      if (exact.error) throw exact.error;

      let enrollmentRows =
        (exact.data || []).filter(
          e => activeStatus(e.status)
        );

      if (!enrollmentRows.length) {
        const fallback = await db
          .from('enrollments')
          .select('student_id,status,course_id,class_id,institution_id')
          .eq('institution_id', exam.institution_id)
          .eq('class_id', exam.class_id);

        if (fallback.error) throw fallback.error;

        enrollmentRows =
          (fallback.data || []).filter(
            e => activeStatus(e.status)
          );
      }

      const enrollmentIds = [
        ...new Set(
          enrollmentRows
            .map(e => String(e.student_id || '').trim())
            .filter(Boolean)
        )
      ];

      if (!enrollmentIds.length) {
        $('studentsTableBody').innerHTML =
          '<tr><td colspan="8" class="empty">Enrollment arday active ah lagama helin fasalkan.</td></tr>';

        $('studentCount').textContent = '0 students';

        toast('Arday active ah lagama helin fasalkan.', 'error');
        return;
      }

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      const uuidIds =
        enrollmentIds.filter(id => uuidPattern.test(id));

      const publicIds =
        enrollmentIds.filter(id => !uuidPattern.test(id));

      const queries = [];

      if (uuidIds.length) {
        queries.push(
          db.from('students')
            .select('id,student_id,full_name,institution_id,status,photo_url,profile_id')
            .in('id', uuidIds)
            .eq('institution_id', exam.institution_id)
        );
      }

      if (publicIds.length) {
        queries.push(
          db.from('students')
            .select('id,student_id,full_name,institution_id,status,photo_url,profile_id')
            .in('student_id', publicIds)
            .eq('institution_id', exam.institution_id)
        );
      }

      const responses = await Promise.all(queries);

      const failed = responses.find(r => r.error);

      if (failed) throw failed.error;

      let studentRows = [
        ...new Map(
          responses
            .flatMap(r => r.data || [])
            .map(s => [s.id, s])
        ).values()
      ];

      studentRows = studentRows.filter(
        s =>
          activeStatus(s.status) &&
          s.institution_id === exam.institution_id
      );

      if (!studentRows.length) {
        $('studentsTableBody').innerHTML =
          '<tr><td colspan="8" class="empty">Ardayda lagama helin institution-kan.</td></tr>';

        $('studentCount').textContent = '0 students';

        toast('Ardayda iyo enrollment-ka lama waafajin.', 'error');
        return;
      }

      const studentIds = studentRows.map(s => s.id);

      const [resultsResponse, gradesResponse] =
        await Promise.all([
          db.from('results')
            .select('id,student_id,exam_id,subject_id,score,max_score,percentage,grade,remarks,is_published,created_at,updated_at')
            .eq('exam_id', exam.id)
            .eq('institution_id', exam.institution_id)
            .in('student_id', studentIds),

          db.from('grades')
            .select('id,student_id,exam_id,score,grade,remarks,created_at,updated_at')
            .eq('exam_id', exam.id)
            .eq('institution_id', exam.institution_id)
            .in('student_id', studentIds)
        ]);

      if (resultsResponse.error) throw resultsResponse.error;
      if (gradesResponse.error) throw gradesResponse.error;

      const latestByStudent = rows => {
        const map = new Map();

        for (const row of (rows || []).sort(
          (a, b) =>
            new Date(a.updated_at || a.created_at || 0) -
            new Date(b.updated_at || b.created_at || 0)
        )) {
          map.set(row.student_id, row);
        }

        return map;
      };

      const resultMap =
        latestByStudent(resultsResponse.data);

      const gradeMap =
        latestByStudent(gradesResponse.data);

      state.students = studentRows
        .sort((a, b) =>
          String(a.full_name || '').localeCompare(
            String(b.full_name || '')
          )
        )
        .map(student => {
          const result = resultMap.get(student.id) || null;
          const gradeRow = gradeMap.get(student.id) || null;

          return {
            ...student,
            result,
            gradeRow,
            score: result?.score ?? gradeRow?.score ?? '',
            remarks: result?.remarks ?? gradeRow?.remarks ?? ''
          };
        });

      renderStudents();

      $('saveMarksBtn').disabled = false;
      $('publishExamResultsBtn').disabled = false;

      $('marksPanel').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });

      toast(
        `${state.students.length} arday ayaa la soo raray.`
      );

    } catch (error) {
      console.error(error);

      $('studentsTableBody').innerHTML =
        `<tr><td colspan="8" class="empty">${esc(errText(error))}</td></tr>`;

      $('studentCount').textContent = 'Load failed';

      toast(
        `Ardayda lama soo rari karin: ${errText(error)}`,
        'error'
      );
    }
  }


  // ==========================================
  // RENDER STUDENTS
  // ==========================================

  function renderStudents() {
    const q = norm($('studentSearch').value);

    const rows = state.students.filter(s =>
      !q ||
      norm(s.full_name).includes(q) ||
      norm(s.student_id).includes(q)
    );

    $('studentCount').textContent =
      `${rows.length} students`;

    if (!rows.length) {
      $('studentsTableBody').innerHTML =
        '<tr><td colspan="8" class="empty">No students found.</td></tr>';
      return;
    }

    const max = Number(
      state.selectedExam?.max_score || 100
    );

    $('studentsTableBody').innerHTML =
      rows.map((s, i) => {
        const score =
          s.score === '' ? '' : Number(s.score);

        const pct =
          score === ''
            ? ''
            : Math.round(score / max * 10000) / 100;

        const grade =
          pct === '' ? '' : gradeFor(pct);

        const initials =
          String(s.full_name || 'S')
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(x => x[0] || '')
            .join('')
            .toUpperCase();

        const photo = s.photo_url
          ? `<img src="${esc(s.photo_url)}"
              alt="Student photo"
              style="width:42px;height:42px;object-fit:cover;border-radius:50%"
              onerror="this.style.display='none'">`
          : `<span>${esc(initials)}</span>`;

        return `
          <tr>
            <td>${i + 1}</td>
            <td>${photo}</td>
            <td>${esc(s.student_id || 'N/A')}</td>
            <td><strong>${esc(s.full_name)}</strong></td>

            <td>
              <input class="score-input"
                type="number"
                min="0"
                max="${esc(max)}"
                step="0.01"
                inputmode="decimal"
                data-score-id="${esc(s.id)}"
                value="${esc(s.score)}">
            </td>

            <td data-pct-id="${esc(s.id)}">
              ${pct === '' ? '—' : `${pct}%`}
            </td>

            <td data-grade-id="${esc(s.id)}">
              ${grade || '—'}
            </td>

            <td>
              <input class="score-input"
                data-remarks-id="${esc(s.id)}"
                value="${esc(s.remarks)}"
                placeholder="Optional">
            </td>
          </tr>
        `;
      }).join('');
  }


  // ==========================================
  // SCORE PREVIEW
  // ==========================================

  function updateScorePreview(input) {
    const id = input.dataset.scoreId;
    const value = input.value;

    const max = Number(
      state.selectedExam?.max_score || 100
    );

    const pct =
      value === ''
        ? ''
        : Math.round(Number(value) / max * 10000) / 100;

    const grade =
      pct === '' ? '' : gradeFor(pct);

    const p = document.querySelector(
      `[data-pct-id="${CSS.escape(id)}"]`
    );

    const g = document.querySelector(
      `[data-grade-id="${CSS.escape(id)}"]`
    );

    if (p) {
      p.textContent =
        pct === '' ? '—' : `${pct}%`;
    }

    if (g) {
      g.textContent = grade || '—';
    }
  }


  // ==========================================
  // SAVE RESULT AND GRADE
  // ==========================================

  async function saveResultRow(exam, student, row) {
    checkInstitution(exam.institution_id);

    const maxScore = Number(exam.max_score);
    const score = Number(row.score);

    if (
      !Number.isFinite(maxScore) ||
      maxScore <= 0
    ) {
      throw new Error('Maximum Score waa inuu ka weyn yahay 0.');
    }

    if (
      !Number.isFinite(score) ||
      score < 0 ||
      score > maxScore
    ) {
      throw new Error(
        `Dhibcuhu waa inay u dhexeeyaan 0 iyo ${maxScore}.`
      );
    }

    if (!exam.subject_id) {
      throw new Error(
        'Imtixaankan subject_id kuma xirna.'
      );
    }

    const percentage =
      Math.round(score / maxScore * 10000) / 100;

    const finalGrade = gradeFor(percentage);

    const resultPayload = {
      institution_id: exam.institution_id,
      student_id: student.id,
      exam_id: exam.id,
      subject_id: exam.subject_id,
      score,
      max_score: maxScore,
      percentage,
      grade: finalGrade,
      remarks: row.remarks || null,
      is_published: student.result?.is_published === true,
      updated_at: new Date().toISOString()
    };

    if (!student.result?.id) {
      resultPayload.created_by = state.user.id;
    }

    const resultResponse = await db
      .from('results')
      .upsert(
        resultPayload,
        { onConflict: 'exam_id,student_id' }
      )
      .select('*')
      .single();

    if (resultResponse.error) {
      throw new Error(
        `Results save failed: ${errText(resultResponse.error)}`
      );
    }

    const result = resultResponse.data;

    const gradePayload = {
      institution_id: exam.institution_id,
      exam_id: exam.id,
      student_id: student.id,
      score,
      grade: finalGrade,
      remarks: row.remarks || null,
      entered_by: state.profile.id,
      updated_at: new Date().toISOString()
    };

    const gradeResponse = await db
      .from('grades')
      .upsert(
        gradePayload,
        { onConflict: 'exam_id,student_id' }
      )
      .select('*')
      .single();

    if (gradeResponse.error) {
      student.result = result;

      throw new Error(
        `Results waa la kaydiyey, laakiin Grades lama waafajin: ${errText(gradeResponse.error)}`
      );
    }

    student.result = result;
    student.gradeRow = gradeResponse.data;
    student.score = result.score;
    student.remarks = result.remarks || '';
  }


  // ==========================================
  // SAVE MARKS
  // ==========================================

  async function saveMarks() {
    const exam = state.selectedExam;

    if (!exam || !state.students.length) {
      toast('Marka hore dooro imtixaan oo soo rar ardayda.', 'error');
      return;
    }

    checkInstitution(exam.institution_id);

    const max = Number(exam.max_score);

    const rows = state.students.map(student => {
      const scoreInput = document.querySelector(
        `[data-score-id="${CSS.escape(student.id)}"]`
      );

      const remarksInput = document.querySelector(
        `[data-remarks-id="${CSS.escape(student.id)}"]`
      );

      const raw = scoreInput?.value ?? '';

      return {
        student,
        score: raw.trim() === '' ? null : Number(raw),
        remarks: remarksInput?.value?.trim() || null
      };
    });

    const invalid = rows.find(r =>
      r.score !== null &&
      (
        !Number.isFinite(r.score) ||
        r.score < 0 ||
        r.score > max
      )
    );

    if (invalid) {
      toast(
        `Dhibcaha ${invalid.student.full_name} waa khaldan yihiin.`,
        'error'
      );
      return;
    }

    const entered = rows.filter(
      r => r.score !== null
    );

    if (!entered.length) {
      toast('Ma jiro dhibic la geliyey.', 'info');
      return;
    }

    setBusy(
      $('saveMarksBtn'),
      true,
      '<i class="fa-solid fa-spinner fa-spin"></i> Saving marks…'
    );

    let saved = 0;

    try {
      for (const row of entered) {
        await saveResultRow(
          exam,
          row.student,
          row
        );

        saved++;
      }

      toast(
        `Dhibcaha ${saved} arday waa la kaydiyey.`
      );

      renderStudents();

    } catch (error) {
      toast(
        `Kaydintu waxay gaartay ${saved}/${entered.length}: ${errText(error)}`,
        'error'
      );

      renderStudents();

    } finally {
      setBusy($('saveMarksBtn'), false);
    }
  }


  // ==========================================
  // PUBLISH EXAM RESULTS
  // ==========================================

  async function publishSelectedExamResults() {
    const exam = state.selectedExam;

    if (!exam || !state.students.length) {
      toast('Marka hore dooro imtixaan oo soo rar ardayda.', 'error');
      return;
    }

    checkInstitution(exam.institution_id);

    const ids = state.students.map(s => s.id);

    if (!confirm(
      `Ma daabacaysaa natiijooyinka "${exam.title}"?`
    )) return;

    setBusy(
      $('publishExamResultsBtn'),
      true,
      'Publishing…'
    );

    try {
      const { data, error } = await db
        .from('results')
        .update({ is_published: true })
        .eq('exam_id', exam.id)
        .eq('institution_id', exam.institution_id)
        .in('student_id', ids)
        .select('id');

      if (error) throw error;

      const count = (data || []).length;

      if (!count) {
        toast('Natiijooyin kaydsan lama helin.', 'info');
        return;
      }

      toast(`${count} natiijo ayaa la daabacay.`);

      await loadStudentsForExam(exam.id);

    } catch (error) {
      toast(
        `Publish failed: ${errText(error)}`,
        'error'
      );

    } finally {
      setBusy($('publishExamResultsBtn'), false);
    }
  }


  // ==========================================
  // STUDENT GRADING SELECTORS
  // ==========================================

  function resetStudentGradingSelectors(level = 'institution') {
    if (level === 'institution') {
      $('studentCourseSelect').innerHTML =
        '<option value="">Select institution first</option>';

      $('studentCourseSelect').disabled = true;

      $('studentClassSelect').innerHTML =
        '<option value="">Select course first</option>';

      $('studentClassSelect').disabled = true;

      $('studentSubjectFilter').innerHTML =
        '<option value="">All subjects</option>';

      $('studentSubjectFilter').disabled = true;

      $('studentSelect').innerHTML =
        '<option value="">Select class first</option>';

      $('studentSelect').disabled = true;
    }

    if (level === 'course') {
      $('studentClassSelect').innerHTML =
        '<option value="">Select course first</option>';

      $('studentClassSelect').disabled = true;

      $('studentSubjectFilter').innerHTML =
        '<option value="">All subjects</option>';

      $('studentSubjectFilter').disabled = true;

      $('studentSelect').innerHTML =
        '<option value="">Select class first</option>';

      $('studentSelect').disabled = true;
    }

    if (level === 'class') {
      $('studentSubjectFilter').innerHTML =
        '<option value="">All subjects</option>';

      $('studentSubjectFilter').disabled = true;

      $('studentSelect').innerHTML =
        '<option value="">Select class first</option>';

      $('studentSelect').disabled = true;
    }

    state.studentGrade = {
      student: null,
      rows: []
    };

    $('saveStudentSubjectsBtn').disabled = true;
    $('publishClassResultsBtn').disabled = true;

    $('studentSubjectsBody').innerHTML =
      '<tr><td colspan="9" class="empty">Dooro Institution, Course, Class iyo Student.</td></tr>';
  }


  async function loadStudentGradeCourses() {
    resetStudentGradingSelectors('institution');

    const institutionId =
      $('studentInstitutionSelect').value;

    if (!institutionId) return;

    checkInstitution(institutionId);

    const { data, error } = await db
      .from('courses')
      .select('id,institution_id,name,code,is_active')
      .eq('institution_id', institutionId)
      .order('name');

    if (error) throw error;

    const rows = (data || []).filter(
      x => x.is_active !== false
    );

    selectOptions(
      $('studentCourseSelect'),
      rows,
      x => x.code
        ? `${x.name} (${x.code})`
        : x.name,
      'Select course'
    );

    $('studentCourseSelect').disabled = false;
  }


  async function loadStudentGradeClasses() {
    resetStudentGradingSelectors('course');

    const institutionId =
      $('studentInstitutionSelect').value;

    const courseId =
      $('studentCourseSelect').value;

    if (!institutionId || !courseId) return;

    checkInstitution(institutionId);

    const { data, error } = await db
      .from('classes')
      .select('id,institution_id,course_id,name,code,is_active,status')
      .eq('institution_id', institutionId)
      .eq('course_id', courseId)
      .order('name');

    if (error) throw error;

    const rows = (data || []).filter(
      x =>
        x.is_active !== false &&
        norm(x.status) !== 'inactive'
    );

    selectOptions(
      $('studentClassSelect'),
      rows,
      x => x.code
        ? `${x.name} (${x.code})`
        : x.name,
      'Select class'
    );

    $('studentClassSelect').disabled = false;
  }


  async function loadStudentGradeStudents() {
    resetStudentGradingSelectors('class');

    const institutionId =
      $('studentInstitutionSelect').value;

    const courseId =
      $('studentCourseSelect').value;

    const classId =
      $('studentClassSelect').value;

    if (!institutionId || !courseId || !classId) return;

    checkInstitution(institutionId);

    const classExams = state.exams.filter(
      e =>
        e.institution_id === institutionId &&
        e.course_id === courseId &&
        e.class_id === classId &&
        e.subject_id
    );

    const subjectMap = new Map(
      classExams.map(e => [
        e.subject_id,
        e.subject_name || 'Subject'
      ])
    );

    $('studentSubjectFilter').innerHTML =
      '<option value="">All subjects</option>' +
      [...subjectMap.entries()]
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id, name]) =>
          `<option value="${esc(id)}">${esc(name)}</option>`
        ).join('');

    $('studentSubjectFilter').disabled =
      subjectMap.size === 0;

    const { data: enrollments, error: eError } =
      await db
        .from('enrollments')
        .select('student_id,status')
        .eq('institution_id', institutionId)
        .eq('course_id', courseId)
        .eq('class_id', classId);

    if (eError) throw eError;

    const ids = [
      ...new Set(
        (enrollments || [])
          .filter(e => activeStatus(e.status))
          .map(e => e.student_id)
          .filter(Boolean)
      )
    ];

    if (!ids.length) {
      selectOptions(
        $('studentSelect'),
        [],
        x => x.full_name,
        'No enrolled students'
      );

      $('studentSelect').disabled = true;

      toast('Arday active ah lagama helin.', 'error');
      return;
    }

    const { data, error } = await db
      .from('students')
      .select('id,student_id,full_name,institution_id,status')
      .eq('institution_id', institutionId)
      .in('id', ids)
      .order('full_name');

    if (error) throw error;

    const students = (data || []).filter(
      s => activeStatus(s.status)
    );

    selectOptions(
      $('studentSelect'),
      students,
      x => `${x.full_name} (${x.student_id || 'No ID'})`,
      'Select student'
    );

    $('studentSelect').disabled = false;
  }


  // ==========================================
  // LOAD STUDENT SUBJECT RESULTS
  // ==========================================

  async function loadStudentSubjects() {
    const institutionId =
      $('studentInstitutionSelect').value;

    const courseId =
      $('studentCourseSelect').value;

    const classId =
      $('studentClassSelect').value;

    const studentId =
      $('studentSelect').value;

    if (
      !institutionId ||
      !courseId ||
      !classId ||
      !studentId
    ) {
      toast('Dooro Institution, Course, Class iyo Student.', 'error');
      return;
    }

    checkInstitution(institutionId);

    $('studentSubjectsBody').innerHTML =
      '<tr><td colspan="9" class="empty">Loading subjects and exams…</td></tr>';

    $('saveStudentSubjectsBtn').disabled = true;

    try {
      const studentResponse = await db
        .from('students')
        .select('id,student_id,full_name,institution_id,status')
        .eq('id', studentId)
        .eq('institution_id', institutionId)
        .single();

      if (studentResponse.error) {
        throw studentResponse.error;
      }

      const student = studentResponse.data;

      const selectedSubjectId =
        $('studentSubjectFilter').value;

      const exams = state.exams.filter(
        e =>
          e.institution_id === institutionId &&
          e.course_id === courseId &&
          e.class_id === classId &&
          e.subject_id &&
          (!selectedSubjectId ||
            e.subject_id === selectedSubjectId)
      );

      if (!exams.length) {
        state.studentGrade = {
          student,
          rows: []
        };

        renderStudentSubjects();

        toast('Ardaygan imtixaan maado ku xiran lagama helin.', 'info');
        return;
      }

      const examIds = exams.map(e => e.id);

      const [rr, gr] = await Promise.all([
        db.from('results')
          .select('*')
          .eq('institution_id', institutionId)
          .eq('student_id', student.id)
          .in('exam_id', examIds),

        db.from('grades')
          .select('*')
          .eq('institution_id', institutionId)
          .eq('student_id', student.id)
          .in('exam_id', examIds)
      ]);

      if (rr.error) throw rr.error;
      if (gr.error) throw gr.error;

      const latest = rows => {
        const map = new Map();

        for (const row of (rows || []).sort(
          (a, b) =>
            new Date(a.updated_at || a.created_at || 0) -
            new Date(b.updated_at || b.created_at || 0)
        )) {
          map.set(row.exam_id, row);
        }

        return map;
      };

      const resultMap = latest(rr.data);
      const gradeMap = latest(gr.data);

      state.studentGrade = {
        student,
        rows: exams.map(exam => {
          const result = resultMap.get(exam.id) || null;
          const gradeRow = gradeMap.get(exam.id) || null;

          return {
            exam,
            result,
            gradeRow,
            score: result?.score ?? gradeRow?.score ?? '',
            remarks: result?.remarks ?? gradeRow?.remarks ?? ''
          };
        })
      };

      renderStudentSubjects();

      $('saveStudentSubjectsBtn').disabled = false;
      $('publishClassResultsBtn').disabled = false;

    } catch (error) {
      $('studentSubjectsBody').innerHTML =
        `<tr><td colspan="9" class="empty">${esc(errText(error))}</td></tr>`;

      toast(
        `Student subjects could not be loaded: ${errText(error)}`,
        'error'
      );
    }
  }


  function renderStudentSubjects() {
    const { student, rows } = state.studentGrade;

    if (!student || !rows.length) {
      $('studentSubjectsBody').innerHTML =
        '<tr><td colspan="9" class="empty">Ardaygan imtixaan maado ku xiran lagama helin.</td></tr>';
      return;
    }

    $('studentSubjectsBody').innerHTML =
      rows.map((row, i) => {
        const exam = row.exam;
        const max = Number(exam.max_score || 100);

        const score =
          row.score == null ? '' : row.score;

        const pct =
          score === ''
            ? ''
            : Math.round(Number(score) / max * 10000) / 100;

        const grade =
          pct === '' ? '' : gradeFor(pct);

        const status = row.result?.is_published
          ? '<span class="tag">Published</span>'
          : '<span class="tag">Private / Draft</span>';

        return `
          <tr>
            <td>${i + 1}</td>

            <td>
              <strong>${esc(exam.subject_name || 'Subject')}</strong>
              <div>${esc(exam.title)}</div>
            </td>

            <td>${esc(parseType(exam.exam_type))}</td>
            <td>${esc(max)}</td>

            <td>
              <input class="score-input"
                type="number"
                min="0"
                max="${esc(max)}"
                step="0.01"
                data-student-exam-score="${esc(exam.id)}"
                value="${esc(score)}">
            </td>

            <td data-student-exam-pct="${esc(exam.id)}">
              ${pct === '' ? '—' : `${pct}%`}
            </td>

            <td data-student-exam-grade="${esc(exam.id)}">
              ${grade || '—'}
            </td>

            <td>
              <input class="score-input"
                data-student-exam-remarks="${esc(exam.id)}"
                value="${esc(row.remarks || '')}"
                placeholder="Optional remarks">
            </td>

            <td>${status}</td>
          </tr>
        `;
      }).join('');
  }


  // ==========================================
  // STUDENT SCORE PREVIEW
  // ==========================================

  function updateStudentSubjectPreview(input) {
    const examId = input.dataset.studentExamScore;

    const row = state.studentGrade.rows.find(
      x => x.exam.id === examId
    );

    if (!row) return;

    const raw = input.value;
    const max = Number(row.exam.max_score || 100);

    const pct =
      raw.trim() === ''
        ? ''
        : Math.round(Number(raw) / max * 10000) / 100;

    const grade =
      pct === '' ? '' : gradeFor(pct);

    const p = document.querySelector(
      `[data-student-exam-pct="${CSS.escape(examId)}"]`
    );

    const g = document.querySelector(
      `[data-student-exam-grade="${CSS.escape(examId)}"]`
    );

    if (p) {
      p.textContent =
        pct === '' ? '—' : `${pct}%`;
    }

    if (g) {
      g.textContent = grade || '—';
    }
  }


  // ==========================================
  // SAVE STUDENT SUBJECT MARKS
  // ==========================================

  async function saveStudentSubjectMarks() {
    const { student, rows } = state.studentGrade;

    if (!student || !rows.length) {
      toast('Marka hore dooro arday.', 'error');
      return;
    }

    const values = rows.map(row => {
      const input = document.querySelector(
        `[data-student-exam-score="${CSS.escape(row.exam.id)}"]`
      );

      const remarks = document.querySelector(
        `[data-student-exam-remarks="${CSS.escape(row.exam.id)}"]`
      );

      const raw = input?.value ?? '';

      return {
        ...row,
        score: raw.trim() === '' ? null : Number(raw),
        newRemarks: remarks?.value?.trim() || null
      };
    });

    const invalid = values.find(
      r =>
        r.score !== null &&
        (
          !Number.isFinite(r.score) ||
          r.score < 0 ||
          r.score > Number(r.exam.max_score || 100)
        )
    );

    if (invalid) {
      toast(
        `${invalid.exam.subject_name}: dhibcaha waa khaldan yihiin.`,
        'error'
      );
      return;
    }

    const entered = values.filter(
      r => r.score !== null
    );

    if (!entered.length) {
      toast('Ma jiro dhibic la geliyey.', 'info');
      return;
    }

    setBusy(
      $('saveStudentSubjectsBtn'),
      true,
      'Saving…'
    );

    let saved = 0;

    try {
      for (const row of entered) {
        const studentRecord = {
          ...student,
          result: row.result,
          gradeRow: row.gradeRow
        };

        await saveResultRow(
          row.exam,
          studentRecord,
          {
            score: row.score,
            remarks: row.newRemarks
          }
        );

        row.result = studentRecord.result;
        row.gradeRow = studentRecord.gradeRow;
        row.score = row.result.score;
        row.remarks = row.result.remarks || '';

        saved++;
      }

      toast(`${saved} natiijo ayaa la kaydiyey.`);
      renderStudentSubjects();

    } catch (error) {
      toast(
        `Kaydintu waxay gaartay ${saved}/${entered.length}: ${errText(error)}`,
        'error'
      );

      renderStudentSubjects();

    } finally {
      setBusy($('saveStudentSubjectsBtn'), false);
    }
  }


  // ==========================================
  // PUBLISH CLASS RESULTS
  // ==========================================

  async function publishAllClassResults() {
    const institutionId =
      $('studentInstitutionSelect').value;

    const courseId =
      $('studentCourseSelect').value;

    const classId =
      $('studentClassSelect').value;

    if (!institutionId || !courseId || !classId) {
      toast('Dooro Institution, Course iyo Class.', 'error');
      return;
    }

    checkInstitution(institutionId);

    const exams = state.exams.filter(
      e =>
        e.institution_id === institutionId &&
        e.course_id === courseId &&
        e.class_id === classId &&
        e.subject_id
    );

    if (!exams.length) {
      toast('Fasalkan imtixaan lagama helin.', 'error');
      return;
    }

    if (!confirm(
      'Ma daabacaysaa dhammaan natiijooyinka kaydsan ee fasalkan?'
    )) return;

    setBusy(
      $('publishClassResultsBtn'),
      true,
      'Publishing…'
    );

    try {
      const { data: enrollments, error: eError } =
        await db
          .from('enrollments')
          .select('student_id,status')
          .eq('institution_id', institutionId)
          .eq('course_id', courseId)
          .eq('class_id', classId);

      if (eError) throw eError;

      const studentIds = [
        ...new Set(
          (enrollments || [])
            .filter(e => activeStatus(e.status))
            .map(e => e.student_id)
            .filter(Boolean)
        )
      ];

      if (!studentIds.length) {
        toast('Arday active ah lama helin.', 'error');
        return;
      }

      const examIds = exams.map(e => e.id);

      const { data, error } = await db
        .from('results')
        .update({ is_published: true })
        .eq('institution_id', institutionId)
        .in('exam_id', examIds)
        .in('student_id', studentIds)
        .select('id');

      if (error) throw error;

      const count = (data || []).length;

      if (!count) {
        toast('Natiijooyin kaydsan lama helin.', 'info');
        return;
      }

      toast(`${count} natiijo ayaa la daabacay.`);

      if (state.studentGrade.student) {
        await loadStudentSubjects();
      }

      if (
        state.selectedExam &&
        state.selectedExam.institution_id === institutionId &&
        state.selectedExam.course_id === courseId &&
        state.selectedExam.class_id === classId
      ) {
        await loadStudentsForExam(state.selectedExam.id);
      }

    } catch (error) {
      toast(
        `Publish failed: ${errText(error)}`,
        'error'
      );

    } finally {
      setBusy($('publishClassResultsBtn'), false);
    }
  }


  // ==========================================
  // CLEAR STUDENTS
  // ==========================================

  function clearStudents() {
    state.selectedExam = null;
    state.students = [];

    $('marksExamLabel').textContent =
      'Select an exam below';

    $('studentCount').textContent = '0 students';

    $('studentsTableBody').innerHTML =
      '<tr><td colspan="8" class="empty">Select an exam to load students.</td></tr>';

    $('saveMarksBtn').disabled = true;
    $('publishExamResultsBtn').disabled = true;
  }


  // ==========================================
  // TABLE ACTIONS
  // ==========================================

  async function handleTableClick(event) {
    const button = event.target.closest(
      'button[data-action]'
    );

    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    try {
      if (action === 'students') {
        await loadStudentsForExam(id);
      }

      if (action === 'edit') {
        await editExam(id);
      }

      if (action === 'delete') {
        await deleteExam(id);
      }

    } catch (error) {
      console.error('[GAAWOW Exams action]', error);

      toast(
        `${action} failed: ${errText(error)}`,
        'error'
      );
    }
  }


  // ==========================================
  // RESET WHEN INSTITUTION CHANGES
  // ==========================================

  function resetFormIfNeeded() {
    if ($('examId').value) {
      $('examId').value = '';

      $('formTitle').innerHTML =
        '<i class="fa-solid fa-square-plus"></i> Create Exam';

      $('saveExamBtn').innerHTML =
        '<i class="fa-solid fa-floppy-disk"></i> Save Exam';

      state.editing = false;
    }
  }


  // ==========================================
  // EVENTS
  // ==========================================

  function bindEvents() {
    $('institutionSelect').addEventListener(
      'change',
      async () => {
        try {
          if (isSchoolAdmin()) {
            $('institutionSelect').value =
              ownInstitutionId();
          }

          resetFormIfNeeded();

          await loadCourses(
            $('institutionSelect').value
          );

        } catch (error) {
          toast(errText(error), 'error');
        }
      }
    );

    $('courseSelect').addEventListener(
      'change',
      async () => {
        try {
          await onCourseChange();
        } catch (error) {
          toast(errText(error), 'error');
        }
      }
    );

    $('subjectSelect').addEventListener(
      'change',
      async () => {
        const subject = state.subjects.find(
          x => x.id === $('subjectSelect').value
        );

        if (subject && !$('examId').value) {
          $('examTitle').value =
            `${subject.name} - ${$('examType').selectedOptions[0]?.text || 'Exam'}`;

          if (subject.max_score) {
            $('maxScore').value = subject.max_score;
          }
        }

        if (
          subject &&
          $('institutionSelect').value &&
          $('courseSelect').value &&
          $('classSelect').value
        ) {
          const existing = state.exams.find(
            e =>
              e.institution_id === $('institutionSelect').value &&
              e.course_id === $('courseSelect').value &&
              e.class_id === $('classSelect').value &&
              e.subject_id === subject.id
          );

          if (existing) {
            await loadStudentsForExam(existing.id);
          }
        }
      }
    );

    $('examType').addEventListener(
      'change',
      () => {
        const subject = state.subjects.find(
          x => x.id === $('subjectSelect').value
        );

        if (subject && !$('examId').value) {
          $('examTitle').value =
            `${subject.name} - ${$('examType').selectedOptions[0]?.text || 'Exam'}`;
        }
      }
    );

    $('examForm').addEventListener(
      'submit',
      saveExam
    );

    $('resetFormBtn').addEventListener(
      'click',
      resetForm
    );

    $('newExamBtn').addEventListener(
      'click',
      () => {
        resetForm();

        $('examFormPanel').scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    );

    $('examSearch').addEventListener(
      'input',
      renderExams
    );

    $('typeFilter').addEventListener(
      'change',
      renderExams
    );

    $('examTableBody').addEventListener(
      'click',
      handleTableClick
    );

    $('studentSearch').addEventListener(
      'input',
      renderStudents
    );

    $('studentsTableBody').addEventListener(
      'input',
      event => {
        if (event.target.matches('[data-score-id]')) {
          updateScorePreview(event.target);
        }
      }
    );

    $('saveMarksBtn').addEventListener(
      'click',
      saveMarks
    );

    $('publishExamResultsBtn').addEventListener(
      'click',
      publishSelectedExamResults
    );

    $('studentInstitutionSelect').addEventListener(
      'change',
      async () => {
        try {
          if (isSchoolAdmin()) {
            $('studentInstitutionSelect').value =
              ownInstitutionId();
          }

          await loadStudentGradeCourses();

        } catch (error) {
          toast(errText(error), 'error');
        }
      }
    );

    $('studentCourseSelect').addEventListener(
      'change',
      async () => {
        try {
          await loadStudentGradeClasses();
        } catch (error) {
          toast(errText(error), 'error');
        }
      }
    );

    $('studentClassSelect').addEventListener(
      'change',
      async () => {
        try {
          await loadStudentGradeStudents();
        } catch (error) {
          toast(errText(error), 'error');
        }
      }
    );

    $('studentSubjectFilter').addEventListener(
      'change',
      async () => {
        if ($('studentSelect').value) {
          await loadStudentSubjects();
        }
      }
    );

    $('studentSelect').addEventListener(
      'change',
      async () => {
        if ($('studentSelect').value) {
          await loadStudentSubjects();
        } else {
          state.studentGrade = {
            student: null,
            rows: []
          };

          $('studentSubjectsBody').innerHTML =
            '<tr><td colspan="9" class="empty">Dooro arday.</td></tr>';

          $('saveStudentSubjectsBtn').disabled = true;
          $('publishClassResultsBtn').disabled = true;
        }
      }
    );

    $('loadStudentSubjectsBtn').addEventListener(
      'click',
      loadStudentSubjects
    );

    $('saveStudentSubjectsBtn').addEventListener(
      'click',
      saveStudentSubjectMarks
    );

    $('publishClassResultsBtn').addEventListener(
      'click',
      publishAllClassResults
    );

    $('studentSubjectsBody').addEventListener(
      'input',
      event => {
        if (event.target.matches('[data-student-exam-score]')) {
          updateStudentSubjectPreview(event.target);
        }
      }
    );

    $('logoutBtn').addEventListener(
      'click',
      async () => {
        try {
          await db.auth.signOut();
        } finally {
          location.href = 'index.html';
        }
      }
    );
  }


  // ==========================================
  // INITIALIZATION
  // ==========================================

  async function init() {
    bindEvents();

    try {
      const allowed = await checkSession();

      if (!allowed) return;

      await loadInstitutions();

      // Load courses automatically for School Admin.
      if (isSchoolAdmin()) {
        $('institutionSelect').value =
          ownInstitutionId();

        $('studentInstitutionSelect').value =
          ownInstitutionId();

        await loadCourses(ownInstitutionId());
        await loadStudentGradeCourses();
      }

      await loadExams();

      state.initialized = true;

    } catch (error) {
      console.error('[GAAWOW Exams]', error);

      toast(
        `Initialization failed: ${errText(error)}`,
        'error'
      );
    }
  }

  document.addEventListener(
    'DOMContentLoaded',
    init
  );

})();
