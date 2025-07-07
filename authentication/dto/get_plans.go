package dto

import "encore.app/authentication/entities"

type GetPlansResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Plans   []*entities.Plan `json:"plans"`
}
