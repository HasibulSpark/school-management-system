package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"sync"
)

type ResultRecord struct {
	ID            int     `json:"id"`
	ExamName      string  `json:"examName"`
	StudentName   string  `json:"studentName"`
	StudentID     string  `json:"studentId"`
	Roll          string  `json:"roll"`
	Class         string  `json:"class"`
	Section       string  `json:"section"`
	Subject       string  `json:"subject"`
	FullMarks     float64 `json:"fullMarks"`
	ObtainedMarks float64 `json:"obtainedMarks"`
	Grade         string  `json:"grade"`
	GPA           float64 `json:"gpa"`
}

var (
	resultRecords = []ResultRecord{
		{
			ID:            1,
			ExamName:      "Half Yearly Examination",
			StudentName:   "Arafat Rahman",
			StudentID:     "S-001",
			Roll:          "01",
			Class:         "8",
			Section:       "A",
			Subject:       "Mathematics",
			FullMarks:     100,
			ObtainedMarks: 85,
			Grade:         "A+",
			GPA:           5.00,
		},
	}
	nextResultID = 2
	resultsMu    sync.Mutex
)

func calculateResultGrade(marks, fullMarks float64) (string, float64) {
	if fullMarks <= 0 {
		return "F", 0
	}

	percentage := (marks / fullMarks) * 100

	switch {
	case percentage >= 80:
		return "A+", 5.00
	case percentage >= 70:
		return "A", 4.00
	case percentage >= 60:
		return "A-", 3.50
	case percentage >= 50:
		return "B", 3.00
	case percentage >= 40:
		return "C", 2.00
	case percentage >= 33:
		return "D", 1.00
	default:
		return "F", 0.00
	}
}

func resultsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		resultsMu.Lock()
		defer resultsMu.Unlock()

		if err := json.NewEncoder(w).Encode(resultRecords); err != nil {
			http.Error(w, "Could not encode result records", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var result ResultRecord

		if err := json.NewDecoder(r.Body).Decode(&result); err != nil {
			http.Error(w, "Invalid result data", http.StatusBadRequest)
			return
		}

		result.ExamName = strings.TrimSpace(result.ExamName)
		result.StudentName = strings.TrimSpace(result.StudentName)
		result.StudentID = strings.TrimSpace(result.StudentID)
		result.Roll = strings.TrimSpace(result.Roll)
		result.Class = strings.TrimSpace(result.Class)
		result.Section = strings.TrimSpace(result.Section)
		result.Subject = strings.TrimSpace(result.Subject)

		if result.ExamName == "" || result.StudentName == "" ||
			result.StudentID == "" || result.Class == "" || result.Subject == "" {
			http.Error(w, "Exam name, student name, student ID, class, and subject are required", http.StatusBadRequest)
			return
		}

		if result.FullMarks <= 0 || result.ObtainedMarks < 0 ||
			result.ObtainedMarks > result.FullMarks {
			http.Error(w, "Marks are invalid", http.StatusBadRequest)
			return
		}

		result.Grade, result.GPA = calculateResultGrade(
			result.ObtainedMarks,
			result.FullMarks,
		)

		resultsMu.Lock()
		result.ID = nextResultID
		nextResultID++
		resultRecords = append(resultRecords, result)
		resultsMu.Unlock()

		w.WriteHeader(http.StatusCreated)

		if err := json.NewEncoder(w).Encode(result); err != nil {
			http.Error(w, "Could not encode result record", http.StatusInternalServerError)
		}

	default:
		w.Header().Set("Allow", "GET, POST")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

func resultByIDHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		w.Header().Set("Allow", "DELETE")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	idText := strings.TrimPrefix(r.URL.Path, "/api/results/")
	id, err := strconv.Atoi(idText)

	if err != nil || id <= 0 {
		http.Error(w, "Invalid result ID", http.StatusBadRequest)
		return
	}

	resultsMu.Lock()
	defer resultsMu.Unlock()

	for index, result := range resultRecords {
		if result.ID != id {
			continue
		}

		resultRecords = append(resultRecords[:index], resultRecords[index+1:]...)
		w.WriteHeader(http.StatusNoContent)
		return
	}

	http.Error(w, "Result record not found", http.StatusNotFound)
}