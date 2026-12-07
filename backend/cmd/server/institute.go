package main

import (
	"encoding/json"
	"net/http"
	"sort"
	"strings"
	"time"
)

// ---------------------------------------------------------------------------
// Institute information shown on the dashboard.
// Fields left empty show as "Not set" on the dashboard. Fill in the real
// values here (EIIN, principal, phone, email, established year, website).
// ---------------------------------------------------------------------------

var instituteInfo = map[string]string{
	"name":        "Border Guard Public School and College",
	"shortName":   "BGPSC",
	"type":        "School & College",
	"address":     "Sylhet, Bangladesh",
	"board":       "",
	"eiin":        "",
	"established": "",
	"principal":   "",
	"phone":       "",
	"email":       "",
	"website":     "",
}

type Notice struct {
	ID       int    `json:"id"`
	Date     string `json:"date"`
	Title    string `json:"title"`
	Body     string `json:"body"`
	Category string `json:"category"`
}

type AcademicEvent struct {
	Date  string `json:"date"`
	Title string `json:"title"`
	Kind  string `json:"kind"`
}

// Sample notices. Dates are relative to today so the list always looks current.
func sampleNotices(today time.Time) []Notice {
	day := func(offset int) time.Time { return today.AddDate(0, 0, offset) }
	nice := func(t time.Time) string { return t.Format("2 January") }
	month := today.Format("January")

	notices := []Notice{
		{1, day(0).Format("2006-01-02"), "Class Test (Mathematics) today",
			"A 20-mark Mathematics class test is held today for Class 1 to 12 at 9:00 AM. Students must bring their ID cards.", "Exam"},
		{2, day(-1).Format("2006-01-02"), "Annual Examination routine published",
			"The Annual Examination begins on " + nice(day(10)) + ". The full class-wise routine is available in the Examinations section.", "Exam"},
		{3, day(-2).Format("2006-01-02"), month + " tuition fee reminder",
			"Monthly tuition fee for " + month + " must be paid by the 15th. A late fine applies after the due date.", "Fees"},
		{4, day(-4).Format("2006-01-02"), "Parent–teacher meeting",
			"Guardians of all classes are invited to the parent–teacher meeting on " + nice(day(5)) + " at 10:00 AM in the school auditorium.", "Event"},
		{5, day(-7).Format("2006-01-02"), "Half Yearly results published",
			"Half Yearly Examination results are published. Marksheets can be viewed and printed from the Results section.", "Result"},
		{6, day(-10).Format("2006-01-02"), "Inter-house sports registration open",
			"Students who wish to take part in the annual inter-house sports competition should register with their class teacher.", "Event"},
	}
	return notices
}

// National days observed by the school, by month and day.
var observedDays = []struct {
	month time.Month
	day   int
	title string
}{
	{time.February, 21, "International Mother Language Day (holiday)"},
	{time.March, 26, "Independence Day (holiday)"},
	{time.December, 16, "Victory Day (holiday)"},
}

func instituteHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	now := time.Now()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	todayISO := today.Format("2006-01-02")

	// ----- live counts -----
	studentsMu.Lock()
	classes := map[string]bool{}
	sections := map[string]bool{}
	for _, s := range students {
		classes[strings.ToLower(s.Class)] = true
		sections[strings.ToLower(s.Class+"-"+s.Section)] = true
	}
	totalStudents := len(students)
	studentsMu.Unlock()

	teachersMu.Lock()
	totalTeachers := len(teachers)
	teachersMu.Unlock()

	// ----- academic calendar -----
	events := []AcademicEvent{}

	examsMu.Lock()
	firstDate := map[string]string{}
	lastDate := map[string]string{}
	for _, e := range examSchedules {
		if firstDate[e.ExamName] == "" || e.ExamDate < firstDate[e.ExamName] {
			firstDate[e.ExamName] = e.ExamDate
		}
		if e.ExamDate > lastDate[e.ExamName] {
			lastDate[e.ExamName] = e.ExamDate
		}
	}
	examsMu.Unlock()

	for name, start := range firstDate {
		end := lastDate[name]
		if end < todayISO {
			continue
		}
		title := name
		if start != end {
			endTime, _ := time.Parse("2006-01-02", end)
			title += " (until " + endTime.Format("2 Jan") + ")"
		}
		events = append(events, AcademicEvent{Date: start, Title: title, Kind: "exam"})
		if strings.Contains(strings.ToLower(name), "annual") {
			endTime, _ := time.Parse("2006-01-02", end)
			events = append(events, AcademicEvent{
				Date: endTime.AddDate(0, 0, 14).Format("2006-01-02"), Title: "Annual results publication", Kind: "result",
			})
		}
	}

	for _, d := range observedDays {
		for _, year := range []int{today.Year(), today.Year() + 1} {
			date := time.Date(year, d.month, d.day, 0, 0, 0, 0, today.Location())
			if !date.Before(today) {
				events = append(events, AcademicEvent{Date: date.Format("2006-01-02"), Title: d.title, Kind: "holiday"})
				break
			}
		}
	}

	events = append(events,
		AcademicEvent{Date: today.AddDate(0, 0, 5).Format("2006-01-02"), Title: "Parent–teacher meeting", Kind: "event"},
		AcademicEvent{Date: time.Date(today.Year()+1, time.January, 1, 0, 0, 0, 0, today.Location()).Format("2006-01-02"), Title: "New academic session " + time.Date(today.Year()+1, 1, 1, 0, 0, 0, 0, time.UTC).Format("2006") + " begins", Kind: "event"},
	)
	sort.Slice(events, func(i, j int) bool { return events[i].Date < events[j].Date })
	if len(events) > 6 {
		events = events[:6]
	}

	term := "First Term (Half Yearly)"
	if today.Month() >= time.July {
		term = "Second Term (Annual)"
	}
	sessionStart := time.Date(today.Year(), time.January, 1, 0, 0, 0, 0, today.Location())
	sessionEnd := time.Date(today.Year(), time.December, 31, 0, 0, 0, 0, today.Location())
	progress := int(today.Sub(sessionStart).Hours() * 100 / sessionEnd.Sub(sessionStart).Hours())

	notices := sampleNotices(today)
	sort.Slice(notices, func(i, j int) bool { return notices[i].Date > notices[j].Date })

	response := map[string]any{
		"institute": instituteInfo,
		"academic": map[string]any{
			"session":         today.Format("2006"),
			"term":            term,
			"sessionProgress": progress,
			"classRange":      "Class 1 – 12",
			"classes":         len(classes),
			"sections":        len(sections),
			"students":        totalStudents,
			"teachers":        totalTeachers,
			"workingDays":     "Saturday – Thursday",
			"schoolHours":     "8:00 AM – 1:30 PM",
			"events":          events,
		},
		"notices": notices,
	}
	if err := json.NewEncoder(w).Encode(response); err != nil {
		http.Error(w, "Could not encode institute info", http.StatusInternalServerError)
	}
}
