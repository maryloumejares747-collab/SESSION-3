// routes/student.routes.js - /api/students endpoints.
const express = require('express');
const { students, enrollments } = require('../db');
const { bad, str, idOf, handle } = require('../utils');

const router = express.Router();

function parseStudent(b) {
  const s = {
    student_no: str(b.student_no), first_name: str(b.first_name), last_name: str(b.last_name),
    email: str(b.email), program: str(b.program), year_level: Number(b.year_level),
  };
  if (!s.student_no || !s.first_name || !s.last_name || !s.program) return { error: 'student_no, first_name, last_name and program are required.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email)) return { error: 'A valid email is required.' };
  if (!Number.isInteger(s.year_level) || s.year_level < 1 || s.year_level > 6) return { error: 'year_level must be an integer from 1 to 6.' };
  return { value: s };
}

// GET /api/students?q=search  - list or search students
router.get('/', (req, res) => res.json(students.all(str(req.query.q))));

// GET /api/students/:id  - one student with enrollments and weighted average
router.get('/:id', (req, res) => {
  const s = students.get(idOf(req));
  if (!s) return bad(res, 'Student not found.', 404);
  res.json({ ...s, enrollments: enrollments.forStudent(s.id), gpa: enrollments.gpa(s.id) });
});

// POST /api/students  - create
router.post('/', (req, res) => {
  const p = parseStudent(req.body || {});
  if (p.error) return bad(res, p.error);
  handle(res, () => res.status(201).json(students.create(p.value)));
});

// PUT /api/students/:id  - update
router.put('/:id', (req, res) => {
  const p = parseStudent(req.body || {});
  if (p.error) return bad(res, p.error);
  handle(res, () => {
    const s = students.update(idOf(req), p.value);
    return s ? res.json(s) : bad(res, 'Student not found.', 404);
  });
});

// DELETE /api/students/:id  - delete (enrollments are removed too)
router.delete('/:id', (req, res) =>
  students.remove(idOf(req)) ? res.status(204).end() : bad(res, 'Student not found.', 404));

module.exports = router;
