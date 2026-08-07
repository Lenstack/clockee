package shared

import (
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/gorilla/securecookie"
)

// Common errors
var (
	ErrInvalidHashKey  = errors.New("hash key must be 64 bytes")
	ErrInvalidBlockKey = errors.New("block key must be 32 bytes")
	ErrEmptyName       = errors.New("cookie name cannot be empty")
	ErrEncodeFailure   = errors.New("failed to encode cookie")
	ErrDecodeFailure   = errors.New("failed to decode cookie")
)

// ICookieManager defines the interface for secure cookie operations
type ICookieManager interface {
	SetCookie(cookie CookieSecure) (string, error)
	SetCookies(cookies []CookieSecure) ([]string, error)
	ReadCookie(cookie *http.Cookie) (string, error)
	DeleteCookie(cookie CookieSecure) string
	DeleteCookies(cookies []CookieSecure) []string
	DeleteCookiesByNames(names []string) []string
}

// CookieSecure represents a secure cookie configuration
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

// CookieManagerOption is a functional option for configuring CookieManager
type CookieManagerOption func(*CookieManager) error

// CookieManager handles secure cookie operations using gorilla/securecookie
type CookieManager struct {
	sc       *securecookie.SecureCookie
	hashKey  []byte
	blockKey []byte
}

// NewCookieManager creates a new CookieManager with the provided options
func NewCookieManager(options ...CookieManagerOption) (*CookieManager, error) {
	cm := &CookieManager{}

	// Apply options
	for _, option := range options {
		if err := option(cm); err != nil {
			return nil, fmt.Errorf("failed to apply option: %w", err)
		}
	}

	// Initialize with defaults if not set
	if cm.sc == nil {
		if cm.hashKey == nil {
			cm.hashKey = securecookie.GenerateRandomKey(64)
		}
		if cm.blockKey == nil {
			cm.blockKey = securecookie.GenerateRandomKey(32)
		}
		cm.sc = securecookie.New(cm.hashKey, cm.blockKey)
	}

	return cm, nil
}

// WithDefaultConfig generates random keys for a new CookieManager
func WithDefaultConfig() CookieManagerOption {
	return func(cm *CookieManager) error {
		cm.hashKey = securecookie.GenerateRandomKey(64)
		cm.blockKey = securecookie.GenerateRandomKey(32)
		cm.sc = securecookie.New(cm.hashKey, cm.blockKey)
		return nil
	}
}

// WithHashKey sets a base64-encoded hash key (must be 64 bytes when decoded)
func WithHashKey(encodedKey string) CookieManagerOption {
	return func(cm *CookieManager) error {
		if encodedKey == "" {
			return nil // Allow empty to use default
		}

		decoded, err := base64.StdEncoding.DecodeString(encodedKey)
		if err != nil {
			return fmt.Errorf("invalid base64 hash key: %w", err)
		}

		if len(decoded) != 64 {
			return fmt.Errorf("%w: got %d bytes", ErrInvalidHashKey, len(decoded))
		}

		cm.hashKey = decoded
		return nil
	}
}

// WithBlockKey sets a base64-encoded block key (must be 32 bytes when decoded)
func WithBlockKey(encodedKey string) CookieManagerOption {
	return func(cm *CookieManager) error {
		if encodedKey == "" {
			return nil // Allow empty to use default
		}

		decoded, err := base64.StdEncoding.DecodeString(encodedKey)
		if err != nil {
			return fmt.Errorf("invalid base64 block key: %w", err)
		}

		if len(decoded) != 32 {
			return fmt.Errorf("%w: got %d bytes", ErrInvalidBlockKey, len(decoded))
		}

		cm.blockKey = decoded
		return nil
	}
}

// WithNoEncryption disables encryption (signing only)
func WithNoEncryption() CookieManagerOption {
	return func(cm *CookieManager) error {
		cm.blockKey = nil
		return nil
	}
}

// WithCustomSecureCookie allows injecting a custom securecookie instance
func WithCustomSecureCookie(sc *securecookie.SecureCookie) CookieManagerOption {
	return func(cm *CookieManager) error {
		if sc == nil {
			return errors.New("securecookie instance cannot be nil")
		}
		cm.sc = sc
		return nil
	}
}

// SetCookie encodes and returns a Set-Cookie header value
func (cm *CookieManager) SetCookie(c CookieSecure) (string, error) {
	if c.Name == "" {
		return "", ErrEmptyName
	}

	encoded, err := cm.sc.Encode(c.Name, c.Value)
	if err != nil {
		return "", fmt.Errorf("%w: %v", ErrEncodeFailure, err)
	}

	cookie := cm.buildHTTPCookie(c, encoded)
	return cookie.String(), nil
}

