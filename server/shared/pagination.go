package shared

type PageRequest struct {
	Page  int `json:"page" query:"page"`
	Limit int `json:"limit" query:"limit"`
}

type PageResponse struct {
	Page       int `json:"page"`
	Limit      int `json:"limit"`
	TotalRows  int `json:"total_rows"`
	TotalPages int `json:"total_pages"`
}

const (
	defaultPage  = 1
	defaultLimit = 10
	maxLimit     = 100
	minLimit     = 1
)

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
