package entities

import (
	"encoding/json"
	"time"
)

type Plan struct {
	Id            string
	ProductId     string
	PriceId       string
	Name          string
	Description   *string
	Price         float64
	Currency      string
	Interval      string
	IntervalCount int
	Features      json.RawMessage
	FreeTrialDays int
	IsActive      bool
	IsPopular     bool
	SortOrder     int
	CreatedAt     *time.Time
	UpdatedAt     *time.Time
	DeletedAt     *time.Time
}

type Limit struct {
	Key   string
	Value int
}
