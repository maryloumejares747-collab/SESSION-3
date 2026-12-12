function toLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

const today = toLocalDateString(new Date());
const initialTasks = [
  { id: 1, title: "Read chapter 4: Cell structure", course: "Biology", date: today, time: "10:00 AM", priority: "High", done: false },
  { id: 2, title: "Finish essay outline", course: "History", date: today, time: "12:30 PM", priority: "Medium", done: false },
  { id: 3, title: "Problem set 6 — questions 1–8", course: "Mathematics", date: today, time: "3:00 PM", priority: "High", done: false },
  { id: 4, title: "Review lecture notes", course: "Biology", date: today, time: "5:00 PM", priority: "Low", done: false },
  { id: 5, title: "Choose a topic for final paper", course: "Literature", date: today, time: "Anytime", priority: "Low", done: true },
  { id: 6, title: "Prepare for lab practical", course: "Biology", date: dateOffset(2), time: "9:00 AM", priority: "High", done: false },
  { id: 7, title: "Read primary source documents", course: "History", date: dateOffset(3), time: "1:00 PM", priority: "Medium", done: false },
  { id: 8, title: "Complete practice quiz", course: "Mathematics", date: dateOffset(4), time: "11:00 AM", priority: "Medium", done: false },
];

const storageKey = "studyflow.tasks.v1";
const tasks = loadTasks();
let activeView = "overview";
let activeFilter = "all";
let activeCourse = "";
let toastTimeout;

const taskList = document.querySelector("#task-list");
const taskDialog = document.querySelector("#task-dialog");
const taskForm = document.querySelector("#task-form");
const searchInput = document.querySelector("#task-search");
const toast = document.querySelector("#toast");

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning, Jamie";
  if (hour < 18) return "Good afternoon, Jamie";
  return "Good evening, Jamie";
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return initialTasks.map((task) => ({ ...task }));
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isTask)) {
      throw new Error("Saved tasks have an unexpected format.");
    }
    return parsed;
  } catch (error) {
    console.error("Could not load saved tasks.", error);
    return initialTasks.map((task) => ({ ...task }));
  }
}

function isTask(value) {
  return value && Number.isInteger(value.id) && typeof value.title === "string" &&
    typeof value.course === "string" && typeof value.date === "string" &&
    typeof value.time === "string" && typeof value.priority === "string" &&
    typeof value.done === "boolean";
}

function saveTasks() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  } catch (error) {
    console.error("Could not save tasks.", error);
    showToast("Your change could not be saved in this browser.");
  }
}

