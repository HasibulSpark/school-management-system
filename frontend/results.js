const resultForm = document.getElementById("result-form");
const formCard = document.getElementById("form-card");
const toggleFormBtn = document.getElementById("toggle-form-btn");
const printResultsBtn = document.getElementById("print-results-btn");
const formHeading = document.getElementById("form-heading");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const resultFormMessage = document.getElementById("form-message");
const resultsTableBody = document.getElementById("results-table-body");
const resultsCountBadge = document.getElementById("results-count-badge");

const classSelect = document.getElementById("class-select");
const studentSelect = document.getElementById("student-select");
const examSelect = document.getElementById("exam-select");

const studentIdInput = document.getElementById("student-id");
const rollInput = document.getElementById("roll");
const sectionInput = document.getElementById("section");
const subjectInput = document.getElementById("subject");
const fullMarksInput = document.getElementById("full-marks");
const obtainedMarksInput = document.getElementById("obtained-marks");

const gradePreviewBox = document.getElementById("grade-preview");
const previewPercentage = document.getElementById("preview-percentage");
const previewGrade = document.getElementById("preview-grade");
const previewGpa = document.getElementById("preview-gpa");

const searchInput = document.getElementById("search-input");
const classFilter = document.getElementById("class-filter");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const gradeFilterChips = document.querySelectorAll("[data-grade-filter]");

const summaryTotalResults = document.getElementById("summary-total-results");
const summaryPassRate = document.getElementById("summary-pass-rate");
const summaryAvgGpa = document.getElementById("summary-avg-gpa");

let allStudents = [];
let allExams = [];
let editingResultId = null;
let activeGradeFilter = "all";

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
  toggleFormBtn.textContent = visible ? "Hide Form" : "+ Enter Marks";
}

function showResultMessage(message, isError = false) {
  resultFormMessage.textContent = message;
  resultFormMessage.className = isError
    ? "message error-message"
    : "message success-message";
}

function formatStudentCode(student) {
  if (student.studentId) {
    return student.studentId;
  }
  return `S-${String(student.id).padStart(3, "0")}`;
}

function calculateGradePreview(obtained, full) {
  if (!Number.isFinite(obtained) || !Number.isFinite(full) || full <= 0 || obtained < 0) {
    return null;
  }
  if (obtained > full) {
    return { invalid: true, percentage: "Exceeds full marks", grade: "Invalid", gpa: "-" };
  }

  const pct = (obtained / full) * 100;
  let grade = "F";
  let gpa = 0.0;

  if (pct >= 80) {
    grade = "A+";
    gpa = 5.0;
  } else if (pct >= 70) {
    grade = "A";
    gpa = 4.0;
  } else if (pct >= 60) {
    grade = "A-";
    gpa = 3.5;
  } else if (pct >= 50) {
    grade = "B";
    gpa = 3.0;
  } else if (pct >= 40) {
    grade = "C";
    gpa = 2.0;
  } else if (pct >= 33) {
    grade = "D";
    gpa = 1.0;
  }

  return {
    invalid: false,
    percentage: `${pct.toFixed(1)}%`,
    grade,
    gpa: gpa.toFixed(2),
  };
}

function updateLiveGradePreview() {
  const full = Number(fullMarksInput.value);
  const rawObtained = obtainedMarksInput.value.trim();

  if (rawObtained === "" || !full) {
    gradePreviewBox.hidden = true;
    gradePreviewBox.classList.remove("invalid");
    return;
  }

  const preview = calculateGradePreview(Number(rawObtained), full);
  if (!preview) {
    gradePreviewBox.hidden = true;
    gradePreviewBox.classList.remove("invalid");
    return;
  }

  gradePreviewBox.hidden = false;
  gradePreviewBox.classList.toggle("invalid", preview.invalid);
  previewPercentage.textContent = preview.percentage;
  previewGrade.textContent = preview.grade;
  previewGpa.textContent = preview.gpa;
}

function getGradeBadgeClass(grade) {
  if (grade === "A+" || grade === "A" || grade === "A-") {
    return "grade-high";
  }
  if (grade === "F") {
    return "grade-fail";
  }
  return "grade-mid";
}

