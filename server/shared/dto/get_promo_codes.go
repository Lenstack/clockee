package dto

import "encore.app/server/shared/entities"

type GetPromoCodesRequest struct {
}

type GetPromoCodesResponse struct {
	Code       int                   `json:"code"`
	Message    string                `json:"message"`
	PromoCodes []*entities.PromoCode `json:"promo_codes"`
}
