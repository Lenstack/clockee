package shared

import (
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/gorilla/securecookie"
)

const (
	// maxCookieSize is the maximum byte size of a Set-Cookie header value
	// that browsers reliably accept (RFC 6265 §6.1).
	maxCookieSize = 4096

	hashKeySize  = 64
	blockKeySize = 32
)

// Common errors
var (
	ErrInvalidHashKey   = errors.New("hash key must be 64 bytes")
	ErrInvalidBlockKey  = errors.New("block key must be 32 bytes")
	ErrEmptyName        = errors.New("cookie name cannot be empty")
	ErrEncodeFailure    = errors.New("failed to encode cookie")
	ErrDecodeFailure    = errors.New("failed to decode cookie")
	ErrRandomKeyFailure = errors.New("failed to generate random key: system entropy source unavailable")
	ErrCookieTooLarge   = errors.New("encoded cookie exceeds 4096-byte browser limit")
	ErrInsecureSameNone = errors.New("SameSite=None requires Secure=true")
	ErrNegativeMaxAge   = errors.New("MaxAge must be -1 (delete) or >= 0")
)

// ICookieManager defines the interface for secure cookie operations.
type ICookieManager interface {
	SetCookie(cookie CookieSecure) (string, error)
	SetCookies(cookies []CookieSecure) ([]string, error)
	ReadCookie(cookie *http.Cookie) (string, error)
	DeleteCookie(cookie CookieSecure) (string, error)
	DeleteCookies(cookies []CookieSecure) ([]string, error)
	DeleteCookiesByNames(names []string) ([]string, error)
}

// CookieSecure represents a secure cookie configuration.
type CookieSecure struct {
	Name     string
	Value    string
	Path     string
	Domain   string
	MaxAge   int
	Expires  time.Time
	Secure   bool
	HttpOnly bool
	SameSite http.SameSite
}

// CookieManagerOption is a functional option for configuring CookieManager.
type CookieManagerOption func(*CookieManager) error

// CookieManager handles secure cookie operations using gorilla/securecookie.
// Use NewCookieManager to construct; zero value is not usable.
type CookieManager struct {
	// codecs holds one or more securecookie instances to support key rotation.
	// The first codec is used for encoding; all are tried in order for decoding.
	codecs []securecookie.Codec

	// primary keys — kept for inspection / rotation helpers
	hashKey  []byte
	blockKey []byte // nil when encryption is disabled
}

// NewCookieManager creates a new CookieManager with the provided options.
// When no options are supplied a secure random-key configuration is used.
func NewCookieManager(options ...CookieManagerOption) (*CookieManager, error) {
	cm := &CookieManager{}

	for _, opt := range options {
		if err := opt(cm); err != nil {
			return nil, fmt.Errorf("failed to apply option: %w", err)
		}
	}

	// Fallback: if no option initialised any codec, build one from random keys.
	if len(cm.codecs) == 0 {
		hashKey, err := generateKey(hashKeySize)
		if err != nil {
			return nil, err
		}
		blockKey, err := generateKey(blockKeySize)
		if err != nil {
			return nil, err
		}
		cm.hashKey = hashKey
		cm.blockKey = blockKey
		cm.codecs = []securecookie.Codec{securecookie.New(hashKey, blockKey)}
	}

	return cm, nil
}

// generateKey wraps securecookie.GenerateRandomKey and surfaces the nil-return
// failure that the upstream library does not expose as an error.
func generateKey(n int) ([]byte, error) {
	k := securecookie.GenerateRandomKey(n)
	if k == nil {
		return nil, ErrRandomKeyFailure
	}
	return k, nil
}

// rebuildCodecs reconstructs the primary codec from the current keys and
// prepends it to any existing codecs (which become the rotation fallbacks).
func (cm *CookieManager) rebuildCodecs() {
	if cm.hashKey == nil {
		return
	}
	primary := securecookie.New(cm.hashKey, cm.blockKey)
	// Preserve older codecs as fallbacks for decode-only rotation.
	cm.codecs = append([]securecookie.Codec{primary}, cm.codecs...)
}

// ── Options ────────────────────────────────────────────────────────────────

// WithDefaultConfig generates fresh random keys and replaces any existing config.
func WithDefaultConfig() CookieManagerOption {
	return func(cm *CookieManager) error {
		hashKey, err := generateKey(hashKeySize)
		if err != nil {
			return err
		}
		blockKey, err := generateKey(blockKeySize)
		if err != nil {
			return err
		}
		cm.hashKey = hashKey
		cm.blockKey = blockKey
		cm.codecs = []securecookie.Codec{securecookie.New(hashKey, blockKey)}
		return nil
	}
}