function formatDueDate(dateString) {
  const taskDate = new Date(`${dateString}T12:00:00`);
  const today = new Date();
  const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const normalizedTaskDate = new Date(taskDate.getFullYear(), taskDate.getMonth(), taskDate.getDate());
  const dayDifference = Math.round((normalizedTaskDate - todayLocal) / 86400000);
  if (dayDifference === 0) return "Today";
  if (dayDifference === 1) return "Tomorrow";
  return taskDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function filteredTasks() {
  const query = searchInput.value.trim().toLowerCase();
  let visible = [...tasks];

  if (activeView === "overview") {
    visible = visible.filter((task) => task.date === today);
  } else if (activeView === "tasks") {
    visible.sort((a, b) => a.date.localeCompare(b.date));
  } else if (activeView === "calendar") {
    visible.sort((a, b) => a.date.localeCompare(b.date));
  }

  if (activeCourse) visible = visible.filter((task) => task.course === activeCourse);
  if (activeFilter === "pending") visible = visible.filter((task) => !task.done);
  if (activeFilter === "completed") visible = visible.filter((task) => task.done);
  if (query) visible = visible.filter((task) => `${task.title} ${task.course}`.toLowerCase().includes(query));
  return visible;
}

function renderTasks() {
  const visible = filteredTasks();
  taskList.replaceChildren();

  if (visible.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const title = document.createElement("strong");
    title.textContent = searchInput.value.trim() ? "No tasks match your search" : "Nothing on your list just yet";
    const message = document.createElement("span");
    message.textContent = searchInput.value.trim() ? "Try another keyword or clear your search." : "Take a breath — you’re all caught up.";
    empty.append(title, message);
    taskList.append(empty);
    return;
  }

  for (const task of visible) taskList.append(createTaskRow(task));
}

function createTaskRow(task) {
  const row = document.createElement("div");
  row.className = `task-row${task.done ? " is-completed" : ""}`;
  const check = document.createElement("button");
  check.className = `task-check${task.done ? " is-checked" : ""}`;
  check.type = "button";
  check.setAttribute("aria-label", `${task.done ? "Mark incomplete" : "Mark complete"}: ${task.title}`);
  check.setAttribute("aria-pressed", String(task.done));
  check.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8 3 3 6-6" /></svg>';
  check.addEventListener("click", () => toggleTask(task.id));

  const main = document.createElement("div");
  main.className = "task-main";
  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title;
  const meta = document.createElement("span");
  meta.className = "task-meta";
  const course = document.createElement("span");
  course.className = "task-course";
  const dot = document.createElement("i");
  dot.className = `course-dot ${courseColor(task.course)}`;
  const courseName = document.createElement("span");
  courseName.textContent = task.course;
  course.append(dot, courseName);
  const due = document.createElement("span");
  due.className = "task-due";
  due.textContent = `${formatDueDate(task.date)} · ${task.time}`;
  meta.append(course, due);
  main.append(title, meta);

  const priority = document.createElement("span");
  const priorityClass = task.priority.toLowerCase();
  priority.className = `priority priority-${priorityClass}`;
  priority.textContent = task.priority;
  row.append(check, main, priority);
  return row;
}

function courseColor(course) {
  return {
    Biology: "dot-green",
    History: "dot-orange",
    Mathematics: "dot-purple",
    Literature: "dot-blue",
  }[course] || "dot-purple";
}

function toggleTask(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  task.done = !task.done;
  saveTasks();
  updateCounts();
  renderTasks();
  showToast(task.done ? "Nice work — task completed!" : "Task moved back to your list.");
}

function updateCounts() {
  const todayTasks = tasks.filter((task) => task.date === today);
  const completed = tasks.filter((task) => task.done).length;
  const pendingToday = todayTasks.filter((task) => !task.done).length;
  document.querySelector("#completed-count").textContent = String(completed + 11);
  document.querySelector("#due-count").textContent = String(pendingToday);
  document.querySelector("#nav-task-count").textContent = String(tasks.filter((task) => !task.done).length);
  document.querySelector("#filter-all-count").textContent = String(filteredTasksWithoutFilter().length);
}

function filteredTasksWithoutFilter() {
  const query = searchInput.value.trim().toLowerCase();
  let visible = activeView === "overview" ? tasks.filter((task) => task.date === today) : tasks;
  if (activeCourse) visible = visible.filter((task) => task.course === activeCourse);
  if (query) visible = visible.filter((task) => `${task.title} ${task.course}`.toLowerCase().includes(query));
  return visible;
}

function setView(view, course = "") {
  activeView = view;
  activeCourse = course;
  activeFilter = "all";
  document.querySelectorAll(".nav-link").forEach((link) => {
    const selected = link.dataset.view === view;
    link.classList.toggle("is-active", selected);
    if (selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.querySelectorAll(".course-link").forEach((link) => link.classList.toggle("is-active", link.dataset.course === course));

  const labels = {
    overview: ["Overview", "Good morning, Jamie", "A fresh week, a clear mind. Let’s make it count.", "Today’s tasks", "A few small steps go a long way."],
    tasks: ["My tasks", "Your tasks, your pace.", "Everything you need to do, all in one place.", "All your tasks", "One step at a time — you’ve got this."],
    calendar: ["Calendar", "Your week, thoughtfully planned.", "See what’s coming up and make room for what matters.", "Upcoming tasks", "A little planning makes a big difference."],
  };
  const copy = labels[view] || labels.tasks;
  document.querySelector("#breadcrumb-current").textContent = course || copy[0];
  document.querySelector("#page-title").textContent = course ? `${course} tasks` : view === "overview" ? getGreeting() : copy[1];
  document.querySelector("#page-subtitle").textContent = copy[2];
  document.querySelector("#task-section-title").textContent = course ? `${course} tasks` : copy[3];
  document.querySelector("#task-section-subtitle").textContent = copy[4];
  document.querySelector(".eyebrow").textContent = view === "overview"
    ? new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase()
    : view === "calendar" ? "YOUR STUDY SCHEDULE" : "YOUR PERSONAL WORKSPACE";

  document.querySelectorAll(".filter-tab").forEach((tab) => {
    const selected = tab.dataset.filter === "all";
    tab.classList.toggle("is-selected", selected);
    tab.setAttribute("aria-selected", String(selected));
  });
  updateCounts();
  renderTasks();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function openTaskDialog() {
  document.querySelector("#new-task-date").value = today;
  taskDialog.showModal();
  document.querySelector("#new-task-title").focus();
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelectorAll(".course-link").forEach((button) => {
  button.addEventListener("click", () => setView("tasks", button.dataset.course));
});

document.querySelectorAll(".filter-tab").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-tab").forEach((tab) => {
      const selected = tab === button;
      tab.classList.toggle("is-selected", selected);
      tab.setAttribute("aria-selected", String(selected));
    });
    renderTasks();
  });
});

