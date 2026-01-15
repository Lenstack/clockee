package shared

import (
	"strings"

	"encore.dev"
)

func RealClientIP() string {
	req := encore.CurrentRequest()

	xff := req.Headers.Get("X-Forwarded-For")
	if xff != "" {
		parts := strings.Split(xff, ",")
		if len(parts) > 0 {
			return strings.TrimSpace(parts[0])
		}
	}

	if cf := req.Headers.Get("Cf-Connecting-Ip"); cf != "" {
		return cf
	}

	return ""
}
