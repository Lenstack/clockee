package middleware

import (
	"fmt"
	"time"

	"encore.dev/beta/auth"
	"encore.dev/beta/errs"
	"encore.dev/middleware"
	"encore.dev/storage/cache"
)

var cacheManager = cache.NewCluster("cache-rate-limit", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})

var requestPerUser = cache.NewIntKeyspace[string](cacheManager, cache.KeyspaceConfig{KeyPattern: "requests/:key", DefaultExpiry: cache.ExpireIn(60 * time.Second)})

// encore:middleware global target=all
func RateLimitMiddleware(req middleware.Request, next middleware.Next) middleware.Response {
	userID, ok := auth.UserID()
	if !ok {
		return next(req)
	}

	bucketKey := fmt.Sprintf("%s:%d", string(userID), time.Now().Unix()/60)

	val, err := requestPerUser.Increment(req.Context(), bucketKey, 1)
	if err == nil && val > 60 {
		return middleware.Response{
			Err: &errs.Error{
				Code:    errs.ResourceExhausted,
				Message: "rate limit exceeded",
			},
		}
	}

	return next(req)
}
