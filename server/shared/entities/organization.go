package entities

import "time"

type Organization struct {
	Id        string
	Name      string
	Slug      string
	Image     *string
	Metadata  *string
	CreatedAt *time.Time
	UpdatedAt *time.Time
}
