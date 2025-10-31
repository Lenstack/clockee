package shared

type ILLMClient interface {
	Generate(input string) (string, error)
	GenerateStream(input string) (chan string, error)
	GetHistory() ([]string, error)
	SetHistory(history []string) error
	GetTools() ([]string, error)
	SetTools(tools []string) error
}

type LLMOption func(*LLMClient)

type LLMClient struct {
	Model  string
	APIKey string
}

func NewLLMClient(options ...LLMOption) *LLMClient {
	client := &LLMClient{
		Model:  "",
		APIKey: "",
	}
	for _, option := range options {
		option(client)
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

func (client *LLMClient) Generate(input string) (string, error) {
	return "", nil
}
