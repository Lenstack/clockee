package dto

import "encore.app/server/shared/entities"

type CreatePromoCodeRequest struct {
}

type CreatePromoCodeResponse struct {
	Code      int                 `json:"code"`
	Message   string              `json:"message"`
	PromoCode *entities.PromoCode `json:"promo_code"`
}
