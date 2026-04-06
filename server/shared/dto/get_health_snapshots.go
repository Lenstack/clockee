package dto

import (
	"encoding/json"

	"encore.app/server/shared"
)

type GetHealthSnapshotsRequest struct {
	ServiceName string `query:"service_name"`
	Status      string `query:"status"`
	DateFrom    string `query:"date_from"`
	DateTo      string `query:"date_to"`
	Page        int    `query:"page"`
	Limit       int    `query:"limit"`
}

type HealthSnapshotResponse struct {
	Id           string          `json:"id"`
	ServiceName  string          `json:"service_name"`
	Status       string          `json:"status"`
	LatencyP50Ms *int            `json:"latency_p50_ms,omitempty"`
	LatencyP95Ms *int            `json:"latency_p95_ms,omitempty"`
	LatencyP99Ms *int            `json:"latency_p99_ms,omitempty"`
	ErrorRatePct *float64        `json:"error_rate_pct,omitempty"`
	ActiveConns  *int            `json:"active_conns,omitempty"`
	Details      json.RawMessage `json:"details,omitempty"`
	MeasuredAt   string          `json:"measured_at"`
}

type GetHealthSnapshotsResponse struct {
	Code       int                       `json:"code"`
	Message    string                    `json:"message"`
	Snapshots  []*HealthSnapshotResponse `json:"snapshots"`
	Pagination shared.PageResponse       `json:"pagination"`
}
