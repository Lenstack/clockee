package shared

// PageRequest handles pagination parameters for Encore APIs
type PageRequest struct {
	Page  int `query:"page" json:"page"`
	Limit int `query:"limit" json:"limit"`
}

// PageResponse provides pagination metadata
type PageResponse struct {
	Page       int  `json:"page"`
	Limit      int  `json:"limit"`
	TotalRows  int  `json:"total_rows"`
	TotalPages int  `json:"total_pages"`
	HasNext    bool `json:"has_next"`
	HasPrev    bool `json:"has_prev"`
}

const (
	defaultPage  = 1
	defaultLimit = 20
	maxLimit     = 100
	minLimit     = 1
)

// Normalize validates and normalizes pagination parameters
func (p *PageRequest) Normalize() {
	if p.Page <= 0 {
		p.Page = defaultPage
	}
	if p.Limit <= 0 {
		p.Limit = defaultLimit
	} else {
		if p.Limit < minLimit {
			p.Limit = minLimit
		}
		if p.Limit > maxLimit {
			p.Limit = maxLimit
		}
	}
}

// Offset calculates the database offset
func (p *PageRequest) Offset() int {
	return (p.Page - 1) * p.Limit
}

// BuildResponse creates pagination metadata from total count
func (p *PageRequest) BuildResponse(total int) PageResponse {
	totalRows := max(total, 0)

	totalPages := 0
	if totalRows > 0 && p.Limit > 0 {
		totalPages = (totalRows + p.Limit - 1) / p.Limit
	}

	page := p.Page
	if page > totalPages && totalPages > 0 {
		page = totalPages
	}

	return PageResponse{
		Page:       page,
		Limit:      p.Limit,
		TotalRows:  totalRows,
		TotalPages: totalPages,
		HasNext:    page < totalPages,
		HasPrev:    page > 1,
	}
}

// PaginatedResponse wraps data with pagination metadata
type PaginatedResponse[T any] struct {
	Data       []T          `json:"data"`
	Pagination PageResponse `json:"pagination"`
}

// NewPaginatedResponse creates a complete paginated response
func NewPaginatedResponse[T any](data []T, pageReq PageRequest, total int) PaginatedResponse[T] {
	return PaginatedResponse[T]{
		Data:       data,
		Pagination: pageReq.BuildResponse(total),
	}
}
