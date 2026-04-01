import OpenAI from 'openai';
import { createHash } from 'crypto';
import { config } from '../config';

// Cache for embeddings to avoid re-computation
const embeddingCache = new Map<string, number[]>();

export async function getEmbedding(
  openai: OpenAI,
  text: string,
  model?: string
): Promise<number[]> {
  const embeddingModel = model || config.embedding.model;
  // Create cache key from text
  const hash = createHash('md5').update(text).digest('hex');

  if (embeddingCache.has(hash)) {
    return embeddingCache.get(hash)!;
  }

  // Truncate if too long (max 8192 tokens for text-embedding-3)
  const maxChars = 32000; // Conservative estimate
  const truncated = text.length > maxChars ? text.slice(0, maxChars) : text;

  const response = await openai.embeddings.create({
    model: embeddingModel,
    input: truncated,
  });

  const embedding = response.data[0].embedding;
  embeddingCache.set(hash, embedding);

  return embedding;
}

export async function getBatchEmbeddings(
  openai: OpenAI,
  texts: string[],
  model?: string
): Promise<number[][]> {
  const embeddingModel = model || config.embedding.model;
  // Check cache first
  const results: number[][] = [];
  const toCompute: string[] = [];
  const indices: number[] = [];

  texts.forEach((text, idx) => {
    const hash = createHash('md5').update(text).digest('hex');
    if (embeddingCache.has(hash)) {
      results[idx] = embeddingCache.get(hash)!;
    } else {
      toCompute.push(text);
      indices.push(idx);
    }
  });

  // Compute missing embeddings in batch
  if (toCompute.length > 0) {
    // OpenAI SDK handles batching automatically
    const responses = await openai.embeddings.create({
      model: embeddingModel,
      input: toCompute,
    });

    responses.data.forEach((resp, i) => {
      const idx = indices[i];
      const embedding = resp.embedding;
      const hash = createHash('md5').update(toCompute[i]).digest('hex');
      embeddingCache.set(hash, embedding);
      results[idx] = embedding;
    });
  }

  return results;
}

// Cosine similarity between two vectors
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have same dimension');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
