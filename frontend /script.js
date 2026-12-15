// script.js - talks to the backend API (/api/...) and renders the page.
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let selectedId = null;

function showMessage(text, ok = false) {
  const el = $('#msg');
  el.textContent = text || '';
  el.className = ok ? 'ok' : '';
}

async function api(url, options = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
const send = (url, method, body) => api(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
const formData = (form) => Object.fromEntries(new FormData(form));

// ---------- Stats ----------
async function loadStats() {
  const s = await api('/api/stats');
  $('#stats').textContent = `${s.students} students · ${s.courses} courses · ${s.enrollments} enrollments`;
}

// ---------- Students ----------
async function loadStudents() {
  const list = await api('/api/students?q=' + encodeURIComponent($('#search').value));
  $('#student-rows').innerHTML = list.length
    ? list.map((s) => `<tr>
        <td>${esc(s.student_no)}</td>
        <td><a href="#" data-view="${s.id}">${esc(s.last_name)}, ${esc(s.first_name)}</a></td>
        <td>${esc(s.program)}</td><td>${s.year_level}</td>
        <td><button class="danger" data-delete-student="${s.id}">Delete</button></td></tr>`).join('')
    : '<tr><td colspan="5">No students found.</td></tr>';
}

async function showStudent(id) {
  selectedId = id;
  const [s, courses] = await Promise.all([api('/api/students/' + id), api('/api/courses')]);
  const box = $('#detail');
  box.hidden = false;
  box.innerHTML = `
    <h2>${esc(s.first_name)} ${esc(s.last_name)}</h2>
    <p class="summary">${esc(s.email)} · ${esc(s.program)} · Year ${s.year_level}<br>
      Weighted average: <strong>${s.gpa.average ?? 'n/a'}</strong> (${s.gpa.graded_units || 0} graded units)</p>
    <div class="table-wrap"><table>
      <thead><tr><th>Course</th><th>Term</th><th>Grade</th><th></th></tr></thead>
      <tbody>${s.enrollments.length ? s.enrollments.map((e) => `<tr>
        <td>${esc(e.code)} ${esc(e.title)}</td><td>${esc(e.term)}</td>
        <td><input class="grade-input" type="number" min="0" max="100" step="0.01" value="${e.grade ?? ''}" data-grade="${e.id}" aria-label="Grade for ${esc(e.code)}"></td>
        <td><button class="danger" data-drop="${e.id}">Drop</button></td></tr>`).join('') : '<tr><td colspan="4">Not enrolled in any course.</td></tr>'}</tbody>
    </table></div>
    <form id="enroll-form">
      <select name="course_id" aria-label="Course" required>${courses.map((c) => `<option value="${c.id}">${esc(c.code)} ${esc(c.title)}</option>`).join('')}</select>
      <input name="term" placeholder="Term e.g. 2026-1" aria-label="Term" required>
      <button type="submit">Enroll</button>
    </form>`;
}

$('#student-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await send('/api/students', 'POST', formData(e.target));
    e.target.reset(); showMessage('Student added.', true);
    await Promise.all([loadStudents(), loadStats()]);
  } catch (err) { showMessage(err.message); }
});

$('#search').addEventListener('input', () => loadStudents().catch((e) => showMessage(e.message)));

$('#student-rows').addEventListener('click', async (e) => {
  const t = e.target;
  try {
    if (t.dataset.view) { e.preventDefault(); showMessage(); await showStudent(t.dataset.view); }
    if (t.dataset.deleteStudent && confirm('Delete this student and their enrollments?')) {
      await send('/api/students/' + t.dataset.deleteStudent, 'DELETE');
      if (selectedId === t.dataset.deleteStudent) $('#detail').hidden = true;
      await Promise.all([loadStudents(), loadStats()]);
    }
  } catch (err) { showMessage(err.message); }
});

// Enroll, grade and drop (event delegation on the detail card)
$('#detail').addEventListener('submit', async (e) => {
  if (e.target.id !== 'enroll-form') return;
  e.preventDefault();
  try {
    await send('/api/enrollments', 'POST', { ...formData(e.target), student_id: selectedId });
    showMessage('Enrolled.', true);
    await Promise.all([showStudent(selectedId), loadStats()]);
  } catch (err) { showMessage(err.message); }
});
$('#detail').addEventListener('change', async (e) => {
  if (!e.target.dataset.grade) return;
  try {
    const v = e.target.value;
    await send(`/api/enrollments/${e.target.dataset.grade}/grade`, 'PATCH', { grade: v === '' ? null : Number(v) });
    showMessage('Grade saved.', true); await showStudent(selectedId);
  } catch (err) { showMessage(err.message); }
});
$('#detail').addEventListener('click', async (e) => {
  if (!e.target.dataset.drop) return;
  try {
    await send('/api/enrollments/' + e.target.dataset.drop, 'DELETE');
    await Promise.all([showStudent(selectedId), loadStats()]);
  } catch (err) { showMessage(err.message); }
});

// ---------- Courses ----------
async function loadCourses() {
  const list = await api('/api/courses');
  $('#course-rows').innerHTML = list.length
    ? list.map((c) => `<tr><td>${esc(c.code)}</td><td>${esc(c.title)}</td><td>${c.units}</td>
        <td><button class="danger" data-delete-course="${c.id}">Delete</button></td></tr>`).join('')
    : '<tr><td colspan="4">No courses yet.</td></tr>';
}
$('#course-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await send('/api/courses', 'POST', formData(e.target));
    e.target.reset(); showMessage('Course added.', true);
    await Promise.all([loadCourses(), loadStats()]);
    if (selectedId) await showStudent(selectedId);
  } catch (err) { showMessage(err.message); }
});
$('#course-rows').addEventListener('click', async (e) => {
  const id = e.target.dataset.deleteCourse;
  if (!id || !confirm('Delete this course and its enrollments?')) return;
  try {
    await send('/api/courses/' + id, 'DELETE');
    await Promise.all([loadCourses(), loadStats(), loadStudents()]);
    if (selectedId) await showStudent(selectedId);
  } catch (err) { showMessage(err.message); }
});

// ---------- Start ----------
Promise.all([loadStats(), loadStudents(), loadCourses()]).catch((e) => showMessage(e.message));
