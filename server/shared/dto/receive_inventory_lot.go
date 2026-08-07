package dto

// ReceiveInventoryLotRequest receives stock for an item into a location. The item is
// addressed by the URL path (/inventory/items/:itemId/lots); the lot is
// optional and only created when LotNumber is provided.
//
// IdempotencyKey must be unique per (organization, key): replaying the same
// key returns the original movement without mutating stock again.
type ReceiveInventoryLotRequest struct {
	OrganizationId  string  `json:"organization_id" validate:"required,uuid"`
	LocationId      string  `json:"location_id" validate:"required,uuid"`
	Quantity        float64 `json:"quantity" validate:"required,gt=0"`
	LotNumber       *string `json:"lot_number,omitempty" validate:"omitempty,max=100"`
	ExpiresAt       *string `json:"expires_at,omitempty"` // YYYY-MM-DD; required when item requires_expiry
	IdempotencyKey  string  `json:"idempotency_key" validate:"required,max=255"`
	PurchaseOrderId *string `json:"purchase_order_id,omitempty" validate:"omitempty,uuid"`
}

type ReceiveInventoryLotResponse struct {
	Code       int     `json:"code"`
	Message    string  `json:"message"`
	MovementId string  `json:"movement_id"`
	LotId      *string `json:"lot_id,omitempty"`
}
