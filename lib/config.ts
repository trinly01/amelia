/**
 * Configuration module for AI models and API settings
 * All values are read from environment variables with sensible defaults
 */

export const config = {
  // OpenRouter API configuration (for synthesis)
  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY || '',
    baseURL: 'https://openrouter.ai/api/v1',
  },

  // Embedding service configuration (can be local or OpenRouter)
  embedding: {
    model: process.env.EMBEDDING_MODEL || 'text-embedding-3-large',
    baseURL: process.env.EMBEDDING_BASE_URL || 'https://openrouter.ai/api/v1',
    apiKey: process.env.EMBEDDING_API_KEY || process.env.OPENROUTER_API_KEY || '',
  },

  // Synthesis model for answer generation
  synthesis: {
    model: process.env.SYNTHESIS_MODEL || 'claude-3.5-sonnet',
    temperature: parseFloat(process.env.SYNTHESIS_TEMPERATURE || '0.3'),
    maxTokens: parseInt(process.env.SYNTHESIS_MAX_TOKENS || '1500', 10),
    baseURL: process.env.SYNTHESIS_BASE_URL || 'https://openrouter.ai/api/v1',
    apiKey: process.env.SYNTHESIS_API_KEY || process.env.OPENROUTER_API_KEY || '',
  },

  // Vector search configuration
  search: {
    topK: parseInt(process.env.SEARCH_TOP_K || '10', 10),
  },
};

// Validate required configuration
export function validateConfig(): string[] {
  const errors: string[] = [];

  if (!config.synthesis.apiKey) {
    errors.push('SYNTHESIS_API_KEY or OPENROUTER_API_KEY is required');
  }

  if (!config.embedding.model) {
    errors.push('EMBEDDING_MODEL is required');
  }

  if (!config.embedding.apiKey) {
    errors.push('EMBEDDING_API_KEY or OPENROUTER_API_KEY is required');
  }

  if (!config.synthesis.model) {
    errors.push('SYNTHESIS_MODEL is required');
  }

  return errors;
}
