// Set up DOMMatrix polyfill before importing pdfjs-dist
import './polyfill';

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import path from 'path';
import { pathToFileURL } from 'url';
import { Document } from '@/types';

// Configure worker source for server-side rendering
if (typeof window === 'undefined') {
  // Use a file URL to the local worker script from the legacy build
  const workerPath = path.join(process.cwd(), 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs');
  GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).toString();
}

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export async function extractTextFromPDF(fileBuffer: Buffer): Promise<ExtractedPage[]> {
  const pages: ExtractedPage[] = [];

  // Use pdfjs-dist in server environment
  // Convert Buffer to Uint8Array as required by pdfjs-dist
  const uint8Data = new Uint8Array(fileBuffer);

  console.log(`[PDF] Starting extraction from buffer (${fileBuffer.length} bytes)`);
  const startTime = Date.now();

  const pdf = await getDocument({ data: uint8Data }).promise;
  const numPages = pdf.numPages;
  console.log(`[PDF] PDF loaded, has ${numPages} pages`);

  for (let i = 1; i <= numPages; i++) {
    const pageStart = Date.now();
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pageText = textContent.items.map((item: any) => item.str || '').join(' ');
    const pageTime = Date.now() - pageStart;

    pages.push({
      pageNumber: i,
      text: pageText.trim(),
    });
    console.log(`[PDF] Page ${i}/${numPages} extracted (${pageText.length} chars) in ${pageTime}ms`);
  }

  const totalTime = Date.now() - startTime;
  console.log(`[PDF] Extraction complete: ${numPages} pages in ${totalTime}ms`);

  return pages;
}

export async function extractTextFromTxt(fileBuffer: Buffer): Promise<ExtractedPage[]> {
  const text = fileBuffer.toString('utf-8');
  // Split into pages? For now treat as single page
  return [
    {
      pageNumber: 1,
      text: text.trim(),
    },
  ];
}

export async function extractText(fileBuffer: Buffer, filename: string): Promise<ExtractedPage[]> {
  const ext = filename.split('.').pop()?.toLowerCase();

  if (ext === 'pdf') {
    return extractTextFromPDF(fileBuffer);
  } else if (ext === 'txt') {
    return extractTextFromTxt(fileBuffer);
  } else {
    throw new Error(`Unsupported file type: ${ext}`);
  }
}
