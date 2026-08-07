package dto

// UpdateItemRequest updates an inventory item for the organization.
// All fields follow the same validation rules as CreateItemRequest.
type UpdateItemRequest struct {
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

type UpdateItemResponse struct {
	Code    int           `json:"code"`
	Message string        `json:"message"`
	Item    *ItemResponse `json:"item"`
}
