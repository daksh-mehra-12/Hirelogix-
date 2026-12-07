// Pure modular widget state & high-level executive insights engine for DashboardView

export const DASHBOARD_WIDGET_DEFINITIONS = [
  {
    id: 'library',
    sectionKey: 'library',
    title: 'Uploaded Resume Library & Tag Organizer',
    subtitle: 'Manage uploaded versions, filter by Targeted/Draft/Final tags, and export PDF reports.',
    category: 'core',
    badgeLabel: 'Core Workspace',
    defaultInFocus: false,
    defaultInBalanced: true
  },
  {
    id: 'skill_footprint',
    sectionKey: 'skills',
    title: 'Skill Footprint & Recurrent Gap Telemetry',
    subtitle: 'Cross-resume competency frequency and most common structural/keyword gaps.',
    category: 'advanced',
    badgeLabel: 'Advanced Telemetry',
    defaultInFocus: false,
    defaultInBalanced: false
  },
  {
    id: 'visual_analytics',
    sectionKey: 'analytics',
    title: 'Visual Analytics: Score Trajectory & D3 Industry Heatmap',
    subtitle: 'Interactive D3 skill-vs-industry demand matrix and multi-version ATS score growth chart.',
    category: 'advanced',
    badgeLabel: 'Advanced D3 Metrics',
    defaultInFocus: false,
    defaultInBalanced: false
  },
  {
    id: 'version_compare',
    sectionKey: 'compare',
    title: 'Side-by-Side Resume Version Comparison',
    subtitle: 'Diff two resume versions across dimensional sub-scores, added skills, and resolved gaps.',
    category: 'advanced',
    badgeLabel: 'Advanced Diff Tool',
    defaultInFocus: false,
    defaultInBalanced: false
  },
  {
    id: 'market_sync',
    sectionKey: 'opportunities',
    title: 'Market Sync & Live Role Fit Opportunities',
    subtitle: 'Benchmark your active resume against live market roles and LinkedIn demand signals.',
    category: 'advanced',
    badgeLabel: 'Market Intelligence',
    defaultInFocus: false,
    defaultInBalanced: false
  }
];

export const WIDGET_LAYOUT_PRESETS = {
  focus: {
    id: 'focus',
    label: 'High-Level Focus',
    description: 'Prioritizes top-level insights and collapses advanced metric widgets until needed.'
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced Workspace',
    description: 'Expands Document Library while keeping advanced D3 & diff widgets collapsible.'
  },
  expanded: {
    id: 'expanded',
    label: 'Expand All Metrics',
    description: 'Opens all core and advanced analytical widgets simultaneously.'
  }
};

const WIDGET_STORAGE_KEY = 'hirelogix_dashboard_widgets_v1';

/**
 * Returns a map of widgetId -> boolean (whether expanded) for a given preset.
 */
export function buildWidgetStateForPreset(preset = 'focus') {
  const normalizedPreset = WIDGET_LAYOUT_PRESETS[preset] ? preset : 'focus';
  const expandedMap = {};

  for (const widget of DASHBOARD_WIDGET_DEFINITIONS) {
    if (normalizedPreset === 'expanded') {
      expandedMap[widget.id] = true;
    } else if (normalizedPreset === 'balanced') {
      expandedMap[widget.id] = Boolean(widget.defaultInBalanced);
    } else {
      expandedMap[widget.id] = Boolean(widget.defaultInFocus);
    }
  }

  return {
    preset: normalizedPreset,
    expanded: expandedMap,
    advancedScannerExpanded: normalizedPreset === 'expanded'
  };
}

/**
 * Toggles a single widget's expanded state cleanly.
 */
export function toggleWidgetExpansion(currentState, widgetId) {
  const base = currentState && currentState.expanded
    ? currentState
    : buildWidgetStateForPreset('focus');

  const currentVal = Boolean(base.expanded[widgetId]);
  const nextExpanded = {
    ...base.expanded,
    [widgetId]: !currentVal
  };

  const allOpen = DASHBOARD_WIDGET_DEFINITIONS.every((w) => Boolean(nextExpanded[w.id]));
  const allClosed = DASHBOARD_WIDGET_DEFINITIONS.every((w) => !nextExpanded[w.id]);

  let nextPreset = 'balanced';
  if (allOpen) nextPreset = 'expanded';
  else if (allClosed) nextPreset = 'focus';

  return {
    ...base,
    preset: nextPreset,
    expanded: nextExpanded
  };
}

/**
 * Expands the widget matching a workspace section tab ('library' | 'analytics' | 'compare' | 'opportunities')
 * and returns the updated state + target widget ID.
 */
export function activateWorkspaceSectionWidget(currentState, sectionKey) {
  const base = currentState && currentState.expanded
    ? currentState
    : buildWidgetStateForPreset('focus');

  const matchedWidget =
    DASHBOARD_WIDGET_DEFINITIONS.find((w) => w.sectionKey === sectionKey || w.id === sectionKey) ||
    DASHBOARD_WIDGET_DEFINITIONS[0];

  return {
    widgetId: matchedWidget.id,
    state: {
      ...base,
      expanded: {
        ...base.expanded,
        [matchedWidget.id]: true
      }
    }
  };
}

