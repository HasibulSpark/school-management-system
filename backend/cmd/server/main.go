package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
)

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/dashboard/summary", dashboardSummaryHandler)
	mux.HandleFunc("/api/students", studentsHandler)
	mux.HandleFunc("/api/teachers", teachersHandler)
	mux.HandleFunc("/api/attendance", attendanceHandler)
	mux.HandleFunc("/api/exams", examsHandler)
	mux.HandleFunc("/api/fees", feesHandler)
	mux.HandleFunc("GET /api/fees/summary", feesSummaryHandler)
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
	studentsMu.Unlock()

	teachersMu.Lock()
	totalTeachers := len(teachers)
	teachersMu.Unlock()

	today := time.Now().Format("2006-01-02")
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
	for _, payment := range feePayments {
		if payment.DueAmount > 0 {
			unpaidStudents++
			unpaidAmount += payment.DueAmount
		}
	}
	feesMu.Unlock()

	response := map[string]any{
		"totals": map[string]int{
			"students": totalStudents,
			"teachers": totalTeachers,
			"classes":  11,
		},
		"attendance": map[string]int{
			"present": present,
			"absent":  absent,
			"late":    late,
		},
		"unpaidFees": map[string]any{
			"students": unpaidStudents,
			"amount":   unpaidAmount,
			"currency": "BDT",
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