# Encore.go — Golden Test Template

```go
package <service>_test

import (
    "<module>/encore/<service>"
    "encore.dev/et"
    "github.com/stretchr/testify/require"
    "strings"
    "testing"
)

func TestCreate_ValidInput(t *testing.T) {
    app := et.NewTestApp(t, &<service>.Service{})
    tests := []struct {
        name    string
        req     *<service>.CreateResourceReq
        wantErr bool
    }{
        {"valid",         &<service>.CreateResourceReq{Name: "Test"},                             false},
        {"empty name",    &<service>.CreateResourceReq{Name: ""},                                 true},
        {"name too long", &<service>.CreateResourceReq{Name: strings.Repeat("x", 101)},          true},
    }
    for _, tc := range tests {
        t.Run(tc.name, func(t *testing.T) {
            _, err := app.Call(<service>.Create, tc.req)
            if tc.wantErr { require.Error(t, err) } else { require.NoError(t, err) }
        })
    }
}
```
