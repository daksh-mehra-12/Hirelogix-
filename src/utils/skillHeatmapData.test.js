import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSkillIndustryHeatmapData,
  computeScanningTelemetry
} from './skillHeatmapData.js';

describe('buildSkillIndustryHeatmapData', () => {
  it('generates 30 structured cells across 5 industry domains and classifies high-demand vs underskilled areas', () => {
    const sampleResume = {
      candidateName: 'Alex Chen',
      targetRole: 'Full Stack AI Engineer',
      skills: {
        all: ['Python', 'TypeScript', 'React', 'FastAPI', 'Docker', 'PostgreSQL']
      }
    };

    const heatmap = buildSkillIndustryHeatmapData(sampleResume, [sampleResume], 'all');
    assert.equal(heatmap.totalSkillsEvaluated, 30);
    assert.equal(heatmap.domains.length, 5);
    assert.equal(heatmap.verifiedCount, 6);
    assert.equal(heatmap.highDemandStrengthsCount, 6);
    assert.ok(heatmap.underskilledHighDemandCount >= 5);
    assert.ok(heatmap.industryAlignmentScore > 0);

    const pythonCell = heatmap.cells.find((c) => c.skill === 'Python');
    assert.equal(pythonCell.isVerified, true);
    assert.equal(pythonCell.status, 'high-demand-strength');
    assert.equal(pythonCell.dimmed, false);

    const k8sCell = heatmap.cells.find((c) => c.skill === 'Kubernetes');
    assert.equal(k8sCell.isVerified, false);
    assert.equal(k8sCell.status, 'underskilled-high-demand');
  });

  it('applies filterMode dimming accurately for underskilled vs strengths', () => {
    const sampleResume = {
      candidateName: 'Alex Chen',
      skills: { all: ['Python', 'React'] }
    };

    const underskilledView = buildSkillIndustryHeatmapData(
      sampleResume,
      [sampleResume],
      'underskilled'
    );
    const pythonCell = underskilledView.cells.find((c) => c.skill === 'Python');
    const dockerCell = underskilledView.cells.find((c) => c.skill === 'Docker');

    assert.equal(pythonCell.dimmed, true);
    assert.equal(dockerCell.dimmed, false);
  });
});

describe('computeScanningTelemetry', () => {
  it('maps scanning progress percentages to stages 1 through 4 accurately', () => {
    const s1 = computeScanningTelemetry(10, 'Alex_Resume.pdf');
    assert.equal(s1.stageIndex, 1);
    assert.equal(s1.clampedProgress, 10);
    assert.ok(s1.stageDetail.includes('Alex_Resume.pdf'));

    const s2 = computeScanningTelemetry(35, 'Alex_Resume.pdf');
    assert.equal(s2.stageIndex, 2);

    const s3 = computeScanningTelemetry(60, 'Alex_Resume.pdf');
    assert.equal(s3.stageIndex, 3);

    const s4 = computeScanningTelemetry(92, 'Alex_Resume.pdf');
    assert.equal(s4.stageIndex, 4);
    assert.equal(s4.clampedProgress, 92);
  });
});
