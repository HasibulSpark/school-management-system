package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"sync"
)

type Student struct {
	ID            int    `json:"id"`
	Name          string `json:"name"`
	DateOfBirth   string `json:"dateOfBirth"`
	Class         string `json:"class"`
	Section       string `json:"section"`
	Roll          string `json:"roll"`
	GuardianName  string `json:"guardianName"`
	GuardianPhone string `json:"guardianPhone"`
	Address       string `json:"address"`
}

var (
	students      = []Student{}
	nextStudentID = 1
	studentsMu    sync.Mutex
)

func sanitizeAndValidateStudent(s *Student) string {
	s.Name = strings.TrimSpace(s.Name)
	s.DateOfBirth = strings.TrimSpace(s.DateOfBirth)
	s.Class = strings.TrimSpace(s.Class)
	s.Section = strings.ToUpper(strings.TrimSpace(s.Section))
	s.Roll = strings.TrimSpace(s.Roll)
	s.GuardianName = strings.TrimSpace(s.GuardianName)
	s.GuardianPhone = strings.TrimSpace(s.GuardianPhone)
	s.Address = strings.TrimSpace(s.Address)

	s.Class = normalizeClass(s.Class)

	if s.Name == "" || s.Class == "" || s.Section == "" || s.Roll == "" {
		return "Name, class, section, and roll are required"
	}
	return ""
}

// rollTaken reports whether another student already uses this roll in the same class and section.
func rollTaken(candidate Student, ignoreID int) bool {
	for _, existing := range students {
		if existing.ID == ignoreID {
			continue
		}
		if strings.EqualFold(existing.Class, candidate.Class) &&
			strings.EqualFold(existing.Section, candidate.Section) &&
			normalizeRoll(existing.Roll) == normalizeRoll(candidate.Roll) {
			return true
		}
	}
	return false
}

// normalizeClass accepts "Class 8" as well as "8" so class filters always match.
func normalizeClass(class string) string {
	class = strings.TrimSpace(class)
	if len(class) >= 5 && strings.EqualFold(class[:5], "class") {
		class = strings.TrimSpace(class[5:])
	}
	return class
}

// normalizeRoll treats "01" and "1" as the same roll number.
func normalizeRoll(roll string) string {
	roll = strings.TrimSpace(roll)
	if n, err := strconv.Atoi(roll); err == nil {
		return strconv.Itoa(n)
	}
	return strings.ToLower(roll)
}

func parseQueryID(r *http.Request) (int, bool) {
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

func studentsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		studentsMu.Lock()
		defer studentsMu.Unlock()

		if err := json.NewEncoder(w).Encode(students); err != nil {
			http.Error(w, "Could not encode students", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var student Student

		if err := json.NewDecoder(r.Body).Decode(&student); err != nil {
			http.Error(w, "Invalid student data", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateStudent(&student); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		studentsMu.Lock()
		if rollTaken(student, 0) {
			studentsMu.Unlock()
			http.Error(w, "Another student already has this roll number in the same class and section", http.StatusConflict)
			return
		}
		student.ID = nextStudentID
		nextStudentID++
		students = append(students, student)
		studentsMu.Unlock()

		w.WriteHeader(http.StatusCreated)

		if err := json.NewEncoder(w).Encode(student); err != nil {
			http.Error(w, "Could not encode student", http.StatusInternalServerError)
		}

	case http.MethodPut:
		targetID, ok := parseQueryID(r)
		if !ok {
			http.Error(w, "Valid student ID is required", http.StatusBadRequest)
			return
		}

		var updated Student
		if err := json.NewDecoder(r.Body).Decode(&updated); err != nil {
			http.Error(w, "Invalid student data", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateStudent(&updated); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		studentsMu.Lock()
		defer studentsMu.Unlock()

		foundIndex := -1
		for i, existing := range students {
			if existing.ID == targetID {
				foundIndex = i
				break
			}
		}
		if foundIndex == -1 {
			http.Error(w, "Student not found", http.StatusNotFound)
			return
		}
		if rollTaken(updated, targetID) {
			http.Error(w, "Another student already has this roll number in the same class and section", http.StatusConflict)
			return
		}

		updated.ID = targetID
		students[foundIndex] = updated

		if err := json.NewEncoder(w).Encode(updated); err != nil {
			http.Error(w, "Could not encode student", http.StatusInternalServerError)
		}

	case http.MethodDelete:
		targetID, ok := parseQueryID(r)
		if !ok {
			http.Error(w, "Valid student ID is required", http.StatusBadRequest)
			return
		}

		studentsMu.Lock()
		defer studentsMu.Unlock()

		for i, existing := range students {
			if existing.ID == targetID {
				students = append(students[:i], students[i+1:]...)
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		http.Error(w, "Student not found", http.StatusNotFound)

	default:
		w.Header().Set("Allow", "GET, POST, PUT, DELETE")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}
