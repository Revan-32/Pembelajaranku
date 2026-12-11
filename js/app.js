const STORAGE_KEYS = {
  schedules: "pembelajaranku_schedules_v1",
  assignments: "pembelajaranku_assignments_v1"
};

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];
const FOCUS_DURATION_SECONDS = 25 * 60;

const state = {
  schedules: [],
  assignments: [],
  selectedDay: getInitialDay(),
  taskFilter: "all",
  focus: {
    taskId: null,
    remainingSeconds: FOCUS_DURATION_SECONDS,
    intervalId: null,
    isRunning: false
  }
};

// Elemen DOM
const todayDatePill = document.getElementById("todayDatePill");
const scheduleForm = document.getElementById("scheduleForm");
const dayInput = document.getElementById("dayInput");
const selectedDayLabel = document.getElementById("selectedDayLabel");
const subjectInput = document.getElementById("subjectInput");
const timeInput = document.getElementById("timeInput");
const noteInput = document.getElementById("noteInput");
const scheduleList = document.getElementById("scheduleList");
const dayTabs = document.querySelectorAll(".day-tab");

const assignmentForm = document.getElementById("assignmentForm");
const taskSubjectSelect = document.getElementById("taskSubjectSelect");
const taskTitleInput = document.getElementById("taskTitleInput");
const assignedDateInput = document.getElementById("assignedDateInput");
const dueDateInput = document.getElementById("dueDateInput");
const assignmentList = document.getElementById("assignmentList");
const activeTaskCount = document.getElementById("activeTaskCount");
const filterButtons = document.querySelectorAll(".filter-btn");

const btnSampleData = document.getElementById("btnSampleData");
const btnResetAll = document.getElementById("btnResetAll");
const focusWidget = document.getElementById("focusWidget");
const focusTaskTitle = document.getElementById("focusTaskTitle");
const focusTaskSubject = document.getElementById("focusTaskSubject");
const focusTimerDisplay = document.getElementById("focusTimerDisplay");
const btnToggleTimer = document.getElementById("btnToggleTimer");
const btnResetTimer = document.getElementById("btnResetTimer");
const btnCompleteFocusTask = document.getElementById("btnCompleteFocusTask");
const btnCloseFocus = document.getElementById("btnCloseFocus");

function getInitialDay() {
  const dayMap = { 1: "Senin", 2: "Selasa", 3: "Rabu", 4: "Kamis", 5: "Jumat" };
  return dayMap[new Date().getDay()] || "Senin";
}

function renderTodayHeader() {
  const formatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
  todayDatePill.textContent = `Hari ini: ${formatted}`;
}

function getTodayISO(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDateID(isoDate) {
  if (!isoDate) return "-";
  return parseLocalDate(isoDate).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function getDeadlineStatus(task) {
  if (task.completed) {
    return { type: "done", label: "✓ Selesai", dueText: formatDateID(task.dueDate) };
  }

  const today = parseLocalDate(getTodayISO());
  const due = parseLocalDate(task.dueDate);
  const diffDays = Math.ceil((due - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      type: "overdue",
      label: `Terlambat ${Math.abs(diffDays)} hari`,
      dueText: `${formatDateID(task.dueDate)} (Lewat tenggat)`
    };
  }

  if (diffDays <= 2) {
    const tag = diffDays === 0 ? "Hari ini" : diffDays === 1 ? "Besok" : "2 hari lagi";
    return {
      type: "urgent",
      label: "Segera kerjakan tugas!",
      dueText: `${tag} (${formatDateID(task.dueDate)})`
    };
  }

  return {
    type: "normal",
    label: `Sisa ${diffDays} hari`,
    dueText: formatDateID(task.dueDate)
  };
}

function loadFromStorage() {
  try {
    const rawSchedules = localStorage.getItem(STORAGE_KEYS.schedules);
    const rawAssignments = localStorage.getItem(STORAGE_KEYS.assignments);
    state.schedules = rawSchedules ? JSON.parse(rawSchedules) : [];
    state.assignments = rawAssignments ? JSON.parse(rawAssignments) : [];
  } catch (err) {
    console.error("Gagal memuat data:", err);
    state.schedules = [];
    state.assignments = [];
  }
}

function saveSchedules() {
  localStorage.setItem(STORAGE_KEYS.schedules, JSON.stringify(state.schedules));
}

function saveAssignments() {
  localStorage.setItem(STORAGE_KEYS.assignments, JSON.stringify(state.assignments));
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function getInitials(subject) {
  return subject
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "MP";
}

// --- Jadwal Pelajaran ---
function syncDayUI() {
  dayInput.value = state.selectedDay;
  selectedDayLabel.textContent = state.selectedDay;
  dayTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.day === state.selectedDay);
  });
}

