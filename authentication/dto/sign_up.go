package dto

type SignUpRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type SignUpResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
