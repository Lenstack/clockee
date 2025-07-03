package utils

import (
	"fmt"

	"github.com/go-playground/validator/v10"
)

type validateError struct {
	Field string `json:"field"`
	Tag   string `json:"tag"`
	Value string `json:"value,omitempty"`
}

var validatorInstance = validator.New()

func Validate(req interface{}) error {
	if req == nil {
		return fmt.Errorf("validation failed: request is nil")
	}

	err := validatorInstance.Struct(req)
	if err == nil {
		return nil
	}

	if validationErrs, ok := err.(validator.ValidationErrors); ok {
		ve := make([]validateError, 0, len(validationErrs))
		for _, err := range validationErrs {
			ve = append(ve, validateError{
				Field: err.Field(),
				Tag:   err.Tag(),
				Value: fmt.Sprintf("%v", err.Value()),
			})
		}
		return fmt.Errorf("validation failed: %v", ve)
	}

	return fmt.Errorf("validation failed: %w", err)
}
