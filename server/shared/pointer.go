package shared

import "time"

func Ptr(t time.Time) *time.Time {
	return &t
}
