package shared

import "time"

func Ptr(t time.Time) *time.Time {
	return &t
}

func PtrString(s string) *string {
	return &s
}
