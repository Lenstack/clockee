package dto

type CreateAgentRequest struct {
	Instructions  string   `json:"instructions"`
	FirstMessage  string   `json:"first_message"`
	Languages     []string `json:"languages"`
	Tools         []string `json:"tools,omitempty"`
	KnowledgeBase []string `json:"knowledge_base,omitempty"`
	Voices        []string `json:"voices,omitempty"`
}

type CreateAgentResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
