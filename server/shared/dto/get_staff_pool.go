package dto

import "encore.app/server/shared/entities"

type GetStaffPoolRequest struct {
}

type GetStaffPoolResponse struct {
	Code      int                 `json:"code"`
	Message   string              `json:"message"`
	StaffPool *entities.StaffPool `json:"staff_pool"`
}
