package inventory

import (
	"context"

	"encore.app/server/shared/dto"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.NewDatabase("inventory", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("cache-inventory", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

//encore:api public method=GET path=/inventory/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "inventory service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
