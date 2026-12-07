package main

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"time"
)

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/dashboard/summary", dashboardSummaryHandler)
	mux.HandleFunc("GET /api/institute", instituteHandler)
	mux.HandleFunc("/api/students", studentsHandler)
	mux.HandleFunc("/api/teachers", teachersHandler)
	mux.HandleFunc("/api/attendance", attendanceHandler)
	mux.HandleFunc("POST /api/attendance/bulk", attendanceBulkHandler)
	mux.HandleFunc("/api/exams", examsHandler)
	mux.HandleFunc("/api/fees", feesHandler)
	mux.HandleFunc("GET /api/fees/summary", feesSummaryHandler)
	mux.HandleFunc("POST /api/fees/pay", feePayDueHandler)
	mux.HandleFunc("/api/results", resultsHandler)
	mux.HandleFunc("/api/results/", resultByIDHandler)

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		_, err := w.Write([]byte(`{"status":"ok","message":"School management API is running"}`))
		if err != nil {
			log.Printf("Could not write health response: %v", err)
		}
	})
	mux.Handle("/", http.FileServer(http.Dir("../frontend")))

	log.Println("Go API listening at http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}

func dashboardSummaryHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	studentsMu.Lock()
	totalStudents := len(students)
	activeClasses := map[string]bool{}
	for _, s := range students {
		activeClasses[strings.ToLower(s.Class)] = true
	}
	studentsMu.Unlock()

	today := time.Now().Format("2006-01-02")
	upcomingExams := 0
	examsMu.Lock()
	for _, exam := range examSchedules {
		if exam.ExamDate >= today {
			upcomingExams++
		}
	}
	examsMu.Unlock()

	teachersMu.Lock()
	totalTeachers := len(teachers)
	teachersMu.Unlock()

	present := 0
	absent := 0
	late := 0

	attendanceMu.Lock()
	for _, record := range attendanceRecords {
		if record.Date != today {
			continue
		}

		switch record.Status {
		case "present":
			present++
		case "absent":
			absent++
		case "late":
			late++
		}
	}
	attendanceMu.Unlock()

	unpaidStudents := 0
	unpaidAmount := 0.0

	feesMu.Lock()
	dueStudentIDs := map[string]bool{}
	for _, payment := range feePayments {
		if payment.DueAmount > 0 {
			dueStudentIDs[strings.ToLower(payment.StudentID)] = true
			unpaidAmount += payment.DueAmount
		}
	}
	unpaidStudents = len(dueStudentIDs)
	feesMu.Unlock()

	totalCollected := 0.0
	totalPayable := 0.0
	feesMu.Lock()
	for _, payment := range feePayments {
		totalCollected += payment.PaidAmount
		totalPayable += payment.TotalAmount - payment.Discount + payment.Fine
	}
	feesMu.Unlock()

	resultsMu.Lock()
	totalResults := len(resultRecords)
	passed := 0
	gpaSum := 0.0
	for _, res := range resultRecords {
		if res.Grade != "F" {
			passed++
		}
		gpaSum += res.GPA
	}
	resultsMu.Unlock()
	passRate, avgGPA := 0.0, 0.0
	if totalResults > 0 {
		passRate = float64(passed) * 100 / float64(totalResults)
		avgGPA = gpaSum / float64(totalResults)
	}

	response := map[string]any{
		"totals": map[string]int{
			"students":      totalStudents,
			"teachers":      totalTeachers,
			"classes":       len(activeClasses),
			"upcomingExams": upcomingExams,
		},
		"attendance": map[string]int{
			"present": present,
			"absent":  absent,
			"late":    late,
		},
		"unpaidFees": map[string]any{
			"students":  unpaidStudents,
			"amount":    unpaidAmount,
			"currency":  "BDT",
			"collected": totalCollected,
			"payable":   totalPayable,
		},
		"results": map[string]any{
			"total":    totalResults,
			"passRate": passRate,
			"avgGpa":   avgGPA,
		},
		"recentActivities": []map[string]string{
			{
				"time":        "Live",
				"description": "Dashboard summary updated from current school records",
			},
		},
	}

	if err := json.NewEncoder(w).Encode(response); err != nil {
		http.Error(w, "Could not encode dashboard summary", http.StatusInternalServerError)
	}
}
