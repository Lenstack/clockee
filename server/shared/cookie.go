package shared

import (
	"encoding/base64"
	"fmt"
	"net/http"
	"time"

	"github.com/gorilla/securecookie"
)

type ICookieManager interface {
	SetCookie(CookieSecure) (string, error)
	SetCookies([]CookieSecure) ([]string, error)
	ReadCookie(*http.Cookie) (string, error)
}

type CookieSecure struct {
	Name     string
	Value    string
	Path     string
	Domain   string
	Expires  time.Time
	Secure   bool
	HttpOnly bool
	SameSite http.SameSite
}

type CookieManagerOption func(*CookieManager)

type CookieManager struct {
	client   *securecookie.SecureCookie
	hashKey  []byte
	blockKey []byte
}

func NewCookieManager(options ...CookieManagerOption) *CookieManager {
	// Generate default random keys
	hashKey := securecookie.GenerateRandomKey(64)
	if hashKey == nil {
		panic("failed to generate random hash key")
	}
	blockKey := securecookie.GenerateRandomKey(32)
	if blockKey == nil {
		panic("failed to generate random block key")
	}

	cm := &CookieManager{
		client:   securecookie.New(hashKey, blockKey),
		hashKey:  hashKey,
		blockKey: blockKey,
	}

	// Apply user-provided options (may override keys)
	for _, option := range options {
		option(cm)
	}

	// Re-create the SecureCookie client with possibly overridden keys
	cm.client = securecookie.New(cm.hashKey, cm.blockKey)
	if cm.client == nil {
		panic("invalid block key length (must be 16, 24, or 32 bytes if provided)")
	}

	return cm
}

func CMWithHashKey(secureCookieHashKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		decoded, err := base64.StdEncoding.DecodeString(secureCookieHashKey)
		if err != nil {
			panic(fmt.Sprintf("invalid base64 COOKIE_HASH_KEY: %v", err))
		}
		manager.hashKey = []byte(decoded)
	}
}

func CMWithBlockKey(secureCookieBlockKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		decoded, err := base64.StdEncoding.DecodeString(secureCookieBlockKey)
		if err != nil {
			panic(fmt.Sprintf("invalid base64 COOKIE_BLOCK_KEY: %v", err))
		}
		manager.blockKey = []byte(decoded)
	}
}

func (cm *CookieManager) SetCookie(c CookieSecure) (string, error) {
	encoded, err := cm.client.Encode(c.Name, c.Value)
	if err != nil {
		return "", err
	}

	cookie := &http.Cookie{
		Name:     c.Name,
		Value:    encoded,
		Path:     c.Path,
		Domain:   c.Domain,
		Expires:  c.Expires,
		Secure:   c.Secure,
		HttpOnly: c.HttpOnly,
		SameSite: c.SameSite,
	}

	return cookie.String(), nil
}

func (cm *CookieManager) SetCookies(cs []CookieSecure) ([]string, error) {
	var cookies []string
	for _, c := range cs {
		headerVal, err := cm.SetCookie(c)
		if err != nil {
			return nil, err
		}
		cookies = append(cookies, headerVal)
	}
	return cookies, nil
}

func (cm *CookieManager) ReadCookie(cookie *http.Cookie) (string, error) {
	var value string
	if err := cm.client.Decode(cookie.Name, cookie.Value, &value); err != nil {
		return "", err
	}
	return value, nil
}
