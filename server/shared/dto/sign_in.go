package dto

type SignInRequest struct {
	Email    string `json:"email" validate:"required,email"`
	Password string `json:"password" validate:"required,min=8"`
}

type SignInResponse struct {
	Code    int      `json:"code"`
	Message string   `json:"message"`
	Session []string `header:"Set-Cookie"`
}
