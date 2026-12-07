import zlib from "zlib";
import mammoth from "mammoth";
import JSZip from "jszip";
import { getDocumentProxy, extractText as unpdfExtractText } from "unpdf";
import {
  extractTextFromPdfUint8Array,
  extractTextFromDocxUint8Array,
  parseDocxXmlToText,
  cleanExtractedResumeText,
} from "../utils/documentTextExtractor.js";

export const MAX_RESUME_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MIN_RESUME_UPLOAD_BYTES = 16;
export const MAX_INFLATED_STREAM_BYTES = 25 * 1024 * 1024; // 25 MB decompression cap

export type SupportedResumeFormat = "pdf" | "docx";

export type ExtractionMethod =
  | "pdfjs-pdf"
  | "mammoth-docx"
  | "native-pdf"
  | "native-docx"
  | "gemini-pdf-ocr";

export interface ResumeValidationSuccess {
  ok: true;
  buffer: Buffer;
  uint8: Uint8Array;
  format: SupportedResumeFormat;
  safeFilename: string;
  byteLength: number;
}

export interface ResumeValidationFailure {
  ok: false;
  statusCode: number;
  error: string;
}

export type ResumeValidationResult = ResumeValidationSuccess | ResumeValidationFailure;

export interface ExtractedResumePayload {
  ok: true;
  filename: string;
  format: SupportedResumeFormat;
  byteLength: number;
  text: string;
  charCount: number;
  wordCount: number;
  lineCount: number;
  sectionsDetected: string[];
  previewLines: string[];
  extractionMethod: ExtractionMethod;
  processingMs: number;
}

export interface ExtractedResumeError {
  ok: false;
  statusCode: number;
  error: string;
}

export interface TextQualityAssessment {
  readable: boolean;
  score: number;
  reason: string;
}

/**
 * Normalizes typographic ligatures, smart punctuation, zero-width markers, and bullet glyphs
 * that commonly break ATS skill matching when extracted from LaTeX, Word, Canva, or Figma PDFs.
 */
export function normalizeExtractedTypography(raw = ""): string {
  return String(raw || "")
    .replace(/\uFB00/g, "ff")
    .replace(/\uFB01/g, "fi")
    .replace(/\uFB02/g, "fl")
    .replace(/\uFB03/g, "ffi")
    .replace(/\uFB04/g, "ffl")
    .replace(/\uFB05/g, "st")
    .replace(/\uFB06/g, "st")
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2022\u25CF\u25AA\u25AB\u25CB\u25E6\u2023\u2043\u27A2\u27A4\u2756]/g, "• ")
    .replace(/[\uE000-\uF8FF]/g, " ")
    .replace(/\uFFFD/g, "");
}

/**
 * Evaluates whether extracted resume text is genuinely human-readable or corrupted/garbled
 * (e.g., missing ToUnicode CMap, custom icon encoding, or scanned image PDF with stray chars).
 */
export function assessExtractedTextQuality(text = ""): TextQualityAssessment {
  const cleaned = String(text || "").trim();
  if (cleaned.length < 40) {
    return { readable: false, score: 0, reason: "too-short" };
  }

  const nonWsChars = cleaned.replace(/\s+/g, "");
  if (nonWsChars.length < 25) {
    return { readable: false, score: 0, reason: "too-few-chars" };
  }

  const alphaNumMatches = nonWsChars.match(/[A-Za-z0-9]/g) || [];
  const alphaNumRatio = alphaNumMatches.length / nonWsChars.length;

  const replacementMatches = nonWsChars.match(/[\uFFFD\uE000-\uF8FF]/g) || [];
  const replacementRatio = replacementMatches.length / nonWsChars.length;

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const readableWords = tokens.filter((tok) => {
    const core = tok.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9+#.-]+$/g, "");
    return core.length >= 2 && /[A-Za-z]/.test(core);
  });
  const readableWordRatio = tokens.length > 0 ? readableWords.length / tokens.length : 0;

  // Detect spaced-out single-character corruption like "R e s u m e S k i l l s"
  const singleAlphaTokens = tokens.filter((t) => /^[A-Za-z]$/.test(t));
  const singleCharRatio = tokens.length > 10 ? singleAlphaTokens.length / tokens.length : 0;

  let score = 100;
  if (alphaNumRatio < 0.52) score -= 45;
  if (replacementRatio > 0.05) score -= 50;
  if (readableWordRatio < 0.45) score -= 40;
  if (singleCharRatio > 0.45) score -= 35;
  if (cleaned.length < 100) score -= 20;

  const clamped = Math.max(0, Math.min(100, score));
  const readable = clamped >= 55 && readableWords.length >= 6;
  return {
    readable,
    score: clamped,
    reason: readable ? "ok" : "low-readability",
  };
}

