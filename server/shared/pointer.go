package shared

import "time"

func PtrTime(t time.Time) *time.Time {
	return &t
}

func PtrString(s string) *string {
	return &s
}

func Deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
