package dto

type GenerateBackupCodesResponse struct {
	Code        int      `json:"code"`
	Message     string   `json:"message"`
	BackupCodes []string `json:"backup_codes"`
}
