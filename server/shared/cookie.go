package shared

import (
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
		client:          securecookie.New(hashKey, blockKey),
		hashKey:         hashKey,
		blockKey:        blockKey,
		maxAge:          time.Hour * 24 * 30,
		defaultPath:     "/",
		defaultDomain:   "",
		defaultSecure:   true,
		defaultHttpOnly: true,
		defaultSameSite: http.SameSiteLaxMode,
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

func CMWithDefaults(path, domain string, secure, httpOnly bool, sameSite http.SameSite) CookieManagerOption {
	return func(m *CookieManager) {
		m.defaultPath = path
		m.defaultDomain = domain
		m.defaultSecure = secure
		m.defaultHttpOnly = httpOnly
		m.defaultSameSite = sameSite
	}
}
