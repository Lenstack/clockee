package entities

import "time"

type Agent struct {
	Id                  string
	Name                string
	Description         string
	Language            string
	AdditionalLanguages []string
	FirstMessage        string
	SystemPrompt        string
	Model               string
	Temperature         int
	ApiKey              string
	Tools               []string
	KnowledgeBases      []string
	Voices              []string
	IsEnabled           bool
	IsConfigured        bool
	IsIntegrated        bool
	CreatedAt           *time.Time
	UpdatedAt           *time.Time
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