/**
 * Reconstructs clean, reading-order lines from Mozilla PDF.js page text items using
 * actual (x, y) coordinates and font sizes so Canva/Word/LaTeX/Google Docs PDFs
 * keep proper word spacing and line breaks.
 */
export function reconstructPageLinesFromPdfItems(items: Array<Record<string, unknown>>): string {
  if (!Array.isArray(items) || items.length === 0) return "";

  interface PositionedSpan {
    str: string;
    x: number;
    y: number;
    width: number;
    height: number;
    hasEOL: boolean;
  }

  const spans: PositionedSpan[] = [];
  for (const item of items) {
    if (typeof item?.str !== "string") continue;
    const rawStr = normalizeExtractedTypography(item.str);
    const hasEOL = Boolean(item.hasEOL);
    if (!rawStr && !hasEOL) continue;

    const transform = Array.isArray(item.transform) ? item.transform : [10, 0, 0, 10, 0, 0];
    const fontHeight =
      typeof item.height === "number" && item.height > 0
        ? item.height
        : Math.max(8, Math.hypot(Number(transform[0]) || 0, Number(transform[1]) || 0));
    const x = Number(transform[4]) || 0;
    const y = Number(transform[5]) || 0;
    const width = typeof item.width === "number" && item.width >= 0 ? item.width : 0;

    spans.push({ str: rawStr, x, y, width, height: fontHeight, hasEOL });
  }

  if (spans.length === 0) return "";

  // Group into visual rows by baseline Y coordinate
  interface RowGroup {
    y: number;
    avgHeight: number;
    spans: PositionedSpan[];
  }

  const rows: RowGroup[] = [];
  for (const span of spans) {
    if (!span.str.trim()) continue;
    const tolerance = Math.max(2.5, Math.min(8, span.height * 0.45));
    let targetRow: RowGroup | null = null;
    for (let i = rows.length - 1; i >= Math.max(0, rows.length - 8); i--) {
      if (Math.abs(rows[i].y - span.y) <= tolerance) {
        targetRow = rows[i];
        break;
      }
    }
    if (!targetRow) {
      targetRow = { y: span.y, avgHeight: span.height, spans: [span] };
      rows.push(targetRow);
    } else {
      targetRow.spans.push(span);
    }
  }

  // Sort rows top-to-bottom (higher PDF Y = higher on page)
  rows.sort((a, b) => b.y - a.y);

  const lines: string[] = [];
  for (const row of rows) {
    row.spans.sort((a, b) => a.x - b.x);
    let lineText = "";
    let prevEndX: number | null = null;

    for (const span of row.spans) {
      const piece = span.str;
      if (!piece) continue;

      if (prevEndX !== null && lineText.length > 0) {
        const gap = span.x - prevEndX;
        const spaceThreshold = Math.max(1.2, span.height * 0.16);
        const columnGapThreshold = Math.max(28, span.height * 3.2);

        if (gap > columnGapThreshold && !lineText.endsWith(" | ") && !lineText.endsWith("  ")) {
          lineText += " | ";
        } else if (
          gap > spaceThreshold &&
          !lineText.endsWith(" ") &&
          !piece.startsWith(" ") &&
          !/^[,.;:!?)\]]/.test(piece)
        ) {
          lineText += " ";
        }
      }

      lineText += piece;
      prevEndX = span.x + (span.width > 0 ? span.width : piece.length * span.height * 0.48);
    }

    const cleanedLine = lineText.replace(/\s{2,}/g, " ").trim();
    if (cleanedLine) {
      lines.push(cleanedLine);
    }
  }

  return lines.join("\n");
}

