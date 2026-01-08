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
	DeleteCookie(CookieSecure) string
	DeleteCookies([]CookieSecure) []string
}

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

type CookieManagerOption func(*CookieManager)

type CookieManager struct {
	client   *securecookie.SecureCookie
	hashKey  []byte
	blockKey []byte
}

func NewCookieManager(options ...CookieManagerOption) *CookieManager {
	cm := &CookieManager{}

	for _, option := range options {
		option(cm)
	}

	if cm.client == nil {
		if cm.hashKey == nil {
			cm.hashKey = securecookie.GenerateRandomKey(64)
		}
		if cm.blockKey == nil {
			cm.blockKey = securecookie.GenerateRandomKey(32)
		}
		cm.client = securecookie.New(cm.hashKey, cm.blockKey)
	}

	return cm
}

func CMWithDefaultConfig() CookieManagerOption {
	return func(manager *CookieManager) {
		manager.hashKey = securecookie.GenerateRandomKey(64)
		manager.blockKey = securecookie.GenerateRandomKey(32)
		manager.client = securecookie.New(manager.hashKey, manager.blockKey)
	}
}

func CMWithHashKey(secureCookieHashKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		if secureCookieHashKey == "" {
			return
		}
		decoded, err := base64.StdEncoding.DecodeString(secureCookieHashKey)
		if err != nil {
			panic(fmt.Sprintf("invalid base64 COOKIE_HASH_KEY: %v", err))
		}
		if len(decoded) != 64 {
			panic(fmt.Sprintf("COOKIE_HASH_KEY must be 64 bytes, got %d", len(decoded)))
		}
		manager.hashKey = decoded
	}
}

func CMWithBlockKey(secureCookieBlockKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		if secureCookieBlockKey == "" {
			return
		}
		decoded, err := base64.StdEncoding.DecodeString(secureCookieBlockKey)
		if err != nil {
			panic(fmt.Sprintf("invalid base64 COOKIE_BLOCK_KEY: %v", err))
		}
		if len(decoded) != 32 {
			panic(fmt.Sprintf("COOKIE_BLOCK_KEY must be 32 bytes, got %d", len(decoded)))
		}
		manager.blockKey = decoded
	}
}

func CMNoEncryption() CookieManagerOption {
	return func(manager *CookieManager) {
		manager.blockKey = nil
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
		MaxAge:   c.MaxAge,
		Expires:  c.Expires,
		Secure:   c.Secure,
		HttpOnly: c.HttpOnly,
		SameSite: c.SameSite,
	}

	if !c.Expires.IsZero() {
		cookie.MaxAge = int(time.Until(c.Expires).Seconds())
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

func (cm *CookieManager) DeleteCookie(c CookieSecure) string {
	cookie := &http.Cookie{
		Name:     c.Name,
		Value:    "",
		Path:     c.Path,
		Domain:   c.Domain,
		MaxAge:   -1,
		Secure:   c.Secure,
		HttpOnly: c.HttpOnly,
		SameSite: c.SameSite,
	}

	return cookie.String()
}

func (cm *CookieManager) DeleteCookies(cs []CookieSecure) []string {
	var cookies []string
	for _, c := range cs {
		headerVal := cm.DeleteCookie(c)
		cookies = append(cookies, headerVal)
	}
	return cookies
}

func (cm *CookieManager) DeleteCookiesFromNames(cs []string) []string {
	var cookies []string
	for _, name := range cs {
		headerVal := cm.DeleteCookie(CookieSecure{Name: name, Value: "", Path: "/", Domain: "", MaxAge: -1, Expires: time.Now().Add(-1 * time.Hour), Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
		cookies = append(cookies, headerVal)
	}
	return cookies
}

func DefaultCookie(name, value string, expires time.Time) CookieSecure {
	return CookieSecure{
		Name:     name,
		Value:    value,
		Path:     "/",
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(time.Until(expires).Seconds()),
		Expires:  expires,
	}
}
