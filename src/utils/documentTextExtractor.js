/**
 * Universal Resume Document Text & Entity Extractor
 * Accurately extracts human-readable text from:
 * - PDF files (.pdf): Decodes FlateDecode compressed streams, ToUnicode CMaps,
 *   BT/ET text blocks, Tj/TJ operators, hex strings, octal escapes, and UTF-16BE strings
 *   while stripping all PDF internal syntax (%PDF, obj, endobj, XMP metadata, font descriptors).
 * - Word documents (.docx): Parses ZIP local file headers, decompresses word/document.xml,
 *   preserves paragraph/table/line breaks, and decodes XML entities.
 * - Plain text / Markdown / RTF (.txt, .md, .rtf).
 */

const PDF_SYNTAX_NOISE_REGEX =
  /^(?:%PDF-\d\.\d|%\S+|\d+\s+\d+\s+obj|endobj|stream|endstream|xref|trailer|startxref|<<.*>>|\/Type\s*\/\w+|\/Subtype\s*\/\w+|\/BaseFont\s*\/\S+|\/Filter\s*\/\w+|\/Length\s+\d+|\/Resources\b.*|\/MediaBox\b.*|\/Parent\b.*|\/Contents\b.*|\/Font\b.*|\/ProcSet\b.*)$/i;

/**
 * Decodes PDF literal string escapes: \n, \r, \t, \(, \), \\, and octal \ddd
 */
export function decodePdfLiteralString(raw = '') {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    i += 1;
    if (i >= raw.length) break;
    const next = raw[i];
    if (next === 'n') out += '\n';
    else if (next === 'r') out += '\r';
    else if (next === 't') out += '\t';
    else if (next === 'b') out += '\b';
    else if (next === 'f') out += '\f';
    else if (next === '(' || next === ')' || next === '\\') out += next;
    else if (next >= '0' && next <= '7') {
      let octal = next;
      if (i + 1 < raw.length && raw[i + 1] >= '0' && raw[i + 1] <= '7') {
        octal += raw[++i];
        if (i + 1 < raw.length && raw[i + 1] >= '0' && raw[i + 1] <= '7') {
          octal += raw[++i];
        }
      }
      const code = parseInt(octal, 8);
      if (code >= 32 && code <= 126) {
        out += String.fromCharCode(code);
      } else if (code === 10 || code === 13) {
        out += '\n';
      } else {
        out += ' ';
      }
    } else if (next === '\r' || next === '\n') {
      // line continuation
    } else {
      out += next;
    }
  }
  return out;
}

/**
 * Parses /ToUnicode CMap tables (beginbfchar / beginbfrange) inside decompressed PDF streams
 * so custom-encoded glyph IDs (common in Canva, LaTeX, Google Docs, and Word PDFs) map back to Unicode characters.
 */
export function parsePdfToUnicodeCMap(streamText = '') {
  const glyphMap = new Map();
  if (!streamText.includes('beginbfchar') && !streamText.includes('beginbfrange')) {
    return glyphMap;
  }

  // 1. Parse beginbfchar ... endbfchar
  const bfCharBlocks = [...streamText.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)];
  for (const block of bfCharBlocks) {
    const body = block[1];
    const pairs = [...body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)];
    for (const pair of pairs) {
      const srcCode = parseInt(pair[1], 16);
      const dstHex = pair[2];
      const str = hexToUnicodeString(dstHex);
      if (Number.isFinite(srcCode) && str) {
        glyphMap.set(srcCode, str);
      }
    }
  }

  // 2. Parse beginbfrange ... endbfrange
  const bfRangeBlocks = [...streamText.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)];
  for (const block of bfRangeBlocks) {
    const body = block[1];
    const ranges = [
      ...body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)
    ];
    for (const r of ranges) {
      const startCode = parseInt(r[1], 16);
      const endCode = parseInt(r[2], 16);
      let targetCode = parseInt(r[3], 16);
      if (
        Number.isFinite(startCode) &&
        Number.isFinite(endCode) &&
        Number.isFinite(targetCode) &&
        endCode >= startCode &&
        endCode - startCode <= 512
      ) {
        for (let c = startCode; c <= endCode; c++) {
          glyphMap.set(c, String.fromCodePoint(targetCode));
          targetCode += 1;
        }
      }
    }
  }

  return glyphMap;
}

