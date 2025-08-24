package dto

type EnableTwoFactorRequest struct {
	Code string `json:"code" validate:"required"`
}

type EnableTwoFactorResponse struct {
	Code        int      `json:"code"`
	Message     string   `json:"message"`
	Secret      string   `json:"secret"`
	BackupCodes []string `json:"backup_codes"`
}
