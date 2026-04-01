// Document and chunk types
export interface Document {
  id: string;
  filename: string;
  uploadDate: string;
  fileType: 'pdf' | 'txt';
  totalPages: number;
  chunks: Chunk[];
}

// Simplified document for list views (without full chunks)
export interface DocumentSummary {
  id: string;
  filename: string;
  uploadDate: string;
  fileType: 'pdf' | 'txt';
  totalPages: number;
  chunkCount: number;
}

export interface Chunk {
  id: string;
  documentId: string;
  chunkIndex: number;
  text: string;
  pageStart: number;
  pageEnd: number;
  embedding: number[]; // 3072-dimensional vector
  locations: LocationInfo[];
}

export interface LocationInfo {
  name: string;
  lat?: number;
  lon?: number;
  source: 'extracted' | 'geocoded';
  radiusKm?: number; // For "within X km" queries
}

// Query types
export interface QueryRequest {
  question: string;
}

export interface QueryResponse {
  answer: string;
  confidence: 'high' | 'medium' | 'low';
  citations: Citation[];
  locations: LocationInfo[];
  hasConflict: boolean;
  conflictMessage?: string;
}

export interface Citation {
  documentId: string;
  documentName: string;
  page: number;
  text: string;
}

// Upload types
export interface UploadProgress {
  stage: 'extracting' | 'chunking' | 'embedding' | 'complete' | 'error';
  progress: number; // 0-100
  message: string;
}

// Storage types
export interface StorageData {
  documents: Document[];
  geocache: Map<string, { lat: number; lon: number }>;
}

// Settings
export interface UserSettings {
  openRouterApiKey: string;
}