/**
 * High-fidelity PDF extraction using Mozilla PDF.js via unpdf.
 * Handles per-font ToUnicode CMaps, CIDFonts, Object Streams, Identity-H, and multi-page layouts.
 */
async function extractPdfWithPdfJs(uint8: Uint8Array): Promise<string> {
  // Pass a fresh copy since pdf.js may detach/transfer the underlying ArrayBuffer
  const copy = new Uint8Array(uint8.byteLength);
  copy.set(uint8);

  let pdfProxy: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;
  try {
    pdfProxy = await getDocumentProxy(copy);
    const numPages = Math.min(pdfProxy.numPages || 0, 25);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdfProxy.getPage(pageNum);
      const textContent = await page.getTextContent();
      const reconstructed = reconstructPageLinesFromPdfItems(
        (textContent?.items || []) as Array<Record<string, unknown>>
      );
      if (reconstructed) {
        pageTexts.push(reconstructed);
      }
    }

    const joined = pageTexts.join("\n\n").trim();
    if (joined.length >= 20) {
      return joined;
    }

    // Fallback to unpdf's built-in extractText merge
    const copy2 = new Uint8Array(uint8.byteLength);
    copy2.set(uint8);
    const fallback = await unpdfExtractText(copy2, { mergePages: true });
    return normalizeExtractedTypography(
      typeof fallback?.text === "string"
        ? fallback.text
        : Array.isArray(fallback?.text)
        ? fallback.text.join("\n")
        : ""
    );
  } finally {
    try {
      await pdfProxy?.destroy?.();
    } catch {
      // ignore cleanup errors
    }
  }
}

/**
 * Extracts text inside Word floating text boxes (<w:txbxContent>) that mammoth.extractRawText skips.
 */
function extractTextBoxContentFromWordXml(xmlStr = ""): string[] {
  if (!xmlStr || !xmlStr.includes("txbxContent")) return [];
  const matches = [...xmlStr.matchAll(/<w:txbxContent\b[^>]*>([\s\S]*?)<\/w:txbxContent>/gi)];
  const results: string[] = [];
  for (const m of matches) {
    const parsed = normalizeExtractedTypography(parseDocxXmlToText(m[1] || ""));
    if (parsed) {
      results.push(parsed);
    }
  }
  return results;
}

/**
 * High-fidelity DOCX extraction combining mammoth (body, tables, lists, proper ZIP central directory)
 * with JSZip inspection of headers, footers, and floating text boxes (<w:txbxContent>).
 */
async function extractDocxWithMammothAndZip(buffer: Buffer): Promise<string> {
  const headerChunks: string[] = [];
  const footerChunks: string[] = [];
  const textBoxChunks: string[] = [];
  let mammothBody = "";

  try {
    const result = await mammoth.extractRawText({ buffer });
    mammothBody = normalizeExtractedTypography(result?.value || "").trim();
  } catch {
    mammothBody = "";
  }

  try {
    const zip = await JSZip.loadAsync(buffer);
    const entryNames = Object.keys(zip.files).sort();

    for (const name of entryNames) {
      const entry = zip.files[name];
      if (!entry || entry.dir) continue;

      if (/^word\/header\d*\.xml$/i.test(name)) {
        const xml = await entry.async("string");
        const parsed = normalizeExtractedTypography(parseDocxXmlToText(xml));
        if (parsed) headerChunks.push(parsed);
      } else if (/^word\/footer\d*\.xml$/i.test(name)) {
        const xml = await entry.async("string");
        const parsed = normalizeExtractedTypography(parseDocxXmlToText(xml));
        if (parsed) footerChunks.push(parsed);
      } else if (/^word\/document\.xml$/i.test(name)) {
        const xml = await entry.async("string");
        const boxes = extractTextBoxContentFromWordXml(xml);
        if (boxes.length > 0) {
          textBoxChunks.push(...boxes);
        }
        if (!mammothBody) {
          mammothBody = normalizeExtractedTypography(parseDocxXmlToText(xml));
        }
      }
    }
  } catch {
    // Keep mammothBody if zip supplement fails
  }

  // Deduplicate lines across header / body / textboxes / footer while preserving order
  const seenLines = new Set<string>();
  const finalLines: string[] = [];

  const pushUniqueLines = (chunk: string) => {
    for (const rawLine of String(chunk || "").split(/\r?\n/)) {
      const cleanLine = rawLine.replace(/\s{2,}/g, " ").trim();
      if (!cleanLine) continue;
      const key = cleanLine.toLowerCase();
      if (!seenLines.has(key)) {
        seenLines.add(key);
        finalLines.push(cleanLine);
      }
    }
  };

  headerChunks.forEach(pushUniqueLines);
  pushUniqueLines(mammothBody);
  textBoxChunks.forEach(pushUniqueLines);
  footerChunks.forEach(pushUniqueLines);

  return finalLines.join("\n").trim();
}

