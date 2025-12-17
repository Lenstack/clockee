package entities

import (
	"encoding/json"
	"time"
)

type Staff struct {
	Id              string          `json:"id"`
	OrganizationId  string          `json:"organization_id"`
	UserId          string          `json:"user_id"`
	DisplayName     string          `json:"display_name"`
	Title           string          `json:"title,omitempty"`
	Bio             string          `json:"bio,omitempty"`
	Avatar          string          `json:"avatar,omitempty"`
	Email           string          `json:"email,omitempty"`
	Phone           string          `json:"phone,omitempty"`
	Color           string          `json:"color"`
	IsActive        bool            `json:"is_active"`
	AcceptsBookings bool            `json:"accepts_bookings"`
	BookingPriority int             `json:"booking_priority"`
	Metadata        json.RawMessage `json:"metadata,omitempty"`
	CreatedAt       *time.Time      `json:"created_at"`
	UpdatedAt       *time.Time      `json:"updated_at"`
}

type StaffPool struct {
	Id                  string     `json:"id"`
	OrganizationId      string     `json:"organization_id"`
	Name                string     `json:"name"`
	AssignmentStrategy  string     `json:"assignment_strategy"` // round_robin, least_busy, priority, random, skill_based
	MaxBookingsPerStaff int32      `json:"max_bookings_per_staff,omitempty"`
	CreatedAt           *time.Time `json:"created_at"`
	UpdatedAt           *time.Time `json:"updated_at"`
}

type StaffPoolMember struct {
	PoolId    string     `json:"pool_id"`
	StaffId   string     `json:"staff_id"`
	Priority  int        `json:"priority"`
	Skills    []string   `json:"skills"`
	CreatedAt *time.Time `json:"created_at"`
	UpdatedAt *time.Time `json:"updated_at"`
}

type StaffAssignmentState struct {
	PoolId              string     `json:"pool_id"`
	LastAssignedStaffId string     `json:"last_assigned_staff_id,omitempty"`
	LastAssignedAt      *time.Time `json:"last_assigned_at,omitempty"`
	CreatedAt           *time.Time `json:"created_at"`
	UpdatedAt           *time.Time `json:"updated_at"`
}

type StaffAvailabilityEvent struct {
}
