# Encore.go — Golden Logic Template

```go
package <service>

import "encore.dev/beta/errs"

func validateCreate(req *CreateResourceReq) error {
    if len(req.Name) == 0 { return errs.B().Code(errs.InvalidArgument).Msg("name is required").Err() }
    if len(req.Name) > 100 { return errs.B().Code(errs.InvalidArgument).Msg("name exceeds 100 chars").Err() }
    return nil
}
```
