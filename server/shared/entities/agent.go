package entities

import "time"

type Agent struct {
}

type AgentScalationEvent struct {
	ConversationId string
	OrganizationId string
	Message        string
	Timestamp      *time.Time
}

type AgentKnowledgeEvent struct {
	AgentId      string
	ObjectKey    string
	OriginalName string
	SizeBytes    int64
	ContentType  string
	UploadedBy   string
	UploadedAt   *time.Time
}

type KnowledgeDocument struct {
	Id             string
	OrganizationId string
	AgentId        string
	FileName       string
	Summary        string
	Keywords       []string
	ChunkCount     int
	Status         string
	ErrorMessage   string
	CreatedAt      *time.Time
	UpdatedAt      *time.Time
}