// WithHashKey sets a base64-encoded hash key (must decode to exactly 64 bytes).
func WithHashKey(encodedKey string) CookieManagerOption {
	return func(cm *CookieManager) error {
		if encodedKey == "" {
			return nil
		}
		decoded, err := base64.StdEncoding.DecodeString(encodedKey)
		if err != nil {
			return fmt.Errorf("invalid base64 hash key: %w", err)
		}
		if len(decoded) != hashKeySize {
			return fmt.Errorf("%w: got %d bytes", ErrInvalidHashKey, len(decoded))
		}
		cm.hashKey = decoded
		cm.rebuildCodecs()
		return nil
	}
}

// WithBlockKey sets a base64-encoded block key (must decode to exactly 32 bytes).
func WithBlockKey(encodedKey string) CookieManagerOption {
	return func(cm *CookieManager) error {
		if encodedKey == "" {
			return nil
		}
		decoded, err := base64.StdEncoding.DecodeString(encodedKey)
		if err != nil {
			return fmt.Errorf("invalid base64 block key: %w", err)
		}
		if len(decoded) != blockKeySize {
			return fmt.Errorf("%w: got %d bytes", ErrInvalidBlockKey, len(decoded))
		}
		cm.blockKey = decoded
		cm.rebuildCodecs()
		return nil
	}
}

// WithNoEncryption disables AES encryption (HMAC signing only).
// Safe to apply in any order relative to WithHashKey / WithBlockKey.
func WithNoEncryption() CookieManagerOption {
	return func(cm *CookieManager) error {
		cm.blockKey = nil
		cm.rebuildCodecs()
		return nil
	}
}

// WithRotationKeys adds one or more older base64-encoded hash+block key pairs
// as decode-only fallbacks, enabling zero-downtime key rotation.
//
// Usage:
//
//	NewCookieManager(
//	    WithHashKey(newHash), WithBlockKey(newBlock),   // active keys
//	    WithRotationKeys(oldHash, oldBlock),            // old keys for decode
//	)
func WithRotationKeys(encodedHashKey, encodedBlockKey string) CookieManagerOption {
	return func(cm *CookieManager) error {
		hashKey, err := base64.StdEncoding.DecodeString(encodedHashKey)
		if err != nil {
			return fmt.Errorf("rotation: invalid base64 hash key: %w", err)
		}
		if len(hashKey) != hashKeySize {
			return fmt.Errorf("rotation: %w: got %d bytes", ErrInvalidHashKey, len(hashKey))
		}

		var blockKey []byte
		if encodedBlockKey != "" {
			blockKey, err = base64.StdEncoding.DecodeString(encodedBlockKey)
			if err != nil {
				return fmt.Errorf("rotation: invalid base64 block key: %w", err)
			}
			if len(blockKey) != blockKeySize {
				return fmt.Errorf("rotation: %w: got %d bytes", ErrInvalidBlockKey, len(blockKey))
			}
		}

		cm.codecs = append(cm.codecs, securecookie.New(hashKey, blockKey))
		return nil
	}
}

// WithCustomSecureCookie injects a pre-configured securecookie instance as the
// sole codec. Existing codecs are replaced.
func WithCustomSecureCookie(sc *securecookie.SecureCookie) CookieManagerOption {
	return func(cm *CookieManager) error {
		if sc == nil {
			return errors.New("securecookie instance cannot be nil")
		}
		cm.codecs = []securecookie.Codec{sc}
		return nil
	}
}

// ── Validation ─────────────────────────────────────────────────────────────

// validateCookie checks fields that would produce silent browser-side failures.
func validateCookie(c CookieSecure) error {
	if c.Name == "" {
		return ErrEmptyName
	}
	if c.MaxAge < -1 {
		return ErrNegativeMaxAge
	}
	if c.SameSite == http.SameSiteNoneMode && !c.Secure {
		return ErrInsecureSameNone
	}
	return nil
}

// ── Cookie operations ──────────────────────────────────────────────────────

// SetCookie encodes and returns a Set-Cookie header value.
func (cm *CookieManager) SetCookie(c CookieSecure) (string, error) {
	if err := validateCookie(c); err != nil {
		return "", err
	}

	encoded, err := securecookie.EncodeMulti(c.Name, c.Value, cm.codecs...)
	if err != nil {
		return "", fmt.Errorf("%w: %v", ErrEncodeFailure, err)
	}

	header := cm.buildHTTPCookie(c, encoded).String()
	if len(header) > maxCookieSize {
		return "", fmt.Errorf("%w (got %d bytes)", ErrCookieTooLarge, len(header))
	}

	return header, nil
}

