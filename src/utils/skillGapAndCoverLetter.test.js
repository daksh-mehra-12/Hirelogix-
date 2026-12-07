import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareSkillsAgainstRoleStandards,
  generatePersonalizedCoverLetter,
  resolveIndustryRoleStandard
} from './skillGapAndCoverLetter.js';

describe('compareSkillsAgainstRoleStandards', () => {
  it('compares extracted resume skills against industry standards for the target job title and returns missing keywords', () => {
    const sampleResume = {
      candidateName: 'Alex Chen',
      targetRole: 'Full Stack AI Engineer',
      overallScore: 88,
      skills: {
        all: ['Python', 'TypeScript', 'React', 'FastAPI', 'PostgreSQL', 'Docker', 'Redis', 'Next.js']
      }
    };

    const report = compareSkillsAgainstRoleStandards(sampleResume);

    assert.equal(report.resolvedRoleTitle, 'Full Stack AI Engineer');
    assert.ok(report.totalStandards >= 14);
    assert.ok(report.matchedCount >= 8);
    assert.ok(report.missingCount >= 4);
    assert.equal(report.matchedCount + report.missingCount, report.totalStandards);

    const matchedNames = report.matchedKeywords.map((k) => k.keyword);
    const missingNames = report.missingKeywords.map((k) => k.keyword);

    assert.ok(matchedNames.includes('Python'));
    assert.ok(matchedNames.includes('React'));
    assert.ok(missingNames.includes('AWS'));
    assert.ok(missingNames.includes('Kubernetes'));
    assert.ok(report.categoryBreakdown.length >= 4);
  });

  it('supports switching target job title benchmark to Frontend Architect or Backend Developer', () => {
    const frontendStandard = resolveIndustryRoleStandard('Staff Frontend Architect');
    assert.equal(frontendStandard.roleTitle, 'Frontend Architect');

    const report = compareSkillsAgainstRoleStandards(
      {
        candidateName: 'Elena Rostova',
        targetRole: 'Frontend Architect',
        skills: { all: ['TypeScript', 'JavaScript', 'React', 'TailwindCSS'] }
      },
      'Frontend Architect'
    );

    assert.equal(report.resolvedRoleTitle, 'Frontend Architect');
    const missingNames = report.missingKeywords.map((k) => k.keyword);
    assert.ok(missingNames.includes('Playwright'));
    assert.ok(missingNames.includes('GraphQL'));
  });
});

describe('generatePersonalizedCoverLetter', () => {
  it('generates a personalized cover letter weaving analyzed resume skills and target JD text across tones', () => {
    const sampleResume = {
      candidateName: 'Alex Chen',
      email: 'alex.chen@dev.io',
      phone: '+1 (555) 234-8901',
      targetRole: 'Full Stack AI Engineer',
      experienceYears: 5,
      overallScore: 88,
      skills: {
        all: ['Python', 'TypeScript', 'React', 'FastAPI', 'PostgreSQL', 'Docker']
      },
      sampleRewrite: {
        after:
          'Architected high-throughput REST APIs in FastAPI & PostgreSQL, reducing p95 response latency by 42%.'
      }
    };

    const jdText = `We are hiring a Senior AI Platform Engineer at NeuralScale AI to build React, TypeScript, and FastAPI services backed by PostgreSQL, Docker, and Kubernetes.`;

    const letter = generatePersonalizedCoverLetter(sampleResume, {
      jdText,
      targetRole: 'Senior AI Platform Engineer',
      companyName: 'NeuralScale AI',
      hiringManager: 'Engineering Hiring Committee',
      tone: 'technical'
    });

    assert.equal(letter.candidateName, 'Alex Chen');
    assert.equal(letter.targetRole, 'Senior AI Platform Engineer');
    assert.equal(letter.companyName, 'NeuralScale AI');
    assert.equal(letter.paragraphs.length, 4);
    assert.ok(letter.coverLetterText.includes('Dear Engineering Hiring Committee,'));
    assert.ok(letter.coverLetterText.includes('NeuralScale AI'));
    assert.ok(letter.coverLetterText.includes('Senior AI Platform Engineer'));
    assert.ok(letter.coverLetterText.includes('FastAPI'));
    assert.ok(letter.coverLetterText.includes('reducing p95 response latency by 42%'));
    assert.ok(letter.wordCount > 120);
    assert.ok(letter.matchedJdSkills.includes('React'));

    const execLetter = generatePersonalizedCoverLetter(sampleResume, {
      jdText,
      targetRole: 'Senior AI Platform Engineer',
      companyName: 'NeuralScale AI',
      tone: 'executive'
    });
    assert.equal(execLetter.toneLabel, 'Executive & Strategic Leadership');
    assert.notEqual(execLetter.coverLetterText, letter.coverLetterText);
  });
});
