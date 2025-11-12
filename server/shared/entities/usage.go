package entities

import (
	"encoding/json"
	"time"
)

type Usage struct {
	Id             string
	OrganizationId string
	MetricKey      string
	PeriodStart    time.Time
	PeriodEnd      time.Time
	Value          int
	LimitValue     *int
	LastResetAt    *time.Time
	CreatedAt      time.Time
	UpdatedAt      time.Time
}

type IncomingUsageEvent struct {
	OrganizationId string
	MetricKey      string
	Increment      int
	EventTime      time.Time
	Metadata       json.RawMessage
}
