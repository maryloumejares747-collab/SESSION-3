// db.js - SQLite database setup and data-access functions.
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(process.env.DB_FILE || path.join(__dirname, 'sis.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS students (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  student_no  TEXT NOT NULL UNIQUE,
  first_name  TEXT NOT NULL,
  last_name   TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  program     TEXT NOT NULL,
  year_level  INTEGER NOT NULL CHECK (year_level BETWEEN 1 AND 6),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS courses (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  code    TEXT NOT NULL UNIQUE,
  title   TEXT NOT NULL,
  units   INTEGER NOT NULL CHECK (units BETWEEN 1 AND 6)
);
CREATE TABLE IF NOT EXISTS enrollments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id   INTEGER NOT NULL REFERENCES courses(id)  ON DELETE CASCADE,
  term        TEXT NOT NULL,
  grade       REAL CHECK (grade IS NULL OR (grade >= 0 AND grade <= 100)),
  UNIQUE (student_id, course_id, term)
);
`);

// ---------- Students ----------
const students = {
  all: (q) => q
    ? db.prepare(`SELECT * FROM students WHERE first_name LIKE @q OR last_name LIKE @q OR student_no LIKE @q OR program LIKE @q ORDER BY last_name, first_name`).all({ q: `%${q}%` })
    : db.prepare('SELECT * FROM students ORDER BY last_name, first_name').all(),
  get: (id) => db.prepare('SELECT * FROM students WHERE id = ?').get(id),
  create: (s) => {
    const r = db.prepare(`INSERT INTO students (student_no, first_name, last_name, email, program, year_level)
      VALUES (@student_no, @first_name, @last_name, @email, @program, @year_level)`).run(s);
    return students.get(r.lastInsertRowid);
  },
  update: (id, s) => {
    const r = db.prepare(`UPDATE students SET student_no=@student_no, first_name=@first_name, last_name=@last_name,
      email=@email, program=@program, year_level=@year_level WHERE id=@id`).run({ ...s, id });
    return r.changes ? students.get(id) : null;
  },
  remove: (id) => db.prepare('DELETE FROM students WHERE id = ?').run(id).changes > 0,
};

// ---------- Courses ----------
const courses = {
  all: () => db.prepare('SELECT * FROM courses ORDER BY code').all(),
  get: (id) => db.prepare('SELECT * FROM courses WHERE id = ?').get(id),
  create: (c) => {
    const r = db.prepare('INSERT INTO courses (code, title, units) VALUES (@code, @title, @units)').run(c);
    return courses.get(r.lastInsertRowid);
  },
  update: (id, c) => {
    const r = db.prepare('UPDATE courses SET code=@code, title=@title, units=@units WHERE id=@id').run({ ...c, id });
    return r.changes ? courses.get(id) : null;
  },
  remove: (id) => db.prepare('DELETE FROM courses WHERE id = ?').run(id).changes > 0,
};

// ---------- Enrollments and grades ----------
const enrollments = {
  forStudent: (studentId) => db.prepare(`
    SELECT e.id, e.term, e.grade, c.code, c.title, c.units
    FROM enrollments e JOIN courses c ON c.id = e.course_id
    WHERE e.student_id = ? ORDER BY e.term, c.code`).all(studentId),
  create: ({ student_id, course_id, term }) => {
    const r = db.prepare('INSERT INTO enrollments (student_id, course_id, term) VALUES (?, ?, ?)').run(student_id, course_id, term);
    return db.prepare('SELECT * FROM enrollments WHERE id = ?').get(r.lastInsertRowid);
  },
  setGrade: (id, grade) => {
    const r = db.prepare('UPDATE enrollments SET grade = ? WHERE id = ?').run(grade, id);
    return r.changes ? db.prepare('SELECT * FROM enrollments WHERE id = ?').get(id) : null;
  },
  remove: (id) => db.prepare('DELETE FROM enrollments WHERE id = ?').run(id).changes > 0,
  // Weighted average by units for graded courses only.
  gpa: (studentId) => db.prepare(`
    SELECT ROUND(SUM(e.grade * c.units) * 1.0 / SUM(c.units), 2) AS average, SUM(c.units) AS graded_units
    FROM enrollments e JOIN courses c ON c.id = e.course_id
    WHERE e.student_id = ? AND e.grade IS NOT NULL`).get(studentId),
};

const stats = () => ({
  students: db.prepare('SELECT COUNT(*) n FROM students').get().n,
  courses: db.prepare('SELECT COUNT(*) n FROM courses').get().n,
  enrollments: db.prepare('SELECT COUNT(*) n FROM enrollments').get().n,
});

function seed() {
  if (db.prepare('SELECT COUNT(*) n FROM students').get().n) return console.log('Database already has data; skipping seed.');
  const tx = db.transaction(() => {
    const a = students.create({ student_no: '2024-0001', first_name: 'Ana', last_name: 'Reyes', email: 'ana.reyes@example.com', program: 'BSCS', year_level: 2 });
    const b = students.create({ student_no: '2024-0002', first_name: 'Ben', last_name: 'Santos', email: 'ben.santos@example.com', program: 'BSIT', year_level: 1 });
    const c1 = courses.create({ code: 'CS201', title: 'Data Structures', units: 3 });
    const c2 = courses.create({ code: 'CS210', title: 'Software Engineering', units: 3 });
    const e = enrollments.create({ student_id: a.id, course_id: c1.id, term: '2026-1' });
    enrollments.setGrade(e.id, 92);
    enrollments.create({ student_id: a.id, course_id: c2.id, term: '2026-1' });
    enrollments.create({ student_id: b.id, course_id: c1.id, term: '2026-1' });
  });
  tx();
  console.log('Seeded sample data.');
}

module.exports = { db, students, courses, enrollments, stats, seed };

if (require.main === module && process.argv.includes('--seed')) seed();
