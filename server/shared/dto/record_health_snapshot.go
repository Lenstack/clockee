package dto

import "encoding/json"

type RecordHealthSnapshotRequest struct {
	ServiceName  string          `json:"service_name" validate:"required"`
	Status       string          `json:"status" validate:"required,oneof=healthy degraded down"`
	LatencyP50Ms *int            `json:"latency_p50_ms,omitempty"`
	LatencyP95Ms *int            `json:"latency_p95_ms,omitempty"`
	LatencyP99Ms *int            `json:"latency_p99_ms,omitempty"`
	ErrorRatePct *float64        `json:"error_rate_pct,omitempty"`
	ActiveConns  *int            `json:"active_conns,omitempty"`
	Details      json.RawMessage `json:"details,omitempty"`
}

type RecordHealthSnapshotResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
