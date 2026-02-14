package shared

type PageRequest struct {
	Page  int `json:"page" query:"page"`
	Limit int `json:"limit" query:"limit"`
}

type PageResponse struct {
	Page       int `json:"page"`
	Limit      int `json:"limit"`
	TotalRows  int `json:"totalRows"`
	TotalPages int `json:"totalPages"`
}

const (
	DefaultPage  = 1
	DefaultLimit = 10
	MaxLimit     = 100
	MinLimit     = 1
)

func (p *PageRequest) Normalize() {
	if p.Page <= 0 {
		p.Page = DefaultPage
	}
	if p.Limit <= 0 {
		p.Limit = DefaultLimit
	} else {
		if p.Limit < MinLimit {
			p.Limit = MinLimit
		}
		if p.Limit > MaxLimit {
			p.Limit = MaxLimit
		}
	}
}

func (p *PageRequest) Offset() int {
	return (p.Page - 1) * p.Limit
}

func (p *PageRequest) BuildResponse(total int) PageResponse {
	totalRows := max(total, 0)

	totalPages := 0
	if totalRows > 0 {
		totalPages = (totalRows + p.Limit - 1) / p.Limit
	}

	return PageResponse{
		Page:       p.Page,
		Limit:      p.Limit,
		TotalRows:  totalRows,
		TotalPages: totalPages,
	}
}
