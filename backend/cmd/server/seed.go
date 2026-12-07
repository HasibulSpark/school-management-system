package main

import (
	"fmt"
	"math/rand"
	"time"
)

// Sample data so every page and option has something to show.
// Dates are relative to the day the server starts, so "today",
// "upcoming" and "completed" always make sense. The random generator
// uses a fixed seed, so the same names and marks appear on every start.

var (
	seedFirstNamesBoy = []string{
		"Arafat", "Rafi", "Tanvir", "Sakib", "Mahin", "Fahim", "Rakib", "Nafis", "Siam", "Ayaan",
		"Tahmid", "Imran", "Rifat", "Shihab", "Zahid", "Mehedi", "Ashik", "Junaid", "Farhan", "Rayhan",
	}
	seedFirstNamesGirl = []string{
		"Nusrat", "Tasnim", "Sumaiya", "Raisa", "Anika", "Lamia", "Mahira", "Nabila", "Sadia", "Fariha",
		"Jannat", "Tahsin", "Ishrat", "Maliha", "Samiha", "Afsana", "Rumana", "Nadia", "Sharmin", "Tania",
	}
	seedLastNames = []string{
		"Rahman", "Hossain", "Ahmed", "Islam", "Chowdhury", "Uddin", "Karim", "Akter", "Sarker", "Hasan",
		"Miah", "Talukder", "Bhuiyan", "Siddique", "Alam", "Kabir", "Haque", "Mollah", "Sultana", "Jahan",
	}
	seedGuardianFirst = []string{"Md.", "Abdul", "Mohammad", "Shafiqul", "Nurul", "Jamal", "Kamal", "Anwar", "Mizanur", "Habibur"}
	seedAreas         = []string{
		"Zindabazar, Sylhet", "Amberkhana, Sylhet", "Shibganj, Sylhet", "Subidbazar, Sylhet", "Uposhohor, Sylhet",
		"Tilagor, Sylhet", "Ambarkhana, Sylhet", "Mirabazar, Sylhet", "Lamabazar, Sylhet", "Kumarpara, Sylhet",
	}
	seedSections        = []string{"A", "B"}
	seedStudentsPerSect = 6
)

// Four main subjects per class for the exam routine and results.
func seedSubjectsForClass(class int) []string {
	if class >= 9 {
		return []string{"Bangla", "English", "Mathematics", "Physics"}
	}
	return []string{"Bangla", "English", "Mathematics", "General Science"}
}

