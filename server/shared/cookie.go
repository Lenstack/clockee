package shared

import (
	"fmt"
	"net/http"
	"time"

	"github.com/gorilla/securecookie"
)

type ICookieManager interface {
	SetCookie(CookieSecure) (string, error)
	GetCookie(string) (CookieSecure, error)
}

type CookieSecure struct {
	Name     string
	Value    string
	Path     string
	Domain   string
	MaxAge   int
	Secure   bool
	HttpOnly bool
	SameSite string
}

type CookieManagerOption func(*CookieManager)

type CookieManager struct {
	client          *securecookie.SecureCookie
	hashKey         []byte        // Persistent hash key (min 32 bytes, recommended 64)
	blockKey        []byte        // Optional encryption key (16/24/32 bytes for AES)
	maxAge          time.Duration // Default max age if not set in CookieSecure
	defaultPath     string        // Default path if not set
	defaultDomain   string        // Default domain if not set
	defaultSecure   bool          // Default secure flag (true for production)
	defaultHttpOnly bool          // Default HttpOnly (true for security)
	defaultSameSite http.SameSite // Default SameSite (Lax for most cases)
}

func NewCookieManager(options ...CookieManagerOption) *CookieManager {
	hashKey := securecookie.GenerateRandomKey(64)
	blockKey := securecookie.GenerateRandomKey(32)

	manager := &CookieManager{
		client:   securecookie.New(hashKey, blockKey),
		hashKey:  hashKey,
		blockKey: blockKey,
	}

	for _, option := range options {
		option(manager)
	}

	return manager
}

func CMWithHashKey(secureCookieHashKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		manager.hashKey = []byte(secureCookieHashKey)
	}
}

func CMWithBlockKey(secureCookieBlockKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		manager.blockKey = []byte(secureCookieBlockKey)
	}
}

func (cm *CookieManager) SetCookies(cs []CookieSecure) ([]string, error) {
	var cookies []string
	for _, c := range cs {
		encoded, err := cm.client.Encode(c.Name, c.Value)
		if err != nil {
			return nil, err
		}

		cookie := fmt.Sprintf("%s=%s; Path=%s; Domain=%s; Secure=%t; HttpOnly=%t; SameSite=%s; MaxAge=%d",
			c.Name, encoded, c.Path, c.Domain, c.Secure, c.HttpOnly, c.SameSite, c.MaxAge)

		cookies = append(cookies, cookie)
	}
	return cookies, nil
}
