package organizations

import (
	"time"

	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/middleware"
	"encore.dev/storage/cache"
)

var rateLimitCluster = cache.NewCluster("organizations-rate-limit", cache.ClusterConfig{
	EvictionPolicy: cache.AllKeysLRU,
})

var requestsPerUser = cache.NewIntKeyspace[auth.UID](rateLimitCluster, cache.KeyspaceConfig{
	KeyPattern:    "organizations-requests/:key",
	DefaultExpiry: cache.ExpireIn(60 * time.Second),
})

// encore:middleware target=all
func RateLimitMiddleware(req middleware.Request, next middleware.Next) middleware.Response {
	if userID, ok := auth.UserID(); ok {
		val, err := requestsPerUser.Increment(req.Context(), userID, 1)
		if err == nil && val > 60 {
			return middleware.Response{
				Err: &errs.Error{Code: errs.ResourceExhausted, Message: "rate limit exceeded"},
			}
		}
	}
	return next(req)
}
