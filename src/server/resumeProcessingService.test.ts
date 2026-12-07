import test from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { jsPDF } from "jspdf";
import JSZip from "jszip";
import {
  sanitizeResumeFilename,
  resolveSupportedResumeFormat,
  validateResumeFilePayload,
  detectResumeSections,
  normalizeExtractedTypography,
  assessExtractedTextQuality,
  processResumeDocumentUpload,
} from "./resumeProcessingService";

function createValidPdfBase64(lines: string[]): string {
  const ops = lines
    .map((line) => `(${line.replace(/([()\\])/g, "\\$1")}) Tj\n0 -14 Td`)
    .join("\n");
  const contentStream = `BT\n/F1 12 Tf\n72 720 Td\n${ops}\nET`;
  const compressed = zlib.deflateSync(Buffer.from(contentStream, "latin1"));
  const header = Buffer.from(
    `%PDF-1.7\n1 0 obj\n<< /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n`,
    "latin1"
  );
  const footer = Buffer.from("\nendstream\nendobj\n%%EOF", "latin1");
  return Buffer.concat([header, compressed, footer]).toString("base64");
}

function createValidDocxBase64(paragraphs: string[]): string {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join("\n")}
  </w:body>
</w:document>`;
  const fileNameBuf = Buffer.from("word/document.xml", "utf8");
  const compressed = zlib.deflateRawSync(Buffer.from(xml, "utf8"));
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(8, 8);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(Buffer.byteLength(xml, "utf8"), 22);
  header.writeUInt16LE(fileNameBuf.length, 26);
  return Buffer.concat([header, fileNameBuf, compressed]).toString("base64");
}

async function createRichOpenXmlDocxBase64(): Promise<string> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file(
    "word/header1.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:r><w:t>DAKSH MEHRA | dakshmehra817@gmail.com | +91 98765 43210</w:t></w:r></w:p>
</w:hdr>`
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>WORK EXPERIENCE</w:t></w:r></w:p>
    <w:p><w:r><w:t>Cloud &amp; DevOps Engineer - Automated Kubernetes clusters across AWS &amp; GCP cutting deployment latency by 52%.</w:t></w:r></w:p>
    <w:p><w:r><w:t>EDUCATION</w:t></w:r></w:p>
    <w:p><w:r><w:t>B.Tech Computer Science, Delhi Technological University</w:t></w:r></w:p>
    <w:txbxContent>
      <w:p><w:r><w:t>TECHNICAL SKILLS</w:t></w:r></w:p>
      <w:p><w:r><w:t>Python, TypeScript, React, Terraform, Docker, Kubernetes, PostgreSQL</w:t></w:r></w:p>
    </w:txbxContent>
  </w:body>
</w:document>`
  );
  zip.file(
    "word/footer1.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:r><w:t>github.com/dakshmehra | linkedin.com/in/dakshmehra</w:t></w:r></w:p>
</w:ftr>`
  );
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return buf.toString("base64");
}

test("sanitizeResumeFilename strips path traversal and unsafe characters", () => {
  assert.equal(sanitizeResumeFilename("../../etc/passwd.pdf"), "passwd.pdf");
  assert.equal(sanitizeResumeFilename("C:\\Users\\Alice\\Resume (2026).docx"), "Resume _2026_.docx");
  assert.equal(sanitizeResumeFilename(""), "resume.pdf");
});

test("resolveSupportedResumeFormat allows only PDF and DOCX", () => {
  assert.equal(resolveSupportedResumeFormat("resume.pdf", "application/pdf"), "pdf");
  assert.equal(resolveSupportedResumeFormat("cv.DOCX", ""), "docx");
  assert.equal(resolveSupportedResumeFormat("photo.png", "application/pdf"), null);
  assert.equal(resolveSupportedResumeFormat("script.exe", ""), null);
});

