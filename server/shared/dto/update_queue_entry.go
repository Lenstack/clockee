package dto

type UpdateQueueEntryRequest struct {
	Status               *string `json:"status"`
	StaffId              *string `json:"staff_id"`
	Position             *int    `json:"position"`
	EstimatedWaitMinutes *int    `json:"estimated_wait_minutes"`
	Notes                *string `json:"notes"`
}

type UpdateQueueEntryResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
