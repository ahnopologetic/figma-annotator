import { ModelAdapter } from './base-adapter';
import { OpenAIAdapter } from './openai-adapter';
import { AnthropicAdapter } from './anthropic-adapter';
import { GeminiAdapter } from './gemini-adapter';
import { ModelConfig } from '../config/models';

export function createModelAdapter(config: ModelConfig): ModelAdapter {
  switch (config.provider) {
    case 'openai':
      return new OpenAIAdapter(config);
    case 'anthropic':
      return new AnthropicAdapter(config);
    case 'gemini':
      return new GeminiAdapter(config);
    default:
      throw new Error(`Unsupported model provider: ${config.provider}`);
  }
}

export * from './base-adapter';
export * from './openai-adapter';
export * from './anthropic-adapter';
export * from './gemini-adapter';