/**
 * Computes concise, authentic high-level insights and per-widget summary pills
 * so users immediately see key takeaways even when advanced cards are collapsed.
 */
export function computeDashboardWidgetSummaries(resumeStats = {}, activeResume = null, jobs = []) {
  const totalResumes = Number(resumeStats?.totalResumes) || 0;
  const avgScore = Number(resumeStats?.averageScore) || 0;
  const topScore = Number(resumeStats?.topScore) || 0;
  const readyCount = Number(resumeStats?.exceptionalCount) || 0;
  const recentList = Array.isArray(resumeStats?.recentList) ? resumeStats.recentList : [];

  const targetResume = activeResume || recentList[0] || null;
  const skillCount = targetResume?.skills?.all?.length || targetResume?.skills?.count || 0;
  const gapsCount = Array.isArray(targetResume?.gaps)
    ? targetResume.gaps.length
    : Number(targetResume?.gapsCount) || 0;

  // Compute score progression delta if at least 2 scans exist
  let scoreDelta = null;
  if (recentList.length >= 2) {
    const latest = Number(recentList[0]?.overallScore) || 0;
    const previous = Number(recentList[1]?.overallScore) || 0;
    scoreDelta = latest - previous;
  }

  let executiveHeadline = 'Upload or paste a resume to unlock personalized ATS & AI diagnostics.';
  let executiveActionHint = 'Zero pre-seeded fake data — all metrics derive strictly from your uploaded documents.';
  let readinessTier = 'Awaiting Scan';

  if (totalResumes > 0 && targetResume) {
    const score = Number(targetResume.overallScore) || avgScore;
    if (score >= 85) {
      readinessTier = 'Interview Ready';
      executiveHeadline = `${targetResume.candidateName} is scoring ${score}% (${targetResume.scoreRating || 'Strong'}) for ${targetResume.targetRole || 'Target Role'}.`;
      executiveActionHint =
        gapsCount > 0
          ? `${skillCount} verified skills extracted. Resolve ${gapsCount} remaining gap${gapsCount === 1 ? '' : 's'} or export your tailored PDF.`
          : `${skillCount} verified skills aligned with ATS standards. Ready for export or application.`;
    } else {
      readinessTier = score >= 70 ? 'Competitive • Needs Polish' : 'Optimization Recommended';
      executiveHeadline = `${targetResume.candidateName} scored ${score}% with ${gapsCount} high-leverage improvement area${gapsCount === 1 ? '' : 's'} detected.`;
      executiveActionHint = `Use 1-Click "AI Smart Fix & Upgrade" to convert passive bullets into quantified STAR achievements.`;
    }
  }

  const topSkillName = resumeStats?.topSkills?.[0]?.skill || null;
  const topGapTitle = resumeStats?.mostFrequentGaps?.[0]?.title || null;
  const matchedJobsCount = Array.isArray(jobs) ? jobs.length : 0;

  return {
    hasData: totalResumes > 0,
    readinessTier,
    executiveHeadline,
    executiveActionHint,
    scoreDelta,
    widgetPills: {
      library:
        totalResumes > 0
          ? `${totalResumes} Document${totalResumes === 1 ? '' : 's'} • Peak ${topScore}%`
          : '0 Documents',
      skill_footprint:
        totalResumes > 0
          ? `${skillCount} Verified Skills${topSkillName ? ` • Top: ${topSkillName}` : ''}`
          : 'No Skills Extracted Yet',
      visual_analytics:
        totalResumes > 0
          ? `Avg ${avgScore}% • D3 Matrix & Trend`
          : 'Awaiting Scan Data',
      version_compare:
        recentList.length >= 2
          ? `${recentList.length} Versions${scoreDelta !== null ? ` (${scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts latest)` : ''}`
          : recentList.length === 1
          ? '1 Version (Save another to diff)'
          : 'Requires 2+ Versions',
      market_sync:
        matchedJobsCount > 0
          ? `${matchedJobsCount} Active Roles Matched`
          : targetResume?.targetRole
          ? `Role: ${targetResume.targetRole}`
          : 'Live Role Alignment'
    },
    quickMetrics: {
      totalResumes,
      avgScore,
      topScore,
      readyCount,
      skillCount,
      gapsCount,
      topGapTitle
    }
  };
}

export function loadSavedWidgetState() {
  try {
    const raw = localStorage.getItem(WIDGET_STORAGE_KEY);
    if (!raw) return buildWidgetStateForPreset('focus');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.expanded !== 'object') {
      return buildWidgetStateForPreset('focus');
    }
    return parsed;
  } catch {
    return buildWidgetStateForPreset('focus');
  }
}

export function saveWidgetState(state) {
  try {
    localStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}
