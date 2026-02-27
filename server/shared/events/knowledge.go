package events

type KnowledgeEvent struct {
	BaseEvent
	KnowledgeId string `json:"knowledge_id"`
}
