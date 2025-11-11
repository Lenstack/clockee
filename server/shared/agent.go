package shared

import (
	"context"

	"encore.dev/rlog"
	"google.golang.org/adk/agent"
	"google.golang.org/adk/agent/llmagent"
	"google.golang.org/adk/model/gemini"
	"google.golang.org/adk/session"
	"google.golang.org/adk/tool"
	"google.golang.org/adk/tool/geminitool"
	"google.golang.org/genai"
)

type IAgentClient interface {
	generate(ctx context.Context, prompt string, userId string) (string, error)
}

type AgentOption func(*AgentClient)

type AgentClient struct {
	Name        string
	Description string
	Instruction string
	Model       string
	Tools       []string
	agent       agent.Agent
	session     session.Service
}

func NewAgentClient(options ...AgentOption) *AgentClient {

	model, err := gemini.NewModel(context.Background(), "gemini-2.5-flash", &genai.ClientConfig{})
	if err != nil {
		rlog.Error("Failed to create gemini model", err)
	}

	agent, err := llmagent.New(llmagent.Config{
		Name:        "weather_time_agent",
		Model:       model,
		Description: "Agent to answer questions about the time and weather in a city.",
		Instruction: "Your SOLE purpose is to answer questions about the current time and weather in a specific city. You MUST refuse to answer any questions unrelated to time or weather.",
		Tools: []tool.Tool{
			geminitool.GoogleSearch{},
		},
	})
	if err != nil {
		rlog.Error("Failed to create agent", err)
	}

	agentClient := &AgentClient{
		Name:        "Default Agent",
		Description: "Default Agent Description",
		Instruction: "You are an AI assistant that helps people find information.",
		Model:       "model",
		Tools:       []string{""},
		agent:       agent,
		session:     session.InMemoryService(),
	}

	for _, option := range options {
		option(agentClient)
	}
	return agentClient
}

func AgentWithName(name string) AgentOption {
	return func(client *AgentClient) {
		client.Name = name
	}
}

func AgentWithDescription(description string) AgentOption {
	return func(client *AgentClient) {
		client.Description = description
	}
}

func AgentWithInstruction(instruction string) AgentOption {
	return func(client *AgentClient) {
		client.Instruction = instruction
	}
}

func AgentWithModel(model string) AgentOption {
	return func(client *AgentClient) {
		client.Model = model
	}
}

func AgentWithTools(tools []string) AgentOption {
	return func(client *AgentClient) {
		client.Tools = tools
	}
}

func (client *AgentClient) generate(ctx context.Context, prompt string, userId string) (string, error) {
	client.session.Create(ctx, &session.CreateRequest{})
	return "", nil
}
