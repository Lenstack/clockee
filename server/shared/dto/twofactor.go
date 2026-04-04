package dto

// EnableTwoFactorRequest request to enable 2FA
type EnableTwoFactorRequest struct {
	Password string `json:"password" validate:"required"`
}

// EnableTwoFactorResponse response for enabling 2FA
type EnableTwoFactorResponse struct {
	Code        int      `json:"code"`
	Message     string   `json:"message"`
	Secret      string   `json:"secret"`       // TOTP secret (only returned once)
	BackupCodes []string `json:"backup_codes"` // Only shown once
	QRCodeURL   string   `json:"qr_code_url"`
}

// VerifyTwoFactorSetupRequest request to verify 2FA setup
type VerifyTwoFactorSetupRequest struct {
	Code string `json:"code" validate:"required,len=6"`
}

// VerifyTwoFactorSetupResponse response for verifying 2FA setup
type VerifyTwoFactorSetupResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// DisableTwoFactorRequest request to disable 2FA
type DisableTwoFactorRequest struct {
	Code     string `json:"code" validate:"required"`
	Password string `json:"password" validate:"required"`
}

// DisableTwoFactorResponse response for disabling 2FA
type DisableTwoFactorResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// GenerateBackupCodesRequest request to generate new backup codes
type GenerateBackupCodesRequest struct {
	Password string `json:"password" validate:"required"`
}

// GenerateBackupCodesResponse response with new backup codes
type GenerateBackupCodesResponse struct {
	Code        int      `json:"code"`
	Message     string   `json:"message"`
	BackupCodes []string `json:"backup_codes"`
}

// GetBackupCodesResponse response with remaining backup codes count
type GetBackupCodesResponse struct {
	Code          int    `json:"code"`
	Message       string `json:"message"`
	RemainingCode int    `json:"remaining_code"`
}

// VerifyTwoFactorCodeRequest request to verify TOTP code during login
type VerifyTwoFactorCodeRequest struct {
	Code string `json:"code" validate:"required,len=6"`
}

// VerifyTwoFactorCodeResponse response for verifying TOTP code
type VerifyTwoFactorCodeResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Valid   bool   `json:"valid"`
}
