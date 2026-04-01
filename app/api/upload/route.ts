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

    // Get API key from environment variable (server-side only)
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      console.error('[Upload] OPENROUTER_API_KEY environment variable is not set');
      return NextResponse.json(
        { error: 'Server configuration error: API key not set' },
        { status: 500 }
      );
    }

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      );
    }

    console.log(`[Upload] Starting upload of ${files.length} file(s)`);

    const openai = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey,
    });

    await ensureDataDir();

    for (const file of files) {
      const filename = file.name;
      const fileType = filename.split('.').pop()?.toLowerCase() as 'pdf' | 'txt';

      if (fileType !== 'pdf' && fileType !== 'txt') {
        console.log(`[Upload] Skipping unsupported file: ${filename}`);
        continue; // Skip unsupported files
      }

      const fileSize = file.size;
      console.log(`[Upload] Processing file: ${filename} (${fileType}, ${fileSize} bytes)`);

      // Read file buffer
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      console.log(`[Upload] Read ${buffer.length} bytes into buffer`);

      // Extract text by pages
      console.log(`[Upload] Extracting text from ${filename}...`);
      const startExtract = Date.now();
      const pages = await extractText(buffer, filename);
      const extractTime = Date.now() - startExtract;
      console.log(`[Upload] Extracted ${pages.length} pages from ${filename} in ${extractTime}ms`);

      // Combine all pages into one text for chunking
      const fullText = pages.map(p => p.text).join('\n\n');
      const textLength = fullText.length;
      console.log(`[Upload] Combined text length: ${textLength} characters`);

      // Chunk the text
      const chunks = chunkText(fullText, uuidv4(), 0, 0);
      console.log(`[Upload] Created ${chunks.length} chunks`);
      if (chunks.length === 0) {
        console.log(`[Upload] No chunks generated for ${filename}, skipping`);
        continue;
      }

      // Generate embeddings for all chunks in batch
      console.log(`[Upload] Generating embeddings for ${chunks.length} chunks...`);
      const texts = chunks.map(c => c.text);
      const embeddings = await getBatchEmbeddings(openai, texts);
      console.log(`[Upload] Received ${embeddings.length} embeddings`);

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
      console.log(`[Upload] Saved document ${document.id} (${filename}) with ${chunks.length} chunks`);
    }

    console.log(`[Upload] All files processed successfully`);
    return NextResponse.json({ success: true, message: 'Documents uploaded successfully' });
  } catch (error: unknown) {
    console.error('[Upload] Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: `Upload failed: ${message}` },
      { status: 500 }
    );
  }
}
