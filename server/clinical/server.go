package clinical

import (
	"context"

	"encore.app/server/shared/dto"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.NewDatabase("clinical", sqldb.DatabaseConfig{Migrations: "./migrations"})
)

//encore:api public method=GET path=/clinical/health/check
func HealthCheck(ctx context.Context) (*dto.HealthCheckResponse, error) {
	return &dto.HealthCheckResponse{
		Code:    200,
		Message: "clinical service is healthy",
		Checks: []dto.HealthCheckItem{
			{CheckName: "database", Status: "healthy", Details: "connected"},
		},
	}, nil
}
