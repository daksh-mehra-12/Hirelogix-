import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  extractTextFromPdfUint8Array,
  extractTextFromDocxUint8Array,
  cleanExtractedResumeText
} from './documentTextExtractor.js';
import { extractAuthenticDocumentMetadata } from './resumeTagsAndTheme.js';
import { analyzeResumeMock } from '../services/resumeAnalysis.js';

function createMockFlatePdfBuffer(pageTextLines) {
  const btOperations = pageTextLines
    .map((line) => `(${line.replace(/([()\\])/g, '\\$1')}) Tj\n0 -14 Td`)
    .join('\n');
  const contentStream = `BT\n/F1 12 Tf\n72 720 Td\n${btOperations}\nET`;
  const compressed = zlib.deflateSync(Buffer.from(contentStream, 'latin1'));

  const header = Buffer.from(
    '%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n4 0 obj\n<< /Filter /FlateDecode /Length ' +
      compressed.length +
      ' >>\nstream\n',
    'latin1'
  );
  const footer = Buffer.from('\nendstream\nendobj\n%%EOF', 'latin1');
  return new Uint8Array(Buffer.concat([header, compressed, footer]));
}

function createMockDocxZipBuffer(paragraphs) {
  const xmlBody = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs
      .map(
        (p) =>
          `<w:p><w:r><w:t>${p
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')}</w:t></w:r></w:p>`
      )
      .join('\n')}
  </w:body>
</w:document>`;

  const fileNameBuf = Buffer.from('word/document.xml', 'utf8');
  const compressedData = zlib.deflateRawSync(Buffer.from(xmlBody, 'utf8'));
  const uncompressedSize = Buffer.byteLength(xmlBody, 'utf8');

  const localHeader = Buffer.alloc(30);
  localHeader.writeUInt32LE(0x04034b50, 0); // signature
  localHeader.writeUInt16LE(20, 4); // version needed
  localHeader.writeUInt16LE(0, 6); // flags
  localHeader.writeUInt16LE(8, 8); // compression method = 8 (deflate)
  localHeader.writeUInt32LE(compressedData.length, 18); // compressed size
  localHeader.writeUInt32LE(uncompressedSize, 22); // uncompressed size
  localHeader.writeUInt16LE(fileNameBuf.length, 26); // file name length
  localHeader.writeUInt16LE(0, 28); // extra field length

  return new Uint8Array(Buffer.concat([localHeader, fileNameBuf, compressedData]));
}

test('extractTextFromPdfUint8Array decompresses /FlateDecode PDF streams and strips %PDF noise', () => {
  const pdfBytes = createMockFlatePdfBuffer([
    'RESUME',
    'Rohan Verma',
    'rohan.verma@iitd.ac.in | +91 98765 43210 | New Delhi, India',
    'GitHub: github.com/rohanverma | LinkedIn: linkedin.com/in/rohanverma',
    'EDUCATION',
    'B.Tech in Computer Science — Indian Institute of Technology Delhi (2020 - 2024)',
    'TECHNICAL SKILLS',
    'Languages: C++, Python, TypeScript, SQL',
    'Frameworks: React, Next.js, FastAPI, LangChain, PyTorch',
    'Cloud & DevOps: Docker, AWS, Kubernetes, Git',
    'EXPERIENCE',
    'Software Engineer Intern — FinTech Labs (2023 - 2024)',
    '- Built real-time fraud detection microservice using Python, FastAPI, and Redis reducing latency by 38%.',
    '- Collaborated with product engineers on dashboard components.'
  ]);

  const extracted = extractTextFromPdfUint8Array(pdfBytes, (data) => zlib.inflateSync(data));

  assert.ok(!extracted.includes('%PDF-1.7'), 'Must not include raw PDF header');
  assert.ok(extracted.includes('Rohan Verma'), 'Must extract candidate name from FlateDecode stream');
  assert.ok(extracted.includes('rohan.verma@iitd.ac.in'), 'Must extract email address');
  assert.ok(extracted.includes('FastAPI'), 'Must extract technical skills');

  const analysis = analyzeResumeMock(extracted, 'Resume_Final_2025.pdf');
  assert.equal(analysis.candidateName, 'Rohan Verma');
  assert.equal(analysis.email, 'rohan.verma@iitd.ac.in');
  assert.ok(analysis.phone.includes('98765 43210'), `Expected Indian phone number, got ${analysis.phone}`);
  assert.ok(analysis.skills.all.includes('C++'), 'Must detect C++');
  assert.ok(analysis.skills.all.includes('FastAPI'), 'Must detect FastAPI');
  assert.ok(analysis.skills.all.includes('LangChain'), 'Must detect LangChain');
  assert.ok(
    analysis.educationLines.some((line) => line.includes('B.Tech')),
    'Must extract B.Tech education line'
  );
  assert.ok(
    analysis.sampleRewrite.before.includes('Collaborated with product engineers'),
    'Must use candidate actual unquantified bullet in sampleRewrite.before'
  );
});

test('extractTextFromDocxUint8Array extracts paragraphs from compressed word/document.xml', () => {
  const docxBytes = createMockDocxZipBuffer([
    'CURRICULUM VITAE',
    'Ananya Sharma',
    'ananya.sharma@cloudops.io | +1 (415) 890-3312',
    'SKILLS: Python, Go, Docker, Kubernetes, Terraform, AWS, PostgreSQL, C#',
    'EXPERIENCE',
    'Cloud Infrastructure Engineer (2021 - Present)',
    '- Automated multi-region Kubernetes cluster provisioning with Terraform, cutting deployment time by 55%.'
  ]);

  const extracted = extractTextFromDocxUint8Array(docxBytes, (data) => zlib.inflateRawSync(data));
  assert.ok(extracted.includes('Ananya Sharma'));
  assert.ok(extracted.includes('Terraform'));

  const metadata = extractAuthenticDocumentMetadata(extracted, 'CV_2025.docx');
  assert.equal(metadata.candidateName, 'Ananya Sharma');
  assert.equal(metadata.email, 'ananya.sharma@cloudops.io');
  assert.ok(metadata.phone.includes('415'));
});

test('cleanExtractedResumeText strips raw PDF structural dictionaries if present', () => {
  const noisy = `%PDF-1.7
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
Daksh Mehra
daksh@dev.io
Full Stack Developer with React, Node.js, and MongoDB`;

  const cleaned = cleanExtractedResumeText(noisy);
  assert.ok(!cleaned.includes('%PDF-1.7'));
  assert.ok(!cleaned.includes('/Type /Catalog'));
  assert.ok(cleaned.startsWith('Daksh Mehra'));
});