/**
 * Strips directory components, control characters, and unsafe symbols from an uploaded filename.
 */
export function sanitizeResumeFilename(rawName = "resume.pdf"): string {
  const base =
    String(rawName || "resume.pdf")
      .replace(/[\x00-\x1F\x7F]/g, "")
      .replace(/\\/g, "/")
      .split("/")
      .pop() || "resume.pdf";

  const cleaned = base
    .replace(/[^A-Za-z0-9._ -]/g, "_")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "resume.pdf";
  }

  return cleaned.slice(0, 140);
}

/**
 * Verifies PDF (%PDF-) or DOCX (ZIP PK\x03\x04 / PK\x05\x06) file magic headers.
 */
export function hasValidMagicSignature(
  bytes: Uint8Array,
  expectedFormat: SupportedResumeFormat
): boolean {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return false;

  if (expectedFormat === "pdf") {
    // PDFs normally start with %PDF- (allow up to 1024 bytes of leading whitespace/preamble per spec)
    const headerSlice = Buffer.from(
      bytes.subarray(0, Math.min(bytes.length, 1024))
    ).toString("latin1");
    return headerSlice.includes("%PDF-");
  }

  // DOCX files are OpenXML ZIP archives beginning with PK\x03\x04 or PK\x05\x06
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

/**
 * Resolves the resume format strictly to PDF or DOCX based on filename extension and MIME type.
 */
export function resolveSupportedResumeFormat(
  filename = "",
  mimeType = ""
): SupportedResumeFormat | null {
  const lowerName = String(filename || "").trim().toLowerCase();
  const lowerMime = String(mimeType || "").trim().toLowerCase();

  if (lowerName.endsWith(".pdf")) return "pdf";
  if (lowerName.endsWith(".docx")) return "docx";

  // Reject any explicit non-PDF/non-DOCX extension even if MIME is spoofed
  if (/\.[a-z0-9]{1,8}$/i.test(lowerName)) {
    return null;
  }

  if (lowerMime === "application/pdf") return "pdf";
  if (
    lowerMime ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }

  return null;
}

/**
 * Validates base64 file upload payload, enforcing extension allowlist, size bounds, and magic bytes.
 */
export function validateResumeFilePayload(input: {
  filename?: unknown;
  mimeType?: unknown;
  base64Data?: unknown;
}): ResumeValidationResult {
  const rawBase64 = typeof input?.base64Data === "string" ? input.base64Data.trim() : "";
  if (!rawBase64) {
    return {
      ok: false,
      statusCode: 400,
      error: "Resume file content is required.",
    };
  }

  // Quick upper-bound check before allocating full decoded Buffer
  const maxBase64Chars = Math.ceil((MAX_RESUME_UPLOAD_BYTES * 4) / 3) + 64;
  if (rawBase64.length > maxBase64Chars) {
    return {
      ok: false,
      statusCode: 413,
      error: "Resume file exceeds the 10 MB maximum size limit.",
    };
  }

  const safeFilename = sanitizeResumeFilename(
    typeof input?.filename === "string" ? input.filename : "resume.pdf"
  );
  const mimeType = typeof input?.mimeType === "string" ? input.mimeType : "";
  const format = resolveSupportedResumeFormat(safeFilename, mimeType);

  if (!format) {
    return {
      ok: false,
      statusCode: 400,
      error: "Unsupported file format. Only PDF (.pdf) and Word (.docx) resumes are supported.",
    };
  }

  const normalizedBase64 = rawBase64.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalizedBase64) || normalizedBase64.length % 4 !== 0) {
    return {
      ok: false,
      statusCode: 400,
      error: "Uploaded file payload is not valid base64 data.",
    };
  }

  const buffer = Buffer.from(normalizedBase64, "base64");
  if (buffer.byteLength < MIN_RESUME_UPLOAD_BYTES) {
    return {
      ok: false,
      statusCode: 400,
      error: "Uploaded resume file appears empty or truncated.",
    };
  }
  if (buffer.byteLength > MAX_RESUME_UPLOAD_BYTES) {
    return {
      ok: false,
      statusCode: 413,
      error: "Resume file exceeds the 10 MB maximum size limit.",
    };
  }

  const uint8 = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (!hasValidMagicSignature(uint8, format)) {
    return {
      ok: false,
      statusCode: 400,
      error:
        format === "pdf"
          ? "Invalid PDF file signature. Please upload a genuine PDF document."
          : "Invalid DOCX file signature. Please upload a genuine Word (.docx) document.",
    };
  }

  return {
    ok: true,
    buffer,
    uint8,
    format,
    safeFilename,
    byteLength: buffer.byteLength,
  };
}

