import { Chunk, LocationInfo } from "../../types";;

// Approximate tokens to characters (roughly 4 chars per token for English)
const TOKENS_TO_CHARS = 4;
const TARGET_TOKENS = 500;
const TARGET_CHARS = TARGET_TOKENS * TOKENS_TO_CHARS;
const OVERLAP_CHARS = Math.floor(TARGET_CHARS * 0.1); // 10% overlap

export interface ChunkOptions {
  targetTokens?: number;
  overlapPercent?: number;
}

export function chunkText(
  text: string,
  documentId: string,
  chunkIndex: number,
  pageStart: number,
  options: ChunkOptions = {}
): Chunk[] {
  const targetChars = (options.targetTokens || TARGET_TOKENS) * TOKENS_TO_CHARS;
  const overlap = Math.floor(targetChars * (options.overlapPercent || 0.1));

  const chunks: Chunk[] = [];
  let start = 0;
  let chunkIdx = chunkIndex;

  while (start < text.length) {
    let end = Math.min(start + targetChars, text.length);

    // Try to find a good break point (paragraph or sentence)
    if (end < text.length) {
      // Look for paragraph break (double newline)
      const paraBreak = text.lastIndexOf('\n\n', end);
      if (paraBreak > start + targetChars / 2) {
        end = paraBreak + 2;
      } else {
        // Look for sentence break (period followed by space)
        const sentenceBreak = text.lastIndexOf('. ', end);
        if (sentenceBreak > start + targetChars / 2) {
          end = sentenceBreak + 2;
        } else {
          // Look for space
          const spaceBreak = text.lastIndexOf(' ', end);
          if (spaceBreak > start + targetChars / 2) {
            end = spaceBreak + 1;
          }
        }
      }
    }

    const chunkText = text.slice(start, end).trim();

    if (chunkText.length > 0) {
      // Extract potential locations using simple patterns
      const locations = extractLocations(chunkText);

      chunks.push({
        id: `${documentId}-chunk-${chunkIdx}`,
        documentId,
        chunkIndex: chunkIdx,
        text: chunkText,
        pageStart,
        pageEnd: pageStart, // For now, single page per chunk
        embedding: [], // Will be filled later
        locations,
      });
      chunkIdx++;
    }

    // If we've reached the end, break to avoid infinite loop
    if (end >= text.length) break;

    // Move start with overlap
    start = end - overlap;
  }

  return chunks;
}

// Cache common words to avoid recreating on each call
const COMMON_WORDS = new Set(['The', 'And', 'Or', 'But', 'In', 'On', 'At', 'By', 'For', 'From', 'To', 'With', 'This', 'That', 'These', 'Those', 'Such', 'Each', 'All', 'Both', 'Many', 'Some', 'Any', 'No', 'Every', 'Either', 'Neither', 'None', 'Some', 'Most', 'More', 'Less', 'Least', 'Very', 'Too', 'So', 'Also', 'Just', 'Now', 'Then', 'Here', 'There', 'When', 'Where', 'Why', 'How', 'What', 'Which', 'Who', 'Whom', 'Whose', 'Whether', 'While', 'After', 'Before', 'Since', 'Until', 'Because', 'Although', 'Though', 'Even', 'Only', 'Own', 'Same', 'Other', 'Another', 'First', 'Last', 'Long', 'Great', 'Little', 'Good', 'Bad', 'High', 'Low', 'Old', 'New', 'Small', 'Large', 'Big', 'Few', 'Much', 'Many', 'Several']);

// Simple location extraction using regex patterns
export function extractLocations(text: string): LocationInfo[] {
  const locations: LocationInfo[] = [];

  // Pattern 1: Decimal coordinates (e.g., "52.123, -0.456" or "52.123°N, 0.456°W")
  const coordPattern = /(\d{1,3}\.\d+)[°\s]*([NS])?[,\s]+(\d{1,3}\.\d+)[°\s]*([EW]?)/gi;
  let match;
  while ((match = coordPattern.exec(text)) !== null) {
    const lat = parseFloat(match[1]) * (match[2]?.toUpperCase() === 'S' ? -1 : 1);
    const lon = parseFloat(match[3]) * (match[4]?.toUpperCase() === 'W' ? -1 : 1);
    if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      locations.push({
        name: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
        lat,
        lon,
        source: 'extracted',
      });
    }
  }

  // Pattern 2: UK grid references (e.g., "SK 123 456" or "SK123456")
  const gridPattern = /([A-Z]{2})\s?(\d{3})\s?(\d{3})/g;
  while ((match = gridPattern.exec(text)) !== null) {
    locations.push({
      name: `${match[1]} ${match[2]} ${match[3]}`,
      source: 'extracted',
    });
  }

  // Pattern 3: Place names (simple: capitalized words, but avoid common words)
  // This is a simplified version - in production would use gazetteer
  const seen = new Set<string>();
  const wordPattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b/g;
  while ((match = wordPattern.exec(text)) !== null) {
    const place = match[1];
    if (!COMMON_WORDS.has(place) && place.length > 2 && !seen.has(place)) {
      seen.add(place);
      locations.push({
        name: place,
        source: 'extracted',
      });
    }
  }

  return locations;
}
