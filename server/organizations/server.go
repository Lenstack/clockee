package organizations

import "encore.dev/storage/sqldb"

var (
	databaseManager = sqldb.NewDatabase("organizations", sqldb.DatabaseConfig{Migrations: "./migrations"})
)
