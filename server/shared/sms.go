package shared

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"
)

var smsSecrets struct {
	TwilioAccountSID  string
	TwilioAuthToken   string
	TwilioPhoneNumber string
}

func SendSMS(toPhoneNumber, message string) error {
	if toPhoneNumber == "" {
		return fmt.Errorf("phone number is required")
	}

	if message == "" {
		return fmt.Errorf("message is required")
	}

	if !strings.HasPrefix(toPhoneNumber, "+") {
		toPhoneNumber = "+" + toPhoneNumber
	}

	urlStr := fmt.Sprintf("https://api.twilio.com/2010-04-01/Accounts/%s/Messages.json", smsSecrets.TwilioAccountSID)

	msgData := url.Values{}
	msgData.Set("To", toPhoneNumber)
	msgData.Set("From", smsSecrets.TwilioPhoneNumber)
	msgData.Set("Body", message)
	msgDataReader := strings.NewReader(msgData.Encode())

	client := &http.Client{}
	req, err := http.NewRequest("POST", urlStr, msgDataReader)
	if err != nil {
		return fmt.Errorf("failed to create request: %w", err)
	}

	req.SetBasicAuth(smsSecrets.TwilioAccountSID, smsSecrets.TwilioAuthToken)
	req.Header.Add("Accept", "application/json")
	req.Header.Add("Content-Type", "application/x-www-form-urlencoded")

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("failed to send SMS: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		return fmt.Errorf("SMS sending failed with status: %d", resp.StatusCode)
	}

	return nil
}

func ValidatePhoneNumber(phoneNumber string) error {
	if phoneNumber == "" {
		return fmt.Errorf("phone number cannot be empty")
	}

	if !strings.HasPrefix(phoneNumber, "+") {
		return fmt.Errorf("phone number must start with +")
	}

	digits := strings.ReplaceAll(phoneNumber, "+", "")
	if len(digits) < 10 {
		return fmt.Errorf("phone number must have at least 10 digits")
	}

	for _, char := range digits {
		if char < '0' || char > '9' {
			return fmt.Errorf("phone number must contain only digits after +")
		}
	}

	return nil
}
