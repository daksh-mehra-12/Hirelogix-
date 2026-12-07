import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJobSearchHistoryEntry,
  computeSkillDemandTrends
} from './skillDemandTrends';

test('buildJobSearchHistoryEntry extracts top skills, missing skills, and average match score', () => {
  const sampleJobs = [
    {
      id: 'j1',
      title: 'Senior ML Engineer',
      match_score: 82,
      skills: ['Python', 'PyTorch', 'Kubernetes', 'AWS']
    },
    {
      id: 'j2',
      title: 'AI Platform Engineer',
      match_score: 74,
      skills: ['Python', 'Docker', 'Kubernetes', 'FastAPI']
    },
    {
      id: 'j3',
      title: 'Applied AI Engineer',
      match_score: 78,
      skills: ['Python', 'FastAPI', 'AWS']
    }
  ];

  const entry = buildJobSearchHistoryEntry('ML Engineer', 'Bengaluru', sampleJobs, ['Python', 'FastAPI']);
  assert.equal(entry.role, 'ML Engineer');
  assert.equal(entry.location, 'Bengaluru');
  assert.equal(entry.jobCount, 3);
  assert.equal(entry.avgMatchScore, 78);
  assert.equal(entry.topSkills[0].skill, 'Python');
  assert.equal(entry.topSkills[0].demandPct, 100);
  assert.ok(entry.missingSkills.some((m) => m.skill === 'Kubernetes'));
  assert.ok(!entry.missingSkills.some((m) => m.skill === 'Python'));
});

test('computeSkillDemandTrends computes demand vs readiness and identifies top skill gap', () => {
  const history = [
    {
      id: 'h1',
      role: 'AI Engineer',
      location: 'India',
      timestamp: '2026-11-28T10:00:00.000Z',
      jobCount: 15,
      avgMatchScore: 68,
      topSkills: [
        { skill: 'Python', count: 14, demandPct: 93 },
        { skill: 'Kubernetes', count: 12, demandPct: 80 },
        { skill: 'Docker', count: 10, demandPct: 67 }
      ],
      missingSkills: [{ skill: 'Kubernetes', count: 12, demandPct: 80 }]
    },
    {
      id: 'h2',
      role: 'Full Stack Engineer',
      location: 'Remote',
      timestamp: '2026-12-01T10:00:00.000Z',
      jobCount: 20,
      avgMatchScore: 84,
      topSkills: [
        { skill: 'Python', count: 16, demandPct: 80 },
        { skill: 'React', count: 18, demandPct: 90 },
        { skill: 'Kubernetes', count: 14, demandPct: 70 }
      ],
      missingSkills: [{ skill: 'Kubernetes', count: 14, demandPct: 70 }]
    }
  ];

  const summary = computeSkillDemandTrends({
    searchHistory: history,
    activeResume: {
      overallScore: 88,
      skills: { all: ['Python', 'React', 'Docker'] }
    }
  });

  assert.equal(summary.searchCount, 2);
  assert.equal(summary.totalPostingsAnalyzed, 35);
  assert.equal(summary.progressionSeries.length, 2);
  assert.equal(summary.topGapSkill, 'Kubernetes');
  assert.ok(summary.availableRoleFilters.includes('AI Engineer'));
  assert.ok(summary.availableRoleFilters.includes('Full Stack Engineer'));

  const k8s = summary.demandSeries.find((d) => d.skill === 'Kubernetes');
  assert.ok(k8s);
  assert.equal(k8s.isVerified, false);
  assert.ok(k8s.skillGap > 0);
});

test('computeSkillDemandTrends returns empty datasets with zero fabricated baseline when history is empty', () => {
  const emptySummary = computeSkillDemandTrends({
    searchHistory: [],
    liveJobs: [],
    profileSkills: ['Python', 'React']
  });
  assert.equal(emptySummary.demandSeries.length, 0);
  assert.equal(emptySummary.progressionSeries.length, 0);
  assert.equal(emptySummary.searchCount, 0);
  assert.equal(emptySummary.topGapSkill, null);
});
