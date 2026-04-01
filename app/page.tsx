'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { DocumentSummary, QueryResponse, LocationInfo } from '../types';

// Dynamic import for Leaflet to avoid SSR issues
const MapView = dynamic(() => import('../components/MapView'), { ssr: false });

export default function Home() {
  const [apiKey, setApiKey] = useState<string>('');
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<QueryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [mapLocations, setMapLocations] = useState<LocationInfo[]>([]);

  // Load API key from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('openrouter_api_key');
    if (stored) setApiKey(stored);
  }, []);

  // Load documents on mount
  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const res = await fetch('/api/documents');
      const data = await res.json();
      if (data.documents) {
        setDocuments(data.documents);
      }
    } catch (error) {
      console.error('Failed to load documents:', error);
    }
  };

  const handleUpload = async (files: File[]) => {
    if (!apiKey) {
      alert('Please set your OpenRouter API key in settings.');
      setShowSettings(true);
      return;
    }

    setUploading(true);
    const formData = new FormData();
    files.forEach(f => formData.append('files', f));
    formData.append('apiKey', apiKey);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error('Upload failed');
      }

      await loadDocuments();
      alert('Documents uploaded successfully!');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      alert(`Upload failed: ${message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this document?')) return;

    try {
      const res = await fetch(`/api/documents?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      await loadDocuments();
    } catch (error) {
      console.error('Delete failed:', error);
      alert('Failed to delete document');
    }
  };

  const handleQuery = async () => {
    if (!question.trim()) return;
    if (!apiKey) {
      alert('Please set your OpenRouter API key in settings.');
      setShowSettings(true);
      return;
    }

    setLoading(true);
    setAnswer(null);
    setMapLocations([]);

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, apiKey }),
      });

      if (!res.ok) {
        throw new Error('Query failed');
      }

      const data: QueryResponse = await res.json();
      setAnswer(data);
      setMapLocations(data.locations);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      alert(`Query failed: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleQuery();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Amelia Document Intelligence</h1>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 text-gray-800 hover:text-gray-900"
              title="Settings"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-gray-900">Settings</h2>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              OpenRouter API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={e => {
                const val = e.target.value;
                setApiKey(val);
                localStorage.setItem('openrouter_api_key', val);
              }}
              className="w-full border border-gray-400 rounded px-3 py-2 mb-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="sk-or-..."
            />
            <button
              onClick={() => setShowSettings(false)}
              className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Upload Section */}
        <div className="mb-8">
          <div
            className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors cursor-pointer"
            onDragOver={e => e.preventDefault()}
            onDrop={async e => {
              e.preventDefault();
              const files = Array.from(e.dataTransfer.files);
              await handleUpload(files);
            }}
            onClick={() => {
              const input = document.createElement('input');
              input.type = 'file';
              input.multiple = true;
              input.accept = '.pdf,.txt';
              input.onchange = async (e: Event) => {
                const target = e.target as HTMLInputElement;
                if (target.files) {
                  await handleUpload(Array.from(target.files));
                }
              };
              input.click();
            }}
          >
            {uploading ? (
              <div>
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-800">Processing documents...</p>
              </div>
            ) : (
              <>
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="mt-2 text-sm text-gray-800">
                  Drop PDF or text files here, or click to select
                </p>
              </>
            )}
          </div>

          {/* Document List */}
          {documents.length > 0 && (
            <div className="mt-4">
              <h3 className="font-semibold mb-2 text-gray-900">Uploaded Documents</h3>
              <ul className="space-y-2">
                {documents.map(doc => (
                  <li key={doc.id} className="flex items-center justify-between bg-white p-3 rounded border">
                    <div>
                      <span className="font-medium text-gray-400">{doc.filename}</span>
                      <span className="text-gray-500 text-sm ml-2">
                        {doc.chunkCount || 0} chunks, {doc.totalPages} pages
                      </span>
                    </div>
                    <button
                      onClick={() => handleDelete(doc.id)}
                      className="text-red-700 hover:text-red-900"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Query Section */}
        <div className="mb-8">
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask about your sites... (e.g., Which sites have sandy loam soils within 40km of Humberside?)"
              className="flex-1 border border-gray-400 rounded-lg px-4 py-3 text-lg text-gray-900 placeholder-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={loading}
            />
            <button
              onClick={handleQuery}
              disabled={loading || !question.trim()}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                'Ask'
              )}
            </button>
          </div>
        </div>

        {/* Answer and Map */}
        {answer && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Answer Panel */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Answer</h2>
              <div className="mb-4">
                <span className={`inline-block px-2 py-1 rounded text-sm font-medium ${
                  answer.confidence === 'high' ? 'bg-green-100 text-green-800' :
                  answer.confidence === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {answer.confidence.toUpperCase()} CONFIDENCE
                </span>
              </div>
              <p className="text-gray-800 whitespace-pre-wrap mb-6">{answer.answer}</p>

              {answer.hasConflict && answer.conflictMessage && (
                <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                  <p className="text-yellow-800">{answer.conflictMessage}</p>
                </div>
              )}

              {answer.citations.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Sources</h3>
                  <div className="space-y-3">
                    {answer.citations.map((citation, idx) => (
                      <div key={idx} className="border rounded p-3 bg-gray-50">
                        <div className="font-medium text-sm text-gray-900">
                          {citation.documentName} - Page {citation.page}
                        </div>
                        <p className="text-sm text-gray-800 mt-1">
                          &quot;{citation.text}&quot;
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Map Panel */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Locations</h2>
              {mapLocations.length > 0 ? (
                <div style={{ height: '500px' }}>
                  <MapView locations={mapLocations} />
                </div>
              ) : (
                <p className="text-gray-800">
                  No specific locations identified in the answer.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Empty State */}
        {!answer && !loading && documents.length === 0 && (
          <div className="text-center py-16">
            <h2 className="text-2xl font-semibold mb-4 text-gray-900">Welcome to Amelia Document Intelligence</h2>
            <p className="text-gray-800 mb-8 max-w-2xl mx-auto">
              Upload your site assessment documents, agronomic surveys, and soil reports.
              Then ask natural language questions to get synthesized answers with citations and map visualizations.
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 max-w-2xl mx-auto text-left">
              <h3 className="font-semibold mb-2 text-gray-900">Example queries:</h3>
              <ul className="space-y-2 text-sm text-gray-800">
                <li>• &quot;Which sites have sandy loam soils?&quot;</li>
                <li>• &quot;What are the drainage concerns in the Lincolnshire fens?&quot;</li>
                <li>• &quot;Show me sites within 40km of Humberside refinery&quot;</li>
                <li>• &quot;What did the 2022 soil report say about North Yorkshire?&quot;</li>
              </ul>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto py-6 text-center text-gray-600 text-sm">
        <p>Amelia Document Intelligence - Built for SAF Feedstock Sourcing</p>
      </footer>
    </div>
  );
}
