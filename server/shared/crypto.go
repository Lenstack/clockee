package shared

import (
	"bytes"
	"encoding/base64"

	"github.com/tink-crypto/tink-go/v2/aead"
	"github.com/tink-crypto/tink-go/v2/insecurecleartextkeyset"
	"github.com/tink-crypto/tink-go/v2/keyset"
)

type CryptoManager struct {
	p interface {
		Encrypt([]byte, []byte) ([]byte, error)
		Decrypt([]byte, []byte) ([]byte, error)
	}
}

type CryptoManagerOption func(*CryptoManager) error

func NewCryptoManager(options ...CryptoManagerOption) (*CryptoManager, error) {

	kh, err := keyset.NewHandle(aead.AES256GCMKeyTemplate())
	if err != nil {
		return nil, err
	}
	p, err := aead.New(kh)
	if err != nil {
		return nil, err
	}
	m := &CryptoManager{p: p}

	for _, opt := range options {
		if err := opt(m); err != nil {
			return nil, err
		}
	}
	return m, nil
}

func WithBase64EncryptionKey(encoded string) CryptoManagerOption {
	return func(m *CryptoManager) error {
		raw, err := base64.StdEncoding.DecodeString(encoded)
		if err != nil {
			return err
		}

		reader := keyset.NewBinaryReader(bytes.NewReader(raw))
		kh, err := insecurecleartextkeyset.Read(reader)
		if err != nil {
			return err
		}
		p, err := aead.New(kh)
		if err != nil {
			return err
		}
		m.p = p
		return nil
	}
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
