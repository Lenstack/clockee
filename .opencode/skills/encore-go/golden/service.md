# Encore.go — Golden Service Template

```
encore/<service>/
  service.go
  endpoints.go
  store.go
  logic.go
  models.go
  service_test.go
  migrations/
    001_create_<resources>.up.sql
```

### service.go
```go
package <service>

import "encore.dev/storage/sqldb"

//encore:service
type Service struct {
    db *sqldb.Database
}

var db = sqldb.NewDatabase("<service>", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})

func initService() (*Service, error) {
    return &Service{db: db}, nil
}
```
