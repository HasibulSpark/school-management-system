const attendanceForm = document.getElementById("attendance-form");
const formCard = document.getElementById("form-card");
const toggleFormBtn = document.getElementById("toggle-form-btn");
const printAttendanceBtn = document.getElementById("print-attendance-btn");
const clearFormBtn = document.getElementById("clear-form-btn");
const submitBtn = document.getElementById("submit-btn");
const attendanceFormMessage = document.getElementById("form-message");
const attendanceTableBody = document.getElementById("attendance-table-body");
const attendanceCountBadge = document.getElementById("attendance-count-badge");

const studentAutofill = document.getElementById("student-autofill");
const searchInput = document.getElementById("search-input");
const dateFilter = document.getElementById("date-filter");
const classFilter = document.getElementById("class-filter");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const statusFilterChips = document.querySelectorAll("[data-status-filter]");

const summaryPresent = document.getElementById("summary-present");
const summaryAbsent = document.getElementById("summary-absent");
const summaryLate = document.getElementById("summary-late");

let allRecords = [];
let registeredStudents = [];
let activeStatusFilter = "all";

function setupSidebarToggle() {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const toggleBtn = document.getElementById("menu-toggle");

  if (!sidebar || !backdrop || !toggleBtn) return;

  const closeMenu = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("open");
  };

  toggleBtn.addEventListener("click", () => {
    sidebar.classList.toggle("open");
    backdrop.classList.toggle("open");
  });

  backdrop.addEventListener("click", closeMenu);
}

function setFormVisible(visible) {
  formCard.hidden = !visible;
  toggleFormBtn.textContent = visible ? "Hide Form" : "+ Mark Attendance";
}

function showAttendanceMessage(message, isError = false) {
  attendanceFormMessage.textContent = message;
  attendanceFormMessage.className = isError
    ? "message error-message"
    : "message success-message";
}

function addAttendanceCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value || "-";
  row.appendChild(cell);
}

function createStatusBadge(status) {
  const cell = document.createElement("td");
  const badge = document.createElement("span");

  badge.textContent = status;
  badge.className = `attendance-status ${status}`;

  cell.appendChild(badge);
  return cell;
}

function updateAttendanceSummary(records) {
  const present = records.filter((r) => r.status === "present").length;
  const absent = records.filter((r) => r.status === "absent").length;
  const late = records.filter((r) => r.status === "late").length;

  summaryPresent.textContent = present.toLocaleString();
  summaryAbsent.textContent = absent.toLocaleString();
  summaryLate.textContent = late.toLocaleString();
}