function hexToUnicodeString(hexStr = '') {
  const clean = hexStr.replace(/\s+/g, '');
  if (!clean) return '';

  // Check UTF-16BE BOM
  if (clean.toUpperCase().startsWith('FEFF')) {
    let out = '';
    for (let i = 4; i + 3 < clean.length; i += 4) {
      const code = parseInt(clean.slice(i, i + 4), 16);
      if (code > 0) out += String.fromCharCode(code);
    }
    return out;
  }

  if (clean.length % 4 === 0) {
    // Could be 2-byte UTF-16BE code units
    let allValid16 = true;
    let out16 = '';
    for (let i = 0; i < clean.length; i += 4) {
      const code = parseInt(clean.slice(i, i + 4), 16);
      if (code >= 32 && code <= 0xfffd) {
        out16 += String.fromCharCode(code);
      } else {
        allValid16 = false;
        break;
      }
    }
    if (allValid16 && out16) return out16;
  }

  let out8 = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 && code <= 255) {
      out8 += String.fromCharCode(code);
    } else if (code === 10 || code === 13) {
      out8 += '\n';
    }
  }
  return out8;
}

function decodeHexTokenWithCMap(hexStr = '', glyphMap = new Map()) {
  const clean = hexStr.replace(/\s+/g, '');
  if (!clean) return '';

  if (glyphMap && glyphMap.size > 0) {
    // Try 4-hex-digit (2-byte) lookup first if even multiple of 4, else 2-hex-digit (1-byte)
    if (clean.length % 4 === 0) {
      let mapped4 = '';
      let hits4 = 0;
      for (let i = 0; i < clean.length; i += 4) {
        const code = parseInt(clean.slice(i, i + 4), 16);
        if (glyphMap.has(code)) {
          mapped4 += glyphMap.get(code);
          hits4 += 1;
        } else if (code >= 32 && code <= 126) {
          mapped4 += String.fromCharCode(code);
        }
      }
      if (hits4 > 0) return mapped4;
    }

    let mapped2 = '';
    let hits2 = 0;
    for (let i = 0; i + 1 < clean.length; i += 2) {
      const code = parseInt(clean.slice(i, i + 2), 16);
      if (glyphMap.has(code)) {
        mapped2 += glyphMap.get(code);
        hits2 += 1;
      } else if (code >= 32 && code <= 126) {
        mapped2 += String.fromCharCode(code);
      }
    }
    if (hits2 > 0) return mapped2;
  }

  return hexToUnicodeString(clean);
}

/**
 * Extracts text fragments from a decoded PDF content stream (BT ... ET blocks, Tj, TJ, ', ").
 */
