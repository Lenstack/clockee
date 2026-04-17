package shared

import (
	"encoding/base64"

	"github.com/tink-crypto/tink-go/v2/aead"
	"github.com/tink-crypto/tink-go/v2/keyset"
)

type CryptoManager struct {
	p interface {
		Encrypt([]byte, []byte) ([]byte, error)
		Decrypt([]byte, []byte) ([]byte, error)
	}
}

func NewCryptoManager() (*CryptoManager, error) {
	kh, err := keyset.NewHandle(aead.AES256GCMKeyTemplate())
	if err != nil {
		return nil, err
	}

	p, err := aead.New(kh)
	if err != nil {
		return nil, err
	}

	return &CryptoManager{p: p}, nil
}

func (m *CryptoManager) Encrypt(text string) (string, error) {
	ct, err := m.p.Encrypt([]byte(text), nil)
	if err != nil {
		return "", err
	}

	return base64.StdEncoding.EncodeToString(ct), nil
}

func (m *CryptoManager) Decrypt(enc string) (string, error) {
	ct, err := base64.StdEncoding.DecodeString(enc)
	if err != nil {
		return "", err
	}

	pt, err := m.p.Decrypt(ct, nil)
	if err != nil {
		return "", err
	}

	return string(pt), nil
}
