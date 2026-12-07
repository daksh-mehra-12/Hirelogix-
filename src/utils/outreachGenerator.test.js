import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStructuredOutreachBundle,
  enforceLinkedInNoteLimit,
  extractRelevantJdSkills
} from './outreachGenerator.js';

test('buildStructuredOutreachBundle populates all fields required by OutreachStudioView & modals', () => {
  const bundle = buildStructuredOutreachBundle({
    company_name: 'Stripe',
    job_role: 'Senior Backend Engineer',
    hr_name: 'Priya Sharma',
    hr_email: 'priya@stripe.com',
    job_description: 'Looking for Python, PostgreSQL, Docker, and Kubernetes expertise.',
    tone: 'Technical & Deep',
    profile: {
      name: 'Daksh Mehra',
      email: 'dakshmehra817@gmail.com',
      phone: '+91 9876543210',
      skills: ['Python', 'React', 'PostgreSQL', 'Docker', 'AWS'],
      total_experience_years: 5
    }
  });

  assert.equal(bundle.success, true);
  assert.ok(bundle.email_subject.includes('Stripe'));
  assert.ok(bundle.email_subject.includes('Senior Backend Engineer'));
  assert.ok(bundle.email_body.includes('Priya Sharma'));
  assert.ok(bundle.email_body.includes('Daksh Mehra'));
  assert.ok(bundle.linkedin_connection_note.length > 40);
  assert.ok(bundle.linkedin_connection_note.length <= 300);
  assert.ok(bundle.linkedin_follow_up.includes('Stripe'));
  assert.ok(bundle.cover_letter.includes('Dear Priya Sharma'));
  assert.ok(bundle.cover_letter.includes('Python'));
  assert.ok(bundle.gmail_url.startsWith('https://mail.google.com/mail/'));
  assert.ok(bundle.mailto_url.startsWith('mailto:priya@stripe.com'));
});

test('enforceLinkedInNoteLimit guarantees output never exceeds 300 characters', () => {
  const longText = 'Hello '.repeat(80);
  const clipped = enforceLinkedInNoteLimit(longText, 295);
  assert.ok(clipped.length <= 295);
  assert.ok(clipped.endsWith('…'));
});

test('extractRelevantJdSkills prioritizes skills that overlap with the target JD', () => {
  const skills = extractRelevantJdSkills(
    'We need strong Rust, Kubernetes, and PostgreSQL experience.',
    ['HTML', 'CSS', 'PostgreSQL', 'Kubernetes', 'React']
  );
  assert.equal(skills[0], 'PostgreSQL');
  assert.equal(skills[1], 'Kubernetes');
});
