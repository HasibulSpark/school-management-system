package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
)

type ExamSchedule struct {
	ID        int    `json:"id"`
	ExamName  string `json:"examName"`
	Class     string `json:"class"`
	Section   string `json:"section"`
	Subject   string `json:"subject"`
	ExamDate  string `json:"examDate"`
	StartTime string `json:"startTime"`
	FullMarks int    `json:"fullMarks"`
}

var (
	examSchedules = []ExamSchedule{
		{
			ID:        1,
			ExamName:  "Half Yearly Examination",
			Class:     "8",
			Section:   "A",
			Subject:   "Mathematics",
			ExamDate:  "2026-12-10",
			StartTime: "10:00",
			FullMarks: 100,
		},
	}
	nextExamID = 2
	examsMu    sync.Mutex
)

func examsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		examsMu.Lock()
		defer examsMu.Unlock()

		if err := json.NewEncoder(w).Encode(examSchedules); err != nil {
			http.Error(w, "Could not encode exam schedules", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var exam ExamSchedule

		if err := json.NewDecoder(r.Body).Decode(&exam); err != nil {
			http.Error(w, "Invalid exam data", http.StatusBadRequest)
			return
		}

		exam.ExamName = strings.TrimSpace(exam.ExamName)
		exam.Class = strings.TrimSpace(exam.Class)
		exam.Section = strings.TrimSpace(exam.Section)
		exam.Subject = strings.TrimSpace(exam.Subject)
		exam.ExamDate = strings.TrimSpace(exam.ExamDate)
		exam.StartTime = strings.TrimSpace(exam.StartTime)

		if exam.ExamName == "" || exam.Class == "" || exam.Subject == "" || exam.ExamDate == "" {
			http.Error(w, "Exam name, class, subject, and date are required", http.StatusBadRequest)
			return
		}

		if exam.FullMarks <= 0 {
			http.Error(w, "Full marks must be greater than zero", http.StatusBadRequest)
			return
		}

		examsMu.Lock()
		exam.ID = nextExamID
		nextExamID++
		examSchedules = append(examSchedules, exam)
		examsMu.Unlock()

		w.WriteHeader(http.StatusCreated)

		if err := json.NewEncoder(w).Encode(exam); err != nil {
			http.Error(w, "Could not encode exam schedule", http.StatusInternalServerError)
		}

	default:
		w.Header().Set("Allow", "GET, POST")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}