export function extractTextFromPdfContentStream(streamContent = '', glyphMap = new Map()) {
  if (!streamContent) return '';
  const lines = [];

  // Match BT ... ET text blocks; if none found, scan whole stream for Tj / TJ
  const btBlocks = [...streamContent.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)].map((m) => m[1]);
  const blocksToScan = btBlocks.length > 0 ? btBlocks : [streamContent];

  for (const block of blocksToScan) {
    let currentLine = '';

    // Per PDF spec 7.3.4.2, literal strings (...) may contain balanced nested parentheses without backslashes, e.g., (B.Tech (2020 - 2024)) Tj
    const tokenRegex =
      /(\[(?:[^[\]\\]|\\.|\\\r?\n)*\]\s*TJ)|(\((?:[^()\\]|\\.|\\\r?\n|\((?:[^()\\]|\\.|\\\r?\n)*\))*\)\s*(?:Tj|'|"))|(<[0-9A-Fa-f\s]+>\s*Tj)|(-?\d+(?:\.\d+)?\s+(-?\d+(?:\.\d+)?)\s+T[dD])|(\bT\*)/g;

    let match;
    while ((match = tokenRegex.exec(block)) !== null) {
      if (match[1]) {
        // [...] TJ array
        const arrayBody = match[1].replace(/\]\s*TJ$/, '').slice(1);
        const subRegex =
          /\(((?:[^()\\]|\\.|\\\r?\n|\((?:[^()\\]|\\.|\\\r?\n)*\))*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g;
        let sub;
        while ((sub = subRegex.exec(arrayBody)) !== null) {
          if (sub[1] !== undefined) {
            const decoded = decodeLiteralWithCMap(sub[1], glyphMap);
            currentLine += decoded;
          } else if (sub[2] !== undefined) {
            currentLine += decodeHexTokenWithCMap(sub[2], glyphMap);
          } else if (sub[3] !== undefined) {
            const kerning = parseFloat(sub[3]);
            // Large negative number in TJ array represents a word space
            if (kerning < -120 && !currentLine.endsWith(' ')) {
              currentLine += ' ';
            }
          }
        }
      } else if (match[2]) {
        // (...) Tj
        const inner = match[2].replace(/\)\s*(?:Tj|'|")$/, '').slice(1);
        currentLine += decodeLiteralWithCMap(inner, glyphMap);
        if (match[2].trim().endsWith("'") || match[2].trim().endsWith('"')) {
          lines.push(currentLine.trim());
          currentLine = '';
        }
      } else if (match[3]) {
        // <...> Tj
        const hexInner = match[3].replace(/>\s*Tj$/, '').slice(1);
        currentLine += decodeHexTokenWithCMap(hexInner, glyphMap);
      } else if (match[4]) {
        // x y Td or TD — if vertical y offset is non-zero, start a new line
        const dy = parseFloat(match[5]);
        if (Math.abs(dy) > 1.5) {
          if (currentLine.trim()) {
            lines.push(currentLine.trim());
            currentLine = '';
          }
        } else if (currentLine && !currentLine.endsWith(' ')) {
          currentLine += ' ';
        }
      } else if (match[6]) {
        // T* new line
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = '';
        }
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
  }

  return lines
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function decodeLiteralWithCMap(rawLiteral = '', glyphMap = new Map()) {
  const unescaped = decodePdfLiteralString(rawLiteral);
  if (!glyphMap || glyphMap.size === 0) return unescaped;
  let out = '';
  for (let i = 0; i < unescaped.length; i++) {
    const code = unescaped.charCodeAt(i);
    if (glyphMap.has(code)) {
      out += glyphMap.get(code);
    } else {
      out += unescaped[i];
    }
  }
  return out;
}

/**
 * Cleans and normalizes raw extracted text, removing any leftover PDF/XML structural artifacts.
 */
export function cleanExtractedResumeText(rawText = '') {
  if (!rawText) return '';
  const normalized = String(rawText)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '');

  const lines = normalized.split('\n');
  const cleanedLines = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ').trim();
    if (!line) continue;
    if (PDF_SYNTAX_NOISE_REGEX.test(line)) continue;
    // Skip lines that are pure PDF dictionaries or XMP tags
    if (/^(\/[A-Za-z0-9_]+\s+){2,}/.test(line)) continue;
    if (/^<\/?(?:x:xmpmeta|rdf:RDF|rdf:Description|dc:|xmp:|pdf:)/i.test(line)) continue;
    // Skip lines with low printable letter/digit ratio if long binary garbage
    const alphaNumCount = (line.match(/[A-Za-z0-9]/g) || []).length;
    if (line.length > 25 && alphaNumCount / line.length < 0.35) continue;

    cleanedLines.push(line.replace(/\s{2,}/g, ' '));
  }

  return cleanedLines.join('\n').trim();
}

/**
 * Extracts text from a DOCX (ZIP archive containing word/document.xml) using a provided inflate function.
 */
export function extractTextFromDocxUint8Array(bytes, inflateRawSyncFn = null) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 30) return '';
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  const xmlParts = [];

  while (offset + 30 <= bytes.length) {
    const signature = view.getUint32(offset, true);
    if (signature !== 0x04034b50) {
      offset += 1;
      continue;
    }

    const compressionMethod = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const fileNameLength = view.getUint16(offset + 26, true);
    const extraFieldLength = view.getUint16(offset + 28, true);

    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLength;
    if (nameEnd > bytes.length) break;

    const entryName = new TextDecoder('utf-8').decode(bytes.subarray(nameStart, nameEnd));
    const dataStart = nameEnd + extraFieldLength;
    const dataEnd = dataStart + compressedSize;

    if (
      /^word\/(document|header\d*|footer\d*)\.xml$/i.test(entryName) &&
      dataStart < bytes.length
    ) {
      const sliceEnd = Math.min(bytes.length, dataEnd > dataStart ? dataEnd : bytes.length);
      const compressedSlice = bytes.subarray(dataStart, sliceEnd);
      try {
        let xmlStr = '';
        if (compressionMethod === 0) {
          xmlStr = new TextDecoder('utf-8').decode(compressedSlice);
        } else if (compressionMethod === 8 && typeof inflateRawSyncFn === 'function') {
          const decompressed = inflateRawSyncFn(compressedSlice);
          xmlStr = new TextDecoder('utf-8').decode(decompressed);
        }
        if (xmlStr) {
          xmlParts.push(parseDocxXmlToText(xmlStr));
        }
      } catch {
        // continue scanning other XML parts
      }
    }

    offset = dataEnd > offset + 30 ? dataEnd : offset + 30;
  }

  return xmlParts.filter(Boolean).join('\n').trim();
}

export function parseDocxXmlToText(xmlStr = '') {
  if (!xmlStr) return '';
  return xmlStr
    .replace(/<\/w:tc>\s*<w:tc\b[^>]*>/gi, ' | ')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<w:br[^>]*\/?>/gi, '\n')
    .replace(/<\/w:tr>/gi, '\n')
    .replace(/<w:tab[^>]*\/?>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Converts a Uint8Array into a 1-to-1 binary string where each charCodeAt(i) === bytes[i] (0..255).
 * Note: TextDecoder('latin1') uses windows-1252 in WHATWG, which remaps 0x80..0x9F and corrupts zlib streams!
 */
export function bytesToBinaryString(bytes) {
  if (!(bytes instanceof Uint8Array)) return '';
  let out = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    out += String.fromCharCode.apply(null, chunk);
  }
  return out;
}

/**
 * Extracts readable text from a PDF Uint8Array using an optional inflateSync function (Node zlib).
 */
export function extractTextFromPdfUint8Array(bytes, inflateFn = null) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 16) return '';
  const rawPdfStr = bytesToBinaryString(bytes);

  const decompressedStreams = [];
  const globalGlyphMap = new Map();

  // Locate all stream ... endstream blocks using exact byte offsets
  const streamRegex = /stream(\r?\n)([\s\S]*?)(\r?\n)?endstream/g;
  let match;
  while ((match = streamRegex.exec(rawPdfStr)) !== null) {
    const leadingNewlineLen = match[1].length;
    const bodyStartOffset = match.index + 6 + leadingNewlineLen;
    const bodyEndOffset = bodyStartOffset + match[2].length;

    const headerContext = rawPdfStr.slice(Math.max(0, match.index - 350), match.index);
    const isImage = /\/Subtype\s*\/Image/i.test(headerContext);
    if (isImage) continue;

    const isFlate = /\/FlateDecode|\/Fl\b/i.test(headerContext);
    let decodedStreamText = '';

    if (isFlate && typeof inflateFn === 'function') {
      const streamBytes = bytes.subarray(bodyStartOffset, bodyEndOffset);
      try {
        const inflated = inflateFn(streamBytes);
        const inflatedUint8 =
          inflated instanceof Uint8Array ? inflated : new Uint8Array(inflated);
        decodedStreamText = bytesToBinaryString(inflatedUint8);
      } catch {
        decodedStreamText = '';
      }
    } else if (!isFlate) {
      decodedStreamText = match[2];
    }

    if (decodedStreamText) {
      if (
        decodedStreamText.includes('beginbfchar') ||
        decodedStreamText.includes('beginbfrange')
      ) {
        const cmap = parsePdfToUnicodeCMap(decodedStreamText);
        cmap.forEach((val, key) => globalGlyphMap.set(key, val));
      }
      decompressedStreams.push(decodedStreamText);
    }
  }

  // Extract text from all content streams using the accumulated ToUnicode CMap
  const extractedChunks = [];
  for (const streamText of decompressedStreams) {
    if (
      streamText.includes('beginbfchar') ||
      streamText.includes('beginbfrange') ||
      streamText.includes('/CIDInit')
    ) {
      continue;
    }
    const textChunk = extractTextFromPdfContentStream(streamText, globalGlyphMap);
    if (textChunk) {
      extractedChunks.push(textChunk);
    }
  }

  // Also check uncompressed top-level BT...ET blocks if no stream matched
  if (extractedChunks.length === 0) {
    const fallbackText = extractTextFromPdfContentStream(rawPdfStr, globalGlyphMap);
    if (fallbackText) {
      extractedChunks.push(fallbackText);
    }
  }

  return cleanExtractedResumeText(extractedChunks.join('\n'));
}

