import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampScanProgress,
  buildHolographicScanStages,
  extractScanPreviewLines,
  computeHolographicScanSnapshot
} from './holographicScanTelemetry';

test('clampScanProgress bounds values cleanly between 0 and 100', () => {
  assert.equal(clampScanProgress(-15), 0);
  assert.equal(clampScanProgress(0), 0);
  assert.equal(clampScanProgress(42.6), 43);
  assert.equal(clampScanProgress(130), 100);
  assert.equal(clampScanProgress(Number.NaN), 0);
});

test('buildHolographicScanStages marks completed, active, and pending stages accurately', () => {
  const early = buildHolographicScanStages(10, 'daksh_cv.pdf');
  assert.equal(early.length, 4);
  assert.equal(early[0].status, 'scanning');
  assert.equal(early[1].status, 'pending');
  assert.equal(early[2].status, 'pending');
  assert.equal(early[3].status, 'pending');
  assert.match(early[0].detail, /daksh_cv\.pdf/);

  const mid = buildHolographicScanStages(62, 'daksh_cv.pdf');
  assert.equal(mid[0].status, 'complete');
  assert.equal(mid[1].status, 'complete');
  assert.equal(mid[2].status, 'scanning');
  assert.equal(mid[3].status, 'pending');

  const done = buildHolographicScanStages(100, 'daksh_cv.pdf');
  assert.ok(done.every((s) => s.status === 'complete'));
});

test('extractScanPreviewLines extracts authentic non-empty resume lines and truncates long lines', () => {
  const sampleText = `
    Daksh Mehra — Senior ML Engineer
    Python, PyTorch, FastAPI, React, TypeScript, AWS, Docker
    Architected distributed RAG inference pipelines serving over 50,000 daily enterprise requests with 42% lower p95 latency.
    B.Tech Computer Science
  `;
  const lines = extractScanPreviewLines(sampleText, 'resume.txt', 4);
  assert.equal(lines.length, 4);
  assert.equal(lines[0], 'Daksh Mehra — Senior ML Engineer');
  assert.ok(lines[2].endsWith('...'));
  assert.ok(lines[2].length <= 56);
});

test('extractScanPreviewLines falls back to structured section headers when raw text is empty', () => {
  const lines = extractScanPreviewLines('', 'candidate_cv.pdf', 6);
  assert.equal(lines.length, 6);
  assert.match(lines[0], /candidate_cv\.pdf/);
});

test('computeHolographicScanSnapshot tracks highlighted preview line with progress', () => {
  const snapStart = computeHolographicScanSnapshot(12, 'cv.pdf', '');
  const snapLate = computeHolographicScanSnapshot(88, 'cv.pdf', '');
  assert.equal(snapStart.activeStageIndex, 0);
  assert.equal(snapLate.activeStageIndex, 3);
  assert.ok(snapLate.highlightedLineIndex > snapStart.highlightedLineIndex);
});
