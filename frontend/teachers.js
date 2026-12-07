const teacherForm = document.getElementById("teacher-form");
const formCard = document.getElementById("form-card");
const toggleFormBtn = document.getElementById("toggle-form-btn");
const printTeachersBtn = document.getElementById("print-teachers-btn");
const formHeading = document.getElementById("form-heading");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const teacherFormMessage = document.getElementById("form-message");
const teachersTableBody = document.getElementById("teachers-table-body");
const teachersCountBadge = document.getElementById("teachers-count-badge");

const searchInput = document.getElementById("search-input");
const subjectFilter = document.getElementById("subject-filter");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const quickFilterChips = document.querySelectorAll("[data-quick-filter]");

const summaryTotalTeachers = document.getElementById("summary-total-teachers");
const summaryTotalSubjects = document.getElementById("summary-total-subjects");
const summaryTotalSalary = document.getElementById("summary-total-salary");

let editingTeacherId = null;
let activeQuickFilter = "all";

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
  toggleFormBtn.textContent = visible ? "Hide Form" : "+ Register Teacher";
}

function showTeacherMessage(message, isError = false) {
  teacherFormMessage.textContent = message;
  teacherFormMessage.className = isError
    ? "message error-message"
    : "message success-message";
}

function addTeacherCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value || "-";
  row.appendChild(cell);
}

function formatSalary(salary) {
  const amount = Number(salary || 0);
  if (amount === 0) {
    return "-";
  }
  return `BDT ${amount.toLocaleString()}`;
}

function updateTeacherSummary(teachers) {
  summaryTotalTeachers.textContent = teachers.length.toLocaleString();

  const uniqueSubjects = new Set(
    teachers.map((t) => (t.subject || "").trim().toLowerCase()).filter(Boolean)
  );
  summaryTotalSubjects.textContent = uniqueSubjects.size.toLocaleString();

  const totalPayroll = teachers.reduce(
    (sum, t) => sum + Number(t.monthlySalary || 0),
    0
  );
  summaryTotalSalary.textContent = `BDT ${totalPayroll.toLocaleString()}`;
}

