const feeForm = document.getElementById("fee-form");
const feeFormMessage = document.getElementById("form-message");
const feesTableBody = document.getElementById("fees-table-body");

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
      summary.dueStudents;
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

    const payments = await response.json();
    feesTableBody.replaceChildren();

    payments.forEach((payment) => {
      const row = document.createElement("tr");

      addFeeCell(row, payment.id);
      addFeeCell(row, payment.studentName);
      addFeeCell(row, payment.studentId);
      addFeeCell(row, payment.feeType);
      addFeeCell(row, payment.month);
      addFeeCell(row, formatCurrency(payment.totalAmount));
      addFeeCell(row, formatCurrency(payment.paidAmount));
      addFeeCell(row, formatCurrency(payment.dueAmount));
      row.appendChild(createPaymentStatus(payment.paymentStatus));

      feesTableBody.appendChild(row);
    });
  } catch (error) {
    console.error("Could not load fee payments:", error);
    feesTableBody.innerHTML =
      '<tr><td colspan="9">Could not load payment history. Make sure the Go API is running.</td></tr>';
  }
}

feeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showFeeMessage("Recording payment...");

  const payment = {
    studentName: document.getElementById("student-name").value,
    studentId: document.getElementById("student-id").value,
    feeType: document.getElementById("fee-type").value,
    month: document.getElementById("month").value,
    totalAmount: Number(document.getElementById("total-amount").value),
    discount: Number(document.getElementById("discount").value || 0),
    fine: Number(document.getElementById("fine").value || 0),
    paidAmount: Number(document.getElementById("paid-amount").value),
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
    document.getElementById("discount").value = 0;
    document.getElementById("fine").value = 0;
    document.getElementById("payment-date").value =
      new Date().toISOString().slice(0, 10);

    showFeeMessage("Payment recorded successfully.");
    await loadFees();
    await loadFeesSummary();
  } catch (error) {
    console.error("Could not record payment:", error);
    showFeeMessage(error.message || "Could not record payment.", true);
  }
});

document.getElementById("payment-date").value =
  new Date().toISOString().slice(0, 10);

loadFees();
loadFeesSummary();