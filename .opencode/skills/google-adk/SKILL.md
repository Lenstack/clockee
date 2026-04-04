---
name: google-adk
description: Google ADK agent framework — sub-agents, tool definitions, session management, streaming, RAG with embeddings, conversation flows.
summary: "shared/agent.go, shared/llm.go, shared/tools.go — Google ADK client wrapper, Gemini models, AI tools (BusinessKnowledge, GetAppointments), booking FSM."
token_hint: full
compatibility: opencode
---

# Google ADK — Clockee AI Agent Framework

## Architecture

| Component | File | Purpose |
|-----------|------|---------|
| **Agent Client** | `shared/agent.go` | Google ADK wrapper — creates agents with LLM, tools, system prompt |
| **LLM Factory** | `shared/llm.go` | Creates LLM clients (Gemini models) |
| **AI Tools** | `shared/tools.go` | Tool definitions — BusinessKnowledge, GetAppointments |
| **Built-in Agents** | `agents/` | DocumentSummarizer, Questions, Appointments, Coordinator |
| **Conversation Flows** | `agents/` | State machine for deterministic AI conversations |
| **Booking FSM** | `shared/` | AIBookingSession — collecting_service → collecting_date → confirming → completed |

## Agent Configuration

```go
type Agent struct {
    ID              string    `db:"id"`
    OrganizationID  string    `db:"organization_id"`
    Name            string    `db:"name"`
    Description     string    `db:"description"`
    Provider        string    `db:"provider"`        // "google"
    Model           string    `db:"model"`           // "gemini-2.0-flash"
    SystemPrompt    string    `db:"system_prompt"`
    Temperature     float64   `db:"temperature"`
    MaxTokens       int       `db:"max_tokens"`
    APIKeyEncrypted string    `db:"api_key_encrypted"`
    Tools           []string  `db:"tools"`           // JSONB array
    HandoffRules    []string  `db:"handoff_rules"`   // JSONB array
    Status          string    `db:"status"`
}
```

## Creating an Agent Client

```go
func NewAgent(ctx context.Context, cfg *entities.Agent) (*Agent, error) {
    // 1. Create LLM client
    llmClient, err := shared.NewLLMClient(cfg.Provider, cfg.Model, cfg.APIKeyEncrypted)
    if err != nil {
        return nil, errs.B().Code(errs.Internal).Cause(err).Msg("failed to create LLM client").Err()
    }

    // 2. Build system prompt with tools context
    systemPrompt := buildSystemPrompt(cfg.SystemPrompt, cfg.Tools)

    // 3. Register tools
    tools := buildTools(cfg.Tools)

    // 4. Create ADK agent
    agent := &adk.Agent{
        Name:         cfg.Name,
        Model:        cfg.Model,
        Instruction:  systemPrompt,
        Tools:        tools,
        Temperature:  cfg.Temperature,
    }

    return &Agent{client: agent, config: cfg}, nil
}
```

## AI Tools (`shared/tools.go`)

### BusinessKnowledge Tool (RAG)

```go
func BusinessKnowledge(ctx context.Context, query string) (string, error) {
    // Search knowledge_sources with vector similarity
    rows, err := sqldb.Query(ctx, `
        SELECT content, embedding <=> $1 AS similarity
        FROM knowledge_sources
        WHERE organization_id = $2
        ORDER BY similarity DESC
        LIMIT 5
    `, embed(query), orgID)
    // Return top 5 most relevant knowledge snippets
}
```

### GetAppointments Tool

```go
func GetAppointments(ctx context.Context, date string) (string, error) {
    // Query scheduling service for available slots on date
    // Return formatted availability for AI to present to customer
}
```

## Conversation Flow (State Machine)

```go
type ConversationFlow struct {
    ID             string       `db:"id"`
    AgentID        string       `db:"agent_id"`
    Name           string       `db:"name"`
    States         []State      `db:"states"`         // JSONB
    Transitions    []Transition `db:"transitions"`    // JSONB
}

type State struct {
    ID       string `json:"id"`
    Name     string `json:"name"`
    Prompt   string `json:"prompt"`
    IsFinal  bool   `json:"is_final"`
}

type Transition struct {
    FromState  string `json:"from_state"`
    ToState    string `json:"to_state"`
    Condition  string `json:"condition"` // LLM-evaluated
}
```

## AI Booking Session (FSM)

```go
type AIBookingSession struct {
    ID              string    `db:"id"`
    ConversationID  string    `db:"conversation_id"`
    State           string    `db:"state"` // collecting_service, collecting_date, collecting_time, confirming, completed
    ServiceID       string    `db:"service_id"`
    StaffID         string    `db:"staff_id"`
    RequestedDate   string    `db:"requested_date"`
    RequestedTime   string    `db:"requested_time"`
    CustomerName    string    `db:"customer_name"`
    CustomerPhone   string    `db:"customer_phone"`
    Metadata        JSONB     `db:"metadata"`
}
```

### Booking FSM States

```
collecting_service → collecting_date → collecting_time → confirming → completed
         ↓                  ↓                ↓              ↓
    (no service)      (no date)       (no time)     (customer confirms)
```

## Agent Event Processing

```go
// Subscribe to messaging events for AI processing
var _ = pubsub.NewSubscription(topics.MessagingEventTopic, "agent-messaging-handler",
    pubsub.SubscriptionConfig[*events.MessagingEvent]{
        Handler: func(ctx context.Context, event *events.MessagingEvent) error {
            return ProcessAgentMessage(ctx, event)
        },
    },
)

func ProcessAgentMessage(ctx context.Context, event *events.MessagingEvent) error {
    // 1. Get agent config for this conversation
    agent, err := getAgentForConversation(ctx, event.ConversationID)

    // 2. Get conversation history
    history, err := getConversationHistory(ctx, event.ConversationID)

    // 3. Run LLM with tools
    response, err := agent.Run(ctx, event.Message, history)

    // 4. Check for booking intent
    if response.Intent == "booking" {
        // Update booking session FSM
        updateBookingSession(ctx, event.ConversationID, response)
    }

    // 5. Send response via messaging
    sendOutgoingMessage(ctx, &entities.Message{
        To:       event.ExternalUserID,
        Content:  response.Text,
        Platform: event.Platform,
    })

    // 6. Publish usage event
    topics.UsageEventTopic.Publish(ctx, &events.UsageEvent{
        EventType: "ai_response",
        OrgID:     event.OrganizationID,
    })
}
```

## Built-in Agents

| Agent | Purpose | Tools |
|-------|---------|-------|
| **DocumentSummarizer** | Summarize documents, knowledge base content | BusinessKnowledge |
| **Questions** | Answer customer questions about services | BusinessKnowledge |
| **Appointments** | Handle booking, rescheduling, cancellation | GetAppointments, BusinessKnowledge |
| **Coordinator** | Route conversations to specialized agents | All tools, handoff rules |

## Rules

1. **Never hardcode API keys** — use encrypted storage via `shared.JWEEncrypt()`
2. **Stream responses** — use SSE for long LLM responses, don't block
3. **Tool call audit log** — record all AI tool calls in `ai_tool_calls` table
4. **Fallback rules** — define low-confidence handling in `ai_fallback_rules`
5. **Performance metrics** — track daily aggregation in `agent_performance_metrics`
6. **Knowledge base embeddings** — use vector similarity search for RAG
7. **Conversation flows** — deterministic state machines, not free-form LLM
8. **Idempotent tool calls** — tools may be called multiple times by the LLM
9. **Session management** — track booking state in `AIBookingSession` table
10. **Publish usage events** — every AI response triggers a usage event for billing
