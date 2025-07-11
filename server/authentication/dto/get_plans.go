package dto

import "encore.app/server/authentication/entities"

type GetPlansResponse struct {
	Code    int              `json:"code"`
	Message string           `json:"message"`
	Plans   []*entities.Plan `json:"plans"`
}
