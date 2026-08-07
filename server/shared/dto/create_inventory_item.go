package dto

import "time"

// ── Item category ─────────────────────────────────────────────────────────────

const (
	ItemCategoryConsumable = "consumable"
	ItemCategoryInstrument = "instrument"
	ItemCategoryMedication = "medication"
	ItemCategoryBiosafety  = "biosafety"
)

// CreateInventoryItemRequest creates an inventory item for the organization.
type CreateInventoryItemRequest struct {
	OrganizationId    string   `json:"organization_id" validate:"required,uuid"`
	Sku               string   `json:"sku" validate:"required,max=100"`
	Name              string   `json:"name" validate:"required,max=255"`
	Category          string   `json:"category" validate:"required,oneof=consumable instrument medication biosafety"`
	ReorderPoint      *float64 `json:"reorder_point,omitempty"`
	RequiresLot       *bool    `json:"requires_lot,omitempty"`
	RequiresExpiry    *bool    `json:"requires_expiry,omitempty"`
	StorageConditions *string  `json:"storage_conditions,omitempty"`
	InvimaRecord      *string  `json:"invima_record,omitempty"`
}

// InventoryItemResponse is the canonical item representation returned by all item endpoints.
type InventoryItemResponse struct {
	ID                string    `json:"id"`
	OrganizationId    string    `json:"organization_id"`
	Sku               string    `json:"sku"`
	Name              string    `json:"name"`
	Category          string    `json:"category"`
	ReorderPoint      float64   `json:"reorder_point"`
	RequiresLot       bool      `json:"requires_lot"`
	RequiresExpiry    bool      `json:"requires_expiry"`
	StorageConditions *string   `json:"storage_conditions,omitempty"`
	InvimaRecord      *string   `json:"invima_record,omitempty"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

type CreateInventoryItemResponse struct {
	Code    int                    `json:"code"`
	Message string                 `json:"message"`
	Item    *InventoryItemResponse `json:"item"`
}
