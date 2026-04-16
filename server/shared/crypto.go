package shared

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
)

// Common errors
var (
	ErrInvalidEncryptionKey = errors.New("encryption key must be 32 bytes for AES-256")
	ErrEncryptionKeyNotSet  = errors.New("encryption key not set")
	ErrDecodeCiphertext     = errors.New("failed to decode ciphertext")
	ErrDecryptToken         = errors.New("failed to decrypt")
)

// ICryptoManager defines the interface for encryption operations
type ICryptoManager interface {
	EncryptToken(token string) (string, error)
	DecryptToken(encrypted string) (string, error)
}

// CryptoManager handles secure token encryption using AES-256-GCM
type CryptoManager struct {
	encryptionKey []byte
}

// CryptoManagerOption is a functional option for configuring CryptoManager
type CryptoManagerOption func(*CryptoManager) error

// NewCryptoManager creates a new CryptoManager with the provided options
func NewCryptoManager(options ...CryptoManagerOption) (*CryptoManager, error) {
	cm := &CryptoManager{}

	// Apply options
	for _, option := range options {
		if err := option(cm); err != nil {
			return nil, fmt.Errorf("failed to apply option: %w", err)
		}
	}

	// Validate encryption key is set
	if cm.encryptionKey == nil {
		return nil, ErrEncryptionKeyNotSet
	}

	return cm, nil
}

// WithEncryptionKey sets the base64-encoded encryption key (must be 32 bytes when decoded)
func WithEncryptionKey(encodedKey string) CryptoManagerOption {
	return func(cm *CryptoManager) error {
		if encodedKey == "" {
			return ErrEncryptionKeyNotSet
		}

		decoded, err := base64.StdEncoding.DecodeString(encodedKey)
		if err != nil {
			return fmt.Errorf("invalid base64 encryption key: %w", err)
		}

		if len(decoded) != 32 {
			return fmt.Errorf("%w: got %d bytes", ErrInvalidEncryptionKey, len(decoded))
		}

		cm.encryptionKey = decoded
		return nil
	}
}

// WithRawEncryptionKey sets the raw encryption key bytes (must be exactly 32 bytes)
func WithRawEncryptionKey(key []byte) CryptoManagerOption {
	return func(cm *CryptoManager) error {
		if len(key) != 32 {
			return fmt.Errorf("%w: got %d bytes", ErrInvalidEncryptionKey, len(key))
		}

		cm.encryptionKey = key
		return nil
	}
}

// EncryptToken encrypts a token using AES-256-GCM
// Returns base64-encoded ciphertext with nonce prepended
func (cm *CryptoManager) EncryptToken(token string) (string, error) {
	if cm.encryptionKey == nil {
		return "", ErrEncryptionKeyNotSet
	}

	block, err := aes.NewCipher(cm.encryptionKey)
	if err != nil {
		return "", fmt.Errorf("failed to create cipher block: %w", err)
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", fmt.Errorf("failed to create GCM: %w", err)
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", fmt.Errorf("failed to generate nonce: %w", err)
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(token), nil)
	return base64.URLEncoding.EncodeToString(ciphertext), nil
}

// DecryptToken decrypts a base64-encoded token encrypted with EncryptToken
func (cm *CryptoManager) DecryptToken(encrypted string) (string, error) {
	if cm.encryptionKey == nil {
		return "", ErrEncryptionKeyNotSet
	}

	block, err := aes.NewCipher(cm.encryptionKey)
	if err != nil {
		return "", fmt.Errorf("failed to create cipher block: %w", err)
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", fmt.Errorf("failed to create GCM: %w", err)
	}

	data, err := base64.URLEncoding.DecodeString(encrypted)
	if err != nil {
		return "", fmt.Errorf("%w: %v", ErrDecodeFailure, err)
	}

	if len(data) < gcm.NonceSize() {
		return "", fmt.Errorf("encrypted data too short")
	}

	nonce, ciphertext := data[:gcm.NonceSize()], data[gcm.NonceSize():]
	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", fmt.Errorf("%w: %v", ErrDecryptToken, err)
	}

	return string(plaintext), nil
}