function populateClassFilter(records) {
  const currentSelection = classFilter.value;
  const classes = Array.from(
    new Set(records.map((r) => (r.class || "").trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  classFilter.replaceChildren();
  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = "All Classes";
  classFilter.appendChild(defaultOpt);

  classes.forEach((cls) => {
    const opt = document.createElement("option");
    opt.value = cls;
    opt.textContent = `Class ${cls}`;
    classFilter.appendChild(opt);
  });

  if (classes.includes(currentSelection)) {
    classFilter.value = currentSelection;
  }
}

function renderAttendanceTable() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedDate = dateFilter.value.trim();
  const selectedClass = classFilter.value.trim().toLowerCase();

  const filtered = allRecords.filter((record) => {
    if (activeStatusFilter !== "all" && record.status !== activeStatusFilter) {
      return false;
    }
    if (selectedDate && record.date !== selectedDate) {
      return false;
    }
    if (selectedClass && (record.class || "").trim().toLowerCase() !== selectedClass) {
      return false;
    }
    if (!query) return true;

    const haystack = [
      record.date,
      record.studentName,
      record.class,
      record.section,
      record.roll,
      record.status,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });

  attendanceCountBadge.textContent = `${filtered.length} ${
    filtered.length === 1 ? "record" : "records"
  }`;
  attendanceTableBody.replaceChildren();

  if (filtered.length === 0) {
    attendanceTableBody.innerHTML =
      '<tr><td colspan="7" class="empty-cell">No attendance records match the current filter.</td></tr>';
    return;
  }

  filtered.forEach((record) => {
    const row = document.createElement("tr");

    addAttendanceCell(row, record.id);
    addAttendanceCell(row, record.date);
    addAttendanceCell(row, record.studentName);
    addAttendanceCell(row, record.class);
    addAttendanceCell(row, record.section);
    addAttendanceCell(row, record.roll);
    row.appendChild(createStatusBadge(record.status));

    attendanceTableBody.appendChild(row);
  });
}

async function loadRegisteredStudentsHelper() {
  try {
    const response = await fetch("/api/students");
    if (!response.ok) return;

    registeredStudents = await response.json();
    studentAutofill.replaceChildren();

    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = "Type manually or select a student...";
    studentAutofill.appendChild(defaultOpt);

    registeredStudents.forEach((student) => {
      const opt = document.createElement("option");
      opt.value = String(student.id);
      opt.textContent = `${student.name} (Class ${student.class}-${student.section}, Roll ${student.roll})`;
      studentAutofill.appendChild(opt);
    });
  } catch (error) {
    console.error("Could not load student helper list:", error);
  }
}

async function loadAttendance() {
  try {
    const response = await fetch("/api/attendance");

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    allRecords = await response.json();
    updateAttendanceSummary(allRecords);
    populateClassFilter(allRecords);
    renderAttendanceTable();
  } catch (error) {
    console.error("Could not load attendance:", error);
    attendanceTableBody.innerHTML =
      '<tr><td colspan="7" class="empty-cell">Could not load attendance. Make sure the Go API is running.</td></tr>';
  }
}

studentAutofill.addEventListener("change", () => {
  const selectedId = Number(studentAutofill.value);
  const student = registeredStudents.find((s) => s.id === selectedId);
  if (!student) return;

  document.getElementById("student-name").value = student.name || "";
  document.getElementById("class").value = student.class || "";
  document.getElementById("section").value = student.section || "";
  document.getElementById("roll").value = student.roll || "";
});

attendanceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitBtn.disabled = true;
  showAttendanceMessage("Saving attendance...");

  const record = {
    date: document.getElementById("date").value,
    studentName: document.getElementById("student-name").value,
    class: document.getElementById("class").value,
    section: document.getElementById("section").value,
    roll: document.getElementById("roll").value,
    status: document.getElementById("status").value,
  };

  try {
    const response = await fetch("/api/attendance", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(record),
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage);
    }

    const savedDate = record.date;
    attendanceForm.reset();
    document.getElementById("date").value = savedDate;
    showAttendanceMessage("Attendance saved successfully.");
    await loadAttendance();
  } catch (error) {
    console.error("Could not save attendance:", error);
    showAttendanceMessage(error.message || "Could not save attendance.", true);
  } finally {
    submitBtn.disabled = false;
  }
});

toggleFormBtn.addEventListener("click", () => {
  const willShow = formCard.hidden;
  setFormVisible(willShow);
  if (willShow) {
    document.getElementById("student-name").focus();
  }
});

printAttendanceBtn.addEventListener("click", () => window.print());

clearFormBtn.addEventListener("click", () => {
  attendanceForm.reset();
  document.getElementById("date").value = new Date().toISOString().slice(0, 10);
  attendanceFormMessage.textContent = "";
});

statusFilterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    statusFilterChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeStatusFilter = chip.dataset.statusFilter || "all";
    renderAttendanceTable();
  });
});

searchInput.addEventListener("input", renderAttendanceTable);
dateFilter.addEventListener("change", renderAttendanceTable);
classFilter.addEventListener("change", renderAttendanceTable);

resetFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  dateFilter.value = "";
  classFilter.value = "";
  activeStatusFilter = "all";
  statusFilterChips.forEach((c) =>
    c.classList.toggle("active", c.dataset.statusFilter === "all")
  );
  renderAttendanceTable();
});

document.getElementById("date").value = new Date().toISOString().slice(0, 10);

setupSidebarToggle();
loadRegisteredStudentsHelper();
loadAttendance();