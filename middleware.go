package main

import (
	"encore.dev/middleware"
)

//encore:middleware global target=all
func SecurityHeadersMiddleware(req middleware.Request, next middleware.Next) middleware.Response {
	resp := next(req)

	if resp.Headers != nil {
		resp.Headers.Set("X-Content-Type-Options", "nosniff")
		resp.Headers.Set("X-Frame-Options", "DENY")
		resp.Headers.Set("Referrer-Policy", "strict-origin-when-cross-origin")
	}

	return resp
}