function syncSubjectDropdown() {
  const previousValue = taskSubjectSelect.value;
  const uniqueSubjects = [...new Set(state.schedules.map((item) => item.subject.trim()))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "id"));

  taskSubjectSelect.innerHTML = '<option value="">-- Pilih Mata Pelajaran --</option>';

  uniqueSubjects.forEach((subject) => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    taskSubjectSelect.appendChild(option);
  });

  if (uniqueSubjects.includes(previousValue)) {
    taskSubjectSelect.value = previousValue;
  }
}

function renderSchedules() {
  syncDayUI();
  syncSubjectDropdown();

  const filtered = state.schedules.filter((item) => item.day === state.selectedDay);

  if (filtered.length === 0) {
    scheduleList.innerHTML = `<p class="empty-state">Belum ada mata pelajaran untuk hari ${escapeHTML(state.selectedDay)}.</p>`;
    return;
  }

  scheduleList.innerHTML = filtered
    .map(
      (item) => `
      <article class="schedule-item" data-id="${escapeHTML(item.id)}">
        <div class="schedule-left">
          <div class="subject-icon">${escapeHTML(getInitials(item.subject))}</div>
          <div>
            <p class="schedule-subject">${escapeHTML(item.subject)}</p>
            ${item.time ? `<p class="schedule-meta">Jam: ${escapeHTML(item.time)}</p>` : ""}
            ${item.note ? `<p class="schedule-meta">Catatan: ${escapeHTML(item.note)}</p>` : ""}
          </div>
        </div>
        <button
          type="button"
          class="btn btn-delete btn-sm btn-delete-schedule"
          data-id="${escapeHTML(item.id)}"
        >
          Hapus
        </button>
      </article>
    `
    )
    .join("");
}

function addSchedule(event) {
  event.preventDefault();

  const day = dayInput.value;
  const subject = subjectInput.value.trim();
  const time = timeInput.value.trim();
  const note = noteInput.value.trim();

  if (!DAYS.includes(day) || !subject) return;

  state.schedules.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
    day,
    subject,
    time,
    note
  });

  saveSchedules();
  subjectInput.value = "";
  timeInput.value = "";
  noteInput.value = "";
  subjectInput.focus();

  renderSchedules();
}

function deleteSchedule(id) {
  state.schedules = state.schedules.filter((item) => item.id !== id);
  saveSchedules();
  renderSchedules();
}

// --- Daftar Tugas ---
function syncFilterUI() {
  filterButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === state.taskFilter);
  });
}

