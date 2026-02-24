export const models = [
  {
    provider: "OpenAI",
    models: [
      {
        id: "gpt-5.2",
        name: "GPT-5.2",
        description: "Fast + cost effective",
      },
    ],
  },
  {
    provider: "Anthropic",
    models: [
      {
        id: "claude-opus-4.6",
        name: "Claude Opus 4.6",
        description: "Most capable Claude model",
      },
      {
        id: "claude-sonnet-4.6",
        name: "Claude Sonnet 4.6",
        description: "Balanced performance",
      },
    ],
  },
  {
    provider: "Google",
    models: [
      {
        id: "gemini-3.1-pro",
        name: "Gemini 3.1 Pro",
        description: "Long context reasoning",
      },
      {
        id: "gemini-3-flash",
        name: "Gemini 3 Flash",
        description: "Speed optimized",
      },
    ],
  },
  {
    provider: "Kimi",
    models: [
      {
        id: "kimi-k2.5",
        name: "Kimi K2.5",
        description: "Balanced performance",
      },
    ],
  },
];
