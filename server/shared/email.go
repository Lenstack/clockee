package shared

import (
	"fmt"

	"github.com/sendgrid/sendgrid-go"
	"github.com/sendgrid/sendgrid-go/helpers/mail"
)

var emailSecrets struct {
	SendGridAPIKey string
	SenderEmail    string
}

func SendEmail(to, subject, content string) error {
	from := mail.NewEmail("Clockee", emailSecrets.SenderEmail)
	toEmail := mail.NewEmail("", to)
	message := mail.NewSingleEmail(from, subject, toEmail, content, content)
	client := sendgrid.NewSendClient(emailSecrets.SendGridAPIKey)
	response, err := client.Send(message)
	if err != nil {
		return fmt.Errorf("failed to send email: %w", err)
	}
	if response.StatusCode >= 400 {
		return fmt.Errorf("email sending failed with status: %d", response.StatusCode)
	}
	return nil
}
