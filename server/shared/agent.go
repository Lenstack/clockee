package shared

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"encore.dev/rlog"
	"google.golang.org/adk/agent"
	"google.golang.org/adk/agent/llmagent"
	"google.golang.org/adk/model"
	"google.golang.org/adk/model/gemini"
	"google.golang.org/adk/session"
	"google.golang.org/adk/tool"
	"google.golang.org/adk/tool/agenttool"
	"google.golang.org/adk/tool/geminitool"
	"google.golang.org/genai"
)

type IAgentClient interface {
	Call(ctx context.Context, prompt string, sessionID string, userID string) (string, error)
}

type AgentClient struct {
	Name        string
	Description string
	Instruction string
	Model       string
	APIKey      string
	Tools       []string
	SubAgents   []agent.Agent
	Agent       agent.Agent
	session     session.Service
}

type AgentOption func(*AgentClient)

func AgentWithName(name string) AgentOption {
	return func(c *AgentClient) { c.Name = name }
}

func AgentWithDescription(desc string) AgentOption {
	return func(c *AgentClient) { c.Description = desc }
}

func AgentWithInstruction(instr string) AgentOption {
	return func(c *AgentClient) { c.Instruction = instr }
}

func AgentWithModel(model string) AgentOption {
	return func(c *AgentClient) { c.Model = model }
}

func AgentWithAPIKey(apiKey string) AgentOption {
	return func(c *AgentClient) { c.APIKey = apiKey }
}

func AgentWithTools(tools []string) AgentOption {
	return func(c *AgentClient) { c.Tools = tools }
}

func AgentWithSubAgents(agents ...agent.Agent) AgentOption {
	return func(c *AgentClient) { c.SubAgents = append(c.SubAgents, agents...) }
}

func NewDynamicAgent(opts ...AgentOption) (*AgentClient, error) {
	ac := &AgentClient{
		Name:        "dynamic-agent",
		Description: "Agente configurado dinámicamente",
		Instruction: "You are a helpful assistant.",
		Model:       "gemini-2.5-flash",
		session:     session.InMemoryService(),
	}

	for _, opt := range opts {
		opt(ac)
	}

	llmModel, err := createLLMModel(ac.Model, ac.APIKey)
	if err != nil {
		rlog.Error("Failed to create LLM model")
		return nil, fmt.Errorf("failed to create LLM model: %w", err)
	}

	realTools := mapStringTools(ac.Tools)

	// Wrap sub-agents as tools for explicit invocation
	for _, sub := range ac.SubAgents {
		realTools = append(realTools, agenttool.New(sub, nil))
	}

	baseCfg := llmagent.Config{
		Name:        ac.Name,
		Model:       llmModel,
		Description: ac.Description,
		Instruction: ac.Instruction,
		Tools:       realTools,
		SubAgents:   ac.SubAgents,
	}

	rootAgent, err := llmagent.New(baseCfg)
	if err != nil {
		rlog.Error("Failed to create agent")
		return nil, fmt.Errorf("failed to create agent: %w", err)
	}

	ac.Agent = rootAgent
	return ac, nil
}

func (c *AgentClient) Call(ctx context.Context, prompt string, sessionID string, userID string) (string, error) {
	return "", nil
}

func createLLMModel(modelName string, apiKey string) (model.LLM, error) {
	switch strings.ToLower(modelName) {
	case "gemini-2.5-flash", "gemini-2.0-flash-exp", "gemini-1.5-pro", "gemini-1.5-flash":
		return gemini.NewModel(context.Background(), modelName, &genai.ClientConfig{
			APIKey: apiKey,
		})
	case "gpt-5-nano", "gpt-4", "gpt-3.5-turbo":
		return nil, errors.New("OpenAI models not implemented yet")
	default:
		return nil, fmt.Errorf("unsupported model: %s", modelName)
	}
}

func mapStringTools(toolNames []string) []tool.Tool {
	var tools []tool.Tool

	toolMap := map[string]tool.Tool{
		"search": geminitool.GoogleSearch{},
		//add more tools as needed
	}

	for _, name := range toolNames {
		if t, found := toolMap[name]; found {
			tools = append(tools, t)
		} else {
			rlog.Warn("Tool not found", "tool", name)
		}
	}

	return tools
}
