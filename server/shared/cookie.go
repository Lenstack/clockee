package shared

import (
	"github.com/gorilla/securecookie"
)

type ICookieManager interface {
	SetCookie() error
	GetCookie() error
}

type CookieManagerOption func(*CookieManager)

type CookieManager struct {
	client               *securecookie.SecureCookie
	SecureCookieHashKey  string // e.g., a 64-byte base64-encoded key
	SecureCookieBlockKey string // e.g., a 32-byte base64-encoded key
}

func NewCookieManager(options ...CookieManagerOption) *CookieManager {
	manager := &CookieManager{
		client: securecookie.New(securecookie.GenerateRandomKey(64), securecookie.GenerateRandomKey(32)),
	}
	for _, option := range options {
		option(manager)
	}
	return manager
}

func (cm *CookieManager) CMWithHashKey(secureCookieHashKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		manager.SecureCookieHashKey = secureCookieHashKey
	}
}

func (cm *CookieManager) CMWithBlockKey(secureCookieBlockKey string) CookieManagerOption {
	return func(manager *CookieManager) {
		manager.SecureCookieBlockKey = secureCookieBlockKey
	}
}
