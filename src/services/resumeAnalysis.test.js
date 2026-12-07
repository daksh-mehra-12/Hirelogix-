import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeResumeMock,
  buildIntelligentResumeUpgrade,
  getResumeStatistics
} from './resumeAnalysis.js';

test('analyzeResumeMock correctly extracts skills from text', () => {
  const sampleResume = `
    Jane Doe
    jane.doe@example.com | +1 555 123 4567
    Summary: Experienced Python developer with 4 years building scalable web services.
    Skills: Python, React, TypeScript, FastAPI, PostgreSQL, Docker, Redis.
    Experience:
    Software Engineer - TechCorp (2022 - Present)
    - Developed API microservices using Python and FastAPI.
    - Managed PostgreSQL database tables and Redis caching layers.
  `;

  const result = analyzeResumeMock(sampleResume, 'Jane_Doe_Resume.pdf');

  assert.equal(result.candidateName, 'Jane Doe');
  assert.equal(result.email, 'jane.doe@example.com');
  assert.ok(result.skills.all.includes('Python'));
  assert.ok(result.skills.all.includes('React'));
  assert.ok(result.skills.all.includes('FastAPI'));
  assert.ok(result.skills.all.includes('PostgreSQL'));
  assert.ok(result.overallScore >= 60 && result.overallScore <= 100);
  assert.ok(Array.isArray(result.gaps));
  assert.ok(result.gaps.length > 0);
  assert.ok(result.sampleRewrite.after.length > 20);
  assert.ok(result.aiExecutiveDiagnostic.length > 20);
});

test('analyzeResumeMock does not invent fake skills when input text is empty', () => {
  const result = analyzeResumeMock('', 'John_Smith_Senior_Engineer.pdf');
  assert.equal(result.candidateName, 'John Smith Senior Engineer');
  assert.ok(result.overallScore > 0);
  assert.equal(result.skills.all.length, 0);
});

test('buildIntelligentResumeUpgrade strengthens passive resume text without fabricating fake metrics', () => {
  const baseResume = analyzeResumeMock(
    `Marcus Vance\nmarcus@dev.io\nSkills: Python, Django, PostgreSQL\nExperience:\n- Worked on API endpoints.`,
    'Marcus_Vance.txt'
  );
  const upgraded = buildIntelligentResumeUpgrade(baseResume);
  assert.ok(upgraded.optimizedResumeText.includes('Marcus Vance'));
  assert.ok(upgraded.optimizedResumeText.includes('STAR TEMPLATE'));
  assert.equal(upgraded.optimizedResumeText.includes('42%'), false);
  assert.equal(upgraded.optimizedResumeText.includes('15,000+'), false);
  assert.equal(upgraded.addedSkills.length, 0);
  assert.ok(upgraded.improvementSummary.length > 20);
  assert.ok(Array.isArray(upgraded.bulletUpgrades));
  assert.equal(upgraded.bulletUpgrades.length, 1);
});

test('getResumeStatistics aggregates scores and skill distribution properly', () => {
  const mockList = [
    {
      id: '1',
      overallScore: 90,
      skills: { all: ['Python', 'Docker', 'React'] },
      gaps: [{ title: 'Lack of Quantifiable Outcomes' }]
    },
    {
      id: '2',
      overallScore: 80,
      skills: { all: ['Python', 'SQL'] },
      gaps: [{ title: 'Lack of Quantifiable Outcomes' }, { title: 'Limited Cloud Experience' }]
    },
    {
      id: '3',
      overallScore: 70,
      skills: { all: ['React', 'JavaScript'] },
      gaps: [{ title: 'Automated Testing Not Emphasized' }]
    }
  ];

  const stats = getResumeStatistics(mockList);

  assert.equal(stats.totalResumes, 3);
  assert.equal(stats.averageScore, 80); // (90 + 80 + 70) / 3 = 80
  assert.equal(stats.topScore, 90);
  assert.equal(stats.lowestScore, 70);
  assert.equal(stats.exceptionalCount, 2); // >= 80 (90, 80)
  assert.equal(stats.competitiveCount, 1); // 70

  // Top skill should be Python or React (count: 2)
  const pythonSkill = stats.topSkills.find(s => s.skill === 'Python');
  assert.ok(pythonSkill);
  assert.equal(pythonSkill.count, 2);

  // Most frequent gap should be Lack of Quantifiable Outcomes (count: 2)
  const topGap = stats.mostFrequentGaps.find(g => g.title === 'Lack of Quantifiable Outcomes');
  assert.ok(topGap);
  assert.equal(topGap.count, 2);
});
