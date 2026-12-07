import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getScoreMetricExplainer,
  getHeatmapClusterExplainer,
  createResumeRewriteVersion,
  buildResumeVersionGroups,
  RESUME_WORKFLOW_SHORTCUTS,
  resolveResumeKeyboardShortcut,
  buildHistoryD3TrajectoryData
} from './metricExplainersAndVersions.js';

describe('getScoreMetricExplainer', () => {
  it('returns detailed explainer for core resume score dimensions with status band', () => {
    const impactExplainer = getScoreMetricExplainer('impact', 86);
    assert.equal(impactExplainer.key, 'impact');
    assert.equal(impactExplainer.title, 'Quantified STAR Impact');
    assert.equal(impactExplainer.weightLabel, '25% of Overall Score');
    assert.equal(impactExplainer.scoreValue, 86);
    assert.equal(impactExplainer.statusBand, 'Exceptional (86%)');
    assert.equal(impactExplainer.statusColor, 'emerald');
    assert.ok(impactExplainer.formula.includes('Action Verbs'));
  });

  it('normalizes alias keys like quantifiable_impact and keyword_match accurately', () => {
    const kwExplainer = getScoreMetricExplainer('keyword_match', 72);
    assert.equal(kwExplainer.key, 'keywords');
    assert.equal(kwExplainer.title, 'Target Role Keyword Alignment');
    assert.equal(kwExplainer.statusBand, 'Competitive (72%)');
    assert.equal(kwExplainer.statusColor, 'amber');
  });
});

describe('getHeatmapClusterExplainer', () => {
  it('returns domain cluster explainer when given a domain string', () => {
    const cluster = getHeatmapClusterExplainer('Cloud & DevOps');
    assert.equal(cluster.title, 'Cloud & DevOps Infrastructure Cluster');
    assert.ok(cluster.summary.includes('AWS, Docker, Kubernetes'));
    assert.ok(cluster.formula.includes('Cluster Alignment'));
  });

  it('returns cell-level demand vs signal explainer when given a heatmap cell object', () => {
    const gapCell = {
      id: 'cell_k8s',
      domain: 'Cloud & DevOps',
      skill: 'Kubernetes',
      industryDemand: 88,
      isVerified: false,
      candidateStrength: 0,
      status: 'underskilled-high-demand',
      statusLabel: 'High-Demand Gap'
    };
    const cellExplainer = getHeatmapClusterExplainer(gapCell);
    assert.equal(cellExplainer.title, 'Kubernetes — Cloud & DevOps Cluster');
    assert.ok(cellExplainer.summary.includes('88% of employers'));
    assert.ok(cellExplainer.actionableAdvice.includes('High ROI Rewrite Target'));
  });
});

describe('createResumeRewriteVersion & buildResumeVersionGroups', () => {
  it('creates a new version of an existing resume and tracks how specific rewrites boost scores and resolve gaps', () => {
    const baseResume = {
      id: 'res_david_v1',
      resumeGroupId: 'group_david_kim',
      versionNumber: 1,
      candidateName: 'David Kim',
      targetRole: 'Backend Engineer',
      analyzedAt: '2026-10-28T10:00:00.000Z',
      overallScore: 74,
      scores: { skills: 78, impact: 65, devops: 70, layout: 88, keywords: 75 },
      skills: {
        all: ['Python', 'SQL', 'PostgreSQL', 'Django', 'Docker', 'Git'],
        count: 6
      },
      gaps: [
        { id: 'metrics_gap', title: 'Lack of Quantifiable Outcomes', severity: 'High' },
        { id: 'testing_gap', title: 'Automated Testing & QA Not Emphasized', severity: 'Medium' }
      ],
      gapsCount: 2
    };

    const v2 = createResumeRewriteVersion(baseResume, {
      versionLabel: 'v2.0 — STAR Metrics & Pytest Rewrite',
      rewriteNote: 'Rewrote 3 backend bullets with p95 latency metrics and added Pytest & Kubernetes',
      addedSkills: ['Pytest', 'Kubernetes'],
      starBulletsAdded: 3,
      summaryOptimized: true
    });

    assert.equal(v2.resumeGroupId, 'group_david_kim');
    assert.equal(v2.parentResumeId, 'res_david_v1');
    assert.equal(v2.versionNumber, 2);
    assert.ok(v2.overallScore > baseResume.overallScore);
    assert.ok(v2.scores.impact > baseResume.scores.impact);
    assert.ok(v2.scores.skills > baseResume.scores.skills);
    assert.ok(v2.skills.all.includes('Kubernetes'));
    assert.ok(v2.skills.all.includes('Pytest'));
    assert.equal(v2.gaps.length, 0); // Both metrics and testing gaps resolved!
    assert.equal(v2.rewriteChanges.resolvedGapsCount, 2);

    const groups = buildResumeVersionGroups([v2, baseResume]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].groupId, 'group_david_kim');
    assert.equal(groups[0].versionCount, 2);
    assert.equal(groups[0].baselineScore, 74);
    assert.equal(groups[0].latestScore, v2.overallScore);
    assert.equal(groups[0].totalScoreGain, v2.overallScore - 74);
    assert.equal(groups[0].versions[0].versionTag, 'v1.0');
    assert.equal(groups[0].versions[1].versionTag, 'v2.0');
    assert.equal(groups[0].versions[1].deltaFromPrev, v2.overallScore - 74);
  });
});

