# Encore.go — Golden Models Template

```go
package <service>

import "time"

type Resource struct {
    ID        string    `json:"id"`
    OwnerID   string    `json:"owner_id"`
    Name      string    `json:"name"`
    Status    string    `json:"status"`
    CreatedAt time.Time `json:"created_at"`
    UpdatedAt time.Time `json:"updated_at"`
}

type CreateResourceReq struct {
    Name string `json:"name"`
}

type UpdateResourceReq struct {
    Name string `json:"name"`
}

type ListResourcesResp struct {
    Items      []*Resource `json:"items"`
    NextCursor string      `json:"next_cursor,omitempty"`
    HasMore    bool        `json:"has_more"`
}
```
