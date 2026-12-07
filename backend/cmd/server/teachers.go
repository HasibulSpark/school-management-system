package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Teacher struct {
	ID            int     `json:"id"`
	Name          string  `json:"name"`
	EmployeeID    string  `json:"employeeId"`
	Phone         string  `json:"phone"`
	Email         string  `json:"email"`
	Subject       string  `json:"subject"`
	AssignedClass string  `json:"assignedClass"`
	JoiningDate   string  `json:"joiningDate"`
	MonthlySalary float64 `json:"monthlySalary"`
}

var (
	teachers = []Teacher{
		{
			ID:            1,
			Name:          "Farzana Akter",
			EmployeeID:    "T-001",
			Phone:         "01711111111",
			Email:         "farzana.akter@bgpsc.edu.bd",
			Subject:       "Mathematics",
			AssignedClass: "Class 8 - Section A",
			JoiningDate:   "2022-01-10",
			MonthlySalary: 35000,
		},
		{
			ID:            2,
			Name:          "Mahmudul Hasan",
			EmployeeID:    "T-002",
			Phone:         "01712222222",
			Email:         "mahmudul.hasan@bgpsc.edu.bd",
			Subject:       "English",
			AssignedClass: "Class 7 - Section B",
			JoiningDate:   "2023-03-15",
			MonthlySalary: 32000,
		},
	}
	nextTeacherID = 3
	teachersMu    sync.Mutex
)

func sanitizeAndValidateTeacher(t *Teacher) string {
	t.Name = strings.TrimSpace(t.Name)
	t.EmployeeID = strings.TrimSpace(t.EmployeeID)
	t.Phone = strings.TrimSpace(t.Phone)
	t.Email = strings.TrimSpace(t.Email)
	t.Subject = strings.TrimSpace(t.Subject)
	t.AssignedClass = strings.TrimSpace(t.AssignedClass)
	t.JoiningDate = strings.TrimSpace(t.JoiningDate)

	if t.Name == "" || t.EmployeeID == "" || t.Subject == "" {
		return "Name, employee ID, and subject are required"
	}

	if t.MonthlySalary < 0 {
		return "Monthly salary cannot be negative"
	}

	if t.Email != "" && (!strings.Contains(t.Email, "@") || !strings.Contains(t.Email, ".") || strings.Contains(t.Email, " ")) {
		return "Please enter a valid email address"
	}

	if t.JoiningDate != "" {
		if _, err := time.Parse("2006-01-02", t.JoiningDate); err != nil {
			return "Joining date must be in YYYY-MM-DD format"
		}
	}

	return ""
}

func parseTeacherQueryID(r *http.Request) (int, bool) {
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

func teachersHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		search := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("search")))
		subjectFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("subject")))

		teachersMu.Lock()
		filtered := make([]Teacher, 0, len(teachers))
		for _, t := range teachers {
			if subjectFilter != "" && strings.ToLower(t.Subject) != subjectFilter {
				continue
			}
			if search != "" {
				haystack := strings.ToLower(strings.Join([]string{
					t.Name,
					t.EmployeeID,
					t.Subject,
					t.AssignedClass,
					t.Phone,
					t.Email,
				}, " "))
				if !strings.Contains(haystack, search) {
					continue
				}
			}
			filtered = append(filtered, t)
		}
		teachersMu.Unlock()

		if err := json.NewEncoder(w).Encode(filtered); err != nil {
			http.Error(w, "Could not encode teachers", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var teacher Teacher
		if err := json.NewDecoder(r.Body).Decode(&teacher); err != nil {
			http.Error(w, "Invalid teacher data", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateTeacher(&teacher); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		teachersMu.Lock()
		for _, existing := range teachers {
			if strings.EqualFold(existing.EmployeeID, teacher.EmployeeID) {
				teachersMu.Unlock()
				http.Error(w, "A teacher with this employee ID already exists", http.StatusConflict)
				return
			}
		}

		teacher.ID = nextTeacherID
		nextTeacherID++
		teachers = append(teachers, teacher)
		teachersMu.Unlock()

		w.WriteHeader(http.StatusCreated)
		if err := json.NewEncoder(w).Encode(teacher); err != nil {
			http.Error(w, "Could not encode teacher", http.StatusInternalServerError)
		}

	case http.MethodPut:
		var updated Teacher
		if err := json.NewDecoder(r.Body).Decode(&updated); err != nil {
			http.Error(w, "Invalid teacher data", http.StatusBadRequest)
			return
		}

		targetID, ok := parseTeacherQueryID(r)
		if !ok {
			targetID = updated.ID
		}
		if targetID <= 0 {
			http.Error(w, "Valid teacher ID is required", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateTeacher(&updated); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		teachersMu.Lock()
		foundIndex := -1
		for i, existing := range teachers {
			if existing.ID == targetID {
				foundIndex = i
				continue
			}
			if strings.EqualFold(existing.EmployeeID, updated.EmployeeID) {
				teachersMu.Unlock()
				http.Error(w, "Another teacher with this employee ID already exists", http.StatusConflict)
				return
			}
		}

		if foundIndex == -1 {
			teachersMu.Unlock()
			http.Error(w, "Teacher not found", http.StatusNotFound)
			return
		}

		updated.ID = targetID
		teachers[foundIndex] = updated
		teachersMu.Unlock()

		if err := json.NewEncoder(w).Encode(updated); err != nil {
			http.Error(w, "Could not encode teacher", http.StatusInternalServerError)
		}

	case http.MethodDelete:
		targetID, ok := parseTeacherQueryID(r)
		if !ok {
			http.Error(w, "Valid teacher ID is required", http.StatusBadRequest)
			return
		}

		teachersMu.Lock()
		for i, existing := range teachers {
			if existing.ID == targetID {
				teachers = append(teachers[:i], teachers[i+1:]...)
				teachersMu.Unlock()
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		teachersMu.Unlock()

		http.Error(w, "Teacher not found", http.StatusNotFound)

	default:
		w.Header().Set("Allow", "GET, POST, PUT, DELETE")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}