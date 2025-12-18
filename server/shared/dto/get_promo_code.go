package dto

import "encore.app/server/shared/entities"

type GetPromoCodeRequest struct {
}

type GetPromoCodeResponse struct {
	Code      int                 `json:"code"`
	Message   string              `json:"message"`
	PromoCode *entities.PromoCode `json:"promo_code"`
}
