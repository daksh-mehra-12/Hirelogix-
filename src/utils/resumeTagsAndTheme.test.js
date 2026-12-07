import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESUME_TAG_PRESETS,
  normalizeResumeTags,
  getResumeTagMeta,
  toggleTagOnList,
  computeResumeTagCounts,
  filterResumesByTag,
  resolveThemeState,
  extractAuthenticDocumentMetadata,
} from './resumeTagsAndTheme.js';

test('normalizeResumeTags cleans, canonicalizes, deduplicates, and caps tags', () => {
  const result = normalizeResumeTags([' targeted ', 'DRAFT', 'targeted', 'final', '', 'Custom Tag']);
  assert.deepEqual(result, ['Targeted', 'Draft', 'Final', 'Custom Tag']);
});

test('getResumeTagMeta returns preset metadata for standard tags and fallback for custom tags', () => {
  const targetedMeta = getResumeTagMeta('targeted');
  assert.equal(targetedMeta.label, 'Targeted');
  assert.equal(targetedMeta.id, 'Targeted');

  const customMeta = getResumeTagMeta('FAANG Ready');
  assert.equal(customMeta.label, 'FAANG Ready');
  assert.equal(customMeta.description, 'Custom user organization tag');
});

test('toggleTagOnList adds missing tag and removes existing tag case-insensitively', () => {
  const added = toggleTagOnList(['Draft'], 'Targeted');
  assert.deepEqual(added, ['Draft', 'Targeted']);

  const removed = toggleTagOnList(['Draft', 'Targeted'], 'targeted');
  assert.deepEqual(removed, ['Draft']);
});

test('computeResumeTagCounts tallies exact counts across resume library', () => {
  const resumes = [
    { id: '1', tags: ['Targeted', 'Final'] },
    { id: '2', tags: ['Targeted', 'Draft'] },
    { id: '3', tags: [] },
  ];
  const counts = computeResumeTagCounts(resumes);
  assert.equal(counts.All, 3);
  assert.equal(counts.Targeted, 2);
  assert.equal(counts.Final, 1);
  assert.equal(counts.Draft, 1);
  assert.equal(counts.Untagged, 1);
  assert.equal(counts.Archived, 0);
});

test('filterResumesByTag filters accurately by tag and search query', () => {
  const resumes = [
    { id: '1', filename: 'Alex_Chen_Resume.pdf', candidateName: 'Alex Chen', targetRole: 'Senior Frontend Engineer', tags: ['Targeted', 'Final'] },
    { id: '2', filename: 'Priya_Sharma_CV.pdf', candidateName: 'Priya Sharma', targetRole: 'Data Scientist', tags: ['Draft'] },
    { id: '3', filename: 'Legacy_Resume.docx', candidateName: 'Alex Chen', targetRole: 'Web Developer', tags: [] },
  ];

  assert.equal(filterResumesByTag(resumes, 'All').length, 3);
  assert.equal(filterResumesByTag(resumes, 'Targeted').length, 1);
  assert.equal(filterResumesByTag(resumes, 'Draft')[0].id, '2');
  assert.equal(filterResumesByTag(resumes, 'Untagged')[0].id, '3');
  assert.equal(filterResumesByTag(resumes, 'All', 'Priya')[0].id, '2');
});

test('resolveThemeState accurately resolves light, dark, and system themes', () => {
  const light = resolveThemeState('light', true);
  assert.equal(light.preference, 'light');
  assert.equal(light.effectiveTheme, 'light');

  const dark = resolveThemeState('dark', false);
  assert.equal(dark.preference, 'dark');
  assert.equal(dark.effectiveTheme, 'dark');

  const sysDark = resolveThemeState('system', true);
  assert.equal(sysDark.preference, 'system');
  assert.equal(sysDark.effectiveTheme, 'dark');

  const sysLight = resolveThemeState('system', false);
  assert.equal(sysLight.preference, 'system');
  assert.equal(sysLight.effectiveTheme, 'light');
});

test('extractAuthenticDocumentMetadata extracts strictly authentic metrics without inventing fake emails or phones', () => {
  const rawText = `Jordan Taylor
Principal Cloud Architect
Summary
Built scalable distributed microservices and reduced latency by 42% across 12 production clusters.
Experience
5+ years of experience leading Kubernetes and Terraform infrastructure.
Education
B.S. in Computer Science`;

  const meta = extractAuthenticDocumentMetadata(rawText, 'Jordan_Taylor_Resume.pdf');
  assert.equal(meta.candidateName, 'Jordan Taylor');
  assert.equal(meta.email, 'Not listed in document'); // Never invents a fake email when absent
  assert.equal(meta.phone, 'Not listed in document'); // Never invents a fake phone when absent
  assert.equal(meta.experienceYears, 5);
  assert.ok(meta.quantifiedMetricsCount >= 1);
  assert.ok(meta.actionVerbCount >= 1);
  assert.ok(meta.sectionCount >= 3);
  assert.ok(meta.layoutScore >= 75);
});
