const studentForm = document.getElementById("student-form");
const formCard = document.getElementById("form-card");
const toggleFormBtn = document.getElementById("toggle-form-btn");
const printStudentsBtn = document.getElementById("print-students-btn");
const clearFormBtn = document.getElementById("clear-form-btn");
const submitBtn = document.getElementById("submit-btn");
const formMessage = document.getElementById("form-message");
const studentsTableBody = document.getElementById("students-table-body");
const studentsCountBadge = document.getElementById("students-count-badge");

const searchInput = document.getElementById("search-input");
const classFilter = document.getElementById("class-filter");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const classQuickChips = document.getElementById("class-quick-chips");

const summaryTotalStudents = document.getElementById("summary-total-students");
const summaryTotalClasses = document.getElementById("summary-total-classes");
const summaryTotalSections = document.getElementById("summary-total-sections");

let allStudents = [];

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
  toggleFormBtn.textContent = visible ? "Hide Form" : "+ Register Student";
}

function showMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.className = isError ? "message error-message" : "message success-message";
}

function createCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value || "-";
  row.appendChild(cell);
}

function formatStudentCode(id) {
  return `S-${String(id).padStart(3, "0")}`;
}

function updateStudentSummary(students) {
  summaryTotalStudents.textContent = students.length.toLocaleString();

  const uniqueClasses = new Set(
    students.map((s) => (s.class || "").trim()).filter(Boolean)
  );
  summaryTotalClasses.textContent = uniqueClasses.size.toLocaleString();

  const uniqueSections = new Set(
    students
      .map((s) => `${(s.class || "").trim()}-${(s.section || "").trim()}`)
      .filter((key) => key !== "-")
  );
  summaryTotalSections.textContent = uniqueSections.size.toLocaleString();
}

function syncClassFilters(students) {
  const currentClass = classFilter.value;
  const classes = Array.from(
    new Set(students.map((s) => (s.class || "").trim()).filter(Boolean))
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

  if (classes.includes(currentClass)) {
    classFilter.value = currentClass;
  }

  classQuickChips.replaceChildren();
  const allChip = document.createElement("button");
  allChip.type = "button";
  allChip.className = `quick-action-chip${classFilter.value === "" ? " active" : ""}`;
  allChip.textContent = "All Students";
  allChip.addEventListener("click", () => {
    classFilter.value = "";
    renderStudentsTable();
  });
  classQuickChips.appendChild(allChip);

  classes.forEach((cls) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `quick-action-chip${classFilter.value === cls ? " active" : ""}`;
    chip.textContent = `Class ${cls}`;
    chip.addEventListener("click", () => {
      classFilter.value = cls;
      renderStudentsTable();
    });
    classQuickChips.appendChild(chip);
  });
}

function renderStudentsTable() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedClass = classFilter.value.trim().toLowerCase();

  Array.from(classQuickChips.children).forEach((chip, idx) => {
    if (idx === 0) {
      chip.classList.toggle("active", selectedClass === "");
    } else {
      chip.classList.toggle(
        "active",
        chip.textContent.toLowerCase() === `class ${selectedClass}`
      );
    }
  });

  const filtered = allStudents.filter((student) => {
    if (selectedClass && (student.class || "").trim().toLowerCase() !== selectedClass) {
      return false;
    }
    if (!query) return true;

    const haystack = [
      formatStudentCode(student.id),
      student.name,
      student.class,
      student.section,
      student.roll,
      student.guardianName,
      student.guardianPhone,
      student.address,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });

  studentsCountBadge.textContent = `${filtered.length} ${
    filtered.length === 1 ? "student" : "students"
  }`;
  studentsTableBody.replaceChildren();

  if (filtered.length === 0) {
    studentsTableBody.innerHTML =
      '<tr><td colspan="9" class="empty-cell">No student records match the current filter.</td></tr>';
    return;
  }

  filtered.forEach((student) => {
    const row = document.createElement("tr");

    const idCell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "student-code-pill";
    badge.textContent = formatStudentCode(student.id);
    idCell.appendChild(badge);
    row.appendChild(idCell);

    createCell(row, student.name);
    createCell(row, student.class);
    createCell(row, student.section);
    createCell(row, student.roll);
    createCell(row, student.dateOfBirth);
    createCell(row, student.guardianName);
    createCell(row, student.guardianPhone);
    createCell(row, student.address);

    studentsTableBody.appendChild(row);
  });
}

async function loadStudents() {
  try {
    const response = await fetch("/api/students");

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    allStudents = await response.json();
    updateStudentSummary(allStudents);
    syncClassFilters(allStudents);
    renderStudentsTable();
  } catch (error) {
    console.error("Could not load students:", error);
    studentsTableBody.innerHTML =
      '<tr><td colspan="9" class="empty-cell">Could not load students. Make sure the Go API is running.</td></tr>';
  }
}

studentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitBtn.disabled = true;
  showMessage("Registering student...");

  const student = {
    name: document.getElementById("name").value,
    dateOfBirth: document.getElementById("date-of-birth").value,
    class: document.getElementById("class").value,
    section: document.getElementById("section").value,
    roll: document.getElementById("roll").value,
    guardianName: document.getElementById("guardian-name").value,
    guardianPhone: document.getElementById("guardian-phone").value,
    address: document.getElementById("address").value,
  };

  try {
    const response = await fetch("/api/students", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(student),
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage);
    }

    studentForm.reset();
    showMessage("Student registered successfully.");
    await loadStudents();
  } catch (error) {
    console.error("Could not register student:", error);
    showMessage(error.message || "Could not register student.", true);
  } finally {
    submitBtn.disabled = false;
  }
});

toggleFormBtn.addEventListener("click", () => {
  const willShow = formCard.hidden;
  setFormVisible(willShow);
  if (willShow) {
    document.getElementById("name").focus();
  }
});

printStudentsBtn.addEventListener("click", () => window.print());
clearFormBtn.addEventListener("click", () => {
  studentForm.reset();
  formMessage.textContent = "";
});

searchInput.addEventListener("input", renderStudentsTable);
classFilter.addEventListener("change", renderStudentsTable);

resetFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  classFilter.value = "";
  renderStudentsTable();
});

setupSidebarToggle();
loadStudents();