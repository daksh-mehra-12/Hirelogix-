import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFileSizeBytes,
  validateResumeFileSelection,
  MAX_RESUME_FILE_SIZE_BYTES
} from './resumeUploadValidation';

test('formatFileSizeBytes formats bytes, KB, and MB with deterministic precision', () => {
  assert.equal(formatFileSizeBytes(0), '0 B');
  assert.equal(formatFileSizeBytes(512), '512 B');
  assert.equal(formatFileSizeBytes(2048), '2.0 KB');
  assert.equal(formatFileSizeBytes(1572864), '1.50 MB');
});

test('validateResumeFileSelection accepts valid PDF and DOCX files within 10 MB', () => {
  const pdf = validateResumeFileSelection({
    name: 'candidate_resume.pdf',
    size: 245000,
    type: 'application/pdf'
  });
  assert.equal(pdf.valid, true);
  assert.equal(pdf.format, 'pdf');
  assert.equal(pdf.error, null);

  const docx = validateResumeFileSelection({
    name: 'Senior_Engineer_CV.DOCX',
    size: 112000,
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  assert.equal(docx.valid, true);
  assert.equal(docx.format, 'docx');
  assert.equal(docx.error, null);
});

test('validateResumeFileSelection rejects unsupported formats, empty files, and oversized files', () => {
  const png = validateResumeFileSelection({ name: 'resume.png', size: 12000, type: 'image/png' });
  assert.equal(png.valid, false);
  assert.match(png.error || '', /PDF.*DOCX/i);

  const empty = validateResumeFileSelection({ name: 'blank.pdf', size: 0, type: 'application/pdf' });
  assert.equal(empty.valid, false);
  assert.match(empty.error || '', /empty/i);

  const huge = validateResumeFileSelection({
    name: 'huge.pdf',
    size: MAX_RESUME_FILE_SIZE_BYTES + 1024,
    type: 'application/pdf'
  });
  assert.equal(huge.valid, false);
  assert.match(huge.error || '', /10 MB/i);
});
