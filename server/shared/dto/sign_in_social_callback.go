package dto

type SignInSocialCallbackRequest struct {
	Code  string `query:"code" json:"code"`
	State string `query:"state" json:"state"`
	Error string `query:"error" json:"error,omitempty"`
}

type SignInSocialCallbackResponse struct {
	Code    int      `json:"code"`
	Message string   `json:"message"`
	Session []string `header:"Set-Cookie"`
}
