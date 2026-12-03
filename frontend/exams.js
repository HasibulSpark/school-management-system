const examForm = document.getElementById("exam-form");
const examFormMessage = document.getElementById("form-message");
const examsTableBody = document.getElementById("exams-table-body");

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

async function loadExams() {
  try {
    const response = await fetch("/api/exams");

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const exams = await response.json();
    examsTableBody.replaceChildren();

    exams.forEach((exam) => {
      const row = document.createElement("tr");

      addExamCell(row, exam.id);
      addExamCell(row, exam.examName);
      addExamCell(row, exam.class);
      addExamCell(row, exam.section);
      addExamCell(row, exam.subject);
      addExamCell(row, exam.examDate);
      addExamCell(row, exam.startTime);
      addExamCell(row, exam.fullMarks);

      examsTableBody.appendChild(row);
    });
  } catch (error) {
    console.error("Could not load exam schedule:", error);
    examsTableBody.innerHTML =
      '<tr><td colspan="8">Could not load exam schedule. Make sure the Go API is running.</td></tr>';
  }
}

examForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showExamMessage("Adding exam schedule...");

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
    const response = await fetch("/api/exams", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(exam),
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage);
    }

    examForm.reset();
    showExamMessage("Exam schedule added successfully.");
    await loadExams();
  } catch (error) {
    console.error("Could not add exam schedule:", error);
    showExamMessage(error.message || "Could not add exam schedule.", true);
  }
});

loadExams();