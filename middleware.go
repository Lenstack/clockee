package main

import (
	"encore.dev/middleware"
)

//encore:middleware global target=all
func SecurityHeadersMiddleware(req middleware.Request, next middleware.Next) middleware.Response {
	resp := next(req)

	if resp.Header() != nil {
		resp.Header().Set("X-Content-Type-Options", "nosniff")
		resp.Header().Set("X-Frame-Options", "DENY")
		resp.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
	}

	return resp
}
