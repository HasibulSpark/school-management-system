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

function setGreetingAndDate() {
  const now = new Date();
  const hour = now.getHours();
  let greeting = "GOOD EVENING, ADMIN";

  if (hour < 12) {
    greeting = "GOOD MORNING, ADMIN";
  } else if (hour < 17) {
    greeting = "GOOD AFTERNOON, ADMIN";
  }

  const greetingEl = document.getElementById("welcome-greeting");
  const dateEl = document.getElementById("today-date");

  if (greetingEl) greetingEl.textContent = greeting;
  if (dateEl) {
    dateEl.textContent = now.toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
}

function setFallbackValues() {
  const ids = [
    "total-students",
    "total-teachers",
    "total-classes",
    "attendance-present",
    "attendance-absent",
    "attendance-late",
    "attendance-percent",
    "unpaid-amount",
    "unpaid-students",
  ];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = "—";
  });
}

async function loadDashboardSummary() {
  const errorBanner = document.getElementById("dashboard-error");
  if (errorBanner) errorBanner.hidden = true;

  try {
    const response = await fetch("/api/dashboard/summary");

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const summary = await response.json();
    const totals = summary.totals || {};
    const attendance = summary.attendance || {};
    const unpaidFees = summary.unpaidFees || {};

    const students = Number(totals.students || 0);
    const teachers = Number(totals.teachers || 0);
    const classes = totals.classes != null ? Number(totals.classes) : 11;

    document.getElementById("total-students").textContent = students.toLocaleString();
    document.getElementById("total-teachers").textContent = teachers.toLocaleString();
    document.getElementById("total-classes").textContent = classes.toLocaleString();

    const present = Number(attendance.present || 0);
    const absent = Number(attendance.absent || 0);
    const late = Number(attendance.late || 0);
    const totalMarked = present + absent + late;
    const presentPct = totalMarked > 0 ? Math.round((present / totalMarked) * 100) : 0;

    document.getElementById("attendance-present").textContent = present.toLocaleString();
    document.getElementById("attendance-absent").textContent = absent.toLocaleString();
    document.getElementById("attendance-late").textContent = late.toLocaleString();
    document.getElementById("attendance-percent").textContent = `${presentPct}%`;

    const ring = document.getElementById("attendance-ring");
    if (ring) {
      ring.style.setProperty("--present-pct", String(presentPct));
    }

    const unpaidCount = Number(unpaidFees.students || 0);
    const unpaidAmount = Number(unpaidFees.amount || 0);
    const currency = unpaidFees.currency || "BDT";

    document.getElementById("unpaid-students").textContent = unpaidCount.toLocaleString();
    document.getElementById("unpaid-amount").textContent =
      `${currency} ${unpaidAmount.toLocaleString()}`;

    const activitiesList = document.getElementById("recent-activities");
    const activities = Array.isArray(summary.recentActivities)
      ? summary.recentActivities
      : [];

    activitiesList.replaceChildren();

    if (activities.length === 0) {
      const emptyItem = document.createElement("li");
      emptyItem.className = "empty-activity";
      emptyItem.textContent = "No recent activities recorded yet.";
      activitiesList.appendChild(emptyItem);
      return;
    }

    activities.forEach((activity) => {
      const item = document.createElement("li");
      item.textContent = `${activity.time || "Just now"} — ${activity.description || ""}`;
      activitiesList.appendChild(item);
    });
  } catch (error) {
    console.error("Could not load dashboard summary:", error);
    setFallbackValues();

    if (errorBanner) {
      errorBanner.hidden = false;
    }

    const activitiesList = document.getElementById("recent-activities");
    activitiesList.replaceChildren();
    const errorItem = document.createElement("li");
    errorItem.className = "empty-activity";
    errorItem.textContent = "Unable to connect to the server.";
    activitiesList.appendChild(errorItem);
  }
}

document.getElementById("retry-dashboard")?.addEventListener("click", loadDashboardSummary);

setupSidebarToggle();
setGreetingAndDate();
loadDashboardSummary();