/**
 * Browser-compatible async decompression wrapper using DecompressionStream('deflate' / 'deflate-raw')
 * when running client-side without Node zlib.
 */
async function browserDecompressSlice(uint8Slice, format = 'deflate') {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream(format);
    const writer = ds.writable.getWriter();
    writer.write(uint8Slice).catch(() => {});
    writer.close().catch(() => {});
    const reader = ds.readable.getReader();
    const chunks = [];
    let totalLen = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        totalLen += value.byteLength;
      }
    }
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Client-side async PDF/DOCX/TXT extractor using browser DecompressionStream + server /api/parse-document.
 */
export async function extractResumeTextFromFile(file) {
  if (!file) return '';
  const fileName = String(file.name || 'resume.pdf');
  const lowerName = fileName.toLowerCase();

  // 1. Plain Text / Markdown / CSV
  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
    try {
      const raw = await file.text();
      return cleanExtractedResumeText(raw);
    } catch {
      return '';
    }
  }

  let arrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    return '';
  }
  const bytes = new Uint8Array(arrayBuffer);

  // 2. Try Server-Side High-Fidelity Parser (/api/parse-document) first
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      let base64Data = '';
      if (typeof FileReader !== 'undefined' && file instanceof Blob) {
        base64Data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const raw = String(reader.result || '');
            const idx = raw.indexOf(',');
            resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
          };
          reader.onerror = () => reject(new Error('Could not read file'));
          reader.readAsDataURL(file);
        });
      } else {
        base64Data = btoa(bytesToBinaryString(bytes));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 28000);
      const response = await fetch('/api/parse-document', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          filename: fileName,
          mimeType: file.type || '',
          base64Data
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (response.ok) {
        const data = await response.json();
        if (data?.ok && data?.text && String(data.text).trim().length >= 15) {
          return String(data.text).trim();
        }
      }
    } catch {
      // Fallback to client-side DecompressionStream extraction below
    }
  }

  // 3. Client-Side Browser DecompressionStream Fallback for .DOCX
  if (lowerName.endsWith('.docx')) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;
    const xmlParts = [];
    while (offset + 30 <= bytes.length) {
      if (view.getUint32(offset, true) !== 0x04034b50) {
        offset += 1;
        continue;
      }
      const method = view.getUint16(offset + 8, true);
      const compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const nameStart = offset + 30;
      const nameEnd = nameStart + nameLen;
      if (nameEnd > bytes.length) break;
      const entryName = new TextDecoder('utf-8').decode(bytes.subarray(nameStart, nameEnd));
      const dataStart = nameEnd + extraLen;
      const dataEnd = Math.min(bytes.length, dataStart + compSize);
      if (/^word\/(document|header\d*|footer\d*)\.xml$/i.test(entryName)) {
        const slice = bytes.subarray(dataStart, dataEnd);
        if (method === 0) {
          xmlParts.push(parseDocxXmlToText(new TextDecoder('utf-8').decode(slice)));
        } else if (method === 8) {
          const inflated = await browserDecompressSlice(slice, 'deflate-raw');
          if (inflated) {
            xmlParts.push(parseDocxXmlToText(new TextDecoder('utf-8').decode(inflated)));
          }
        }
      }
      offset = dataEnd > offset + 30 ? dataEnd : offset + 30;
    }
    return xmlParts.filter(Boolean).join('\n').trim();
  }

  // 4. Client-Side Browser DecompressionStream Fallback for .PDF
  const rawPdfStr = bytesToBinaryString(bytes);
  const decompressedStreams = [];
  const globalGlyphMap = new Map();

  const streamRegex = /stream(\r?\n)([\s\S]*?)(\r?\n)?endstream/g;
  let match;
  while ((match = streamRegex.exec(rawPdfStr)) !== null) {
    const leadingNewlineLen = match[1].length;
    const bodyStartOffset = match.index + 6 + leadingNewlineLen;
    const bodyEndOffset = bodyStartOffset + match[2].length;

    const headerContext = rawPdfStr.slice(Math.max(0, match.index - 350), match.index);
    if (/\/Subtype\s*\/Image/i.test(headerContext)) continue;

    const isFlate = /\/FlateDecode|\/Fl\b/i.test(headerContext);
    let decodedStreamText = '';
    if (isFlate) {
      const streamBytes = bytes.subarray(bodyStartOffset, bodyEndOffset);
      const inflated =
        (await browserDecompressSlice(streamBytes, 'deflate')) ||
        (await browserDecompressSlice(streamBytes, 'deflate-raw'));
      if (inflated) {
        decodedStreamText = bytesToBinaryString(inflated);
      }
    } else {
      decodedStreamText = match[2];
    }

    if (decodedStreamText) {
      if (
        decodedStreamText.includes('beginbfchar') ||
        decodedStreamText.includes('beginbfrange')
      ) {
        const cmap = parsePdfToUnicodeCMap(decodedStreamText);
        cmap.forEach((val, key) => globalGlyphMap.set(key, val));
      }
      decompressedStreams.push(decodedStreamText);
    }
  }

  const extractedChunks = [];
  for (const s of decompressedStreams) {
    if (s.includes('beginbfchar') || s.includes('beginbfrange') || s.includes('/CIDInit')) {
      continue;
    }
    const chunk = extractTextFromPdfContentStream(s, globalGlyphMap);
    if (chunk) extractedChunks.push(chunk);
  }
  if (extractedChunks.length === 0) {
    const fallback = extractTextFromPdfContentStream(rawPdfStr, globalGlyphMap);
    if (fallback) extractedChunks.push(fallback);
  }

  return cleanExtractedResumeText(extractedChunks.join('\n'));
}
