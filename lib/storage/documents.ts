import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { Document, Chunk } from "../../types";;

interface StorageFile {
  documents: Document[];
  geocache: Record<string, { lat: number; lon: number }>;
}

const DATA_DIR = join(process.cwd(), 'data');
const DOCUMENTS_FILE = join(DATA_DIR, 'documents.json');
const GEOCODE_CACHE_FILE = join(DATA_DIR, 'geocache.json');

// Ensure data directory exists
export async function ensureDataDir(): Promise<void> {
  try {
    await mkdir(DATA_DIR, { recursive: true });
  } catch {
    // Already exists
  }
}

// Load all documents from file
export async function loadDocuments(): Promise<Document[]> {
  await ensureDataDir();
  try {
    const content = await readFile(DOCUMENTS_FILE, 'utf-8');
    const data = JSON.parse(content) as StorageFile;
    return data.documents || [];
  } catch {
    // File doesn't exist yet
    return [];
  }
}

// Save documents to file
export async function saveDocuments(documents: Document[]): Promise<void> {
  await ensureDataDir();
  const data: StorageFile = {
    documents,
    geocache: {},
  };
  await writeFile(DOCUMENTS_FILE, JSON.stringify(data, null, 2));
}

// Add a new document
export async function addDocument(doc: Document): Promise<void> {
  const docs = await loadDocuments();
  docs.push(doc);
  await saveDocuments(docs);
}

// Delete a document
export async function deleteDocument(documentId: string): Promise<void> {
  const docs = await loadDocuments();
  const filtered = docs.filter(d => d.id !== documentId);
  await saveDocuments(filtered);
}

// Get document by ID
export async function getDocument(documentId: string): Promise<Document | null> {
  const docs = await loadDocuments();
  return docs.find(d => d.id === documentId) || null;
}

// Get all chunks from all documents
export async function getAllChunks(): Promise<Chunk[]> {
  const docs = await loadDocuments();
  return docs.flatMap(doc => doc.chunks);
}

// Get chunks by document ID
export async function getChunksByDocument(documentId: string): Promise<Chunk[]> {
  const doc = await getDocument(documentId);
  return doc?.chunks || [];
}

// Geocoding cache
export async function loadGeocache(): Promise<Map<string, { lat: number; lon: number }>> {
  await ensureDataDir();
  try {
    const content = await readFile(GEOCODE_CACHE_FILE, 'utf-8');
    const data = JSON.parse(content);
    return new Map(Object.entries(data));
  } catch {
    return new Map();
  }
}

export async function saveGeocache(cache: Map<string, { lat: number; lon: number }>): Promise<void> {
  await ensureDataDir();
  const obj: Record<string, { lat: number; lon: number }> = {};
  for (const [key, value] of cache) {
    obj[key] = value;
  }
  await writeFile(GEOCODE_CACHE_FILE, JSON.stringify(obj, null, 2));
}

export async function getGeocachedLocation(query: string): Promise<{ lat: number; lon: number } | null> {
  const cache = await loadGeocache();
  return cache.get(query.toLowerCase()) || null;
}

export async function setGeocachedLocation(query: string, lat: number, lon: number): Promise<void> {
  const cache = await loadGeocache();
  cache.set(query.toLowerCase(), { lat, lon });
  await saveGeocache(cache);
}
