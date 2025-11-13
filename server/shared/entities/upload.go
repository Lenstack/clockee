package entities

import "time"

type Upload struct {
	Id         string
	FileName   string
	FileSize   int64
	UploadedAt time.Time
}

type UploadedDocumentEvent struct {
}
