// server.js - Express app: mounts the route files and serves the frontend.
const express = require('express');
const path = require('path');
const { stats, seed } = require('./db');
const { bad } = require('./utils');
const studentRoutes = require('./routes/student.routes');
const courseRoutes = require('./routes/course.routes');
const enrollmentRoutes = require('./routes/enrollment.routes');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/api/stats', (req, res) => res.json(stats()));
app.use('/api/students', studentRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api', (req, res) => bad(res, 'Not found.', 404));

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  if (process.argv.includes('--seed')) seed();
  app.listen(PORT, () => console.log(`Student Information System running at http://localhost:${PORT}`));
}
module.exports = app;
