import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMockLinkedInProfile,
  compareResumeWithMarketTrends,
  computeSessionProgressSummary,
  getMarketBenchmarkForRole
} from './linkedinSync.js';

describe('linkedinSync service layer', () => {
  it('resolves market benchmarks accurately by role title', () => {
    const aiBench = getMarketBenchmarkForRole('Full Stack AI Engineer');
    assert.equal(aiBench.role, 'Full Stack AI Engineer');
    assert.equal(aiBench.marketMedianScore, 76);

    const feBench = getMarketBenchmarkForRole('Senior Frontend Architect');
    assert.equal(feBench.role, 'Frontend Architect');

    const beBench = getMarketBenchmarkForRole('Distributed Backend Engineer');
    assert.equal(beBench.role, 'Backend Engineer');
  });

  it('builds an authentic LinkedIn benchmark profile strictly from verified resume skills', () => {
    const profile = buildMockLinkedInProfile({
      candidateName: 'Alex Chen',
      targetRole: 'Full Stack AI Engineer',
      skills: { all: ['Python', 'React', 'TypeScript'] }
    });

    assert.equal(profile.candidateName, 'Alex Chen');
    assert.ok(profile.handle.includes('alex-chen'));
    assert.ok(Array.isArray(profile.topEndorsedSkills));
    assert.equal(profile.topEndorsedSkills.length, 3);
    assert.equal(profile.verifiedSkillsCount, 3);
    assert.equal(profile.topEndorsedSkills[0].verifiedInResume, true);
  });

  it('compares resume analysis results against job market trends and LinkedIn profile', () => {
    const resume = {
      candidateName: 'Alex Chen',
      targetRole: 'Full Stack AI Engineer',
      overallScore: 88,
      scores: { skills: 92, impact: 86, devops: 84, layout: 95, keywords: 90 },
      skills: {
        all: ['Python', 'TypeScript', 'React', 'FastAPI', 'Docker', 'PostgreSQL']
      }
    };

    const linkedIn = buildMockLinkedInProfile(resume);
    const comparison = compareResumeWithMarketTrends(resume, linkedIn);

    assert.equal(comparison.overallScore, 88);
    assert.equal(comparison.scoreDeltaVsMarket, 12); // 88 - 76
    assert.ok(comparison.matchedTrendingSkills.length >= 6);
    assert.ok(comparison.missingTrendingSkills.length >= 2);
    assert.equal(comparison.linkedInOnlySkills.length, 0);
    assert.equal(comparison.dimensionComparisons.length, 5);
    assert.ok(comparison.profileParityScore >= 45);
  });

  it('computes chronological session progress over time for the History drawer', () => {
    const sessions = [
      {
        id: 's_newest',
        candidateName: 'Alex Chen',
        analyzedAt: '2026-10-31T12:00:00.000Z',
        overallScore: 88,
        skills: { all: ['Python', 'React', 'Docker', 'FastAPI'] }
      },
      {
        id: 's_middle',
        candidateName: 'Priya Sharma',
        analyzedAt: '2026-10-30T12:00:00.000Z',
        overallScore: 82,
        skills: { all: ['TypeScript', 'React'] }
      },
      {
        id: 's_oldest',
        candidateName: 'David Kim',
        analyzedAt: '2026-10-28T12:00:00.000Z',
        overallScore: 74,
        skills: { all: ['Python', 'SQL'] }
      }
    ];

    const summary = computeSessionProgressSummary(sessions, 's_middle');
    assert.equal(summary.totalScans, 3);
    assert.equal(summary.overallScoreGain, 14); // 88 - 74
    assert.equal(summary.peakScore, 88);
    assert.equal(summary.averageScore, 81);
    assert.equal(summary.activeSession.id, 's_middle');
    // Newest session has deltaFromPrev = +6 (88 - 82)
    assert.equal(summary.enrichedSessions[0].deltaFromPrev, 6);
    assert.equal(summary.enrichedSessions[0].isPersonalBest, true);
  });
});
