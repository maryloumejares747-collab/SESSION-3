// server.js - Express REST API for the Student Information System.
const express = require('express');
const path = require('path');
const { students, courses, enrollments, stats, seed } = require('./db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- helpers ----------
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const idOf = (req) => Number.parseInt(req.params.id, 10);

function parseStudent(b) {
  const s = { student_no: str(b.student_no), first_name: str(b.first_name), last_name: str(b.last_name),
    email: str(b.email), program: str(b.program), year_level: Number(b.year_level) };
  if (!s.student_no || !s.first_name || !s.last_name || !s.program) return { error: 'student_no, first_name, last_name and program are required.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email)) return { error: 'A valid email is required.' };
  if (!Number.isInteger(s.year_level) || s.year_level < 1 || s.year_level > 6) return { error: 'year_level must be an integer from 1 to 6.' };
  return { value: s };
}
function parseCourse(b) {
  const c = { code: str(b.code).toUpperCase(), title: str(b.title), units: Number(b.units) };
  if (!c.code || !c.title) return { error: 'code and title are required.' };
  if (!Number.isInteger(c.units) || c.units < 1 || c.units > 6) return { error: 'units must be an integer from 1 to 6.' };
  return { value: c };
}
// Turns SQLite constraint errors into friendly API errors.
function handle(res, fn) {
  try { return fn(); } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') return bad(res, 'That record already exists (duplicate value).', 409);
    if (e.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') return bad(res, 'Referenced student or course does not exist.', 400);
    if (String(e.code).startsWith('SQLITE_CONSTRAINT')) return bad(res, 'Value violates a database rule.', 400);
    console.error(e); return bad(res, 'Server error.', 500);
  }
}

// ---------- routes ----------
app.get('/api/stats', (req, res) => res.json(stats()));

// Students
app.get('/api/students', (req, res) => res.json(students.all(str(req.query.q))));
app.get('/api/students/:id', (req, res) => {
  const s = students.get(idOf(req)); if (!s) return bad(res, 'Student not found.', 404);
  res.json({ ...s, enrollments: enrollments.forStudent(s.id), gpa: enrollments.gpa(s.id) });
});
app.post('/api/students', (req, res) => {
  const p = parseStudent(req.body || {}); if (p.error) return bad(res, p.error);
  handle(res, () => res.status(201).json(students.create(p.value)));
});
app.put('/api/students/:id', (req, res) => {
  const p = parseStudent(req.body || {}); if (p.error) return bad(res, p.error);
  handle(res, () => { const s = students.update(idOf(req), p.value); s ? res.json(s) : bad(res, 'Student not found.', 404); });
});
app.delete('/api/students/:id', (req, res) => students.remove(idOf(req)) ? res.status(204).end() : bad(res, 'Student not found.', 404));

// Courses
app.get('/api/courses', (req, res) => res.json(courses.all()));
app.post('/api/courses', (req, res) => {
  const p = parseCourse(req.body || {}); if (p.error) return bad(res, p.error);
  handle(res, () => res.status(201).json(courses.create(p.value)));
});
app.put('/api/courses/:id', (req, res) => {
  const p = parseCourse(req.body || {}); if (p.error) return bad(res, p.error);
  handle(res, () => { const c = courses.update(idOf(req), p.value); c ? res.json(c) : bad(res, 'Course not found.', 404); });
});
app.delete('/api/courses/:id', (req, res) => courses.remove(idOf(req)) ? res.status(204).end() : bad(res, 'Course not found.', 404));

// Enrollments and grades
app.post('/api/enrollments', (req, res) => {
  const b = req.body || {}; const e = { student_id: Number(b.student_id), course_id: Number(b.course_id), term: str(b.term) };
  if (!Number.isInteger(e.student_id) || !Number.isInteger(e.course_id) || !e.term) return bad(res, 'student_id, course_id and term are required.');
  handle(res, () => res.status(201).json(enrollments.create(e)));
});
app.patch('/api/enrollments/:id/grade', (req, res) => {
  const g = req.body && req.body.grade === null ? null : Number(req.body && req.body.grade);
  if (g !== null && (!Number.isFinite(g) || g < 0 || g > 100)) return bad(res, 'grade must be a number from 0 to 100, or null.');
  const e = enrollments.setGrade(idOf(req), g); e ? res.json(e) : bad(res, 'Enrollment not found.', 404);
});
app.delete('/api/enrollments/:id', (req, res) => enrollments.remove(idOf(req)) ? res.status(204).end() : bad(res, 'Enrollment not found.', 404));

app.use('/api', (req, res) => bad(res, 'Not found.', 404));

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  if (process.argv.includes('--seed')) seed();
  app.listen(PORT, () => console.log(`Student Information System running at http://localhost:${PORT}`));
}
module.exports = app;
