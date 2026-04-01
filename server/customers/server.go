package customers

import "encore.dev/storage/sqldb"

var (
	databaseManager = sqldb.NewDatabase("customers", sqldb.DatabaseConfig{Migrations: "./migrations"})
)