describe('resolveResumeKeyboardShortcut', () => {
  it('matches Ctrl+S to save_version and Ctrl+E to open_export_modal', () => {
    assert.ok(RESUME_WORKFLOW_SHORTCUTS.length >= 4);

    const saveMatch = resolveResumeKeyboardShortcut({
      key: 's',
      ctrlKey: true,
      metaKey: false,
      altKey: false
    });
    assert.equal(saveMatch?.id, 'save_version');
    assert.equal(saveMatch?.combo, 'Ctrl+S');

    const exportMatch = resolveResumeKeyboardShortcut({
      key: 'E',
      ctrlKey: false,
      metaKey: true,
      altKey: false
    });
    assert.equal(exportMatch?.id, 'open_export_modal');
    assert.equal(exportMatch?.combo, 'Ctrl+E');

    const historyMatch = resolveResumeKeyboardShortcut({
      key: 'h',
      ctrlKey: true
    });
    assert.equal(historyMatch?.id, 'toggle_history_drawer');

    const plainKey = resolveResumeKeyboardShortcut({
      key: 's',
      ctrlKey: false,
      metaKey: false
    });
    assert.equal(plainKey, null);
  });
});

describe('buildHistoryD3TrajectoryData', () => {
  it('chronologically orders resume sessions and calculates growth trajectory metrics for D3 plotting', () => {
    const rawSessions = [
      {
        id: 'scan_3',
        candidateName: 'Alex Chen',
        targetRole: 'Full Stack AI Engineer',
        versionNumber: 3,
        versionLabel: 'v3.0 — Cloud & STAR Optimization',
        analyzedAt: '2026-11-16T08:00:00.000Z',
        overallScore: 91,
        scores: { skills: 94, impact: 89, devops: 86, keywords: 92 }
      },
      {
        id: 'scan_1',
        candidateName: 'Alex Chen',
        targetRole: 'Full Stack AI Engineer',
        versionNumber: 1,
        versionLabel: 'v1.0 — Baseline Upload',
        analyzedAt: '2026-11-10T08:00:00.000Z',
        overallScore: 73,
        scores: { skills: 76, impact: 68, devops: 70, keywords: 74 }
      },
      {
        id: 'scan_2',
        candidateName: 'Alex Chen',
        targetRole: 'Full Stack AI Engineer',
        versionNumber: 2,
        versionLabel: 'v2.0 — STAR Bullet Rewrite',
        analyzedAt: '2026-11-13T08:00:00.000Z',
        overallScore: 82,
        scores: { skills: 85, impact: 80, devops: 78, keywords: 83 }
      }
    ];

    const trajectory = buildHistoryD3TrajectoryData(rawSessions, 'scan_2');
    assert.equal(trajectory.points.length, 3);
    assert.equal(trajectory.baselineScore, 73);
    assert.equal(trajectory.latestScore, 91);
    assert.equal(trajectory.peakScore, 91);
    assert.equal(trajectory.netGrowth, 18);
    assert.equal(trajectory.avgVelocityPerVersion, 9);

    assert.equal(trajectory.points[0].id, 'scan_1');
    assert.equal(trajectory.points[0].deltaFromBaseline, 0);
    assert.equal(trajectory.points[1].id, 'scan_2');
    assert.equal(trajectory.points[1].deltaFromPrevious, 9);
    assert.equal(trajectory.points[1].isActive, true);
    assert.equal(trajectory.points[2].id, 'scan_3');
    assert.equal(trajectory.points[2].deltaFromBaseline, 18);
    assert.equal(trajectory.points[2].isPeak, true);
  });
});

