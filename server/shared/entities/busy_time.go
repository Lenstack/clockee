package entities

import "time"

type BusyTime struct {
	AppointmentId string     `json:"appointment_id"`
	StartTime     *time.Time `json:"start_time"`
	EndTime       *time.Time `json:"end_time"`
	Title         string     `json:"title"`
	Status        string     `json:"status"`
}
