package shared

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"net/http"
	"strings"

	"encore.dev/beta/errs"
	"encore.dev/middleware"
)

const (
	CSRFCookieName = "XSRF-TOKEN"
	CSRFHeaderName = "X-CSRF-Token"
)

var (
	ErrCSRFTokenMissing = errors.New("csrf token missing")
	ErrCSRFTokenInvalid = errors.New("csrf token invalid")
	ErrCSRFTokenExpired = errors.New("csrf token expired")
)

func CSRFProtection(req middleware.Request, next middleware.Next) middleware.Response {
	method := req.Data().Headers.Get("X-Forwarded-Method")
	if method == "" {
		method = req.Data().Headers.Get("Method")
	}
	if method == "" {
		method = "GET"
	}

	if isSafeMethod(method) {
		return next(req)
	}

	headerToken := req.Data().Headers.Get(CSRFHeaderName)
	if headerToken == "" {
		headerToken = req.Data().Headers.Get(strings.ToLower(CSRFHeaderName))
	}

	cookieToken := req.Data().Headers.Get("Cookie")
	cookieValue := extractCSRFCookieValue(cookieToken)

	if headerToken == "" || cookieValue == "" {
		return middleware.Response{
			Err: &errs.Error{
				Code:    errs.Aborted,
				Message: "csrf token required for this operation",
			},
			HTTPStatus: http.StatusForbidden,
		}
	}

	if headerToken != cookieValue {
		return middleware.Response{
			Err: &errs.Error{
				Code:    errs.Aborted,
				Message: "invalid csrf token",
			},
			HTTPStatus: http.StatusForbidden,
		}
	}

	return next(req)
}

func GenerateCSRFToken() (string, error) {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return base64.URLEncoding.EncodeToString(bytes), nil
}

func CSRFCookie(token, domain string) CookieSecure {
	return CookieSecure{
		Name:     CSRFCookieName,
		Value:    token,
		Path:     "/",
		Domain:   domain,
		MaxAge:   86400,
		Secure:   true,
		HttpOnly: false,
		SameSite: http.SameSiteLaxMode,
	}
}

func CSRFTokenFromCookie(cookieHeader string) string {
	return extractCSRFCookieValue(cookieHeader)
}

func isSafeMethod(method string) bool {
	switch strings.ToUpper(method) {
	case "GET", "HEAD", "OPTIONS", "TRACE":
		return true
	default:
		return false
	}
}

func extractCSRFCookieValue(cookieHeader string) string {
	parts := strings.SplitSeq(cookieHeader, ";")
	for part := range parts {
		part = strings.TrimSpace(part)
		if after, ok := strings.CutPrefix(part, CSRFCookieName+"="); ok {
			value := after
			value = strings.TrimSuffix(value, ";")
			value = strings.TrimSpace(value)
			return value
		}
	}
	return ""
}
