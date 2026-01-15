package dto

import "encore.app/server/shared/entities"

type GetPromoCodeUsageRequest struct {
}

type GetPromoCodeUsageResponse struct {
	Code           int                      `json:"code"`
	Message        string                   `json:"message"`
	PromoCodeUsage *entities.PromoCodeUsage `json:"promo_code_usage"`
}
