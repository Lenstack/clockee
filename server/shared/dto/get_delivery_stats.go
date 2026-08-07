package dto

type GetDeliveryStatsRequest struct {
	OrganizationId string `json:"organization_id" validate:"required,uuid"`
}

type DeliveryStat struct {
	Channel         string  `json:"channel"`
	TotalSent       int64   `json:"total_sent"`
	TotalDelivered  int64   `json:"total_delivered"`
	TotalFailed     int64   `json:"total_failed"`
	DeliveryRatePct float64 `json:"delivery_rate_pct"`
}

type GetDeliveryStatsResponse struct {
	Code    int            `json:"code"`
	Message string         `json:"message"`
	Stats   []DeliveryStat `json:"stats"`
}
