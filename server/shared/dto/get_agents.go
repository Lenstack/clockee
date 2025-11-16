package dto

type GetAgentsResponse struct {
	Code    int      `json:"code"`
	Message string   `json:"message"`
	Agents  []string `json:"agents,omitempty"`
}