function populateSubjectFilter(teachers) {
  const currentSelection = subjectFilter.value;
  const subjects = Array.from(
    new Set(teachers.map((t) => (t.subject || "").trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  subjectFilter.replaceChildren();
  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = "All Subjects";
  subjectFilter.appendChild(defaultOpt);

  subjects.forEach((subject) => {
    const opt = document.createElement("option");
    opt.value = subject;
    opt.textContent = subject;
    subjectFilter.appendChild(opt);
  });

  if (subjects.includes(currentSelection)) {
    subjectFilter.value = currentSelection;
  }
}

function startEditTeacher(teacher) {
  editingTeacherId = teacher.id;
  setFormVisible(true);
  formHeading.textContent = `Edit Teacher (#${teacher.id})`;
  submitBtn.textContent = "Update Teacher";
  cancelEditBtn.hidden = false;

  document.getElementById("name").value = teacher.name || "";
  document.getElementById("employee-id").value = teacher.employeeId || "";
  document.getElementById("phone").value = teacher.phone || "";
  document.getElementById("email").value = teacher.email || "";
  document.getElementById("subject").value = teacher.subject || "";
  document.getElementById("assigned-class").value = teacher.assignedClass || "";
  document.getElementById("joining-date").value = teacher.joiningDate || "";
  document.getElementById("monthly-salary").value = teacher.monthlySalary || "";

  formCard.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("name").focus();
  showTeacherMessage(`Editing ${teacher.name}. Update fields and click Update Teacher.`);
}

function resetTeacherFormMode() {
  editingTeacherId = null;
  teacherForm.reset();
  formHeading.textContent = "Teacher Registration";
  submitBtn.textContent = "Register Teacher";
  cancelEditBtn.hidden = true;
}

async function deleteTeacher(teacher) {
  const confirmed = window.confirm(
    `Are you sure you want to remove ${teacher.name} (${teacher.employeeId})?`
  );
  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(`/api/teachers?id=${teacher.id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage || "Could not delete teacher");
    }

    if (editingTeacherId === teacher.id) {
      resetTeacherFormMode();
    }

    showTeacherMessage(`Removed ${teacher.name} successfully.`);
    await loadTeachers();
  } catch (error) {
    console.error("Could not delete teacher:", error);
    showTeacherMessage(error.message || "Could not delete teacher.", true);
  }
}

async function loadTeachers() {
  const params = new URLSearchParams();
  const search = searchInput.value.trim();
  const subject = subjectFilter.value.trim();

  if (search) params.set("search", search);
  if (subject) params.set("subject", subject);

  const queryString = params.toString();
  const url = queryString ? `/api/teachers?${queryString}` : "/api/teachers";

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const teachers = await response.json();

    if (!search && !subject) {
      updateTeacherSummary(teachers);
      populateSubjectFilter(teachers);
    }

    const visibleTeachers = teachers.filter((t) => {
      const hasClass = Boolean((t.assignedClass || "").trim());
      if (activeQuickFilter === "assigned") return hasClass;
      if (activeQuickFilter === "unassigned") return !hasClass;
      return true;
    });

    teachersCountBadge.textContent = `${visibleTeachers.length} ${
      visibleTeachers.length === 1 ? "record" : "records"
    }`;
    teachersTableBody.replaceChildren();

    if (visibleTeachers.length === 0) {
      teachersTableBody.innerHTML =
        '<tr><td colspan="10" class="empty-cell">No teacher records match the current filter.</td></tr>';
      return;
    }

    visibleTeachers.forEach((teacher) => {
      const row = document.createElement("tr");

      addTeacherCell(row, teacher.id);
      addTeacherCell(row, teacher.name);
      addTeacherCell(row, teacher.employeeId);

      const subjectCell = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "subject-pill";
      badge.textContent = teacher.subject || "-";
      subjectCell.appendChild(badge);
      row.appendChild(subjectCell);

      addTeacherCell(row, teacher.assignedClass);
      addTeacherCell(row, teacher.phone);
      addTeacherCell(row, teacher.email);
      addTeacherCell(row, teacher.joiningDate);
      addTeacherCell(row, formatSalary(teacher.monthlySalary));

      const actionCell = document.createElement("td");
      const actionGroup = document.createElement("div");
      actionGroup.className = "action-group";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-sm btn-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEditTeacher(teacher));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn-sm btn-delete";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteTeacher(teacher));

      actionGroup.append(editBtn, deleteBtn);
      actionCell.appendChild(actionGroup);
      row.appendChild(actionCell);

      teachersTableBody.appendChild(row);
    });
  } catch (error) {
    console.error("Could not load teachers:", error);
    teachersTableBody.innerHTML =
      '<tr><td colspan="10" class="empty-cell">Could not load teachers. Make sure the Go API is running.</td></tr>';
  }
}

teacherForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const isEditing = editingTeacherId !== null;
  submitBtn.disabled = true;
  showTeacherMessage(isEditing ? "Updating teacher..." : "Registering teacher...");

  const teacher = {
    name: document.getElementById("name").value,
    employeeId: document.getElementById("employee-id").value,
    phone: document.getElementById("phone").value,
    email: document.getElementById("email").value,
    subject: document.getElementById("subject").value,
    assignedClass: document.getElementById("assigned-class").value,
    joiningDate: document.getElementById("joining-date").value,
    monthlySalary: Number(document.getElementById("monthly-salary").value || 0),
  };

  try {
    const endpoint = isEditing
      ? `/api/teachers?id=${editingTeacherId}`
      : "/api/teachers";
    const method = isEditing ? "PUT" : "POST";

    const response = await fetch(endpoint, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(teacher),
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage);
    }

    resetTeacherFormMode();
    showTeacherMessage(
      isEditing
        ? "Teacher updated successfully."
        : "Teacher registered successfully."
    );
    await loadTeachers();
  } catch (error) {
    console.error("Could not save teacher:", error);
    showTeacherMessage(error.message || "Could not save teacher.", true);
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

printTeachersBtn.addEventListener("click", () => window.print());

cancelEditBtn.addEventListener("click", () => {
  resetTeacherFormMode();
  showTeacherMessage("Edit cancelled.");
});

quickFilterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    quickFilterChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeQuickFilter = chip.dataset.quickFilter || "all";
    loadTeachers();
  });
});

searchInput.addEventListener("input", loadTeachers);
subjectFilter.addEventListener("change", loadTeachers);

resetFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  subjectFilter.value = "";
  activeQuickFilter = "all";
  quickFilterChips.forEach((c) =>
    c.classList.toggle("active", c.dataset.quickFilter === "all")
  );
  loadTeachers();
});

setupSidebarToggle();
loadTeachers();