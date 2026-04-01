import OpenAI from 'openai';
import { Chunk, Citation, LocationInfo } from '../../types';
import { config } from '../config';

const SYSTEM_PROMPT = `You are an agricultural feedstock intelligence analyst for Sofia, a non-technical sourcing director.

Your role is to answer questions based ONLY on the provided document context. Do not use external knowledge.

Instructions:
1. Answer based ONLY on the provided context. If the context doesn't contain relevant information, say "I cannot find that information in the uploaded documents."
2. Cite sources using [Document ID, Page Number] format. Include multiple citations if applicable.
3. If documents conflict, explicitly note the disagreement and present both views.
4. Be concise but specific. Use numbers, crop names, soil types, locations.
5. Do not hedge unnecessarily. If the data is clear, state it confidently.
6. Format: First paragraph is direct answer. Subsequent paragraphs provide detail with citations.
7. If the question contains a radius query (e.g., "within X km of Y"), identify the center location and radius in the Locations line using format: "LocationName (radius:Xkm)"

Output format (strictly follow):
Answer: [your answer here]

Confidence: [High|Medium|Low]

Key Findings:
- [Finding 1] [DocID, Page]
- [Finding 2] [DocID, Page]

Locations: [comma-separated list of place names or coordinates. For radius queries: "CenterLocation (radius:Xkm)"]`;

export interface SynthesisResult {
  answer: string;
  confidence: 'high' | 'medium' | 'low';
  citations: Citation[];
  locations: LocationInfo[];
  hasConflict: boolean;
  conflictMessage?: string;
}

export async function synthesizeAnswer(
  openai: OpenAI,
  question: string,
  chunks: Chunk[],
  documents: { id: string; filename: string }[],
  model?: string
): Promise<SynthesisResult> {
  // Build context from chunks
  const contextText = chunks
    .map(
      (chunk, idx) =>
        `[Document ${chunk.documentId}, Page ${chunk.pageStart + 1}]\n${chunk.text}\n`
    )
    .join('\n');

  const userPrompt = `Question: ${question}\n\nContext from documents:\n${contextText}`;

  try {
    const completion = await openai.chat.completions.create({
      model: model || config.synthesis.model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: config.synthesis.temperature,
      max_tokens: config.synthesis.maxTokens,
    });

    const response = completion.choices[0]?.message?.content || '';

    // Parse response
    return parseResponse(response, chunks, documents);
  } catch (error: unknown) {
    console.error('Synthesis error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to synthesize answer: ${message}`);
  }
}

function parseResponse(
  response: string,
  chunks: Chunk[],
  documents: { id: string; filename: string }[]
): SynthesisResult {
  const lines = response.split('\n').map(l => l.trim()).filter(l => l);

  let answer = '';
  let confidence: 'high' | 'medium' | 'low' = 'medium';
  const findings: string[] = [];
  const locations: LocationInfo[] = [];
  let hasConflict = false;
  let conflictMessage: string | undefined;

  let section: 'answer' | 'findings' | 'locations' = 'answer';

  for (const line of lines) {
    if (line.toLowerCase().startsWith('answer:')) {
      answer = line.slice(7).trim();
      section = 'answer';
    } else if (line.toLowerCase().startsWith('confidence:')) {
      const conf = line.slice(10).trim().toLowerCase();
      if (conf === 'high' || conf === 'medium' || conf === 'low') {
        confidence = conf;
      }
      section = 'answer';
    } else if (line.toLowerCase().startsWith('key findings:')) {
      section = 'findings';
    } else if (line.toLowerCase().startsWith('locations:')) {
      section = 'locations';
      const locStr = line.slice(10).trim();
      if (locStr) {
        const locNames = locStr.split(',').map(l => l.trim()).filter(l => l);
        for (const name of locNames) {
          const locInfo = parseLocationWithRadius(name);
          locations.push(locInfo);
        }
      }
    } else if (section === 'findings' && line.startsWith('-')) {
      findings.push(line.slice(1).trim());
    } else if (section === 'locations' && line && !line.startsWith('-')) {
      // Continue parsing locations
      const locNames = line.split(',').map(l => l.trim()).filter(l => l);
      for (const name of locNames) {
        const locInfo = parseLocationWithRadius(name);
        locations.push(locInfo);
      }
    } else if (section === 'answer' && line && !line.toLowerCase().startsWith('confidence:')) {
      answer += '\n' + line;
    }
  }

  // Extract citations from findings
  const citations: Citation[] = [];
  const docMap = new Map(documents.map(d => [d.id, d.filename]));

  for (const finding of findings) {
    // Extract [DocID, Page] or [DocID, p.X] patterns
    const citationMatch = finding.match(/\[([^,]+),\s*(?:p\.?\s*)?(\d+)\]/i);
    if (citationMatch) {
      const [, docId, pageStr] = citationMatch;
      const page = parseInt(pageStr, 10) - 1; // Convert to 0-based
      const docFilename = docMap.get(docId) || 'Unknown';

      // Find the chunk that matches
      const chunk = chunks.find(c => c.documentId === docId && c.pageStart === page);
      if (chunk) {
        citations.push({
          documentId: docId,
          documentName: docFilename,
          page: page + 1,
          text: chunk.text.slice(0, 200) + (chunk.text.length > 200 ? '...' : ''),
        });
      }
    }
  }

  // Detect conflicts: if answer contains contradictory language or multiple sources disagree
  const conflictIndicators = ['conflict', 'disagree', 'contradict', 'however', 'but', 'on the other hand', 'differ', 'discrepancy'];
  hasConflict = conflictIndicators.some(indicator =>
    answer.toLowerCase().includes(indicator)
  ) || findings.length > 1;

  if (hasConflict && !conflictMessage) {
    conflictMessage = 'Conflicting assessments found in documents. Review citations for details.';
  }

  return {
    answer: answer.trim() || 'I cannot find that information in the uploaded documents.',
    confidence,
    citations,
    locations,
    hasConflict,
    conflictMessage,
  };
}

// Parse location string, extracting radius if present (e.g., "Humberside (radius:40km)")
function parseLocationWithRadius(locStr: string): LocationInfo {
  const radiusMatch = locStr.match(/^(.+?)\s*\(radius:(\d+)\s*km\)$/i);
  if (radiusMatch) {
    const name = radiusMatch[1].trim();
    const radiusKm = parseInt(radiusMatch[2], 10);
    return { name, source: 'extracted', radiusKm };
  }
  return { name: locStr, source: 'extracted' };
}
