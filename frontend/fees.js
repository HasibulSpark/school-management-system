const feeForm = document.getElementById("fee-form");
const formCard = document.getElementById("form-card");
const toggleFormBtn = document.getElementById("toggle-form-btn");
const printFeesBtn = document.getElementById("print-fees-btn");
const clearFormBtn = document.getElementById("clear-form-btn");
const submitBtn = document.getElementById("submit-btn");
const feeFormMessage = document.getElementById("form-message");
const feesTableBody = document.getElementById("fees-table-body");
const feesCountBadge = document.getElementById("fees-count-badge");

const studentAutofill = document.getElementById("student-autofill");
const totalAmountInput = document.getElementById("total-amount");
const discountInput = document.getElementById("discount");
const fineInput = document.getElementById("fine");
const paidAmountInput = document.getElementById("paid-amount");

const feePreviewBox = document.getElementById("fee-preview");
const previewPayable = document.getElementById("preview-payable");
const previewDue = document.getElementById("preview-due");
const previewStatus = document.getElementById("preview-status");

const searchInput = document.getElementById("search-input");
const feeTypeFilter = document.getElementById("fee-type-filter");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const paymentFilterChips = document.querySelectorAll("[data-payment-filter]");

let allPayments = [];
let registeredStudents = [];
let activePaymentFilter = "all";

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
  toggleFormBtn.textContent = visible ? "Hide Form" : "+ Record Payment";
}

function showFeeMessage(message, isError = false) {
  feeFormMessage.textContent = message;
  feeFormMessage.className = isError
    ? "message error-message"
    : "message success-message";
}

function addFeeCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value || "-";
  row.appendChild(cell);
}

function formatCurrency(amount) {
  return `BDT ${Number(amount || 0).toLocaleString()}`;
}

function createPaymentStatus(status) {
  const cell = document.createElement("td");
  const badge = document.createElement("span");

  badge.textContent = status;
  badge.className = `payment-status ${status}`;

  cell.appendChild(badge);
  return cell;
}

function updateLiveFeePreview() {
  const rawTotal = totalAmountInput.value.trim();
  if (rawTotal === "") {
    feePreviewBox.hidden = true;
    feePreviewBox.classList.remove("invalid");
    return;
  }

  const total = Number(rawTotal || 0);
  const discount = Number(discountInput.value || 0);
  const fine = Number(fineInput.value || 0);
  const paid = Number(paidAmountInput.value || 0);

  const payable = total - discount + fine;
  const due = payable - paid;

  feePreviewBox.hidden = false;

  if (payable <= 0 || due < 0) {
    feePreviewBox.classList.add("invalid");
    previewPayable.textContent = formatCurrency(Math.max(payable, 0));
    previewDue.textContent = due < 0 ? "Exceeds payable amount" : formatCurrency(0);
    previewStatus.textContent = "Invalid";
    return;
  }

  feePreviewBox.classList.remove("invalid");
  previewPayable.textContent = formatCurrency(payable);
  previewDue.textContent = formatCurrency(due);

  if (due === 0) {
    previewStatus.textContent = "Paid";
  } else if (paid === 0) {
    previewStatus.textContent = "Unpaid";
  } else {
    previewStatus.textContent = "Partial";
  }
}

function renderFeesTable() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedType = feeTypeFilter.value.trim().toLowerCase();

  const filtered = allPayments.filter((payment) => {
    if (
      activePaymentFilter !== "all" &&
      payment.paymentStatus !== activePaymentFilter
    ) {
      return false;
    }
    if (
      selectedType &&
      (payment.feeType || "").trim().toLowerCase() !== selectedType
    ) {
      return false;
    }
    if (!query) return true;

    const haystack = [
      payment.studentName,
      payment.studentId,
      payment.feeType,
      payment.month,
      payment.paymentStatus,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });

  feesCountBadge.textContent = `${filtered.length} ${
    filtered.length === 1 ? "payment" : "payments"
  }`;
  feesTableBody.replaceChildren();

  if (filtered.length === 0) {
    feesTableBody.innerHTML =
      '<tr><td colspan="10" class="empty-cell">No fee payments match the current filter.</td></tr>';
    return;
  }

  filtered.forEach((payment) => {
    const row = document.createElement("tr");

    addFeeCell(row, payment.id);
    addFeeCell(row, payment.studentName);
    addFeeCell(row, payment.studentId);
    addFeeCell(row, payment.feeType);
    addFeeCell(row, payment.month);
    addFeeCell(row, formatCurrency(payment.totalAmount));
    addFeeCell(row, formatCurrency(payment.paidAmount));
    addFeeCell(row, formatCurrency(payment.dueAmount));
    addFeeCell(row, payment.paymentDate);
    row.appendChild(createPaymentStatus(payment.paymentStatus));

    feesTableBody.appendChild(row);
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
      const code = `S-${String(student.id).padStart(3, "0")}`;
      const opt = document.createElement("option");
      opt.value = String(student.id);
      opt.textContent = `${student.name} (${code} | Class ${student.class}-${student.section})`;
      studentAutofill.appendChild(opt);
    });
  } catch (error) {
    console.error("Could not load student helper list:", error);
  }
}

