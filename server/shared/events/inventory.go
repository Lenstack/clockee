package events

// ── Inventory payloads ────────────────────────────────────────────────────────
// Each payload struct carries ONLY domain data — metadata lives in BaseEvent.

type LotReceivedPayload struct {
	LotID           string  `json:"lot_id"`
	ItemID          string  `json:"item_id"`
	LocationID      string  `json:"location_id"`
	Quantity        float64 `json:"quantity"`
	PurchaseOrderID *string `json:"purchase_order_id,omitempty"`
	ExpiresAt       *string `json:"expires_at,omitempty"` // YYYY-MM-DD
}

type LotExpiredPayload struct {
	LotID     string `json:"lot_id"`
	ItemID    string `json:"item_id"`
	LotNumber string `json:"lot_number"`
	ExpiresAt string `json:"expires_at"` // YYYY-MM-DD
}

type StockConsumedPayload struct {
	MovementID    string  `json:"movement_id"`
	ItemID        string  `json:"item_id"`
	LocationID    string  `json:"location_id"`
	LotID         *string `json:"lot_id,omitempty"`
	Quantity      float64 `json:"quantity"`
	ReferenceType string  `json:"reference_type"`
	ReferenceID   string  `json:"reference_id"`
}

type StockLowPayload struct {
	ItemID         string  `json:"item_id"`
	LocationID     string  `json:"location_id"`
	QuantityOnHand float64 `json:"quantity_on_hand"`
	ReorderPoint   float64 `json:"reorder_point"`
}

// ── Fat event struct ──────────────────────────────────────────────────────────

// InventoryEvent is the envelope published to InventoryEventTopic.
// EventType (in BaseEvent) determines which payload field is populated.
// Exactly one payload field will be non-nil per event.
type InventoryEvent struct {
	BaseEvent

	LotReceived   *LotReceivedPayload   `json:"lot_received,omitempty"`
	LotExpired    *LotExpiredPayload    `json:"lot_expired,omitempty"`
	StockConsumed *StockConsumedPayload `json:"stock_consumed,omitempty"`
	StockLow      *StockLowPayload      `json:"stock_low,omitempty"`
}
