package dto

import "time"

// ── Lot status ────────────────────────────────────────────────────────────────

const (
	LotStatusActive   = "active"
	LotStatusExpired  = "expired"
	LotStatusRecalled = "recalled"
	LotStatusDepleted = "depleted"
)

// CreateInventoryLotRequest registers a new lot (batch) for an item.
// ExpiresAt is nullable; it becomes required when the item has
// requires_expiry=true (enforced by the service).
type CreateInventoryLotRequest struct {
	OrganizationId string  `json:"organization_id" validate:"required,uuid"`
	ItemId         string  `json:"item_id" validate:"required,uuid"`
	LotNumber      string  `json:"lot_number" validate:"required,max=100"`
	ExpiresAt      *string `json:"expires_at,omitempty"` // YYYY-MM-DD
}

// InventoryLotResponse is the canonical lot representation returned by all lot endpoints.
type InventoryLotResponse struct {
	ID             string    `json:"id"`
	OrganizationId string    `json:"organization_id"`
	ItemId         string    `json:"item_id"`
	LotNumber      string    `json:"lot_number"`
	ExpiresAt      *string   `json:"expires_at,omitempty"` // YYYY-MM-DD
	Status         string    `json:"status"`
	ReceivedAt     time.Time `json:"received_at"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type CreateInventoryLotResponse struct {
	Code    int                   `json:"code"`
	Message string                `json:"message"`
	Lot     *InventoryLotResponse `json:"lot"`
}
