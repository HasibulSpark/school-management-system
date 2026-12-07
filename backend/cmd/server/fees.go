package main

import (
	"encoding/json"
	"math"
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
	feePayments = []FeePayment{}
	nextFeeID   = 1
	feesMu      sync.Mutex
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

		if errMsg := computeFeeStatus(&payment); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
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

	case http.MethodDelete:
		targetID, ok := parseQueryID(r)
		if !ok {
			http.Error(w, "Valid payment ID is required", http.StatusBadRequest)
			return
		}

		feesMu.Lock()
		defer feesMu.Unlock()

		for i, existing := range feePayments {
			if existing.ID == targetID {
				feePayments = append(feePayments[:i], feePayments[i+1:]...)
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		http.Error(w, "Payment record not found", http.StatusNotFound)

	default:
		w.Header().Set("Allow", "GET, POST, DELETE")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

func roundMoney(v float64) float64 {
	return math.Round(v*100) / 100
}

// computeFeeStatus recalculates the due amount and status of a payment record.
func computeFeeStatus(payment *FeePayment) string {
	payment.TotalAmount = roundMoney(payment.TotalAmount)
	payment.Discount = roundMoney(payment.Discount)
	payment.Fine = roundMoney(payment.Fine)
	payment.PaidAmount = roundMoney(payment.PaidAmount)

	if payment.Discount > payment.TotalAmount {
		return "Discount cannot be more than the total amount"
	}

	payment.DueAmount = roundMoney(payment.TotalAmount - payment.Discount + payment.Fine - payment.PaidAmount)
	if payment.DueAmount < 0 {
		return "Paid amount cannot exceed the final payable amount"
	}

	switch {
	case payment.DueAmount == 0:
		payment.PaymentStatus = "paid"
	case payment.PaidAmount == 0:
		payment.PaymentStatus = "unpaid"
	default:
		payment.PaymentStatus = "partial"
	}
	return ""
}

// feePayDueHandler adds a new installment to an existing fee record,
// so a due is cleared on the same record instead of creating a duplicate.
func feePayDueHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	targetID, ok := parseQueryID(r)
	if !ok {
		http.Error(w, "Valid payment ID is required", http.StatusBadRequest)
		return
	}

	var req struct {
		Amount      float64 `json:"amount"`
		PaymentDate string  `json:"paymentDate"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid payment data", http.StatusBadRequest)
		return
	}
	if req.Amount <= 0 {
		http.Error(w, "Amount must be greater than zero", http.StatusBadRequest)
		return
	}

	feesMu.Lock()
	defer feesMu.Unlock()

	for i, existing := range feePayments {
		if existing.ID != targetID {
			continue
		}
		if roundMoney(req.Amount) > existing.DueAmount {
			http.Error(w, "Amount cannot be more than the remaining due", http.StatusBadRequest)
			return
		}
		updated := existing
		updated.PaidAmount += req.Amount
		if date := strings.TrimSpace(req.PaymentDate); date != "" {
			updated.PaymentDate = date
		}
		if errMsg := computeFeeStatus(&updated); errMsg != "" {
			http.Error(w, errMsg, http.StatusBadRequest)
			return
		}
		feePayments[i] = updated
		if err := json.NewEncoder(w).Encode(updated); err != nil {
			http.Error(w, "Could not encode fee payment", http.StatusInternalServerError)
		}
		return
	}
	http.Error(w, "Payment record not found", http.StatusNotFound)
}

func feesSummaryHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")

	totalCollected := 0.0
	totalDue := 0.0
	totalDiscount := 0.0
	totalFine := 0.0
	dueStudents := 0

	dueStudentIDs := map[string]bool{}
	feesMu.Lock()
	totalPayments := len(feePayments)

	for _, payment := range feePayments {
		totalCollected += payment.PaidAmount
		totalDue += payment.DueAmount
		totalDiscount += payment.Discount
		totalFine += payment.Fine

		if payment.DueAmount > 0 {
			dueStudentIDs[strings.ToLower(payment.StudentID)] = true
		}
	}
	feesMu.Unlock()
	dueStudents = len(dueStudentIDs)

	summary := map[string]any{
		"totalPayments":  totalPayments,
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
