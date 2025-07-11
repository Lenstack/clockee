// Package utils provides functions for generating and validating JWT tokens.
package utils

import (
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const (
	AccessToken  = "access_token"
	RefreshToken = "refresh_token"
)

// Payload defines the structure of the JWT token claims.
type PayloadJWT struct {
	UserId string `json:"user_id"`
	Type   string `json:"type"`
	jwt.RegisteredClaims
}

// GenerateJWT generates a signed JWT token for a given user.
// It takes the user ID, secret key, token type, and token expiration duration.
// Returns the token as a string or an error if it fails.
func GenerateJWT(userId string, secretKey string, tokenType string, expiration time.Duration) (string, error) {
	// Validate
	if tokenType != AccessToken && tokenType != RefreshToken {
		return "", errors.New("invalid token type")
	}
	if userId == "" {
		return "", errors.New("userID cannot be empty")
	}
	if secretKey == "" {
		return "", errors.New("secretKey cannot be empty")
	}
	if expiration <= 0 {
		return "", errors.New("expiration must be positive")
	}

	// Create payload with user ID and expiration time
	payload := &PayloadJWT{
		UserId: userId,
		Type:   tokenType,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(expiration)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
		},
	}

	// Create token with HS256
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, payload)

	// Sign the token with the secret key
	tokenString, err := token.SignedString([]byte(secretKey))
	if err != nil {
		return "", errors.New("failed to sign token: " + err.Error())
	}

	return tokenString, nil
}

// ValidateJWT validates a JWT token and returns the payload if valid.
// It takes the token string and secret key.
// Returns the payload of the token or an error if the token is invalid.
func ValidateJWT(tokenString string, secretKey string) (*PayloadJWT, error) {
	// Validate inputs
	if tokenString == "" {
		return nil, errors.New("token cannot be empty")
	}
	if secretKey == "" {
		return nil, errors.New("secretKey cannot be empty")
	}

	// Parse the token
	payload := &PayloadJWT{}
	token, err := jwt.ParseWithClaims(tokenString, payload, func(token *jwt.Token) (interface{}, error) {
		// Verify the signing method is HS256
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return []byte(secretKey), nil
	})

	// Handle validation errors
	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return nil, errors.New("token has expired")
		}
		if errors.Is(err, jwt.ErrSignatureInvalid) {
			return nil, errors.New("invalid token signature")
		}
		return nil, errors.New("failed to parse token: " + err.Error())
	}

	// Verify the token is valid
	if !token.Valid {
		return nil, errors.New("invalid token")
	}

	return payload, nil
}
