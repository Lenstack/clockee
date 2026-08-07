package shared

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"

	"encore.dev/rlog"
	"github.com/tmc/langchaingo/embeddings"
	"github.com/tmc/langchaingo/llms"
	"github.com/tmc/langchaingo/llms/openai"
	"github.com/tmc/langchaingo/schema"
	"github.com/tmc/langchaingo/textsplitter"
	"github.com/tmc/langchaingo/vectorstores"
)

type ILLMClient interface {
	Generate(input string) (string, error)
	GenerateStream(input string) (<-chan string, error)
	GenerateWithRAG(input string, context []string) (string, error)
	GetHistory() ([]string, error)
	SetHistory(history []string) error
	ResetHistory()
	GetTools() ([]string, error)
	SetTools(tools []string) error
	SetDocument(string) error
	RunPipeline(pipeline []string) error
}

type LLMOption func(*LLMClient)

type LLMClient struct {
	Model        string
	APIKey       string
	SystemPrompt string
	Temperature  float64
	llm          llms.Model
	history      []llms.MessageContent
	tools        []llms.Tool
	embedder     embeddings.EmbedderImpl
	vectorStore  vectorstores.VectorStore
	mu           sync.Mutex
}

func NewLLMClient(options ...LLMOption) *LLMClient {
	client := &LLMClient{
		Model:        "",
		APIKey:       "",
		SystemPrompt: "",
		Temperature:  1.0,
	}
	for _, option := range options {
		option(client)
	}

	var err error
	client.llm, err = openai.New(
		openai.WithModel(client.Model),
		openai.WithToken(client.APIKey),
	)
	if err != nil {
		rlog.Error("Failed to create OpenAI client: %v", err)
	}

	return client
}

func WithModel(model string) LLMOption {
	return func(client *LLMClient) {
		client.Model = model
	}
}

func WithAPIKey(apiKey string) LLMOption {
	return func(client *LLMClient) {
		client.APIKey = apiKey
	}
}

func WithTemperature(temperature float64) LLMOption {
	return func(client *LLMClient) {
		client.Temperature = temperature
	}
}

func (client *LLMClient) Generate(input string) (string, error) {
	client.mu.Lock()
	defer client.mu.Unlock()

	ctx := context.Background()
	var msgs []llms.MessageContent
	if client.SystemPrompt != "" {
		msgs = append(msgs, llms.TextParts(llms.ChatMessageTypeSystem, client.SystemPrompt))
	}
	msgs = append(msgs, client.history...)
	userMsg := llms.TextParts(llms.ChatMessageTypeHuman, input)
	msgs = append(msgs, userMsg)

	callOptions := []llms.CallOption{llms.WithTemperature(client.Temperature)}
	if len(client.tools) > 0 {
		callOptions = append(callOptions, llms.WithTools(client.tools))
	}

	response, err := client.llm.GenerateContent(ctx, msgs, callOptions...)
	if err != nil {
		return "", err
	}

	choice := response.Choices[0]
	content := choice.Content
	if len(choice.ToolCalls) > 0 {
		var sb strings.Builder
		sb.WriteString("Tool calls:\n")
		for _, tc := range choice.ToolCalls {
			b, _ := json.Marshal(tc)
			sb.WriteString(string(b) + "\n")
		}
		content = sb.String()
	}

	aiMsg := llms.TextParts(llms.ChatMessageTypeAI, content)
	client.history = append(client.history, userMsg, aiMsg)
	return content, nil
}

func (client *LLMClient) GenerateStream(input string) (<-chan string, error) {
	client.mu.Lock()
	defer client.mu.Unlock()

	if len(client.tools) > 0 {
		return nil, fmt.Errorf("streaming with tools not supported")
	}

	ctx := context.Background()
	var msgs []llms.MessageContent
	if client.SystemPrompt != "" {
		msgs = append(msgs, llms.TextParts(llms.ChatMessageTypeSystem, client.SystemPrompt))
	}
	msgs = append(msgs, client.history...)
	userMsg := llms.TextParts(llms.ChatMessageTypeHuman, input)
	msgs = append(msgs, userMsg)

	ch := make(chan string)
	var fullContent string

	callOptions := []llms.CallOption{
		llms.WithTemperature(client.Temperature),
		llms.WithStreamingFunc(func(_ context.Context, chunk []byte) error {
			s := string(chunk)
			ch <- s
			fullContent += s
			return nil
		}),
	}

	_, err := client.llm.GenerateContent(ctx, msgs, callOptions...)
	if err != nil {
		close(ch)
		return nil, err
	}

	aiMsg := llms.TextParts(llms.ChatMessageTypeAI, fullContent)
	client.history = append(client.history, userMsg, aiMsg)
	close(ch)
	return ch, nil
}

