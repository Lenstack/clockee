package shared

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"encore.dev/rlog"
	"google.golang.org/adk/agent"
	"google.golang.org/adk/agent/llmagent"
	"google.golang.org/adk/artifact"
	"google.golang.org/adk/memory"
	"google.golang.org/adk/model"
	"google.golang.org/adk/model/gemini"
	"google.golang.org/adk/runner"
	"google.golang.org/adk/session"
	"google.golang.org/adk/tool"
	"google.golang.org/adk/tool/agenttool"
	"google.golang.org/adk/tool/geminitool"
	"google.golang.org/genai"
)

type IAgentClient interface {
	Call(ctx context.Context, prompt string, appName string, userID string, sessionID string) (string, error)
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
	MaxTokens   int32
	Temperature float32
	session     session.Service
	memory      memory.Service
	artifact    artifact.Service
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

func AgentWithMemory(memory memory.Service) AgentOption {
	return func(c *AgentClient) { c.memory = memory }
}

func AgentWithSession(session session.Service) AgentOption {
	return func(c *AgentClient) { c.session = session }
}

func AgentWithMaxTokens(maxTokens int32) AgentOption {
	return func(c *AgentClient) { c.MaxTokens = maxTokens }
}

func AgentWithTemperature(temperature float32) AgentOption {
	return func(c *AgentClient) { c.Temperature = temperature }
}

func NewDynamicAgent(opts ...AgentOption) (*AgentClient, error) {
	ac := &AgentClient{
		Name:        "dynamic-agent",
		Description: "Agente configurado dinámicamente",
		Instruction: "You are a helpful assistant.",
		Model:       "gemini-2.5-flash",
		session:     session.InMemoryService(),
		memory:      memory.InMemoryService(),
		MaxTokens:   500,
		Temperature: 0.2,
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
		GenerateContentConfig: &genai.GenerateContentConfig{
			MaxOutputTokens: ac.MaxTokens,
			Temperature:     &ac.Temperature,
		},
	}

	rootAgent, err := llmagent.New(baseCfg)
	if err != nil {
		rlog.Error("Failed to create agent")
		return nil, fmt.Errorf("failed to create agent: %w", err)
	}

	ac.Agent = rootAgent
	return ac, nil
}

func (c *AgentClient) Call(ctx context.Context, prompt string, appName string, userID string, sessionID string) (string, error) {

	sess, err := getOrCreateSession(c.session, ctx, appName, userID, sessionID)
	if err != nil {
		rlog.Error("Failed to get or create session")
		return "", fmt.Errorf("failed to get or create session: %w", err)
	}

	userContent := &genai.Content{
		Role:  "user",
		Parts: []*genai.Part{{Text: prompt}},
	}

	runn, err := runner.New(runner.Config{
		AppName:         appName,
		Agent:           c.Agent,
		SessionService:  c.session,
		ArtifactService: c.artifact,
		MemoryService:   c.memory,
	})
	if err != nil {
		rlog.Error("Failed to create runner")
		return "", fmt.Errorf("failed to create runner: %w", err)
	}

	events := runn.Run(ctx, userID, sessionID, userContent, agent.RunConfig{})

	var response strings.Builder
	for event, err := range events {
		if err != nil {
			return "", fmt.Errorf("error during agent execution: %w", err)
		}

		if err := c.session.AppendEvent(ctx, *sess, event); err != nil {
			return "", fmt.Errorf("failed to append event: %w", err)
		}

		if event.Content != nil && event.Content.Role == "model" {
			for _, part := range event.Content.Parts {
				response.WriteString(part.Text)
			}
		}
	}
	return response.String(), nil
}

func getOrCreateSession(svc session.Service, ctx context.Context, appName string, userID string, sessionID string) (*session.Session, error) {
	resp, err := svc.Get(ctx, &session.GetRequest{AppName: appName, UserID: userID, SessionID: sessionID})
	if err == nil && resp.Session != nil {
		return &resp.Session, nil
	}

	createResp, err := svc.Create(ctx, &session.CreateRequest{AppName: appName, UserID: userID, SessionID: sessionID})
	if err != nil {
		return nil, err
	}
	return &createResp.Session, nil
}

func createLLMModel(modelName string, apiKey string) (model.LLM, error) {
	switch strings.ToLower(strings.TrimSpace(modelName)) {
	case "gemini-2.5-flash", "gemini-2.5-pro":
		return gemini.NewModel(context.Background(), modelName, &genai.ClientConfig{
			APIKey: apiKey,
		})
	case "gpt-5-nano", "gpt-5-mini", "gpt-5-pro":
		return nil, errors.New("OpenAI models not implemented yet")
	default:
		return nil, fmt.Errorf("unsupported model: %s", modelName)
	}
}

func mapStringTools(toolNames []string) []tool.Tool {
	var tools []tool.Tool

	toolMap := map[string]tool.Tool{
		"search":               geminitool.GoogleSearch{},
		"getBusinessKnowledge": &BusinessKnowledgeTool{},
		"getAppointments":      &GetAppointmentsTool{},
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
