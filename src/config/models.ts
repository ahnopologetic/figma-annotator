export interface ModelConfig {
  name: string;
  provider: 'openai' | 'anthropic' | 'gemini' | string;
  modelId: string;
  apiKey: string;
  config?: Record<string, unknown>;
}

export const DEFAULT_MODELS: ModelConfig[] = [
  {
    name: 'GPT-4o',
    provider: 'openai',
    modelId: 'gpt-4o',
    apiKey: process.env.OPENAI_API_KEY || '',
  },
  {
    name: 'GPT-4o (Latest)',
    provider: 'openai',
    modelId: 'gpt-4o-2024-11-20',
    apiKey: process.env.OPENAI_API_KEY || '',
  },
  {
    name: 'Claude Opus 4.1',
    provider: 'anthropic',
    modelId: 'claude-opus-4-1-20250805',
    apiKey: process.env.ANTHROPIC_API_KEY || '',
  },
  {
    name: 'Claude Sonnet 4',
    provider: 'anthropic',
    modelId: 'claude-sonnet-4-20250514',
    apiKey: process.env.ANTHROPIC_API_KEY || '',
  },
  {
    name: 'Claude Opus 4',
    provider: 'anthropic',
    modelId: 'claude-opus-4-20250514',
    apiKey: process.env.ANTHROPIC_API_KEY || '',
  },
  {
    name: 'Gemini 2.5 Pro',
    provider: 'gemini',
    modelId: 'gemini-2.5-pro',
    apiKey: process.env.GEMINI_API_KEY || '',
  },
];

