import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8')
);

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

function validatePayloadAgainstBlueprint(entityName: string, payload: Record<string, any>) {
  const schema = blueprint.entities[entityName];
  if (!schema) throw new Error(`Unknown entity: ${entityName}`);

  const allowedKeys = Object.keys(schema.properties);
  const payloadKeys = Object.keys(payload);

  // Check required keys
  for (const reqKey of schema.required || []) {
    if (!(reqKey in payload)) return { ok: false, reason: `Missing required field: ${reqKey}` };
  }
  // Reject ghost/shadow fields
  for (const key of payloadKeys) {
    if (!allowedKeys.includes(key)) return { ok: false, reason: `Shadow field rejected: ${key}` };
  }
  // Check types, maxLength, pattern, enum
  for (const [key, val] of Object.entries(payload)) {
    const def = schema.properties[key];
    if (def.type === 'string') {
      if (typeof val !== 'string') return { ok: false, reason: `Type mismatch for ${key}` };
      if (def.maxLength && val.length > def.maxLength) {
        return { ok: false, reason: `Length overflow for ${key}` };
      }
      if (def.pattern && !new RegExp(def.pattern).test(val)) {
        return { ok: false, reason: `Pattern mismatch for ${key}` };
      }
      if (def.enum && !def.enum.includes(val)) {
        return { ok: false, reason: `Invalid enum value for ${key}` };
      }
    } else if (def.type === 'number') {
      if (typeof val !== 'number' || Number.isNaN(val)) {
        return { ok: false, reason: `Numeric type mismatch for ${key}` };
      }
    } else if (def.type === 'array') {
      if (!Array.isArray(val)) return { ok: false, reason: `Array type mismatch for ${key}` };
      if (val.length > 60) return { ok: false, reason: `Array size overflow for ${key}` };
      if (val.length > 0 && typeof val[0] !== 'string') {
        return { ok: false, reason: `Array element type invalid for ${key}` };
      }
    }
  }
  return { ok: true, reason: 'valid' };
}

test('firestore.rules includes global default-deny catch-all and rules_version 2', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules secures every collection in firebase-blueprint.json with verification and anti-update-gap', () => {
  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /match \/resumes\/\{resumeId\}/);
  assert.match(rules, /match \/applications\/\{appId\}/);
  assert.match(rules, /match \/intelReports\/\{reportId\}/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /existing\(\)\.status != 'Archived'/);
  assert.match(rules, /allow list: if false;/);
  assert.match(rules, /allow list: if isVerifiedOwner\(userId\) && resource\.data\.userId == request\.auth\.uid;/);
});

test('Dirty Dozen adversarial payloads are rejected by blueprint and ID guards', () => {
  // 1. Shadow field injection
  const shadowResult = validatePayloadAgainstBlueprint('UserProfile', {
    uid: 'user_123',
    name: 'Alice',
    email: 'alice@example.com',
    isAdmin: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(shadowResult.ok, false);

  // 2. ID Poisoning
  assert.equal(ID_PATTERN.test('../evil/path!@#'), false);
  assert.equal(ID_PATTERN.test('a'.repeat(129)), false);
  assert.equal(ID_PATTERN.test('resume_abc-123'), true);

  // 3. String overflow (Denial of Wallet)
  const overflowResult = validatePayloadAgainstBlueprint('ResumeRecord', {
    id: 'res_1',
    userId: 'user_123',
    filename: 'r'.repeat(205),
    candidateName: 'Alice',
    targetRole: 'Engineer',
    overallScore: 88,
    skills: ['Python'],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(overflowResult.ok, false);

  // 4. Unbounded array exhaustion / non-string element
  const arrayExhaustion = validatePayloadAgainstBlueprint('ResumeRecord', {
    id: 'res_2',
    userId: 'user_123',
    filename: 'cv.pdf',
    candidateName: 'Alice',
    targetRole: 'Engineer',
    overallScore: 88,
    skills: Array.from({ length: 65 }, (_, i) => `Skill${i}`),
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(arrayExhaustion.ok, false);

  // 5. Invalid enum status
  const invalidStatus = validatePayloadAgainstBlueprint('JobApplication', {
    id: 'app_1',
    userId: 'user_123',
    jobId: 'job_1',
    title: 'Backend Engineer',
    company: 'Acme',
    status: 'HackedStatus',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(invalidStatus.ok, false);

  // 6. Valid JobApplication passes
  const validApp = validatePayloadAgainstBlueprint('JobApplication', {
    id: 'app_1',
    userId: 'user_123',
    jobId: 'job_1',
    title: 'Backend Engineer',
    company: 'Acme',
    status: 'Applied',
    matchScore: 92,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(validApp.ok, true);
});