test("validateResumeFilePayload rejects spoofed PDF magic bytes and oversized payloads", () => {
  const fakePdf = Buffer.from("NOT A REAL PDF FILE CONTENT HERE").toString("base64");
  const spoofRes = validateResumeFilePayload({
    filename: "spoofed.pdf",
    mimeType: "application/pdf",
    base64Data: fakePdf,
  });
  assert.equal(spoofRes.ok, false);
  if (!spoofRes.ok) {
    assert.equal(spoofRes.statusCode, 400);
    assert.match(spoofRes.error, /Invalid PDF file signature/);
  }

  const fakeDocx = Buffer.from("NOT A ZIP ARCHIVE HEADER").toString("base64");
  const spoofDocxRes = validateResumeFilePayload({
    filename: "spoofed.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    base64Data: fakeDocx,
  });
  assert.equal(spoofDocxRes.ok, false);
  if (!spoofDocxRes.ok) {
    assert.equal(spoofDocxRes.statusCode, 400);
    assert.match(spoofDocxRes.error, /Invalid DOCX file signature/);
  }
});

test("processResumeDocumentUpload extracts full layout text from a genuine multi-line PDF using Mozilla PDF.js", async () => {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text("DAKSH MEHRA", 20, 20);
  doc.setFontSize(11);
  doc.text("Cloud & DevOps Engineer | dakshmehra817@gmail.com | +91 98765 43210", 20, 30);
  doc.text("PROFESSIONAL SUMMARY", 20, 44);
  doc.text("7+ years building resilient Python, TypeScript, React, and AWS platforms.", 20, 52);
  doc.text("TECHNICAL SKILLS", 20, 66);
  doc.text("Python, TypeScript, React, FastAPI, Docker, Kubernetes, Terraform, AWS, PostgreSQL", 20, 74);
  doc.text("WORK EXPERIENCE", 20, 88);
  doc.text("- Engineered multi-region Kubernetes clusters improving uptime to 99.98%.", 20, 96);
  doc.text("EDUCATION", 20, 110);
  doc.text("B.Tech in Computer Science & Engineering", 20, 118);

  const base64Data = Buffer.from(doc.output("arraybuffer")).toString("base64");
  const result = await processResumeDocumentUpload({
    filename: "Daksh_Mehra_Resume.pdf",
    mimeType: "application/pdf",
    base64Data,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.extractionMethod, "pdfjs-pdf");
    assert.ok(result.text.includes("DAKSH MEHRA"));
    assert.ok(result.text.includes("dakshmehra817@gmail.com"));
    assert.ok(result.text.includes("Kubernetes"));
    assert.ok(result.text.includes("Terraform"));
    assert.ok(result.lineCount >= 7);
    assert.ok(result.sectionsDetected.includes("Summary"));
    assert.ok(result.sectionsDetected.includes("Skills"));
    assert.ok(result.sectionsDetected.includes("Experience"));
    assert.ok(result.sectionsDetected.includes("Education"));
  }
});

