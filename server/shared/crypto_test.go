package shared

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Test fixtures
const testEncryptionKey = "01234567890123456789012345678901" // Exactly 32 bytes

func TestNewCryptoManager_WithRawEncryptionKey(t *testing.T) {
	cm, err := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	require.NoError(t, err)
	assert.NotNil(t, cm)
}

func TestNewCryptoManager_WithEncryptionKey(t *testing.T) {
	// Base64 encode the test key
	encoded := "MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDEy" // base64 of testEncryptionKey
	cm, err := NewCryptoManager(WithEncryptionKey(encoded))
	require.NoError(t, err)
	assert.NotNil(t, cm)
}

func TestNewCryptoManager_EmptyKey(t *testing.T) {
	_, err := NewCryptoManager(WithRawEncryptionKey([]byte("")))
	assert.Error(t, err)
	assert.Equal(t, ErrEncryptionKeyNotSet, err)
}

func TestNewCryptoManager_ShortKey(t *testing.T) {
	_, err := NewCryptoManager(WithRawEncryptionKey([]byte("short")))
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "must be 32 bytes")
}

func TestNewCryptoManager_LongKey(t *testing.T) {
	_, err := NewCryptoManager(WithRawEncryptionKey([]byte("this-key-is-way-too-long-and-not-exactly-32-bytes")))
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "must be 32 bytes")
}

func TestCryptoManager_EncryptToken_DecryptToken_RoundTrip(t *testing.T) {
	cm, err := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	require.NoError(t, err)

	token := "test-oauth-token-12345"

	encrypted, err := cm.EncryptToken(token)
	require.NoError(t, err)
	assert.NotEmpty(t, encrypted)
	assert.NotEqual(t, token, encrypted, "encrypted token should differ from plaintext")

	decrypted, err := cm.DecryptToken(encrypted)
	require.NoError(t, err)
	assert.Equal(t, token, decrypted, "decrypted token should match original")
}

func TestCryptoManager_EncryptToken_Deterministic(t *testing.T) {
	cm, err := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	require.NoError(t, err)

	token := "test-token"

	// Encrypt same token twice - should produce DIFFERENT results due to random nonce
	encrypted1, err := cm.EncryptToken(token)
	require.NoError(t, err)

	encrypted2, err := cm.EncryptToken(token)
	require.NoError(t, err)

	assert.NotEqual(t, encrypted1, encrypted2, "nonce should be different for each encryption")
}

func TestCryptoManager_DecryptToken_InvalidBase64(t *testing.T) {
	cm, err := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	require.NoError(t, err)

	_, err = cm.DecryptToken("not-valid-base64!!!")
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "failed to decode")
}

func TestCryptoManager_DecryptToken_TamperedCiphertext(t *testing.T) {
	cm, err := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	require.NoError(t, err)

	token := "original-token"
	encrypted, _ := cm.EncryptToken(token)

	// Tamper with the ciphertext (change one character)
	tampered := encrypted[:10] + "X" + encrypted[11:]

	_, err = cm.DecryptToken(tampered)
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "failed to decrypt")
}

func TestCryptoManager_DifferentKeys_ProduceDifferentCiphertext(t *testing.T) {
	cm1, _ := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	cm2, _ := NewCryptoManager(WithRawEncryptionKey([]byte("different-key-01234567890123456")))

	token := "test-token"

	encrypted1, _ := cm1.EncryptToken(token)
	encrypted2, _ := cm2.EncryptToken(token)

	assert.NotEqual(t, encrypted1, encrypted2, "different keys should produce different ciphertext")
}

func TestCryptoManager_EmptyToken(t *testing.T) {
	cm, err := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	require.NoError(t, err)

	encrypted, err := cm.EncryptToken("")
	require.NoError(t, err)
	assert.NotEmpty(t, encrypted)

	decrypted, err := cm.DecryptToken(encrypted)
	require.NoError(t, err)
	assert.Equal(t, "", decrypted)
}

func TestCryptoManager_LongToken(t *testing.T) {
	cm, err := NewCryptoManager(WithRawEncryptionKey([]byte(testEncryptionKey)))
	require.NoError(t, err)

	// Generate a long token (1000 characters)
	longToken := "a"
	for range 999 {
		longToken += "b"
	}

	encrypted, err := cm.EncryptToken(longToken)
	require.NoError(t, err)
	assert.NotEmpty(t, encrypted)

	decrypted, err := cm.DecryptToken(encrypted)
	require.NoError(t, err)
	assert.Equal(t, longToken, decrypted)
}
