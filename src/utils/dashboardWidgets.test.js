import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWidgetStateForPreset,
  toggleWidgetExpansion,
  activateWorkspaceSectionWidget,
  computeDashboardWidgetSummaries
} from './dashboardWidgets.js';

test('buildWidgetStateForPreset sets collapsed advanced widgets in focus mode and expands all in expanded mode', () => {
  const focusState = buildWidgetStateForPreset('focus');
  assert.equal(focusState.preset, 'focus');
  assert.equal(focusState.expanded.library, false);
  assert.equal(focusState.expanded.visual_analytics, false);
  assert.equal(focusState.expanded.version_compare, false);
  assert.equal(focusState.advancedScannerExpanded, false);

  const balancedState = buildWidgetStateForPreset('balanced');
  assert.equal(balancedState.preset, 'balanced');
  assert.equal(balancedState.expanded.library, true);
  assert.equal(balancedState.expanded.visual_analytics, false);

  const expandedState = buildWidgetStateForPreset('expanded');
  assert.equal(expandedState.preset, 'expanded');
  assert.equal(expandedState.expanded.library, true);
  assert.equal(expandedState.expanded.skill_footprint, true);
  assert.equal(expandedState.expanded.visual_analytics, true);
  assert.equal(expandedState.expanded.version_compare, true);
  assert.equal(expandedState.expanded.market_sync, true);
  assert.equal(expandedState.advancedScannerExpanded, true);
});

test('toggleWidgetExpansion toggles a single widget and updates preset label accurately', () => {
  let state = buildWidgetStateForPreset('focus');
  state = toggleWidgetExpansion(state, 'visual_analytics');
  assert.equal(state.expanded.visual_analytics, true);
  assert.equal(state.preset, 'balanced');

  state = toggleWidgetExpansion(state, 'visual_analytics');
  assert.equal(state.expanded.visual_analytics, false);
  assert.equal(state.preset, 'focus');
});

test('activateWorkspaceSectionWidget maps section keys to their modular widget and expands it', () => {
  const initial = buildWidgetStateForPreset('focus');
  const { widgetId, state } = activateWorkspaceSectionWidget(initial, 'compare');
  assert.equal(widgetId, 'version_compare');
  assert.equal(state.expanded.version_compare, true);
  assert.equal(state.expanded.visual_analytics, false);
});

test('computeDashboardWidgetSummaries returns clean zero-state and accurate post-scan insights', () => {
  const zeroSummary = computeDashboardWidgetSummaries({
    totalResumes: 0,
    averageScore: 0,
    topScore: 0,
    exceptionalCount: 0,
    recentList: []
  });

  assert.equal(zeroSummary.hasData, false);
  assert.equal(zeroSummary.readinessTier, 'Awaiting Scan');
  assert.equal(zeroSummary.widgetPills.library, '0 Documents');

  const postUploadSummary = computeDashboardWidgetSummaries(
    {
      totalResumes: 2,
      averageScore: 89,
      topScore: 95,
      exceptionalCount: 2,
      recentList: [
        {
          id: 'res_2',
          candidateName: 'Marcus Vance',
          targetRole: 'Backend Developer',
          overallScore: 95,
          scoreRating: 'Exceptional Match',
          skills: { all: ['Python', 'Django', 'PostgreSQL', 'Docker', 'AWS'] },
          gaps: [{ title: 'Add CI/CD metrics' }]
        },
        {
          id: 'res_1',
          candidateName: 'Marcus Vance',
          targetRole: 'Backend Developer',
          overallScore: 83,
          scoreRating: 'Strong Match',
          skills: { all: ['Python', 'Django', 'PostgreSQL'] },
          gaps: [{ title: 'Quantify impact' }, { title: 'Add Cloud' }]
        }
      ],
      topSkills: [{ skill: 'Python', count: 2, percentage: 100 }],
      mostFrequentGaps: [{ title: 'Add CI/CD metrics', count: 1, percentage: 50 }]
    },
    null,
    [{ id: 'job_1', title: 'Senior Backend Engineer' }]
  );

  assert.equal(postUploadSummary.hasData, true);
  assert.equal(postUploadSummary.readinessTier, 'Interview Ready');
  assert.equal(postUploadSummary.scoreDelta, 12);
  assert.ok(postUploadSummary.executiveHeadline.includes('Marcus Vance'));
  assert.ok(postUploadSummary.widgetPills.library.includes('2 Documents'));
  assert.ok(postUploadSummary.widgetPills.version_compare.includes('+12 pts'));
});
