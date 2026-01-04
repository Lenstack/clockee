package shared

import (
	"fmt"
	"net/http"
	"time"

	"github.com/gorilla/securecookie"
)

type ICookieManager interface {
	SetCookies([]CookieSecure) (string, error)
	GetCookie(string) (CookieSecure, error)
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
	hashKey  []byte // Persistent hash key (min 32 bytes, recommended 64)
	blockKey []byte // Optional encryption key (16/24/32 bytes for AES)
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

		cookie := fmt.Sprintf("%s=%s; Path=%s; Domain=%s; Secure=%t; HttpOnly=%t; SameSite=%v; Expires=%s Max-Age=%d",
			c.Name, encoded, c.Path, c.Domain, c.Secure, c.HttpOnly, c.SameSite, c.Expires.Format(time.RFC1123), c.Expires.UTC().Unix())

		cookies = append(cookies, cookie)
	}
	return cookies, nil
}

func (cm *CookieManager) SetCookie(c CookieSecure) (string, error) {
	encoded, err := cm.client.Encode(c.Name, c.Value)
	if err != nil {
		return "", err
	}

	cookie := fmt.Sprintf("%s=%s; Path=%s; Domain=%s; Secure=%t; HttpOnly=%t; SameSite=%v; Expires=%s Max-Age=%d",
		c.Name, encoded, c.Path, c.Domain, c.Secure, c.HttpOnly, c.SameSite, c.Expires.Format(time.RFC1123), c.Expires.UTC().Unix())

	return cookie, nil
}