function renderAssignments() {
  syncFilterUI();

  const pendingTotal = state.assignments.filter((t) => !t.completed).length;
  activeTaskCount.textContent = `${pendingTotal} Tugas Aktif`;

  const sorted = [...state.assignments].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  const filtered = sorted.filter((task) => {
    const status = getDeadlineStatus(task);
    if (state.taskFilter === "pending") return !task.completed;
    if (state.taskFilter === "urgent") {
      return !task.completed && (status.type === "urgent" || status.type === "overdue");
    }
    if (state.taskFilter === "done") return task.completed;
    return true;
  });

  if (filtered.length === 0) {
    assignmentList.innerHTML = `<p class="empty-state">Tidak ada tugas pada kategori ini.</p>`;
    return;
  }

  assignmentList.innerHTML = filtered
    .map((task) => {
      const status = getDeadlineStatus(task);
      const isUrgent = !task.completed && (status.type === "urgent" || status.type === "overdue");

      return `
        <article class="task-item ${task.completed ? "is-done" : ""} ${isUrgent ? "is-urgent" : ""}" data-id="${escapeHTML(task.id)}">
          <div class="task-top">
            <div class="task-title-wrap">
              <input
                type="checkbox"
                class="task-checkbox"
                data-id="${escapeHTML(task.id)}"
                ${task.completed ? "checked" : ""}
              />
              <div>
                <p class="task-title">${escapeHTML(task.subject)} — ${escapeHTML(task.title)}</p>
                <p class="task-due-line">
                  Diberikan: ${formatDateID(task.assignedDate)} &bull; Pengumpulan: <strong>${escapeHTML(status.dueText)}</strong>
                </p>
                ${
                  !isUrgent
                    ? `<span class="status-pill ${task.completed ? "is-done-pill" : ""}">${escapeHTML(status.label)}</span>`
                    : ""
                }
              </div>
            </div>

            <div style="display:flex; gap:6px; flex-shrink:0;">
              ${
                !task.completed
                  ? `<button type="button" class="btn btn-outline btn-sm btn-focus-task" data-id="${escapeHTML(task.id)}">Mode Mengerjakan</button>`
                  : ""
              }
              <button type="button" class="btn btn-delete btn-sm btn-delete-task" data-id="${escapeHTML(task.id)}">Hapus</button>
            </div>
          </div>

          ${
            isUrgent
              ? `<div class="urgent-banner">&#9888; ${escapeHTML(status.label)}</div>`
              : ""
          }
        </article>
      `;
    })
    .join("");
}

function addAssignment(event) {
  event.preventDefault();

  const subject = taskSubjectSelect.value;
  const title = taskTitleInput.value.trim();
  const assignedDate = assignedDateInput.value;
  const dueDate = dueDateInput.value;

  if (!subject) {
    alert("Tambahkan dan pilih mata pelajaran terlebih dahulu.");
    return;
  }

  if (!title || !assignedDate || !dueDate) return;

  if (dueDate < assignedDate) {
    alert("Tanggal pengumpulan tidak boleh lebih awal dari tanggal tugas diberikan.");
    return;
  }

  state.assignments.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
    subject,
    title,
    assignedDate,
    dueDate,
    completed: false
  });

  saveAssignments();
  taskTitleInput.value = "";
  taskTitleInput.focus();
  renderAssignments();
}

function toggleTaskCompleted(id) {
  const target = state.assignments.find((t) => t.id === id);
  if (!target) return;
  target.completed = !target.completed;

  if (target.completed && state.focus.taskId === id) {
    closeFocusMode();
  }

  saveAssignments();
  renderAssignments();
}

function deleteAssignment(id) {
  if (state.focus.taskId === id) {
    closeFocusMode();
  }
  state.assignments = state.assignments.filter((t) => t.id !== id);
  saveAssignments();
  renderAssignments();
}

// --- Mode Mengerjakan (Timer 25 Menit) ---
function formatSeconds(totalSeconds) {
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updateFocusDisplay() {
  focusTimerDisplay.textContent = formatSeconds(state.focus.remainingSeconds);
  btnToggleTimer.textContent = state.focus.isRunning ? "Jeda" : "Lanjut";
}

function stopTimerInterval() {
  if (state.focus.intervalId) {
    clearInterval(state.focus.intervalId);
    state.focus.intervalId = null;
  }
  state.focus.isRunning = false;
}

function runTimerInterval() {
  stopTimerInterval();
  state.focus.isRunning = true;
  updateFocusDisplay();

  state.focus.intervalId = setInterval(() => {
    if (state.focus.remainingSeconds > 0) {
      state.focus.remainingSeconds -= 1;
      updateFocusDisplay();
      return;
    }

    stopTimerInterval();
    updateFocusDisplay();
    alert("Waktu 25 menit selesai! Kamu bisa istirahat sebentar atau tandai tugas selesai.");
  }, 1000);
}

function startFocusMode(taskId) {
  const task = state.assignments.find((t) => t.id === taskId);
  if (!task || task.completed) return;

  stopTimerInterval();
  state.focus.taskId = task.id;
  state.focus.remainingSeconds = FOCUS_DURATION_SECONDS;

  focusTaskTitle.textContent = task.title;
  focusTaskSubject.textContent = `Mapel: ${task.subject}`;
  focusWidget.classList.remove("hidden");

  runTimerInterval();
}

function toggleFocusTimer() {
  if (!state.focus.taskId) return;
  if (state.focus.isRunning) {
    stopTimerInterval();
    updateFocusDisplay();
  } else {
    runTimerInterval();
  }
}

function resetFocusTimer() {
  if (!state.focus.taskId) return;
  stopTimerInterval();
  state.focus.remainingSeconds = FOCUS_DURATION_SECONDS;
  focusTimerDisplay.textContent = formatSeconds(FOCUS_DURATION_SECONDS);
  btnToggleTimer.textContent = "Mulai";
}

function completeCurrentFocusTask() {
  if (!state.focus.taskId) return;
  const id = state.focus.taskId;
  closeFocusMode();
  toggleTaskCompleted(id);
}

function closeFocusMode() {
  stopTimerInterval();
  state.focus.taskId = null;
  state.focus.remainingSeconds = FOCUS_DURATION_SECONDS;
  focusWidget.classList.add("hidden");
}

// --- Data Contoh & Reset ---
function loadSampleData() {
  const hasExisting = state.schedules.length > 0 || state.assignments.length > 0;
  if (hasExisting) {
    const overwrite = confirm("Data saat ini akan diganti dengan data contoh. Lanjutkan?");
    if (!overwrite) return;
  }

  state.schedules = [
    { id: "sch-1", day: "Senin", subject: "BK", time: "07.00 - 07.45", note: "Ruang BK / Buku panduan" },
    { id: "sch-2", day: "Senin", subject: "Sejarah", time: "07.45 - 09.15", note: "Bab 3 Proklamasi" },
    { id: "sch-3", day: "Senin", subject: "Bahasa Inggris", time: "09.15 - 10.00", note: "Kamus & notebook" },
    { id: "sch-4", day: "Selasa", subject: "Matematika", time: "07.30 - 09.45", note: "Buku latihan & penggaris" },
    { id: "sch-5", day: "Rabu", subject: "Pemrograman Web", time: "07.30 - 11.15", note: "Bawa laptop & charger" },
    { id: "sch-6", day: "Kamis", subject: "Basis Data", time: "08.15 - 11.15", note: "Latihan query SQL" },
    { id: "sch-7", day: "Jumat", subject: "Pendidikan Jasmani", time: "07.30 - 09.00", note: "Bawa seragam olahraga" }
  ];

  state.assignments = [
    {
      id: "tsk-1",
      subject: "Bahasa Inggris",
      title: "Tugas Writing Essay",
      assignedDate: getTodayISO(-2),
      dueDate: getTodayISO(1),
      completed: false
    },
    {
      id: "tsk-2",
      subject: "Sejarah",
      title: "Ringkasan Bab 3",
      assignedDate: getTodayISO(-1),
      dueDate: getTodayISO(5),
      completed: false
    },
    {
      id: "tsk-3",
      subject: "BK",
      title: "Kuesioner Minat Bakat",
      assignedDate: getTodayISO(-4),
      dueDate: getTodayISO(-1),
      completed: true
    }
  ];

  state.selectedDay = "Senin";
  closeFocusMode();
  saveSchedules();
  saveAssignments();
  renderSchedules();
  renderAssignments();
}

function resetAllData() {
  const confirmed = confirm("Yakin ingin menghapus semua jadwal dan tugas tersimpan?");
  if (!confirmed) return;

  closeFocusMode();
  state.schedules = [];
  state.assignments = [];
  localStorage.removeItem(STORAGE_KEYS.schedules);
  localStorage.removeItem(STORAGE_KEYS.assignments);
  renderSchedules();
  renderAssignments();
}

// Event Listeners
scheduleForm.addEventListener("submit", addSchedule);

dayTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.selectedDay = tab.dataset.day;
    renderSchedules();
  });
});

scheduleList.addEventListener("click", (event) => {
  const btn = event.target.closest(".btn-delete-schedule");
  if (!btn) return;
  deleteSchedule(btn.dataset.id);
});

assignmentForm.addEventListener("submit", addAssignment);

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.taskFilter = btn.dataset.filter;
    renderAssignments();
  });
});

assignmentList.addEventListener("change", (event) => {
  if (!event.target.classList.contains("task-checkbox")) return;
  toggleTaskCompleted(event.target.dataset.id);
});

assignmentList.addEventListener("click", (event) => {
  const focusBtn = event.target.closest(".btn-focus-task");
  if (focusBtn) {
    startFocusMode(focusBtn.dataset.id);
    return;
  }

  const deleteBtn = event.target.closest(".btn-delete-task");
  if (deleteBtn) {
    deleteAssignment(deleteBtn.dataset.id);
  }
});

btnToggleTimer.addEventListener("click", toggleFocusTimer);
btnResetTimer.addEventListener("click", resetFocusTimer);
btnCompleteFocusTask.addEventListener("click", completeCurrentFocusTask);
btnCloseFocus.addEventListener("click", closeFocusMode);
btnSampleData.addEventListener("click", loadSampleData);
btnResetAll.addEventListener("click", resetAllData);

// Inisialisasi
renderTodayHeader();
assignedDateInput.value = getTodayISO();
loadFromStorage();
renderSchedules();
renderAssignments();