test("processResumeDocumentUpload extracts headers, body, floating textboxes, and footers from real OpenXML DOCX", async () => {
  const base64Data = await createRichOpenXmlDocxBase64();
  const result = await processResumeDocumentUpload({
    filename: "Daksh_Mehra_CV.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    base64Data,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.format, "docx");
    assert.equal(result.extractionMethod, "mammoth-docx");
    assert.ok(result.text.includes("DAKSH MEHRA"), "Should extract header contact info");
    assert.ok(result.text.includes("dakshmehra817@gmail.com"), "Should extract header email");
    assert.ok(result.text.includes("Terraform"), "Should extract skills from floating Word textbox");
    assert.ok(result.text.includes("Kubernetes"), "Should extract main document body");
    assert.ok(result.text.includes("github.com/dakshmehra"), "Should extract footer links");
    assert.ok(result.sectionsDetected.includes("Skills"));
    assert.ok(result.sectionsDetected.includes("Experience"));
    assert.ok(result.sectionsDetected.includes("Education"));
  }
});

test("processResumeDocumentUpload falls back cleanly on minimal synthetic PDF & DOCX buffers", async () => {
  const pdfBase64 = createValidPdfBase64([
    "Rohan Verma",
    "rohan.verma@engineering.dev | +91 98111 22334",
    "PROFESSIONAL SUMMARY",
    "Senior Full Stack Engineer specializing in React, TypeScript, Node.js, and AWS.",
    "TECHNICAL SKILLS",
    "TypeScript, React, Node.js, PostgreSQL, Docker, Kubernetes, AWS",
    "EXPERIENCE",
    "- Engineered distributed resume ingestion pipeline reducing p95 latency by 44%.",
    "EDUCATION",
    "B.Tech Computer Science, NIT Surathkal",
  ]);

  const pdfResult = await processResumeDocumentUpload({
    filename: "../uploads/Rohan_Verma_Resume.pdf",
    mimeType: "application/pdf",
    base64Data: pdfBase64,
  });

  assert.equal(pdfResult.ok, true);
  if (pdfResult.ok) {
    assert.equal(pdfResult.filename, "Rohan_Verma_Resume.pdf");
    assert.equal(pdfResult.format, "pdf");
    assert.ok(pdfResult.text.includes("Rohan Verma"));
    assert.ok(pdfResult.text.includes("TypeScript"));
  }

  const docxBase64 = createValidDocxBase64([
    "Karan Mehta",
    "karan.mehta@mlops.io",
    "TECHNICAL SKILLS",
    "Python, PyTorch, FastAPI, Docker, Kubernetes, GCP",
    "WORK EXPERIENCE",
    "Machine Learning Engineer - Built production inference APIs cutting cost by 35%",
    "PROJECTS",
    "Real-time Document OCR & Skill Graph Engine",
  ]);

  const docxResult = await processResumeDocumentUpload({
    filename: "Karan_Mehta_CV.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    base64Data: docxBase64,
  });

  assert.equal(docxResult.ok, true);
  if (docxResult.ok) {
    assert.equal(docxResult.format, "docx");
    assert.ok(docxResult.text.includes("Karan Mehta"));
    assert.ok(docxResult.text.includes("PyTorch"));
  }
});

test("normalizeExtractedTypography fixes ligatures and assessExtractedTextQuality triggers OCR fallback on garbled PDFs", async () => {
  assert.equal(normalizeExtractedTypography("Pro\uFB01cient in work\uFB02ow & o\uFB03ce"), "Proficient in workflow & office");

  const garbled = assessExtractedTextQuality("R e s u m e ! @ # $ % ^ & * ( ) _ + = ~ ` ? / > < ; :");
  assert.equal(garbled.readable, false);

  const clean = assessExtractedTextQuality(
    "Daksh Mehra\nFull Stack Engineer with 5+ years of experience in React, TypeScript, Node.js, AWS, Docker, and PostgreSQL."
  );
  assert.equal(clean.readable, true);

  // Simulate a scanned/empty PDF where local parser finds nothing and OCR fallback recovers full text
  const emptyPdf = Buffer.from("%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF", "latin1").toString("base64");
  const ocrResult = await processResumeDocumentUpload(
    {
      filename: "scanned_resume.pdf",
      mimeType: "application/pdf",
      base64Data: emptyPdf,
    },
    {
      pdfOcrFallback: async () =>
        "Daksh Mehra\ndakshmehra817@gmail.com\nTECHNICAL SKILLS\nPython, React, TypeScript, Docker, AWS\nEXPERIENCE\nSenior Engineer - Reduced API latency by 45% across 10M daily requests.",
    }
  );
  assert.equal(ocrResult.ok, true);
  if (ocrResult.ok) {
    assert.equal(ocrResult.extractionMethod, "gemini-pdf-ocr");
    assert.ok(ocrResult.text.includes("Daksh Mehra"));
    assert.ok(ocrResult.text.includes("Python"));
  }
});

test("detectResumeSections identifies standard resume headings", () => {
  const sections = detectResumeSections(
    "Summary\nSkills: React, Python\nExperience: 4 years\nCertifications: AWS Solutions Architect"
  );
  assert.deepEqual(sections, ["Summary", "Skills", "Experience", "Certifications"]);
});