function populateClassDropdowns() {
  const classes = Array.from(
    new Set([
      ...allStudents.map((s) => (s.class || "").trim()),
      ...allExams.map((e) => (e.class || "").trim()),
    ].filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const currentFormClass = classSelect.value;
  classSelect.replaceChildren();

  const defaultFormOpt = document.createElement("option");
  defaultFormOpt.value = "";
  defaultFormOpt.textContent = classes.length ? "Select Class" : "No classes found";
  classSelect.appendChild(defaultFormOpt);

  classes.forEach((cls) => {
    const opt = document.createElement("option");
    opt.value = cls;
    opt.textContent = `Class ${cls}`;
    classSelect.appendChild(opt);
  });

  if (classes.includes(currentFormClass)) {
    classSelect.value = currentFormClass;
  }

  const currentFilterClass = classFilter.value;
  classFilter.replaceChildren();

  const defaultFilterOpt = document.createElement("option");
  defaultFilterOpt.value = "";
  defaultFilterOpt.textContent = "All Classes";
  classFilter.appendChild(defaultFilterOpt);

  classes.forEach((cls) => {
    const opt = document.createElement("option");
    opt.value = cls;
    opt.textContent = `Class ${cls}`;
    classFilter.appendChild(opt);
  });

  if (classes.includes(currentFilterClass)) {
    classFilter.value = currentFilterClass;
  }
}

function populateStudentsForClass(selectedClass, selectedSection = "") {
  studentSelect.replaceChildren();
  studentIdInput.value = "";
  rollInput.value = "";
  sectionInput.value = selectedSection || "";

  if (!selectedClass) {
    studentSelect.disabled = true;
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Select a class first";
    studentSelect.appendChild(opt);
    return;
  }

  const matchingStudents = allStudents.filter(
    (s) => (s.class || "").trim().toLowerCase() === selectedClass.toLowerCase()
  );

  studentSelect.disabled = false;
  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = matchingStudents.length
    ? "Select Student"
    : "No registered students in this class";
  studentSelect.appendChild(defaultOpt);

  matchingStudents.forEach((student) => {
    const opt = document.createElement("option");
    opt.value = String(student.id);
    const code = formatStudentCode(student);
    opt.textContent = `${student.name} (${code} | Roll: ${student.roll || "-"}, Sec: ${student.section || "-"})`;
    studentSelect.appendChild(opt);
  });
}

function populateExamsForClass(selectedClass, selectedSection = "") {
  const previousExamId = examSelect.value;
  examSelect.replaceChildren();

  let filteredExams = allExams;
  if (selectedClass) {
    const classMatches = allExams.filter(
      (e) => (e.class || "").trim().toLowerCase() === selectedClass.toLowerCase()
    );
    if (classMatches.length > 0) {
      filteredExams = classMatches;
    }
  }

  if (selectedSection) {
    const sectionMatches = filteredExams.filter(
      (e) =>
        !(e.section || "").trim() ||
        (e.section || "").trim().toLowerCase() === selectedSection.toLowerCase()
    );
    if (sectionMatches.length > 0) {
      filteredExams = sectionMatches;
    }
  }

  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = filteredExams.length
    ? "Select Exam Schedule"
    : "No exams scheduled";
  examSelect.appendChild(defaultOpt);

  filteredExams.forEach((exam) => {
    const opt = document.createElement("option");
    opt.value = String(exam.id);
    const secLabel = exam.section ? `-${exam.section}` : "";
    opt.textContent = `${exam.examName} — ${exam.subject} (Class ${exam.class}${secLabel}, Full: ${exam.fullMarks})`;
    examSelect.appendChild(opt);
  });

  if (filteredExams.some((e) => String(e.id) === previousExamId)) {
    examSelect.value = previousExamId;
    handleExamSelectionChange();
  } else {
    subjectInput.value = "";
    fullMarksInput.value = "";
    obtainedMarksInput.removeAttribute("max");
    updateLiveGradePreview();
  }
}

function handleStudentSelectionChange() {
  const studentId = Number(studentSelect.value);
  const student = allStudents.find((s) => s.id === studentId);

  if (!student) {
    studentIdInput.value = "";
    rollInput.value = "";
    sectionInput.value = "";
    return;
  }

  studentIdInput.value = formatStudentCode(student);
  rollInput.value = student.roll || "";
  sectionInput.value = student.section || "";

  populateExamsForClass(student.class, student.section);
}

function handleExamSelectionChange() {
  const examId = Number(examSelect.value);
  const exam = allExams.find((e) => e.id === examId);

  if (!exam) {
    subjectInput.value = "";
    fullMarksInput.value = "";
    obtainedMarksInput.removeAttribute("max");
    updateLiveGradePreview();
    return;
  }

  subjectInput.value = exam.subject || "";
  fullMarksInput.value = exam.fullMarks || "";
  if (exam.fullMarks) {
    obtainedMarksInput.max = String(exam.fullMarks);
  }
  updateLiveGradePreview();
}

function updateResultSummary(results) {
  summaryTotalResults.textContent = results.length.toLocaleString();

  if (results.length === 0) {
    summaryPassRate.textContent = "0%";
    summaryAvgGpa.textContent = "0.00";
    return;
  }

  const passedCount = results.filter((r) => r.grade && r.grade !== "F").length;
  const passRate = (passedCount / results.length) * 100;
  summaryPassRate.textContent = `${passRate.toFixed(0)}%`;

  const totalGpa = results.reduce((sum, r) => sum + Number(r.gpa || 0), 0);
  summaryAvgGpa.textContent = (totalGpa / results.length).toFixed(2);
}

function startEditResult(record) {
  editingResultId = record.id;
  setFormVisible(true);
  formHeading.textContent = `Edit Result Record (#${record.id})`;
  submitBtn.textContent = "Update Marks and Grade";
  cancelEditBtn.hidden = false;

  classSelect.value = record.class || "";
  populateStudentsForClass(record.class, record.section);
  populateExamsForClass(record.class, record.section);

  const matchedStudent = allStudents.find(
    (s) =>
      formatStudentCode(s).toLowerCase() === (record.studentId || "").toLowerCase() ||
      (s.name || "").toLowerCase() === (record.studentName || "").toLowerCase()
  );

  if (matchedStudent) {
    studentSelect.value = String(matchedStudent.id);
  } else {
    const fallbackStudentOpt = document.createElement("option");
    fallbackStudentOpt.value = `custom:${record.studentName}`;
    fallbackStudentOpt.textContent = `${record.studentName} (${record.studentId})`;
    studentSelect.appendChild(fallbackStudentOpt);
    studentSelect.value = fallbackStudentOpt.value;
  }

  const matchedExam = allExams.find(
    (e) =>
      (e.examName || "").toLowerCase() === (record.examName || "").toLowerCase() &&
      (e.subject || "").toLowerCase() === (record.subject || "").toLowerCase()
  );

  if (matchedExam) {
    examSelect.value = String(matchedExam.id);
  } else {
    const fallbackExamOpt = document.createElement("option");
    fallbackExamOpt.value = `custom:${record.examName}`;
    fallbackExamOpt.textContent = `${record.examName} — ${record.subject}`;
    examSelect.appendChild(fallbackExamOpt);
    examSelect.value = fallbackExamOpt.value;
  }

  studentIdInput.value = record.studentId || "";
  rollInput.value = record.roll || "";
  sectionInput.value = record.section || "";
  subjectInput.value = record.subject || "";
  fullMarksInput.value = record.fullMarks || "";
  obtainedMarksInput.value = record.obtainedMarks ?? "";
  if (record.fullMarks) {
    obtainedMarksInput.max = String(record.fullMarks);
  }

  updateLiveGradePreview();
  formCard.scrollIntoView({ behavior: "smooth", block: "start" });
  obtainedMarksInput.focus();
  showResultMessage(`Editing marks for ${record.studentName} (${record.subject}).`);
}

function resetResultFormMode() {
  editingResultId = null;
  resultForm.reset();
  populateStudentsForClass("");
  populateExamsForClass("");
  updateLiveGradePreview();
  formHeading.textContent = "Enter Student Marks";
  submitBtn.textContent = "Save Marks and Calculate Grade";
  cancelEditBtn.hidden = true;
}

async function deleteResult(record) {
  const confirmed = window.confirm(
    `Delete ${record.subject} result for ${record.studentName} (${record.examName})?`
  );
  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(`/api/results/${record.id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage || "Could not delete result record");
    }

    if (editingResultId === record.id) {
      resetResultFormMode();
    }

    showResultMessage("Result record deleted successfully.");
    await loadResults();
  } catch (error) {
    console.error("Could not delete result:", error);
    showResultMessage(error.message || "Could not delete result record.", true);
  }
}

async function loadResults() {
  const params = new URLSearchParams();
  const search = searchInput.value.trim();
  const cls = classFilter.value.trim();

  if (search) params.set("search", search);
  if (cls) params.set("class", cls);

  const queryString = params.toString();
  const url = queryString ? `/api/results?${queryString}` : "/api/results";

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const results = await response.json();

    if (!search && !cls) {
      updateResultSummary(results);
    }

    const visibleResults = results.filter((r) => {
      if (activeGradeFilter === "top") return r.grade === "A+" || r.grade === "A";
      if (activeGradeFilter === "passed") return r.grade && r.grade !== "F";
      if (activeGradeFilter === "failed") return r.grade === "F";
      return true;
    });

    resultsCountBadge.textContent = `${visibleResults.length} ${
      visibleResults.length === 1 ? "result" : "results"
    }`;
    resultsTableBody.replaceChildren();

    if (visibleResults.length === 0) {
      resultsTableBody.innerHTML =
        '<tr><td colspan="9" class="empty-cell">No result records match the current filter.</td></tr>';
      return;
    }

    visibleResults.forEach((record) => {
      const row = document.createElement("tr");

      const idCell = document.createElement("td");
      idCell.textContent = record.id;
      row.appendChild(idCell);

      const examCell = document.createElement("td");
      examCell.textContent = record.examName || "-";
      row.appendChild(examCell);

      const studentCell = document.createElement("td");
      studentCell.textContent = `${record.studentName} (${record.studentId})`;
      row.appendChild(studentCell);

      const classCell = document.createElement("td");
      const secText = record.section ? ` - ${record.section}` : "";
      const rollText = record.roll ? ` (Roll ${record.roll})` : "";
      classCell.textContent = `${record.class}${secText}${rollText}`;
      row.appendChild(classCell);

      const subjectCell = document.createElement("td");
      subjectCell.textContent = record.subject || "-";
      row.appendChild(subjectCell);

      const marksCell = document.createElement("td");
      marksCell.textContent = `${record.obtainedMarks} / ${record.fullMarks}`;
      row.appendChild(marksCell);

      const gradeCell = document.createElement("td");
      const gradeBadge = document.createElement("span");
      gradeBadge.className = `grade-badge ${getGradeBadgeClass(record.grade)}`;
      gradeBadge.textContent = record.grade || "-";
      gradeCell.appendChild(gradeBadge);
      row.appendChild(gradeCell);

      const gpaCell = document.createElement("td");
      gpaCell.textContent = Number(record.gpa || 0).toFixed(2);
      row.appendChild(gpaCell);

      const actionCell = document.createElement("td");
      const actionGroup = document.createElement("div");
      actionGroup.className = "action-group";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-sm btn-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEditResult(record));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn-sm btn-delete";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteResult(record));

      actionGroup.append(editBtn, deleteBtn);
      actionCell.appendChild(actionGroup);
      row.appendChild(actionCell);

      resultsTableBody.appendChild(row);
    });
  } catch (error) {
    console.error("Could not load results:", error);
    resultsTableBody.innerHTML =
      '<tr><td colspan="9" class="empty-cell">Could not load result records. Make sure the Go API is running.</td></tr>';
  }
}

async function initializeReferenceData() {
  try {
    const [studentsRes, examsRes] = await Promise.all([
      fetch("/api/students"),
      fetch("/api/exams"),
    ]);

    if (studentsRes.ok) {
      allStudents = await studentsRes.json();
    }
    if (examsRes.ok) {
      allExams = await examsRes.json();
    }

    populateClassDropdowns();
    populateExamsForClass("");

    const urlParams = new URLSearchParams(window.location.search);
    const preselectedExamId = Number(urlParams.get("examId"));
    if (preselectedExamId > 0) {
      const targetExam = allExams.find((e) => e.id === preselectedExamId);
      if (targetExam) {
        setFormVisible(true);
        classSelect.value = targetExam.class;
        populateStudentsForClass(targetExam.class, targetExam.section);
        populateExamsForClass(targetExam.class, targetExam.section);
        examSelect.value = String(targetExam.id);
        handleExamSelectionChange();
      }
    }
  } catch (error) {
    console.error("Could not load reference data:", error);
    showResultMessage("Could not load students or exams from API.", true);
  }
}

classSelect.addEventListener("change", () => {
  const selectedClass = classSelect.value;
  populateStudentsForClass(selectedClass);
  populateExamsForClass(selectedClass);
});

studentSelect.addEventListener("change", handleStudentSelectionChange);
examSelect.addEventListener("change", handleExamSelectionChange);
obtainedMarksInput.addEventListener("input", updateLiveGradePreview);

resultForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const selectedStudentVal = studentSelect.value;
  let studentName = "";
  if (selectedStudentVal.startsWith("custom:")) {
    studentName = selectedStudentVal.slice("custom:".length);
  } else {
    const matchedStudent = allStudents.find(
      (s) => s.id === Number(selectedStudentVal)
    );
    studentName = matchedStudent ? matchedStudent.name : "";
  }

  const selectedExamVal = examSelect.value;
  let examName = "";
  if (selectedExamVal.startsWith("custom:")) {
    examName = selectedExamVal.slice("custom:".length);
  } else {
    const matchedExam = allExams.find((e) => e.id === Number(selectedExamVal));
    examName = matchedExam ? matchedExam.examName : "";
  }

  const payload = {
    examName,
    studentName,
    studentId: studentIdInput.value,
    roll: rollInput.value,
    class: classSelect.value,
    section: sectionInput.value,
    subject: subjectInput.value,
    fullMarks: Number(fullMarksInput.value),
    obtainedMarks: Number(obtainedMarksInput.value),
  };

  if (!payload.studentName || !payload.examName) {
    showResultMessage("Please select both a student and an exam schedule.", true);
    return;
  }

  const isEditing = editingResultId !== null;
  submitBtn.disabled = true;
  showResultMessage(isEditing ? "Updating marks..." : "Saving marks and calculating grade...");

  try {
    const endpoint = isEditing
      ? `/api/results/${editingResultId}`
      : "/api/results";
    const method = isEditing ? "PUT" : "POST";

    const response = await fetch(endpoint, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage);
    }

    const saved = await response.json();
    resetResultFormMode();
    showResultMessage(
      isEditing
        ? `Updated ${saved.studentName}: Grade ${saved.grade} (GPA ${Number(saved.gpa).toFixed(2)}).`
        : `Saved ${saved.studentName}: Grade ${saved.grade} (GPA ${Number(saved.gpa).toFixed(2)}).`
    );
    await loadResults();
  } catch (error) {
    console.error("Could not save result:", error);
    showResultMessage(error.message || "Could not save result.", true);
  } finally {
    submitBtn.disabled = false;
  }
});

toggleFormBtn.addEventListener("click", () => {
  const willShow = formCard.hidden;
  setFormVisible(willShow);
  if (willShow) {
    classSelect.focus();
  }
});

printResultsBtn.addEventListener("click", () => window.print());

cancelEditBtn.addEventListener("click", () => {
  resetResultFormMode();
  showResultMessage("Edit cancelled.");
});

gradeFilterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    gradeFilterChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeGradeFilter = chip.dataset.gradeFilter || "all";
    loadResults();
  });
});

searchInput.addEventListener("input", loadResults);
classFilter.addEventListener("change", loadResults);

resetFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  classFilter.value = "";
  activeGradeFilter = "all";
  gradeFilterChips.forEach((c) =>
    c.classList.toggle("active", c.dataset.gradeFilter === "all")
  );
  loadResults();
});

setupSidebarToggle();
Promise.all([initializeReferenceData(), loadResults()]);