func init() {
	r := rand.New(rand.NewSource(2026))
	today := time.Now()
	day := func(offset int) string { return today.AddDate(0, 0, offset).Format("2006-01-02") }

	// ---------- Students: Class 1-12, Sections A and B, 6 students each ----------
	nameIndex := 0
	for class := 1; class <= 12; class++ {
		for _, section := range seedSections {
			for roll := 1; roll <= seedStudentsPerSect; roll++ {
				var first string
				if nameIndex%2 == 0 {
					first = seedFirstNamesBoy[(nameIndex/2)%len(seedFirstNamesBoy)]
				} else {
					first = seedFirstNamesGirl[(nameIndex/2)%len(seedFirstNamesGirl)]
				}
				last := seedLastNames[(nameIndex*7+class)%len(seedLastNames)]
				guardian := fmt.Sprintf("%s %s", seedGuardianFirst[(nameIndex*3)%len(seedGuardianFirst)], last)
				birthYear := today.Year() - (class + 5)
				dob := time.Date(birthYear, time.Month(1+r.Intn(12)), 1+r.Intn(28), 0, 0, 0, 0, time.UTC)

				students = append(students, Student{
					ID:            nextStudentID,
					Name:          fmt.Sprintf("%s %s", first, last),
					DateOfBirth:   dob.Format("2006-01-02"),
					Class:         fmt.Sprint(class),
					Section:       section,
					Roll:          fmt.Sprintf("%02d", roll),
					GuardianName:  guardian,
					GuardianPhone: fmt.Sprintf("017%08d", 10000000+nextStudentID*7919%90000000),
					Address:       seedAreas[nameIndex%len(seedAreas)],
				})
				nextStudentID++
				nameIndex++
			}
		}
	}

	// ---------- Teachers: one class teacher per class-section, plus 4 unassigned ----------
	extraSubjects := []string{"Mathematics", "English", "Bangla", "Physics"}
	teacherNames := []string{
		"Farzana Akter", "Mahmudul Hasan", "Shahnaz Parvin", "Rezaul Karim", "Nasrin Sultana", "Abul Kalam",
		"Rokeya Begum", "Habibur Rahman", "Dilruba Yasmin", "Kamrul Islam", "Salma Khatun", "Mostafa Kamal",
		"Shamima Nasrin", "Aminul Haque", "Taslima Akter", "Jahangir Alam", "Rehana Parvin", "Saiful Islam",
		"Laila Arjumand", "Monirul Hoque", "Shirin Akter", "Golam Mostafa", "Nazma Begum", "Tofayel Ahmed",
		"Sabina Yasmin", "Anisur Rahman", "Kohinoor Begum", "Delwar Hossain",
	}
	for i, name := range teacherNames {
		assigned := ""
		subject := extraSubjects[i%len(extraSubjects)]
		if i < 24 {
			class := i/2 + 1
			assigned = fmt.Sprintf("Class %d - Section %s", class, seedSections[i%2])
			// The class teacher teaches one of the subjects examined in that class.
			subject = seedSubjectsForClass(class)[(i/2+(i%2)*2)%4]
		}
		joining := time.Date(2012+i%12, time.Month(1+i%12), 1+(i*3)%27, 0, 0, 0, 0, time.UTC)
		teachers = append(teachers, Teacher{
			ID:            nextTeacherID,
			Name:          name,
			EmployeeID:    fmt.Sprintf("T-%03d", nextTeacherID),
			Phone:         fmt.Sprintf("0171%07d", 1000000+i*13577),
			Email:         fmt.Sprintf("teacher%02d@bgpsc.edu.bd", nextTeacherID),
			Subject:       subject,
			AssignedClass: assigned,
			JoiningDate:   joining.Format("2006-01-02"),
			MonthlySalary: float64(28000 + (i%8)*2500),
		})
		nextTeacherID++
	}

	// ---------- Attendance: last 14 days (Fridays off) including today ----------
	for offset := -14; offset <= 0; offset++ {
		date := today.AddDate(0, 0, offset)
		if date.Weekday() == time.Friday && offset != 0 {
			continue
		}
		for _, s := range students {
			status := "present"
			switch p := r.Intn(100); {
			case p < 8:
				status = "absent"
			case p < 15:
				status = "late"
			}
			attendanceRecords = append(attendanceRecords, AttendanceRecord{
				ID:          nextAttendanceID,
				Date:        date.Format("2006-01-02"),
				StudentName: s.Name,
				Roll:        s.Roll,
				Class:       s.Class,
				Section:     s.Section,
				Status:      status,
			})
			nextAttendanceID++
		}
	}

	// ---------- Exams: Half Yearly (done), Class Test (today), Annual (upcoming) ----------
	for class := 1; class <= 12; class++ {
		for i, subject := range seedSubjectsForClass(class) {
			examSchedules = append(examSchedules, ExamSchedule{
				ID: nextExamID, ExamName: "Half Yearly Examination", Class: fmt.Sprint(class),
				Subject: subject, ExamDate: day(-40 + i*2), StartTime: "10:00", FullMarks: 100,
			})
			nextExamID++
		}
		examSchedules = append(examSchedules, ExamSchedule{
			ID: nextExamID, ExamName: "Class Test", Class: fmt.Sprint(class),
			Subject: "Mathematics", ExamDate: day(0), StartTime: "09:00", FullMarks: 20,
		})
		nextExamID++
		for i, subject := range seedSubjectsForClass(class) {
			examSchedules = append(examSchedules, ExamSchedule{
				ID: nextExamID, ExamName: "Annual Examination", Class: fmt.Sprint(class),
				Subject: subject, ExamDate: day(10 + i*2), StartTime: "10:00", FullMarks: 100,
			})
			nextExamID++
		}
	}

	// ---------- Results: Half Yearly marks for every student and subject ----------
	for _, s := range students {
		var class int
		fmt.Sscan(s.Class, &class)
		ability := 45 + r.Intn(45) // each student has a usual level
		for _, subject := range seedSubjectsForClass(class) {
			marks := ability + r.Intn(21) - 10
			if r.Intn(20) == 0 {
				marks = 15 + r.Intn(17) // a few failing marks
			}
			if marks > 100 {
				marks = 100
			}
			if marks < 0 {
				marks = 0
			}
			res := ResultRecord{
				ID: nextResultID, ExamName: "Half Yearly Examination", StudentName: s.Name,
				StudentID: fmt.Sprintf("S-%03d", s.ID), Roll: s.Roll, Class: s.Class, Section: s.Section,
				Subject: subject, FullMarks: 100, ObtainedMarks: float64(marks),
			}
			res.Grade, res.GPA = calculateResultGrade(res.ObtainedMarks, res.FullMarks)
			resultRecords = append(resultRecords, res)
			nextResultID++
		}
	}

	// ---------- Fees: tuition for the last 3 months, exam fee, some transport ----------
	addFee := func(s Student, feeType, month string, total, discount, fine, paid float64, date string) {
		p := FeePayment{
			ID: nextFeeID, StudentName: s.Name, StudentID: fmt.Sprintf("S-%03d", s.ID),
			FeeType: feeType, Month: month, TotalAmount: total, Discount: discount,
			Fine: fine, PaidAmount: paid, PaymentDate: date,
		}
		if computeFeeStatus(&p) == "" {
			feePayments = append(feePayments, p)
			nextFeeID++
		}
	}
	for _, s := range students {
		var class int
		fmt.Sscan(s.Class, &class)
		tuition := float64(1500 + class*100)
		discount := 0.0
		if s.ID%9 == 0 {
			discount = 300 // scholarship / sibling discount
		}
		for m := 2; m >= 0; m-- {
			monthTime := time.Date(today.Year(), today.Month()-time.Month(m), 1, 0, 0, 0, 0, time.Local)
			month := monthTime.Format("January 2006")
			payDate := monthTime.AddDate(0, 0, 4+r.Intn(8))
			if payDate.After(today) {
				payDate = today
			}
			net := tuition - discount
			paid := net
			fine := 0.0
			p := r.Intn(100)
			switch {
			case m == 0 && p < 20:
				paid = 0 // this month not paid yet
			case m == 0 && p < 35:
				paid = net / 2
			case m > 0 && p < 8:
				fine = 100 // paid late
				paid = net + fine
			case m > 0 && p < 14:
				paid = net - 500 // still owes a bit
			}
			addFee(s, "Monthly Tuition Fee", month, tuition, discount, fine, paid, payDate.Format("2006-01-02"))
		}
		examPaid := 500.0
		if r.Intn(10) == 0 {
			examPaid = 0
		}
		addFee(s, "Exam Fee", today.AddDate(0, 0, -45).Format("January 2006"), 500, 0, 0, examPaid, day(-45))
		if s.ID%4 == 0 {
			addFee(s, "Transport Fee", today.Format("January 2006"), 800, 0, 0, 800, day(-3))
		}
		if class == 1 || class == 6 || class == 11 {
			addFee(s, "Admission Fee", time.Date(today.Year(), time.January, 1, 0, 0, 0, 0, time.Local).Format("January 2006"), 5000, 0, 0, 5000, fmt.Sprintf("%d-01-05", today.Year()))
		}
	}
}
