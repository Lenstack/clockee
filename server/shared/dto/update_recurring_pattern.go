package dto

import "time"

type UpdateRecurringPatternRequest struct {
	Frequency      string     `json:"frequency"`
	Interval       *int       `json:"interval"`
	DaysOfWeek     *string    `json:"days_of_week"`
	DayOfMonth     *int       `json:"day_of_month"`
	MonthOfYear    *int       `json:"month_of_year"`
	EndDate        *time.Time `json:"end_date"`
	MaxOccurrences *int       `json:"max_occurrences"`
}

type UpdateRecurringPatternResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
