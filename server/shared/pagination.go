package shared

import "math"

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
)

func (p *PageRequest) Normalize() {
	if p.Page <= 0 {
		p.Page = DefaultPage
	}
	if p.Limit <= 0 {
		p.Limit = DefaultLimit
	} else if p.Limit > MaxLimit {
		p.Limit = MaxLimit
	}
}

func (p *PageRequest) Offset() int {
	return (p.Page - 1) * p.Limit
}

func (p *PageRequest) BuildResponse(total int) PageResponse {
	totalPages := int(math.Ceil(float64(total) / float64(p.Limit)))
	return PageResponse{
		Page:       p.Page,
		Limit:      p.Limit,
		TotalRows:  total,
		TotalPages: totalPages,
	}
}
