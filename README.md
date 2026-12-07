# Border Guard Public School and College, Sylhet — School Management System

A full-stack web application built to digitize daily academic and administrative operations for **Border Guard Public School and College (BGPSC), Sylhet**. The system brings student records, faculty management, daily attendance, exam scheduling, automated GPA grading, and fee tracking into one unified dashboard.

## Tech Stack

- **Backend:** Go (Golang) REST API (`net/http`, JSON)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (unified sidebar layout, live filters, and print-ready views)

## Implemented Modules

- **Admin Dashboard:** Real-time overview of total students, teachers, active classes, daily attendance summary, fee collection metrics, and upcoming exam schedules.
- **Student Management:** Student registration with formatted IDs (`S-001`), class/section/roll assignment, guardian contact records, quick class filter chips, live search, and a printable student directory.
- **Teacher Management:** Faculty profiles with employee IDs (`T-001`), subject and class assignments, monthly payroll tracking, inline editing/deletion, subject filters, and a printable faculty directory.
- **Attendance Management:** Daily roll call (`Present`, `Absent`, `Late`) with registered student auto-fill, status summary counters, date/class/status filters, and printable attendance sheets.
- **Examination Management:** Conflict-free exam routine creation (prevents duplicate scheduling for the same class, section, date, and time), automatic schedule status (`Upcoming`, `Today`, `Completed`), direct link to marks entry, and printable routines.
- **Results & Grading:** Subject-wise marks entry with real-time percentage, GPA (5.00 scale), and letter grade (`A+` to `F`) calculation, pass-rate and average GPA analytics, inline result updates, and printable marksheets.
- **Fees Management:** Fee collection across tuition, admission, exam, and transport categories with automatic net payable and due calculation (including discounts and fines), payment status tracking (`Paid`, `Partial`, `Unpaid`), and printable fee ledgers.

## Project Structure

```text
├── backend/          # Go HTTP server, REST API handlers, models, and validation logic
├── frontend/         # HTML pages, unified stylesheet, and client-side JavaScript modules
├── requirements.md   # Functional scope and module specifications
└── README.md         # Project overview and setup guide
```

## Running the Project Locally

1. Clone the repository and navigate into the project directory:

```bash
git clone <repository-url>
cd <project-folder>
```

2. Start the Go backend server:

```bash
go run .
```

> If `main.go` is located inside the `backend/` directory, run:
>
> ```bash
> cd backend && go run .
> ```

3. Open your browser and visit:

```text
http://localhost:8080
```

## Team

- **Hasibul** — [@HasibulSpark](https://github.com/HasibulSpark)
- **Maruf** — [@m-m-maruf](https://github.com/m-m-maruf)