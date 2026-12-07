package main

import (
	"encoding/json"
	"math"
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
		{
			ID:            2,
			ExamName:      "Half Yearly Examination",
			StudentName:   "Nusrat Jahan",
			StudentID:     "S-002",
			Roll:          "12",
			Class:         "7",
			Section:       "B",
			Subject:       "Mathematics",
			FullMarks:     100,
			ObtainedMarks: 74,
			Grade:         "A",
			GPA:           4.00,
		},
	}
	nextResultID = 3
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

func sanitizeAndValidateResult(res *ResultRecord) string {
	res.ExamName = strings.TrimSpace(res.ExamName)
	res.StudentName = strings.TrimSpace(res.StudentName)
	res.StudentID = strings.TrimSpace(res.StudentID)
	res.Roll = strings.TrimSpace(res.Roll)
	res.Class = strings.TrimSpace(res.Class)
	res.Section = strings.TrimSpace(res.Section)
	res.Subject = strings.TrimSpace(res.Subject)

	if res.ExamName == "" || res.StudentName == "" ||
		res.StudentID == "" || res.Class == "" || res.Subject == "" {
		return "Exam name, student name, student ID, class, and subject are required"
	}

	if res.FullMarks <= 0 {
		return "Full marks must be greater than zero"
	}

	if res.ObtainedMarks < 0 || res.ObtainedMarks > res.FullMarks {
		return "Obtained marks must be between 0 and full marks"
	}

	res.FullMarks = math.Round(res.FullMarks*100) / 100
	res.ObtainedMarks = math.Round(res.ObtainedMarks*100) / 100
	res.Grade, res.GPA = calculateResultGrade(res.ObtainedMarks, res.FullMarks)

	return ""
}

func hasDuplicateResult(candidate ResultRecord, ignoreID int) bool {
	for _, existing := range resultRecords {
		if existing.ID == ignoreID {
			continue
		}
		if strings.EqualFold(existing.ExamName, candidate.ExamName) &&
			strings.EqualFold(existing.StudentID, candidate.StudentID) &&
			strings.EqualFold(existing.Subject, candidate.Subject) {
			return true
		}
	}
	return false
}

func resultsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		search := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("search")))
		examNameFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("examName")))
		classFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("class")))
		sectionFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("section")))
		studentIDFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("studentId")))

		resultsMu.Lock()
		filtered := make([]ResultRecord, 0, len(resultRecords))
		for _, record := range resultRecords {
			if examNameFilter != "" && !strings.Contains(strings.ToLower(record.ExamName), examNameFilter) {
				continue
			}
			if classFilter != "" && strings.ToLower(record.Class) != classFilter {
				continue
			}
			if sectionFilter != "" && strings.ToLower(record.Section) != sectionFilter {
				continue
			}
			if studentIDFilter != "" && strings.ToLower(record.StudentID) != studentIDFilter {
				continue
			}
			if search != "" {
				haystack := strings.ToLower(strings.Join([]string{
					record.ExamName,
					record.StudentName,
					record.StudentID,
					record.Roll,
					record.Class,
					record.Section,
					record.Subject,
					record.Grade,
				}, " "))
				if !strings.Contains(haystack, search) {
					continue
				}
			}
			filtered = append(filtered, record)
		}
		resultsMu.Unlock()

		if err := json.NewEncoder(w).Encode(filtered); err != nil {
			http.Error(w, "Could not encode result records", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var result ResultRecord
		if err := json.NewDecoder(r.Body).Decode(&result); err != nil {
			http.Error(w, "Invalid result data", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateResult(&result); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		resultsMu.Lock()
		if hasDuplicateResult(result, 0) {
			resultsMu.Unlock()
			http.Error(w, "A result for this student, exam, and subject already exists", http.StatusConflict)
			return
		}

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
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	idText := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/results/"), "/")
	id, err := strconv.Atoi(idText)
	if err != nil || id <= 0 {
		http.Error(w, "Invalid result ID", http.StatusBadRequest)
		return
	}

	switch r.Method {
	case http.MethodGet:
		resultsMu.Lock()
		defer resultsMu.Unlock()

		for _, result := range resultRecords {
			if result.ID == id {
				if err := json.NewEncoder(w).Encode(result); err != nil {
					http.Error(w, "Could not encode result record", http.StatusInternalServerError)
				}
				return
			}
		}
		http.Error(w, "Result record not found", http.StatusNotFound)

	case http.MethodPut:
		var updated ResultRecord
		if err := json.NewDecoder(r.Body).Decode(&updated); err != nil {
			http.Error(w, "Invalid result data", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateResult(&updated); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		resultsMu.Lock()
		foundIndex := -1
		for i, existing := range resultRecords {
			if existing.ID == id {
				foundIndex = i
				break
			}
		}

		if foundIndex == -1 {
			resultsMu.Unlock()
			http.Error(w, "Result record not found", http.StatusNotFound)
			return
		}

		if hasDuplicateResult(updated, id) {
			resultsMu.Unlock()
			http.Error(w, "Another result for this student, exam, and subject already exists", http.StatusConflict)
			return
		}

		updated.ID = id
		resultRecords[foundIndex] = updated
		resultsMu.Unlock()

		if err := json.NewEncoder(w).Encode(updated); err != nil {
			http.Error(w, "Could not encode result record", http.StatusInternalServerError)
		}

	case http.MethodDelete:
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

	default:
		w.Header().Set("Allow", "GET, PUT, DELETE")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}