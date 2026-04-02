package usage

import (
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.NewDatabase("usage", sqldb.DatabaseConfig{Migrations: "./migrations"})
)