// SetCookies encodes multiple cookies and returns their Set-Cookie header values
func (cm *CookieManager) SetCookies(cookies []CookieSecure) ([]string, error) {
	if len(cookies) == 0 {
		return []string{}, nil
	}

	result := make([]string, 0, len(cookies))
	for i, c := range cookies {
		headerVal, err := cm.SetCookie(c)
		if err != nil {
			return nil, fmt.Errorf("failed to set cookie at index %d: %w", i, err)
		}
		result = append(result, headerVal)
	}
	return result, nil
}

// ReadCookie decodes a cookie value
func (cm *CookieManager) ReadCookie(cookie *http.Cookie) (string, error) {
	if cookie == nil {
		return "", errors.New("cookie cannot be nil")
	}

	var value string
	if err := cm.sc.Decode(cookie.Name, cookie.Value, &value); err != nil {
		return "", fmt.Errorf("%w: %v", ErrDecodeFailure, err)
	}
	return value, nil
}

// DeleteCookie creates a Set-Cookie header that deletes a cookie
func (cm *CookieManager) DeleteCookie(c CookieSecure) string {
	cookie := &http.Cookie{
		Name:     c.Name,
		Value:    "",
		Path:     c.Path,
		Domain:   c.Domain,
		MaxAge:   -1,
		Expires:  time.Unix(0, 0), // Epoch time for deletion
		Secure:   c.Secure,
		HttpOnly: c.HttpOnly,
		SameSite: c.SameSite,
	}

	return cookie.String()
}

// DeleteCookies creates Set-Cookie headers that delete multiple cookies
func (cm *CookieManager) DeleteCookies(cookies []CookieSecure) []string {
	if len(cookies) == 0 {
		return []string{}
	}

	result := make([]string, 0, len(cookies))
	for _, c := range cookies {
		result = append(result, cm.DeleteCookie(c))
	}
	return result
}

// DeleteCookiesByNames creates Set-Cookie headers that delete cookies by name with default settings
func (cm *CookieManager) DeleteCookiesByNames(names []string) []string {
	if len(names) == 0 {
		return []string{}
	}

	result := make([]string, 0, len(names))
	for _, name := range names {
		cookie := CookieSecure{
			Name:     name,
			Path:     "/",
			Secure:   true,
			HttpOnly: true,
			SameSite: http.SameSiteLaxMode,
		}
		result = append(result, cm.DeleteCookie(cookie))
	}
	return result
}

// buildHTTPCookie constructs an http.Cookie from CookieSecure
func (cm *CookieManager) buildHTTPCookie(c CookieSecure, encodedValue string) *http.Cookie {
	cookie := &http.Cookie{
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

	// If Expires is set and MaxAge is not, calculate MaxAge from Expires
	if !c.Expires.IsZero() && c.MaxAge == 0 {
		cookie.MaxAge = int(time.Until(c.Expires).Seconds())
	}

	return cookie
}

// NewCookie creates a CookieSecure with the provided parameters
func NewCookie(name, value string, expires time.Time) CookieSecure {
	maxAge := 0
	if !expires.IsZero() {
		maxAge = int(time.Until(expires).Seconds())
	}

	return CookieSecure{
		Name:     name,
		Value:    value,
		Path:     "/",
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   maxAge,
		Expires:  expires,
	}
}

// NewSessionCookie creates a session cookie (no expiration)
func NewSessionCookie(name, value string) CookieSecure {
	return CookieSecure{
		Name:     name,
		Value:    value,
		Path:     "/",
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	}
}

// =============================================================================
// SESSION COOKIE HELPERS
// =============================================================================

// SetAllSessionCookies creates access_token, refresh_token, and XSRF-TOKEN cookies in one call.
// This is the recommended way to set all session cookies after login/token refresh.
//
// Parameters:
//   - cm: CookieManager instance
//   - at: access token value
//   - rt: refresh token value
//   - ct: CSRF token value (from GenerateCSRFToken)
//   - domain: cookie domain (empty string for current domain)
func SetAllSessionCookies(cm *CookieManager, at, rt, ct, domain string) ([]string, error) {
	cookies := []CookieSecure{
		{
			Name:     JWTAccess,
			Value:    at,
			Path:     "/",
			Domain:   domain,
			Expires:  time.Now().Add(JWTAccessTTL),
			Secure:   true,
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		},
		{
			Name:     JWTRefresh,
			Value:    rt,
			Path:     "/",
			Domain:   domain,
			Expires:  time.Now().Add(JWTRefreshTTL),
			Secure:   true,
			HttpOnly: true,
			SameSite: http.SameSiteStrictMode,
		},
		CSRFCookie(ct, domain),
	}
	return cm.SetCookies(cookies)
}

// DeleteAllSessionCookies returns headers to clear all session cookies (for logout).
// This clears access_token, refresh_token, and XSRF-TOKEN.
//
// Parameters:
//   - cm: CookieManager instance
//   - domain: cookie domain (empty string for current domain)
func DeleteAllSessionCookies(cm *CookieManager, domain string) []string {
	return cm.DeleteCookiesByNames([]string{JWTAccess, JWTRefresh, CSRFCookieName})
}