function boundedInflatePdf(slice: Uint8Array): Uint8Array {
  try {
    return zlib.inflateSync(slice, { maxOutputLength: MAX_INFLATED_STREAM_BYTES });
  } catch {
    return zlib.inflateRawSync(slice, { maxOutputLength: MAX_INFLATED_STREAM_BYTES });
  }
}

function boundedInflateDocx(slice: Uint8Array): Uint8Array {
  return zlib.inflateRawSync(slice, { maxOutputLength: MAX_INFLATED_STREAM_BYTES });
}

/**
 * Detects standard resume headings present in extracted text for progress & quality telemetry.
 */
export function detectResumeSections(text = ""): string[] {
  const source = String(text || "");
  const sectionMatchers: Array<{ label: string; pattern: RegExp }> = [
    { label: "Summary", pattern: /\b(?:professional\s+summary|summary|profile|objective|about\s+me)\b/i },
    { label: "Skills", pattern: /\b(?:technical\s+skills|core\s+skills|skills|tech\s+stack|technologies)\b/i },
    { label: "Experience", pattern: /\b(?:work\s+experience|professional\s+experience|experience|employment\s+history)\b/i },
    { label: "Projects", pattern: /\b(?:projects|key\s+projects|selected\s+projects)\b/i },
    { label: "Education", pattern: /\b(?:education|academic|university|b\.?tech|bachelor|master|degree)\b/i },
    { label: "Certifications", pattern: /\b(?:certifications?|licenses?|awards?|publications?)\b/i },
  ];

  return sectionMatchers
    .filter((entry) => entry.pattern.test(source))
    .map((entry) => entry.label);
}

/**
 * Extracts readable text and structured metadata from a validated PDF or DOCX resume.
 * Uses Mozilla PDF.js (unpdf) for PDFs and mammoth + JSZip (headers/footers/textboxes) for DOCX,
 * with automatic quality scoring and Gemini PDF Vision OCR fallback for scanned or garbled PDFs.
 */