// SetCookies encodes multiple cookies and returns their Set-Cookie header values.
// All cookies are validated before any encoding begins.
func (cm *CookieManager) SetCookies(cookies []CookieSecure) ([]string, error) {
	if len(cookies) == 0 {
		return []string{}, nil
	}

	// First pass: validate everything before doing any work.
	for i, c := range cookies {
		if err := validateCookie(c); err != nil {
			return nil, fmt.Errorf("cookie[%d] %q: %w", i, c.Name, err)
		}
	}

	result := make([]string, 0, len(cookies))
	for i, c := range cookies {
		headerVal, err := cm.SetCookie(c)
		if err != nil {
			return nil, fmt.Errorf("cookie[%d] %q: %w", i, c.Name, err)
		}
		result = append(result, headerVal)
	}
	return result, nil
}

// ReadCookie decodes a cookie value. It tries all registered codecs in order,
// which allows transparent decoding of cookies signed with older rotation keys.
func (cm *CookieManager) ReadCookie(cookie *http.Cookie) (string, error) {
	if cookie == nil {
		return "", errors.New("cookie cannot be nil")
	}

	var value string
	if err := securecookie.DecodeMulti(cookie.Name, cookie.Value, &value, cm.codecs...); err != nil {
		return "", fmt.Errorf("%w: %v", ErrDecodeFailure, err)
	}
	return value, nil
}

// DeleteCookie returns a Set-Cookie header that instructs browsers to expire
// the named cookie immediately.
func (cm *CookieManager) DeleteCookie(c CookieSecure) (string, error) {
	if c.Name == "" {
		return "", ErrEmptyName
	}

	cookie := &http.Cookie{
		Name:     c.Name,
		Value:    "",
		Path:     c.Path,
		Domain:   c.Domain,
		MaxAge:   -1,
		Expires:  time.Unix(0, 0),
		Secure:   c.Secure,
		HttpOnly: c.HttpOnly,
		SameSite: c.SameSite,
	}
	return cookie.String(), nil
}

// DeleteCookies returns Set-Cookie headers that expire multiple cookies.
func (cm *CookieManager) DeleteCookies(cookies []CookieSecure) ([]string, error) {
	if len(cookies) == 0 {
		return []string{}, nil
	}

	result := make([]string, 0, len(cookies))
	for i, c := range cookies {
		s, err := cm.DeleteCookie(c)
		if err != nil {
			return nil, fmt.Errorf("cookie[%d]: %w", i, err)
		}
		result = append(result, s)
	}
	return result, nil
}

// DeleteCookiesByNames returns Set-Cookie headers that expire cookies by name
// using secure defaults. Returns an error if any name is empty.
func (cm *CookieManager) DeleteCookiesByNames(names []string) ([]string, error) {
	if len(names) == 0 {
		return []string{}, nil
	}

	result := make([]string, 0, len(names))
	for i, name := range names {
		if name == "" {
			return nil, fmt.Errorf("name[%d]: %w", i, ErrEmptyName)
		}
		s, err := cm.DeleteCookie(defaultCookieBase(name, ""))
		if err != nil {
			return nil, fmt.Errorf("name[%d]: %w", i, err)
		}
		result = append(result, s)
	}
	return result, nil
}

// ── Helpers ────────────────────────────────────────────────────────────────

// buildHTTPCookie constructs an http.Cookie from a CookieSecure and an
// already-encoded value. MaxAge is taken directly from the struct; callers
// (NewCookie) are the single source of truth for deriving MaxAge from Expires.
func (cm *CookieManager) buildHTTPCookie(c CookieSecure, encodedValue string) *http.Cookie {
	return &http.Cookie{
		Name:     c.Name,
		Value:    encodedValue,
		Path:     c.Path,
		Domain:   c.Domain,
		MaxAge:   c.MaxAge,
		Expires:  c.Expires,
		Secure:   c.Secure,
		HttpOnly: c.HttpOnly,
		SameSite: c.SameSite,
	}
}

// defaultCookieBase returns a CookieSecure pre-filled with secure defaults.
// This is the single source of truth for Path, Secure, HttpOnly, and SameSite
// defaults shared across NewCookie, NewSessionCookie, and DeleteCookiesByNames.
func defaultCookieBase(name, value string) CookieSecure {
	return CookieSecure{
		Name:     name,
		Value:    value,
		Path:     "/",
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	}
}

// ── Constructors ───────────────────────────────────────────────────────────

// NewCookie creates a CookieSecure with a fixed expiry time.
// MaxAge is derived from expires here and is the single source of truth;
// buildHTTPCookie trusts the struct value and never recalculates it.
func NewCookie(name, value string, expires time.Time) CookieSecure {
	c := defaultCookieBase(name, value)
	c.Expires = expires
	if !expires.IsZero() {
		c.MaxAge = int(time.Until(expires).Seconds())
	}
	return c
}

// NewSessionCookie creates a session cookie (no expiry; browser clears on close).
func NewSessionCookie(name, value string) CookieSecure {
	return defaultCookieBase(name, value)
}
