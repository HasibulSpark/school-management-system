package main

import (
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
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
		{
			ID:        2,
			ExamName:  "Half Yearly Examination",
			Class:     "8",
			Section:   "A",
			Subject:   "English",
			ExamDate:  "2026-12-12",
			StartTime: "10:00",
			FullMarks: 100,
		},
	}
	nextExamID = 3
	examsMu    sync.Mutex
)

func sanitizeAndValidateExam(e *ExamSchedule) string {
	e.ExamName = strings.TrimSpace(e.ExamName)
	e.Class = strings.TrimSpace(e.Class)
	e.Section = strings.TrimSpace(e.Section)
	e.Subject = strings.TrimSpace(e.Subject)
	e.ExamDate = strings.TrimSpace(e.ExamDate)
	e.StartTime = strings.TrimSpace(e.StartTime)

	if e.ExamName == "" || e.Class == "" || e.Subject == "" || e.ExamDate == "" {
		return "Exam name, class, subject, and date are required"
	}

	if _, err := time.Parse("2006-01-02", e.ExamDate); err != nil {
		return "Exam date must be in YYYY-MM-DD format"
	}

	if e.StartTime != "" {
		if _, err := time.Parse("15:04", e.StartTime); err != nil {
			return "Start time must be in HH:MM format"
		}
	}

	if e.FullMarks <= 0 || e.FullMarks > 1000 {
		return "Full marks must be between 1 and 1000"
	}

	return ""
}

func checkExamConflict(candidate ExamSchedule, ignoreID int) string {
	for _, existing := range examSchedules {
		if existing.ID == ignoreID {
			continue
		}

		sameClassSection := strings.EqualFold(existing.Class, candidate.Class) &&
			strings.EqualFold(existing.Section, candidate.Section)

		if !sameClassSection {
			continue
		}

		if strings.EqualFold(existing.ExamName, candidate.ExamName) &&
			strings.EqualFold(existing.Subject, candidate.Subject) {
			return "This subject is already scheduled for the same exam, class, and section"
		}

		if candidate.StartTime != "" &&
			existing.ExamDate == candidate.ExamDate &&
			existing.StartTime == candidate.StartTime {
			return "Schedule conflict: another exam is already set for this class and section at the same date and time"
		}
	}
	return ""
}

func parseExamQueryID(r *http.Request) (int, bool) {
	idStr := strings.TrimSpace(r.URL.Query().Get("id"))
	if idStr == "" {
		return 0, false
	}
	id, err := strconv.Atoi(idStr)
	if err != nil || id <= 0 {
		return 0, false
	}
	return id, true
}

func examsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		search := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("search")))
		classFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("class")))
		sectionFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("section")))
		examNameFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("examName")))

		examsMu.Lock()
		filtered := make([]ExamSchedule, 0, len(examSchedules))
		for _, exam := range examSchedules {
			if classFilter != "" && strings.ToLower(exam.Class) != classFilter {
				continue
			}
			if sectionFilter != "" && strings.ToLower(exam.Section) != sectionFilter {
				continue
			}
			if examNameFilter != "" && !strings.Contains(strings.ToLower(exam.ExamName), examNameFilter) {
				continue
			}
			if search != "" {
				haystack := strings.ToLower(strings.Join([]string{
					exam.ExamName,
					exam.Class,
					exam.Section,
					exam.Subject,
					exam.ExamDate,
				}, " "))
				if !strings.Contains(haystack, search) {
					continue
				}
			}
			filtered = append(filtered, exam)
		}
		examsMu.Unlock()

		sort.Slice(filtered, func(i, j int) bool {
			if filtered[i].ExamDate != filtered[j].ExamDate {
				return filtered[i].ExamDate < filtered[j].ExamDate
			}
			if filtered[i].StartTime != filtered[j].StartTime {
				return filtered[i].StartTime < filtered[j].StartTime
			}
			return filtered[i].ID < filtered[j].ID
		})

		if err := json.NewEncoder(w).Encode(filtered); err != nil {
			http.Error(w, "Could not encode exam schedules", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var exam ExamSchedule
		if err := json.NewDecoder(r.Body).Decode(&exam); err != nil {
			http.Error(w, "Invalid exam data", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateExam(&exam); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		examsMu.Lock()
		if conflictMsg := checkExamConflict(exam, 0); conflictMsg != "" {
			examsMu.Unlock()
			http.Error(w, conflictMsg, http.StatusConflict)
			return
		}

		exam.ID = nextExamID
		nextExamID++
		examSchedules = append(examSchedules, exam)
		examsMu.Unlock()

		w.WriteHeader(http.StatusCreated)
		if err := json.NewEncoder(w).Encode(exam); err != nil {
			http.Error(w, "Could not encode exam schedule", http.StatusInternalServerError)
		}

	case http.MethodPut:
		var updated ExamSchedule
		if err := json.NewDecoder(r.Body).Decode(&updated); err != nil {
			http.Error(w, "Invalid exam data", http.StatusBadRequest)
			return
		}

		targetID, ok := parseExamQueryID(r)
		if !ok {
			targetID = updated.ID
		}
		if targetID <= 0 {
			http.Error(w, "Valid exam ID is required", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateExam(&updated); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		examsMu.Lock()
		foundIndex := -1
		for i, existing := range examSchedules {
			if existing.ID == targetID {
				foundIndex = i
				break
			}
		}

		if foundIndex == -1 {
			examsMu.Unlock()
			http.Error(w, "Exam schedule not found", http.StatusNotFound)
			return
		}

		if conflictMsg := checkExamConflict(updated, targetID); conflictMsg != "" {
			examsMu.Unlock()
			http.Error(w, conflictMsg, http.StatusConflict)
			return
		}

		updated.ID = targetID
		examSchedules[foundIndex] = updated
		examsMu.Unlock()

		if err := json.NewEncoder(w).Encode(updated); err != nil {
			http.Error(w, "Could not encode exam schedule", http.StatusInternalServerError)
		}

	case http.MethodDelete:
		targetID, ok := parseExamQueryID(r)
		if !ok {
			http.Error(w, "Valid exam ID is required", http.StatusBadRequest)
			return
		}

		examsMu.Lock()
		for i, existing := range examSchedules {
			if existing.ID == targetID {
				examSchedules = append(examSchedules[:i], examSchedules[i+1:]...)
				examsMu.Unlock()
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		examsMu.Unlock()

		http.Error(w, "Exam schedule not found", http.StatusNotFound)

	default:
		w.Header().Set("Allow", "GET, POST, PUT, DELETE")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}