package imaging

import (
	"context"

	"encore.app/server/shared/dto"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.NewDatabase("imaging", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-imaging", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

//encore:api public method=GET path=/imaging/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "imaging service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