searchInput.addEventListener("input", renderTasks);
document.querySelector("#add-task-button").addEventListener("click", openTaskDialog);
document.querySelector("#add-task-inline").addEventListener("click", openTaskDialog);
document.querySelector("#dialog-close").addEventListener("click", () => taskDialog.close());
document.querySelector("#dialog-cancel").addEventListener("click", () => taskDialog.close());
taskDialog.addEventListener("click", (event) => {
  if (event.target === taskDialog) taskDialog.close();
});

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(taskForm);
  const title = String(formData.get("title")).trim();
  if (!title) return;
  tasks.unshift({
    id: Date.now(),
    title,
    course: String(formData.get("course")),
    date: String(formData.get("date")),
    time: "Anytime",
    priority: "Medium",
    done: false,
  });
  saveTasks();
  taskForm.reset();
  taskDialog.close();
  setView("tasks");
  showToast("Task added — you’ve got this!");
});

document.querySelector("#focus-button").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const isRunning = button.dataset.running === "true";
  button.dataset.running = String(!isRunning);
  button.innerHTML = isRunning
    ? '<span class="focus-play">▶</span> Start a focus session'
    : '<span class="focus-play">Ⅱ</span> Focus session started';
  showToast(isRunning ? "Focus session paused." : "Your 25-minute focus session has started.");
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key === "Escape" && taskDialog.open) taskDialog.close();
});

updateCounts();
renderTasks();

const weekStart = new Date();
weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
const weekEnd = new Date(weekStart);
weekEnd.setDate(weekEnd.getDate() + 6);
document.querySelector(".week-panel .panel-heading p").textContent =
  `${weekStart.toLocaleDateString(undefined, { month: "long", day: "numeric" })} – ${weekEnd.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`;
document.querySelector(".week-days").setAttribute("aria-label", `Week of ${weekStart.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`);
document.querySelectorAll(".week-day").forEach((element, index) => {
  const date = new Date(weekStart);
  date.setDate(date.getDate() + index);
  const dateString = toLocalDateString(date);
  element.querySelector("span").textContent = date.toLocaleDateString(undefined, { weekday: "short" });
  element.querySelector("strong").textContent = String(date.getDate());
  element.classList.toggle("active-day", dateString === today);
  element.classList.toggle("has-activity", tasks.some((task) => task.date === dateString && !task.done));
  element.querySelector(".day-dot").classList.toggle("active-dot", dateString === today);
});
document.querySelector("#current-date").textContent =
  new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase();
document.querySelector("#page-title").textContent = getGreeting();
document.querySelector("#hero-completed").textContent = `${tasks.filter((task) => task.done).length + 11} tasks`;
