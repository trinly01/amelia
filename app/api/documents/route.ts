import { NextRequest, NextResponse } from 'next/server';
import { loadDocuments, deleteDocument } from '../../../lib/storage/documents';
import { DocumentSummary } from '../../../types';

// AI transparency: Simple file-based storage, no AI used here.

export async function GET() {
  try {
    const documents = await loadDocuments();

    // Return simplified document list (without chunks to reduce payload)
    const simplified: DocumentSummary[] = documents.map(doc => ({
      id: doc.id,
      filename: doc.filename,
      uploadDate: doc.uploadDate,
      fileType: doc.fileType,
      totalPages: doc.totalPages,
      chunkCount: doc.chunks.length,
    }));

    return NextResponse.json({ documents: simplified });
  } catch (error: unknown) {
    console.error('List documents error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: `Failed to list documents: ${message}` },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Document ID is required' },
        { status: 400 }
      );
    }

    await deleteDocument(id);

    return NextResponse.json({ success: true, message: 'Document deleted' });
  } catch (error: unknown) {
    console.error('Delete document error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: `Failed to delete document: ${message}` },
      { status: 500 }
    );
  }
}
