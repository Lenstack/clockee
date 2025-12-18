package dto

type DeleteResourceRequest struct {
}

type DeleteResourceResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
