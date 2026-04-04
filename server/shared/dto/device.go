package dto

import "time"

// GetDevicesResponse returns the list of trusted devices
type GetDevicesResponse struct {
	Code    int           `json:"code"`
	Message string        `json:"message"`
	Devices []*DeviceItem `json:"devices"`
}

// DeviceItem represents a trusted device
type DeviceItem struct {
	ID          string     `json:"id"`
	Name        *string    `json:"name,omitempty"`
	Type        string     `json:"type"`
	IsTrusted   bool       `json:"is_trusted"`
	FirstSeenAt *time.Time `json:"first_seen_at,omitempty"`
	LastSeenAt  *time.Time `json:"last_seen_at,omitempty"`
}

// TrustDeviceRequest request to trust current device
type TrustDeviceRequest struct {
	DeviceFingerprint string `json:"device_fingerprint" validate:"required"`
}

// TrustDeviceResponse response for trusting a device
type TrustDeviceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// RemoveDeviceResponse response for removing a device
type RemoveDeviceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
