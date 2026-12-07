# Project Requirements & Functional Scope

**Institution:** Border Guard Public School and College, Sylhet, Bangladesh  
**System:** Web-Based School Management System  
**Team:** Hasibul ([@HasibulSpark](https://github.com/HasibulSpark)), Maruf ([@m-m-maruf](https://github.com/m-m-maruf))

## Technology Stack

- **Backend:** Go (RESTful JSON API with server-side input validation and business rules)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (unified dashboard shell, responsive navigation, and print stylesheets)
- **Data Layer:** Structured in-memory store with persistence-ready models for database integration

## Version 1 Modules (Implemented)

### 1. Admin Dashboard
- Live summary counters for registered students, faculty members, active classes, attendance status, fee collection, and upcoming exams.
- Unified sidebar navigation across all operational modules.

### 2. Student Management
- Student registration with auto-formatted student IDs (`S-001`), date of birth, class, section, roll number, guardian details, and address.
- Instant live search and class-wise quick filtering with a printable student directory.

### 3. Teacher Management
- Faculty registration with employee IDs (`T-001`), contact information, subject specialization, assigned class/section, joining date, and monthly salary tracking.
- Full create, read, update, and delete (CRUD) support with assignment status filters and monthly payroll totals.

### 4. Attendance Management
- Daily attendance logging (`Present`, `Absent`, `Late`) with optional auto-fill from the registered student roster.
- Live status counters, date/class/status filtering, and printable attendance registers.

### 5. Examinations & Results Management
- Exam routine scheduling with server-side conflict detection for overlapping class/section exams.
- Automatic schedule status indicators (`Upcoming`, `Today`, `Completed`) and one-click navigation to marks entry.
- Marks entry with real-time and server-verified percentage, GPA (5.00 scale), and letter grade (`A+` to `F`) calculation, pass-rate statistics, inline record editing, and printable marksheets.

### 6. Fees Management
- Fee recording across multiple categories (`Monthly Tuition Fee`, `Admission Fee`, `Exam Fee`, `Transport Fee`).
- Automatic net payable and remaining due calculation supporting discounts and late fines, along with `Paid`, `Partial`, and `Unpaid` status tracking and printable payment ledgers.

## Planned Future Enhancements (Version 2)

- Role-based authentication and access control (Admin, Teacher, Student/Guardian portals).
- Persistent relational database integration (SQLite / PostgreSQL) for long-term archival.
- Automated PDF report card generation and SMS/email notifications for attendance and fee dues.

## Contributors

- **Hasibul** — [@HasibulSpark](https://github.com/HasibulSpark)
- **Maruf** — [@m-m-maruf](https://github.com/m-m-maruf)