func (client *LLMClient) GenerateWithRAG(input string, ragContext []string) (string, error) {
	client.mu.Lock()
	defer client.mu.Unlock()

	ctx := context.Background()
	contextToUse := ragContext
	if len(contextToUse) == 0 && client.vectorStore != nil {
		results, err := client.vectorStore.SimilaritySearch(ctx, input, 4)
		if err == nil {
			for _, res := range results {
				contextToUse = append(contextToUse, res.PageContent)
			}
		}
	}

	ragInput := fmt.Sprintf("Context:\n%s\n\nAnswer the question based on the context above.\nQuestion: %s", strings.Join(contextToUse, "\n\n"), input)

	var msgs []llms.MessageContent
	if client.SystemPrompt != "" {
		msgs = append(msgs, llms.TextParts(llms.ChatMessageTypeSystem, client.SystemPrompt))
	}
	msgs = append(msgs, client.history...)
	userMsg := llms.TextParts(llms.ChatMessageTypeHuman, ragInput)
	msgs = append(msgs, userMsg)

	callOptions := []llms.CallOption{llms.WithTemperature(client.Temperature)}
	if len(client.tools) > 0 {
		callOptions = append(callOptions, llms.WithTools(client.tools))
	}

	response, err := client.llm.GenerateContent(ctx, msgs, callOptions...)
	if err != nil {
		return "", err
	}

	choice := response.Choices[0]
	content := choice.Content
	if len(choice.ToolCalls) > 0 {
		var sb strings.Builder
		sb.WriteString("Tool calls:\n")
		for _, tc := range choice.ToolCalls {
			b, _ := json.Marshal(tc)
			sb.WriteString(string(b) + "\n")
		}
		content = sb.String()
	}

	aiMsg := llms.TextParts(llms.ChatMessageTypeAI, content)
	client.history = append(client.history, userMsg, aiMsg)
	return content, nil
}

func (client *LLMClient) GetHistory() ([]string, error) {
	client.mu.Lock()
	defer client.mu.Unlock()

	var res []string
	for _, msg := range client.history {
		var content strings.Builder
		for _, part := range msg.Parts {
			if text, ok := part.(llms.TextContent); ok {
				content.WriteString(text.Text)
			}
		}
		if content.String() != "" {
			res = append(res, content.String())
		}
	}
	return res, nil
}

func (client *LLMClient) SetHistory(history []string) error {
	client.mu.Lock()
	defer client.mu.Unlock()

	client.history = nil
	for i, content := range history {
		msgType := llms.ChatMessageTypeHuman
		if i%2 == 1 {
			msgType = llms.ChatMessageTypeAI
		}
		client.history = append(client.history, llms.TextParts(msgType, content))
	}
	return nil
}

func (client *LLMClient) ResetHistory() {
	client.mu.Lock()
	defer client.mu.Unlock()
	client.history = nil
}

func (client *LLMClient) GetTools() ([]string, error) {
	client.mu.Lock()
	defer client.mu.Unlock()

	var res []string
	for _, tool := range client.tools {
		b, err := json.Marshal(tool)
		if err != nil {
			return nil, err
		}
		res = append(res, string(b))
	}
	return res, nil
}

func (client *LLMClient) SetTools(tools []string) error {
	client.mu.Lock()
	defer client.mu.Unlock()

	client.tools = nil
	for _, s := range tools {
		var fd llms.Tool
		err := json.Unmarshal([]byte(s), &fd)
		if err != nil {
			return err
		}
		client.tools = append(client.tools, fd)
	}
	return nil
}

func (client *LLMClient) SetDocument(doc string) error {
	client.mu.Lock()
	defer client.mu.Unlock()

	if client.vectorStore == nil {
		return fmt.Errorf("vector store not initialized")
	}

	ctx := context.Background()
	splitter := textsplitter.NewRecursiveCharacter(textsplitter.WithChunkSize(1000), textsplitter.WithChunkOverlap(200))
	chunks, err := splitter.SplitText(doc)
	if err != nil {
		return err
	}

	var docs []schema.Document
	for i, chunk := range chunks {
		docs = append(docs, schema.Document{
			PageContent: chunk,
			Metadata:    map[string]any{"id": fmt.Sprintf("chunk_%d", i)},
		})
	}

	_, err = client.vectorStore.AddDocuments(ctx, docs)
	return err
}

func (client *LLMClient) RunPipeline(pipeline []string) error {
	client.mu.Lock()
	defer client.mu.Unlock()

	currentInput := strings.Join(pipeline, "\n")
	_, err := client.Generate(currentInput)
	return err
}
