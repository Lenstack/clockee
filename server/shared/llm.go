package shared

import (
	"sync"

	"github.com/tmc/langchaingo/embeddings"
	"github.com/tmc/langchaingo/llms"
	"github.com/tmc/langchaingo/llms/openai"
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
	tools        []llms.FunctionDefinition
	embeddings   embeddings.EmbedderImpl
	vectorstores vectorstores.VectorStore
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

	client.llm, _ = openai.New(
		openai.WithModel(client.Model),
		openai.WithToken(client.APIKey),
	)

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
	return "", nil
}

func (client *LLMClient) GenerateStream(input string) (<-chan string, error) {
	return nil, nil
}

func (client *LLMClient) GetHistory() ([]string, error) {
	return nil, nil
}

func (client *LLMClient) SetHistory(history []string) error {
	return nil
}

func (client *LLMClient) ResetHistory() {
	client.mu.Lock()
	defer client.mu.Unlock()
	client.history = nil
}

func (client *LLMClient) GetTools() ([]string, error) {
	return nil, nil
}

func (client *LLMClient) SetTools(tools []string) error {
	return nil
}

func (client *LLMClient) RunPipeline(pipeline []string) error {
	return nil
}
