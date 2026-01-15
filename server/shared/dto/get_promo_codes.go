package dto

import (
	"encore.app/server/shared"
	"encore.app/server/shared/entities"
)

type GetPromoCodesRequest struct {
	shared.PageRequest
}

type GetPromoCodesResponse struct {
	Code       int                   `json:"code"`
	Message    string                `json:"message"`
	PromoCodes []*entities.PromoCode `json:"promo_codes"`
	shared.PageResponse
}
