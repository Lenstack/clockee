package shared

import (
	"google.golang.org/adk/model"
	"google.golang.org/adk/tool"
)

type BusinessKnowledgeTool struct{}

func (t *BusinessKnowledgeTool) Name() string { return "getBusinessKnowledge" }

func (t *BusinessKnowledgeTool) Description() string {
	return "Retrieves business knowledge/docs for the organization based on a query. Use for company info, policies, etc."
}

func (t *BusinessKnowledgeTool) IsLongRunning() bool { return false }

func (t *BusinessKnowledgeTool) ProcessRequest(ctx tool.Context, req *model.LLMRequest) error {
	// Implement the logic to process the request and return an error if any
	return nil
}

type GetAppointmentsTool struct{}

func (t *GetAppointmentsTool) Name() string { return "getAppointments" }

func (t *GetAppointmentsTool) Description() string {
	return "Retrieves appointments for the organization based on a query. Use for scheduling, etc."
}

func (t *GetAppointmentsTool) IsLongRunning() bool { return false }

func (t *GetAppointmentsTool) ProcessRequest(ctx tool.Context, req *model.LLMRequest) error {
	// Implement the logic to process the request and return an error if any
	return nil
}
