import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { extractText } from '../../../lib/pdf/extract';
import { chunkText } from '../../../lib/text/chunker';
import { getEmbedding, getBatchEmbeddings } from '../../../lib/ai/embeddings';
import { addDocument, ensureDataDir } from '../../../lib/storage/documents';
import OpenAI from 'openai';

// AI transparency: This endpoint uses OpenRouter's text-embedding-3-large model
// to convert document chunks into vector embeddings for retrieval.
// Manual override: chunking strategy is deterministic (500 tokens, 10% overlap).

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const apiKey = formData.get('apiKey') as string;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'OpenRouter API key is required' },
        { status: 401 }
      );
    }

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      );
    }

    const openai = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey,
    });

    await ensureDataDir();

    for (const file of files) {
      const filename = file.name;
      const fileType = filename.split('.').pop()?.toLowerCase() as 'pdf' | 'txt';

      if (fileType !== 'pdf' && fileType !== 'txt') {
        continue; // Skip unsupported files
      }

      // Read file buffer
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      // Extract text by pages
      const pages = await extractText(buffer, filename);

      // Combine all pages into one text for chunking
      const fullText = pages.map(p => p.text).join('\n\n');

      // Chunk the text
      const chunks = chunkText(fullText, uuidv4(), 0, 0);
      if (chunks.length === 0) {
        continue;
      }

      // Generate embeddings for all chunks in batch
      const texts = chunks.map(c => c.text);
      const embeddings = await getBatchEmbeddings(openai, texts);

      // Assign embeddings to chunks
      chunks.forEach((chunk, idx) => {
        chunk.embedding = embeddings[idx];
      });

      // Create document
      const document = {
        id: uuidv4(),
        filename,
        uploadDate: new Date().toISOString(),
        fileType,
        totalPages: pages.length,
        chunks,
      };

      await addDocument(document);
    }

    return NextResponse.json({ success: true, message: 'Documents uploaded successfully' });
  } catch (error: unknown) {
    console.error('Upload error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: `Upload failed: ${message}` },
      { status: 500 }
    );
  }
}
