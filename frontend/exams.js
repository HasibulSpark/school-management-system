const examForm = document.getElementById("exam-form");
const formCard = document.getElementById("form-card");
const toggleFormBtn = document.getElementById("toggle-form-btn");
const printExamsBtn = document.getElementById("print-exams-btn");
const formHeading = document.getElementById("form-heading");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const examFormMessage = document.getElementById("form-message");
const examsTableBody = document.getElementById("exams-table-body");
const examsCountBadge = document.getElementById("exams-count-badge");

const searchInput = document.getElementById("search-input");
const classFilter = document.getElementById("class-filter");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const statusFilterChips = document.querySelectorAll("[data-status-filter]");

const summaryTotalExams = document.getElementById("summary-total-exams");
const summaryUpcomingExams = document.getElementById("summary-upcoming-exams");
const summaryTotalClasses = document.getElementById("summary-total-classes");

let editingExamId = null;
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
  toggleFormBtn.textContent = visible ? "Hide Form" : "+ Schedule Exam";
}

function showExamMessage(message, isError = false) {
  examFormMessage.textContent = message;
  examFormMessage.className = isError
    ? "message error-message"
    : "message success-message";
}

function addExamCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value || "-";
  row.appendChild(cell);
}

function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getExamStatus(examDate) {
  const today = getTodayISO();
  if (!examDate) {
    return { key: "upcoming", label: "Scheduled", className: "upcoming" };
  }
  if (examDate === today) {
    return { key: "today", label: "Today", className: "today" };
  }
  if (examDate > today) {
    return { key: "upcoming", label: "Upcoming", className: "upcoming" };
  }
  return { key: "completed", label: "Completed", className: "completed" };
}

function updateExamSummary(exams) {
  summaryTotalExams.textContent = exams.length.toLocaleString();

  const today = getTodayISO();
  const upcomingCount = exams.filter((e) => e.examDate && e.examDate >= today).length;
  summaryUpcomingExams.textContent = upcomingCount.toLocaleString();

  const uniqueClasses = new Set(
    exams.map((e) => (e.class || "").trim()).filter(Boolean)
  );
  summaryTotalClasses.textContent = uniqueClasses.size.toLocaleString();
}

