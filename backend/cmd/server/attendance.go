package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"
)

type AttendanceRecord struct {
	ID          int    `json:"id"`
	Date        string `json:"date"`
	StudentName string `json:"studentName"`
	Roll        string `json:"roll"`
	Class       string `json:"class"`
	Section     string `json:"section"`
	Status      string `json:"status"`
}

var (
	attendanceRecords = []AttendanceRecord{}
	nextAttendanceID  = 1
	attendanceMu      sync.Mutex
)

func sanitizeAndValidateAttendance(record *AttendanceRecord) string {
	record.Date = strings.TrimSpace(record.Date)
	record.StudentName = strings.TrimSpace(record.StudentName)
	record.Roll = strings.TrimSpace(record.Roll)
	record.Class = normalizeClass(record.Class)
	record.Section = strings.ToUpper(strings.TrimSpace(record.Section))
	record.Status = strings.ToLower(strings.TrimSpace(record.Status))

	if record.Date == "" || record.StudentName == "" || record.Class == "" || record.Section == "" {
		return "Date, student name, class, and section are required"
	}
	if _, err := time.Parse("2006-01-02", record.Date); err != nil {
		return "Date must be in YYYY-MM-DD format"
	}
	if record.Status != "present" && record.Status != "absent" && record.Status != "late" {
		return "Status must be present, absent, or late"
	}
	return ""
}

// upsertAttendance saves a record. A student has only one record per day:
// marking the same student again on the same date updates the old record.
// Caller must hold attendanceMu.
func upsertAttendance(record AttendanceRecord) AttendanceRecord {
	for i, existing := range attendanceRecords {
		if existing.Date == record.Date &&
			strings.EqualFold(existing.Class, record.Class) &&
			strings.EqualFold(existing.Section, record.Section) &&
			strings.EqualFold(existing.StudentName, record.StudentName) &&
			normalizeRoll(existing.Roll) == normalizeRoll(record.Roll) {
			record.ID = existing.ID
			attendanceRecords[i] = record
			return record
		}
	}
	record.ID = nextAttendanceID
	nextAttendanceID++
	attendanceRecords = append(attendanceRecords, record)
	return record
}

func attendanceHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		attendanceMu.Lock()
		defer attendanceMu.Unlock()

		if err := json.NewEncoder(w).Encode(attendanceRecords); err != nil {
			http.Error(w, "Could not encode attendance records", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var record AttendanceRecord

		if err := json.NewDecoder(r.Body).Decode(&record); err != nil {
			http.Error(w, "Invalid attendance data", http.StatusBadRequest)
			return
		}

		if errMsg := sanitizeAndValidateAttendance(&record); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}

		attendanceMu.Lock()
		saved := upsertAttendance(record)
		attendanceMu.Unlock()

		w.WriteHeader(http.StatusCreated)

		if err := json.NewEncoder(w).Encode(saved); err != nil {
			http.Error(w, "Could not encode attendance record", http.StatusInternalServerError)
		}

	case http.MethodDelete:
		targetID, ok := parseQueryID(r)
		if !ok {
			http.Error(w, "Valid attendance ID is required", http.StatusBadRequest)
			return
		}

		attendanceMu.Lock()
		defer attendanceMu.Unlock()

		for i, existing := range attendanceRecords {
			if existing.ID == targetID {
				attendanceRecords = append(attendanceRecords[:i], attendanceRecords[i+1:]...)
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		http.Error(w, "Attendance record not found", http.StatusNotFound)

	default:
		w.Header().Set("Allow", "GET, POST, DELETE")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

type bulkAttendanceRequest struct {
	Date    string `json:"date"`
	Class   string `json:"class"`
	Section string `json:"section"`
	Entries []struct {
		StudentName string `json:"studentName"`
		Roll        string `json:"roll"`
		Status      string `json:"status"`
	} `json:"entries"`
}

// attendanceBulkHandler saves a whole class roll call in one request.
func attendanceBulkHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	var req bulkAttendanceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid attendance data", http.StatusBadRequest)
		return
	}
	if len(req.Entries) == 0 {
		http.Error(w, "No students to save attendance for", http.StatusBadRequest)
		return
	}

	records := make([]AttendanceRecord, 0, len(req.Entries))
	for _, entry := range req.Entries {
		record := AttendanceRecord{
			Date:        req.Date,
			StudentName: entry.StudentName,
			Roll:        entry.Roll,
			Class:       req.Class,
			Section:     req.Section,
			Status:      entry.Status,
		}
		if errMsg := sanitizeAndValidateAttendance(&record); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}
		records = append(records, record)
	}

	attendanceMu.Lock()
	saved := make([]AttendanceRecord, 0, len(records))
	for _, record := range records {
		saved = append(saved, upsertAttendance(record))
	}
	attendanceMu.Unlock()

	w.WriteHeader(http.StatusCreated)
	if err := json.NewEncoder(w).Encode(saved); err != nil {
		http.Error(w, "Could not encode attendance records", http.StatusInternalServerError)
	}
}
