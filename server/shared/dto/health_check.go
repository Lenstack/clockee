package dto

type HealthCheckResponse struct {
	Code    int               `json:"code"`
	Message string            `json:"message"`
	Checks  []HealthCheckItem `json:"checks"`
}

type HealthCheckItem struct {
	CheckName string `json:"check_name"`
	Status    string `json:"status"`
	Details   string `json:"details"`
}
