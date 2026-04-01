// Polyfill for DOMMatrix in Node.js (required by pdfjs-dist)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { DOMMatrix } = require('@shopify/draggable') || { DOMMatrix: class DOMMatrix {} };
if (typeof global.DOMMatrix === 'undefined') {
  (global as any).DOMMatrix = DOMMatrix;
}

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import { Document } from '@/types';

// Set up PDF.js worker - use CDN for server-side rendering
if (typeof window === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (GlobalWorkerOptions as any).workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${(getDocument as any).version}/pdf.worker.min.js`;
}

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export async function extractTextFromPDF(fileBuffer: Buffer): Promise<ExtractedPage[]> {
  const pages: ExtractedPage[] = [];

  // Use pdfjs-dist in server environment
  const pdf = await getDocument({ data: fileBuffer }).promise;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pageText = textContent.items.map((item: any) => item.str || '').join(' ');

    pages.push({
      pageNumber: i,
      text: pageText.trim(),
    });
  }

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
