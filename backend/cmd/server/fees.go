package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
)

type FeePayment struct {
	ID            int     `json:"id"`
	StudentName   string  `json:"studentName"`
	StudentID     string  `json:"studentId"`
	FeeType       string  `json:"feeType"`
	Month         string  `json:"month"`
	TotalAmount   float64 `json:"totalAmount"`
	Discount      float64 `json:"discount"`
	Fine          float64 `json:"fine"`
	PaidAmount    float64 `json:"paidAmount"`
	PaymentDate   string  `json:"paymentDate"`
	PaymentStatus string  `json:"paymentStatus"`
	DueAmount     float64 `json:"dueAmount"`
}

var (
	feePayments = []FeePayment{
		{
			ID:            1,
			StudentName:   "Arafat Rahman",
			StudentID:     "S-001",
			FeeType:       "Monthly Tuition Fee",
			Month:         "December 2026",
			TotalAmount:   2500,
			Discount:      0,
			Fine:          0,
			PaidAmount:    2500,
			PaymentDate:   "2026-12-01",
			PaymentStatus: "paid",
			DueAmount:     0,
		},
		{
			ID:            2,
			StudentName:   "Nusrat Jahan",
			StudentID:     "S-002",
			FeeType:       "Monthly Tuition Fee",
			Month:         "December 2026",
			TotalAmount:   2500,
			Discount:      200,
			Fine:          0,
			PaidAmount:    1000,
			PaymentDate:   "2026-12-01",
			PaymentStatus: "partial",
			DueAmount:     1300,
		},
	}
	nextFeeID = 3
	feesMu    sync.Mutex
)

func feesHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	switch r.Method {
	case http.MethodGet:
		feesMu.Lock()
		defer feesMu.Unlock()

		if err := json.NewEncoder(w).Encode(feePayments); err != nil {
			http.Error(w, "Could not encode fee payments", http.StatusInternalServerError)
		}

	case http.MethodPost:
		var payment FeePayment

		if err := json.NewDecoder(r.Body).Decode(&payment); err != nil {
			http.Error(w, "Invalid fee payment data", http.StatusBadRequest)
			return
		}

		payment.StudentName = strings.TrimSpace(payment.StudentName)
		payment.StudentID = strings.TrimSpace(payment.StudentID)
		payment.FeeType = strings.TrimSpace(payment.FeeType)
		payment.Month = strings.TrimSpace(payment.Month)
		payment.PaymentDate = strings.TrimSpace(payment.PaymentDate)

		if payment.StudentName == "" || payment.StudentID == "" || payment.FeeType == "" || payment.Month == "" {
			http.Error(w, "Student name, student ID, fee type, and month are required", http.StatusBadRequest)
			return
		}

		if payment.TotalAmount <= 0 || payment.Discount < 0 || payment.Fine < 0 || payment.PaidAmount < 0 {
			http.Error(w, "Amounts must be valid positive numbers", http.StatusBadRequest)
			return
		}

		payment.DueAmount = payment.TotalAmount - payment.Discount + payment.Fine - payment.PaidAmount

		if payment.DueAmount < 0 {
			http.Error(w, "Paid amount cannot exceed the final payable amount", http.StatusBadRequest)
			return
		}

		switch {
		case payment.DueAmount == 0:
			payment.PaymentStatus = "paid"
		case payment.PaidAmount == 0:
			payment.PaymentStatus = "unpaid"
		default:
			payment.PaymentStatus = "partial"
		}

		feesMu.Lock()
		payment.ID = nextFeeID
		nextFeeID++
		feePayments = append(feePayments, payment)
		feesMu.Unlock()

		w.WriteHeader(http.StatusCreated)

		if err := json.NewEncoder(w).Encode(payment); err != nil {
			http.Error(w, "Could not encode fee payment", http.StatusInternalServerError)
		}

	default:
		w.Header().Set("Allow", "GET, POST")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

func feesSummaryHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	totalCollected := 0.0
	totalDue := 0.0
	totalDiscount := 0.0
	totalFine := 0.0
	dueStudents := 0

	feesMu.Lock()
	totalPayments := len(feePayments)

	for _, payment := range feePayments {
		totalCollected += payment.PaidAmount
		totalDue += payment.DueAmount
		totalDiscount += payment.Discount
		totalFine += payment.Fine

		if payment.DueAmount > 0 {
			dueStudents++
		}
	}
	feesMu.Unlock()

	summary := map[string]any{
		"totalPayments": totalPayments,
		"totalCollected": totalCollected,
		"totalDue":       totalDue,
		"totalDiscount":  totalDiscount,
		"totalFine":      totalFine,
		"dueStudents":    dueStudents,
	}

	if err := json.NewEncoder(w).Encode(summary); err != nil {
		http.Error(w, "Could not encode fee summary", http.StatusInternalServerError)
	}
}