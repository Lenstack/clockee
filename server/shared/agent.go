package shared

import (
	"context"
	"errors"
	"strings"

	"encore.dev/rlog"
	"google.golang.org/adk/agent"
	"google.golang.org/adk/agent/llmagent"
	"google.golang.org/adk/agent/workflowagents/sequentialagent"
	"google.golang.org/adk/model"
	"google.golang.org/adk/model/gemini"
	"google.golang.org/adk/session"
	"google.golang.org/adk/tool"
	"google.golang.org/adk/tool/agenttool"
	"google.golang.org/adk/tool/geminitool"
	"google.golang.org/genai"
)

type IAgentClient interface {
	Call(ctx context.Context, prompt string, userId string) (string, error)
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

func AgentWithAPIKey(apiKey string) AgentOption {
	return func(client *AgentClient) {
		client.APIKey = apiKey
	}
}

func AgentWithTools(tools []string) AgentOption {
	return func(client *AgentClient) {
		client.Tools = tools
	}
}

func AgentWithSubAgents(agents ...agent.Agent) AgentOption {
	return func(client *AgentClient) {
		client.SubAgents = append(client.SubAgents, agents...)
	}
}

func NewDynamicAgent(opts ...AgentOption) (*AgentClient, error) {
	ac := &AgentClient{
		Name:        "dynamic-agent",
		Description: "Agente configurado dinámicamente",
		Instruction: "You are a helpful assistant.",
		Model:       "gemini",
		session:     session.InMemoryService(),
	}

	for _, opt := range opts {
		opt(ac)
	}

	llmModel, err := createLLMModel(ac.Model, ac.APIKey)
	if err != nil {
		return nil, err
	}

	realTools := mapStringTools(ac.Tools)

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

	var rootAgent agent.Agent
	if len(ac.SubAgents) > 0 {
		rootAgent, err = llmagent.New(baseCfg)
		if err != nil {
			return nil, err
		}

		seq, err := sequentialagent.New(sequentialagent.Config{
			AgentConfig: agent.Config{
				Name:      ac.Name + "_workflow",
				SubAgents: append([]agent.Agent{rootAgent}, ac.SubAgents...),
			},
		})
		if err != nil {
			return nil, err
		}
		rootAgent = seq
	} else {
		rootAgent, err = llmagent.New(baseCfg)
		if err != nil {
			return nil, err
		}
	}

	ac.Agent = rootAgent
	return ac, nil
}

func (c *AgentClient) Call(ctx context.Context, prompt string, userID string) (string, error) {
	_, err := c.session.Create(ctx, &session.CreateRequest{
		SessionID: userID,
	})
	if err != nil {
		return "", err
	}

	return "", errors.New("no response generated")
}

func createLLMModel(modelName string, apiKey string) (model.LLM, error) {
	switch strings.ToLower(modelName) {
	case "gemini", "gemini-2.5-flash":
		return gemini.NewModel(context.Background(), "gemini-2.5-flash", &genai.ClientConfig{
			APIKey: apiKey,
		})
	case "openai", "gpt-4o":
		return nil, errors.New("OpenAI not implemented yet")
	default:
		return nil, errors.New("unsupported model: " + modelName)
	}
}

func mapStringTools(toolNames []string) []tool.Tool {
	var tools []tool.Tool
	toolMap := map[string]tool.Tool{
		"search": geminitool.GoogleSearch{},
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