function populateClassFilter(exams) {
  const currentSelection = classFilter.value;
  const classes = Array.from(
    new Set(exams.map((e) => (e.class || "").trim()).filter(Boolean))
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

function startEditExam(exam) {
  editingExamId = exam.id;
  setFormVisible(true);
  formHeading.textContent = `Edit Exam Schedule (#${exam.id})`;
  submitBtn.textContent = "Update Exam Schedule";
  cancelEditBtn.hidden = false;

  document.getElementById("exam-name").value = exam.examName || "";
  document.getElementById("class").value = exam.class || "";
  document.getElementById("section").value = exam.section || "";
  document.getElementById("subject").value = exam.subject || "";
  document.getElementById("exam-date").value = exam.examDate || "";
  document.getElementById("start-time").value = exam.startTime || "";
  document.getElementById("full-marks").value = exam.fullMarks || 100;

  formCard.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("exam-name").focus();
  showExamMessage(`Editing ${exam.examName} (${exam.subject}).`);
}

function resetExamFormMode() {
  editingExamId = null;
  examForm.reset();
  document.getElementById("full-marks").value = 100;
  formHeading.textContent = "Create Exam Schedule";
  submitBtn.textContent = "Add Exam Schedule";
  cancelEditBtn.hidden = true;
}

async function deleteExam(exam) {
  const confirmed = window.confirm(
    `Delete "${exam.examName} - ${exam.subject}" for Class ${exam.class}?`
  );
  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(`/api/exams?id=${exam.id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage || "Could not delete exam schedule");
    }

    if (editingExamId === exam.id) {
      resetExamFormMode();
    }

    showExamMessage("Exam schedule deleted successfully.");
    await loadExams();
  } catch (error) {
    console.error("Could not delete exam:", error);
    showExamMessage(error.message || "Could not delete exam schedule.", true);
  }
}

async function loadExams() {
  const params = new URLSearchParams();
  const search = searchInput.value.trim();
  const cls = classFilter.value.trim();

  if (search) params.set("search", search);
  if (cls) params.set("class", cls);

  const queryString = params.toString();
  const url = queryString ? `/api/exams?${queryString}` : "/api/exams";

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const exams = await response.json();

    if (!search && !cls) {
      updateExamSummary(exams);
      populateClassFilter(exams);
    }

    const visibleExams = exams.filter((exam) => {
      if (activeStatusFilter === "all") return true;
      return getExamStatus(exam.examDate).key === activeStatusFilter;
    });

    examsCountBadge.textContent = `${visibleExams.length} ${
      visibleExams.length === 1 ? "exam" : "exams"
    }`;
    examsTableBody.replaceChildren();

    if (visibleExams.length === 0) {
      examsTableBody.innerHTML =
        '<tr><td colspan="10" class="empty-cell">No exam schedules match the current filter.</td></tr>';
      return;
    }

    visibleExams.forEach((exam) => {
      const row = document.createElement("tr");

      addExamCell(row, exam.id);
      addExamCell(row, exam.examName);
      addExamCell(row, exam.class);
      addExamCell(row, exam.section);
      addExamCell(row, exam.subject);
      addExamCell(row, exam.examDate);
      addExamCell(row, exam.startTime);
      addExamCell(row, exam.fullMarks);

      const statusCell = document.createElement("td");
      const statusInfo = getExamStatus(exam.examDate);
      const statusBadge = document.createElement("span");
      statusBadge.className = `exam-status ${statusInfo.className}`;
      statusBadge.textContent = statusInfo.label;
      statusCell.appendChild(statusBadge);
      row.appendChild(statusCell);

      const actionCell = document.createElement("td");
      const actionGroup = document.createElement("div");
      actionGroup.className = "action-group";

      const marksBtn = document.createElement("button");
      marksBtn.type = "button";
      marksBtn.className = "btn-sm btn-marks";
      marksBtn.textContent = "Marks";
      marksBtn.title = "Enter student marks for this exam";
      marksBtn.addEventListener("click", () => {
        window.location.href = `results.html?examId=${exam.id}`;
      });

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-sm btn-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEditExam(exam));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn-sm btn-delete";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteExam(exam));

      actionGroup.append(marksBtn, editBtn, deleteBtn);
      actionCell.appendChild(actionGroup);
      row.appendChild(actionCell);

      examsTableBody.appendChild(row);
    });
  } catch (error) {
    console.error("Could not load exam schedule:", error);
    examsTableBody.innerHTML =
      '<tr><td colspan="10" class="empty-cell">Could not load exam schedule. Make sure the Go API is running.</td></tr>';
  }
}

examForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const isEditing = editingExamId !== null;
  submitBtn.disabled = true;
  showExamMessage(
    isEditing ? "Updating exam schedule..." : "Adding exam schedule..."
  );

  const exam = {
    examName: document.getElementById("exam-name").value,
    class: document.getElementById("class").value,
    section: document.getElementById("section").value,
    subject: document.getElementById("subject").value,
    examDate: document.getElementById("exam-date").value,
    startTime: document.getElementById("start-time").value,
    fullMarks: Number(document.getElementById("full-marks").value),
  };

  try {
    const endpoint = isEditing ? `/api/exams?id=${editingExamId}` : "/api/exams";
    const method = isEditing ? "PUT" : "POST";

    const response = await fetch(endpoint, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(exam),
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage);
    }

    resetExamFormMode();
    showExamMessage(
      isEditing
        ? "Exam schedule updated successfully."
        : "Exam schedule added successfully."
    );
    await loadExams();
  } catch (error) {
    console.error("Could not save exam schedule:", error);
    showExamMessage(error.message || "Could not save exam schedule.", true);
  } finally {
    submitBtn.disabled = false;
  }
});

toggleFormBtn.addEventListener("click", () => {
  const willShow = formCard.hidden;
  setFormVisible(willShow);
  if (willShow) {
    document.getElementById("exam-name").focus();
  }
});

printExamsBtn.addEventListener("click", () => window.print());

cancelEditBtn.addEventListener("click", () => {
  resetExamFormMode();
  showExamMessage("Edit cancelled.");
});

statusFilterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    statusFilterChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeStatusFilter = chip.dataset.statusFilter || "all";
    loadExams();
  });
});

searchInput.addEventListener("input", loadExams);
classFilter.addEventListener("change", loadExams);

resetFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  classFilter.value = "";
  activeStatusFilter = "all";
  statusFilterChips.forEach((c) =>
    c.classList.toggle("active", c.dataset.statusFilter === "all")
  );
  loadExams();
});

setupSidebarToggle();
loadExams();