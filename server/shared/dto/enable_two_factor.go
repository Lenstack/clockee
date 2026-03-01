package dto

type EnableTwoFactorRequest struct {
	Code   string `json:"code" validate:"omitempty,len=6,numeric"`
	Secret string `json:"secret" validate:"omitempty"`
}

type EnableTwoFactorResponse struct {
	Code        int      `json:"code"`
	Message     string   `json:"message"`
	Secret      string   `json:"secret,omitempty"`
	BackupCodes []string `json:"backup_codes,omitempty"`
}
