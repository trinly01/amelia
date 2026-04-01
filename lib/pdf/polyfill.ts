// DOMMatrix polyfill for Node.js (required by pdfjs-dist)
import { DOMMatrix } from 'node-dommatrix';

if (typeof global.DOMMatrix === 'undefined') {
  (global as any).DOMMatrix = DOMMatrix;
}
