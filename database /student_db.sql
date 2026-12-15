-- student_db.sql - Student Information System database (SQLite)
-- Matches the schema created by backend/db.js.
-- Create the database file from this script:
--   sqlite3 student_db.sqlite < backend/student_db.sql

PRAGMA foreign_keys = ON;

-- ---------- Drop (for a clean re-run) ----------
DROP VIEW  IF EXISTS student_gpa;
DROP TABLE IF EXISTS enrollments;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS students;

-- ---------- Tables ----------
CREATE TABLE students (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  student_no  TEXT    NOT NULL UNIQUE,
  first_name  TEXT    NOT NULL,
  last_name   TEXT    NOT NULL,
  email       TEXT    NOT NULL UNIQUE,
  program     TEXT    NOT NULL,
  year_level  INTEGER NOT NULL CHECK (year_level BETWEEN 1 AND 6),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE courses (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  code   TEXT    NOT NULL UNIQUE,
  title  TEXT    NOT NULL,
  units  INTEGER NOT NULL CHECK (units BETWEEN 1 AND 6)
);

CREATE TABLE enrollments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id   INTEGER NOT NULL REFERENCES courses(id)  ON DELETE CASCADE,
  term        TEXT    NOT NULL,
  grade       REAL    CHECK (grade IS NULL OR (grade >= 0 AND grade <= 100)),
  UNIQUE (student_id, course_id, term)
);

-- ---------- Indexes ----------
CREATE INDEX idx_students_name        ON students (last_name, first_name);
CREATE INDEX idx_enrollments_student  ON enrollments (student_id);
CREATE INDEX idx_enrollments_course   ON enrollments (course_id);

-- ---------- View: weighted average per student (graded courses only) ----------
CREATE VIEW student_gpa AS
SELECT s.id AS student_id,
       s.student_no,
       s.first_name || ' ' || s.last_name AS student_name,
       ROUND(SUM(e.grade * c.units) * 1.0 / SUM(c.units), 2) AS average,
       SUM(c.units) AS graded_units
FROM students s
JOIN enrollments e ON e.student_id = s.id AND e.grade IS NOT NULL
JOIN courses c     ON c.id = e.course_id
GROUP BY s.id;

-- ---------- Sample data ----------
INSERT INTO students (student_no, first_name, last_name, email, program, year_level) VALUES
  ('2024-0001', 'Ana',   'Reyes',  'ana.reyes@example.com',   'BSCS', 2),
  ('2024-0002', 'Ben',   'Santos', 'ben.santos@example.com',  'BSIT', 1),
  ('2024-0003', 'Carla', 'Dizon',  'carla.dizon@example.com', 'BSCS', 3);

INSERT INTO courses (code, title, units) VALUES
  ('CS201', 'Data Structures',      3),
  ('CS210', 'Software Engineering', 3),
  ('IT101', 'Intro to Computing',   3);

INSERT INTO enrollments (student_id, course_id, term, grade) VALUES
  (1, 1, '2026-1', 92),
  (1, 2, '2026-1', 88),
  (2, 3, '2026-1', NULL),
  (3, 1, '2026-1', 85);

-- ---------- Handy queries ----------
-- All students:            SELECT * FROM students ORDER BY last_name, first_name;
-- Search:                  SELECT * FROM students WHERE last_name LIKE '%rey%';
-- A student's courses:     SELECT c.code, c.title, e.term, e.grade
--                          FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_id = 1;
-- Class list for a course: SELECT s.student_no, s.last_name, s.first_name
--                          FROM enrollments e JOIN students s ON s.id = e.student_id WHERE e.course_id = 1;
-- Averages:                SELECT * FROM student_gpa;
