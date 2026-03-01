package dto

type DeleteLocationRequest struct {
}

type DeleteLocationResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