async function loadFeesSummary() {
  try {
    const response = await fetch("/api/fees/summary");

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const summary = await response.json();

    document.getElementById("summary-collected").textContent =
      formatCurrency(summary.totalCollected);
    document.getElementById("summary-due").textContent =
      formatCurrency(summary.totalDue);
    document.getElementById("summary-due-students").textContent =
      Number(summary.dueStudents || 0).toLocaleString();
  } catch (error) {
    console.error("Could not load fee summary:", error);
  }
}

async function loadFees() {
  try {
    const response = await fetch("/api/fees");

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    allPayments = await response.json();
    renderFeesTable();
  } catch (error) {
    console.error("Could not load fee payments:", error);
    feesTableBody.innerHTML =
      '<tr><td colspan="10" class="empty-cell">Could not load payment history. Make sure the Go API is running.</td></tr>';
  }
}

studentAutofill.addEventListener("change", () => {
  const selectedId = Number(studentAutofill.value);
  const student = registeredStudents.find((s) => s.id === selectedId);
  if (!student) return;

  document.getElementById("student-name").value = student.name || "";
  document.getElementById("student-id").value = `S-${String(student.id).padStart(3, "0")}`;
});

[totalAmountInput, discountInput, fineInput, paidAmountInput].forEach((input) => {
  input.addEventListener("input", updateLiveFeePreview);
});

feeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitBtn.disabled = true;
  showFeeMessage("Recording payment...");

  const payment = {
    studentName: document.getElementById("student-name").value,
    studentId: document.getElementById("student-id").value,
    feeType: document.getElementById("fee-type").value,
    month: document.getElementById("month").value,
    totalAmount: Number(totalAmountInput.value),
    discount: Number(discountInput.value || 0),
    fine: Number(fineInput.value || 0),
    paidAmount: Number(paidAmountInput.value),
    paymentDate: document.getElementById("payment-date").value,
  };

  try {
    const response = await fetch("/api/fees", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payment),
    });

    if (!response.ok) {
      const errorMessage = await response.text();
      throw new Error(errorMessage);
    }

    feeForm.reset();
    discountInput.value = 0;
    fineInput.value = 0;
    document.getElementById("payment-date").value =
      new Date().toISOString().slice(0, 10);
    updateLiveFeePreview();

    showFeeMessage("Payment recorded successfully.");
    await Promise.all([loadFees(), loadFeesSummary()]);
  } catch (error) {
    console.error("Could not record payment:", error);
    showFeeMessage(error.message || "Could not record payment.", true);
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

printFeesBtn.addEventListener("click", () => window.print());

clearFormBtn.addEventListener("click", () => {
  feeForm.reset();
  discountInput.value = 0;
  fineInput.value = 0;
  document.getElementById("payment-date").value =
    new Date().toISOString().slice(0, 10);
  updateLiveFeePreview();
  feeFormMessage.textContent = "";
});

paymentFilterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    paymentFilterChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activePaymentFilter = chip.dataset.paymentFilter || "all";
    renderFeesTable();
  });
});

searchInput.addEventListener("input", renderFeesTable);
feeTypeFilter.addEventListener("change", renderFeesTable);

resetFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  feeTypeFilter.value = "";
  activePaymentFilter = "all";
  paymentFilterChips.forEach((c) =>
    c.classList.toggle("active", c.dataset.paymentFilter === "all")
  );
  renderFeesTable();
});

document.getElementById("payment-date").value =
  new Date().toISOString().slice(0, 10);

setupSidebarToggle();
loadRegisteredStudentsHelper();
Promise.all([loadFees(), loadFeesSummary()]);