export async function processResumeDocumentUpload(
  input: {
    filename?: unknown;
    mimeType?: unknown;
    base64Data?: unknown;
  },
  options: {
    pdfOcrFallback?: (base64Pdf: string) => Promise<string | null>;
  } = {}
): Promise<ExtractedResumePayload | ExtractedResumeError> {
  const startedAt = Date.now();
  const validated = validateResumeFilePayload(input);
  if (!validated.ok) {
    return validated;
  }

  let extractedText = "";
  let extractionMethod: ExtractionMethod =
    validated.format === "docx" ? "mammoth-docx" : "pdfjs-pdf";

  if (validated.format === "docx") {
    // Layer 1: mammoth + JSZip (headers, footers, floating text boxes, tables, data descriptors)
    try {
      const richDocxText = await extractDocxWithMammothAndZip(validated.buffer);
      extractedText = cleanExtractedResumeText(normalizeExtractedTypography(richDocxText));
    } catch {
      extractedText = "";
    }

    // Layer 2: Native fallback for minimal/synthetic ZIP buffers
    if (extractedText.length < 15) {
      const nativeDocxText = cleanExtractedResumeText(
        normalizeExtractedTypography(
          extractTextFromDocxUint8Array(validated.uint8, boundedInflateDocx)
        )
      );
      if (nativeDocxText.length > extractedText.length) {
        extractedText = nativeDocxText;
        extractionMethod = "native-docx";
      }
    }
  } else {
    // Layer 1: Mozilla PDF.js (unpdf) with coordinate-aware line reconstruction
    try {
      const pdfJsText = await extractPdfWithPdfJs(validated.uint8);
      extractedText = cleanExtractedResumeText(normalizeExtractedTypography(pdfJsText));
    } catch {
      extractedText = "";
    }

    // Layer 2: Native stream fallback for minimal/synthetic PDFs that lack standard xref tables
    const pdfJsQuality = assessExtractedTextQuality(extractedText);
    if (!pdfJsQuality.readable) {
      const nativePdfText = cleanExtractedResumeText(
        normalizeExtractedTypography(
          extractTextFromPdfUint8Array(validated.uint8, boundedInflatePdf)
        )
      );
      const nativeQuality = assessExtractedTextQuality(nativePdfText);
      if (
        nativePdfText.length > extractedText.length &&
        (nativeQuality.score >= pdfJsQuality.score || extractedText.length < 25)
      ) {
        extractedText = nativePdfText;
        extractionMethod = "native-pdf";
      }
    }

    // Layer 3: Gemini Vision PDF OCR fallback when PDF is scanned, outlined-vector, or garbled
    const currentQuality = assessExtractedTextQuality(extractedText);
    if (
      (!currentQuality.readable || extractedText.length < 100) &&
      typeof options.pdfOcrFallback === "function"
    ) {
      try {
        const cleanB64 = validated.buffer.toString("base64");
        const ocrText = await options.pdfOcrFallback(cleanB64);
        const cleanedOcr = cleanExtractedResumeText(normalizeExtractedTypography(ocrText || ""));
        const ocrQuality = assessExtractedTextQuality(cleanedOcr);
        if (
          cleanedOcr.length >= 25 &&
          (ocrQuality.score > currentQuality.score ||
            (!currentQuality.readable && cleanedOcr.length > extractedText.length))
        ) {
          extractedText = cleanedOcr;
          extractionMethod = "gemini-pdf-ocr";
        }
      } catch {
        // Keep best local extraction output
      }
    }
  }

  if (!extractedText || extractedText.trim().length < 15) {
    return {
      ok: false,
      statusCode: 422,
      error:
        "Could not extract readable text from this document. If it is a scanned image PDF or password-protected file, please unlock it or paste your resume text directly.",
    };
  }

  const lines = extractedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const wordCount = extractedText.split(/\s+/).filter(Boolean).length;
  const sectionsDetected = detectResumeSections(extractedText);
  const previewLines = lines
    .slice(0, 6)
    .map((line) => (line.length > 56 ? `${line.slice(0, 53).trimEnd()}...` : line));

  return {
    ok: true,
    filename: validated.safeFilename,
    format: validated.format,
    byteLength: validated.byteLength,
    text: extractedText,
    charCount: extractedText.length,
    wordCount,
    lineCount: lines.length,
    sectionsDetected,
    previewLines,
    extractionMethod,
    processingMs: Math.max(1, Date.now() - startedAt),
  };
}
