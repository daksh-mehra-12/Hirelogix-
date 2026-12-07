/**
 * Pure logic for:
 * 1. Detailed Metric Explainers (Resume Scores, Dimensional Breakdowns, and D3 Heatmap Clusters/Cells)
 * 2. Resume Version Lineage & Rewrite Impact Tracking in History Modal
 */

export const SCORE_METRIC_EXPLAINERS = {
  overall: {
    key: 'overall',
    title: 'Overall ATS Compatibility Score',
    weightLabel: '100% Composite Index',
    formula: '35% Skills + 25% Impact + 15% Cloud + 15% Keywords + 10% Layout',
    summary:
      'Composite index measuring how effectively your resume passes automated Applicant Tracking System (ATS) filters and engineering hiring manager rubrics.',
    benchmark: '80%+ enters the Recruiter Priority Shortlist tier.',
    improvementTip:
      'Combine verified technical stack keywords with quantified STAR bullet points to raise both keyword density and measurable impact.'
  },
  skills: {
    key: 'skills',
    title: 'Technical Skills Depth',
    weightLabel: '35% of Overall Score',
    formula: 'min(96, 30 + Verified Core Competencies × 8)',
    summary:
      'Evaluates the breadth and categorization of programming languages, frameworks, databases, and production tooling extracted from your resume.',
    benchmark: '85%+ indicates full-stack or deep domain specialization.',
    improvementTip:
      'Explicitly list primary languages, frameworks, and data stores in both your technical skills matrix and project experience bullets.'
  },
  impact: {
    key: 'impact',
    title: 'Quantified STAR Impact',
    weightLabel: '25% of Overall Score',
    formula: 'Action Verbs + Measurable Outcome Density (%, ms, RPS, $, users)',
    summary:
      'Measures whether experience bullets demonstrate concrete engineering outcomes (latency reduction, throughput gains, revenue, or scale) using the Situation-Task-Action-Result method.',
    benchmark: '80%+ requires at least 3 quantified outcome metrics across recent roles.',
    improvementTip:
      'Replace passive task descriptions ("Worked on APIs") with quantified outcomes ("Engineered FastAPI endpoints reducing p95 latency by 42%").'
  },
  devops: {
    key: 'devops',
    title: 'Cloud & Infrastructure Readiness',
    weightLabel: '15% of Overall Score',
    formula: 'Containerization (Docker/K8s) + Cloud Providers (AWS/GCP) + CI/CD Signals',
    summary:
      'Assesses production deployment maturity, including container orchestration, automated CI/CD pipelines, infrastructure-as-code, and cloud platforms.',
    benchmark: '80%+ requires 2+ verified cloud or DevOps competencies.',
    improvementTip:
      'Document how your code reaches production (e.g., Docker containers, GitHub Actions CI/CD, AWS/GCP services, or Terraform).'
  },
  layout: {
    key: 'layout',
    title: 'ATS Parseability & Document Layout',
    weightLabel: '10% of Overall Score',
    formula: 'Section Header Clarity + Chronological Parsing + Contact Extraction',
    summary:
      'Verifies that automated parsers can cleanly segment your contact metadata, work history, education, and skills without multi-column or graphic corruption.',
    benchmark: '90%+ ensures zero token loss across Workday, Greenhouse, and Lever parsers.',
    improvementTip:
      'Use standard section headings (Experience, Technical Skills, Education) and single-column text flow.'
  },
  keywords: {
    key: 'keywords',
    title: 'Target Role Keyword Alignment',
    weightLabel: '15% of Overall Score',
    formula: 'min(95, 45 + Role-Specific Domain Matches × 6)',
    summary:
      'Quantifies semantic overlap between your resume vocabulary and high-frequency requirements in live job descriptions for your target engineering role.',
    benchmark: '82%+ places your profile in the top quartile for role-specific keyword recall.',
    improvementTip:
      'Mirror exact domain terminology from target job descriptions (e.g., "Distributed Systems", "TypeScript", "PostgreSQL").'
  },
  average_ats: {
    key: 'average_ats',
    title: 'Portfolio Average ATS Score',
    weightLabel: 'Mean Across Saved Scans',
    formula: 'Sum(Overall ATS Scores) / Total Saved Resume Versions',
    summary:
      'Tracks your mean ATS compatibility across all uploaded resumes and iterative rewrites stored in your workspace.',
    benchmark: '80%+ indicates consistent shortlist readiness across iterations.',
    improvementTip:
      'Use the History Version Tracker to test bullet rewrites and monitor how each version raises your portfolio average.'
  },
  peak_score: {
    key: 'peak_score',
    title: 'Peak ATS Score Attained',
    weightLabel: 'Highest Recorded Version',
    formula: 'Max(Overall ATS Score across all saved resume versions)',
    summary:
      'Represents your strongest resume version to date across all baseline uploads and targeted STAR/keyword rewrites.',
    benchmark: '88%+ is rated Exceptional for senior and specialist engineering roles.',
    improvementTip:
      'Compare your Peak Score version against earlier baselines in the Split-Screen Comparison view to see which changes drove the gain.'
  },
  industry_alignment: {
    key: 'industry_alignment',
    title: 'Industry Demand Coverage Index',
    weightLabel: 'D3 Matrix Weighted Fit',
    formula: 'Weighted Sum(Verified Skill Demand) / Total 30-Skill Market Demand',
    summary:
      'Measures what percentage of high-demand industry skills across 5 core engineering domains are verified in the active resume.',
    benchmark: '55%+ indicates strong cross-functional coverage across modern stacks.',
    improvementTip:
      'Prioritize adding skills marked as High-Demand Underskilled Gaps (82%+ market demand) that you have hands-on experience with.'
  },
  high_demand_strengths: {
    key: 'high_demand_strengths',
    title: 'High-Demand Verified Strengths',
    weightLabel: '82%+ Market Demand & Present',
    formula: 'Count(Skills where Verified = true AND Industry Demand >= 82%)',
    summary:
      'Core technical competencies present in your resume that appear in over 82% of benchmarked job descriptions.',
    benchmark: '6+ High-Demand Strengths strongly anchors technical screening.',
    improvementTip:
      'Feature these high-demand strengths prominently in your top summary and first two experience bullets.'
  },
  underskilled_gaps: {
    key: 'underskilled_gaps',
    title: 'High-Demand Underskilled Gaps',
    weightLabel: '82%+ Market Demand & Missing',
    formula: 'Count(Skills where Verified = false AND Industry Demand >= 82%)',
    summary:
      'High-frequency market requirements (>=82% recruiter demand) that were not detected in the current version of your resume.',
    benchmark: 'Reducing High-Demand Gaps below 8 significantly boosts JD match rates.',
    improvementTip:
      'Save a new resume version in the History drawer incorporating these skills if you have used them in projects or production.'
  }
};

export const HEATMAP_CLUSTER_EXPLAINERS = {
  Frontend: {
    domain: 'Frontend',
    title: 'Frontend & UI Engineering Cluster',
    marketWeight: 'High Demand in Full-Stack & Product Engineering',
    summary:
      'Covers modern reactive UI architectures (React, TypeScript, Next.js), design systems (TailwindCSS), state management (Redux), and E2E browser testing (Playwright).',
    keySignals: 'Component architecture, Core Web Vitals, TypeScript strictness, and accessibility.'
  },
  Backend: {
    domain: 'Backend',
    title: 'Backend & API Systems Cluster',
    marketWeight: 'Core Foundation for Service & Platform Roles',
    summary:
      'Evaluates server-side languages and high-concurrency frameworks (Python, Node.js, FastAPI, Go, Java, GraphQL) powering APIs and business logic.',
    keySignals: 'REST/GraphQL schema design, async concurrency, throughput optimization, and p95 latency.'
  },
  'Cloud & DevOps': {
    domain: 'Cloud & DevOps',
    title: 'Cloud & DevOps Infrastructure Cluster',
    marketWeight: 'Critical Multiplier for Senior & Production Roles',
    summary:
      'Measures cloud-native deployment capabilities across AWS, Docker, Kubernetes, CI/CD automation, Terraform IaC, and Linux runtime environments.',
    keySignals: 'Container orchestration, zero-downtime CI/CD pipelines, and cloud cost/reliability engineering.'
  },
  'Data & AI': {
    domain: 'Data & AI',
    title: 'Data Stores & AI/ML Engineering Cluster',
    marketWeight: 'Fastest-Growing Hiring Requirement (+38% YoY)',
    summary:
      'Tracks relational and caching data layers (PostgreSQL, SQL, Redis, MongoDB) alongside applied AI/ML frameworks (PyTorch, LLM/RAG pipelines).',
    keySignals: 'Query indexing, caching strategies, vector search, and production AI/LLM integration.'
  },
  Architecture: {
    domain: 'Architecture',
    title: 'System Design & Engineering Quality Cluster',
    marketWeight: 'Primary Differentiator for Staff/Senior Leveling',
    summary:
      'Assesses architectural maturity including System Design, Microservices, REST API contracts, Event-Driven Kafka streams, Automated Testing, and Git workflows.',
    keySignals: 'Horizontal scalability, fault tolerance, event-driven decoupling, and automated test coverage.'
  }
};

/**
 * Returns a structured metric explainer for any resume score dimension or KPI metric.
 *
 * @param {string} metricKey - e.g. 'overall', 'skills', 'impact', 'devops', 'layout', 'keywords'
 * @param {number|null} scoreValue - optional numeric score (0-100) to contextualize status
 * @returns {Object} Structured explainer object
 */
export function getScoreMetricExplainer(metricKey, scoreValue = null) {
  const normalizedKey = String(metricKey || 'overall')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_');

  const aliasMap = {
    keyword_match: 'keywords',
    quantifiable_impact: 'impact',
    skills_match: 'skills',
    ats_layout: 'layout',
    cloud_devops: 'devops'
  };

  const resolvedKey = aliasMap[normalizedKey] || normalizedKey;
  const base = SCORE_METRIC_EXPLAINERS[resolvedKey] || SCORE_METRIC_EXPLAINERS.overall;

  let statusBand = 'Informational Metric';
  let statusColor = 'indigo';

  if (typeof scoreValue === 'number' && !Number.isNaN(scoreValue)) {
    if (scoreValue >= 85) {
      statusBand = `Exceptional (${Math.round(scoreValue)}%)`;
      statusColor = 'emerald';
    } else if (scoreValue >= 75) {
      statusBand = `Strong Match (${Math.round(scoreValue)}%)`;
      statusColor = 'teal';
    } else if (scoreValue >= 65) {
      statusBand = `Competitive (${Math.round(scoreValue)}%)`;
      statusColor = 'amber';
    } else {
      statusBand = `Priority Improvement (${Math.round(scoreValue)}%)`;
      statusColor = 'rose';
    }
  }

  return {
    ...base,
    scoreValue: typeof scoreValue === 'number' ? Math.round(scoreValue) : null,
    statusBand,
    statusColor
  };
}

/**
 * Returns a structured explainer for a D3 Heatmap domain cluster or specific skill cell.
 *
 * @param {Object|string} target - Either a domain name string ('Frontend') or a cell object from buildSkillIndustryHeatmapData
 * @returns {Object} Structured heatmap explainer
 */
export function getHeatmapClusterExplainer(target) {
  if (!target) {
    return {
      title: 'Industry Competency Matrix',
      subtitle: 'D3 Skill vs. Demand Cluster',
      summary: 'Hover over any domain row or skill cell to inspect how market demand and resume verification are calculated.',
      formula: 'Demand % × Resume Verification Signal',
      actionableAdvice: 'Focus on High-Demand Underskilled cells (82%+ market demand) to maximize score gains.'
    };
  }

  if (typeof target === 'string') {
    const cluster = HEATMAP_CLUSTER_EXPLAINERS[target] || {
      domain: target,
      title: `${target} Competency Cluster`,
      marketWeight: 'Core Engineering Domain',
      summary: `Evaluates your verified resume skills against industry requirements in ${target}.`,
      keySignals: 'Verified keywords, production project evidence, and quantified outcomes.'
    };
    return {
      title: cluster.title,
      subtitle: cluster.marketWeight,
      summary: cluster.summary,
      formula: `Cluster Alignment = Verified ${cluster.domain} Skills / 6 Benchmark Slots`,
      actionableAdvice: `Key Signals: ${cluster.keySignals}`
    };
  }

  // Target is a D3 Heatmap Cell object
  const clusterInfo = HEATMAP_CLUSTER_EXPLAINERS[target.domain] || {};
  const isVerified = Boolean(target.isVerified);
  const demand = Number(target.industryDemand || 80);

  let statusExplanation = '';
  let actionableAdvice = '';

  if (target.status === 'high-demand-strength') {
    statusExplanation = `${target.skill} is a High-Demand Strength: it is requested in ${demand}% of target job descriptions and is verified in your active resume (${target.candidateStrength}% signal strength).`;
    actionableAdvice = `Keep ${target.skill} prominent in your top summary and pair it with a quantified STAR achievement bullet.`;
  } else if (target.status === 'underskilled-high-demand') {
    statusExplanation = `${target.skill} is a High-Demand Underskilled Gap: ${demand}% of employers require it in ${target.domain}, but it was not detected in this resume version.`;
    actionableAdvice = `High ROI Rewrite Target: Adding verified ${target.skill} experience in a new resume version can boost your Technical Skills and Keyword Alignment scores by +4 to +8 pts.`;
  } else if (target.status === 'verified-competency') {
    statusExplanation = `${target.skill} is verified in your resume (${target.candidateStrength}% signal) and serves as a specialized differentiator (${demand}% market demand).`;
    actionableAdvice = `Retain ${target.skill} in your technical skills section to support domain breadth.`;
  } else {
    statusExplanation = `${target.skill} has ${demand}% market demand in ${target.domain} and is currently an optional upskilling opportunity.`;
    actionableAdvice = `Prioritize 82%+ high-demand gaps in ${target.domain} first before optional competencies.`;
  }

  return {
    title: `${target.skill} — ${target.domain} Cluster`,
    subtitle: `${target.statusLabel || (isVerified ? 'Verified' : 'Gap')} · ${demand}% Industry Demand`,
    summary: statusExplanation,
    formula: `Demand Weight: ${demand}% · Resume Signal: ${isVerified ? `${target.candidateStrength}%` : '0% (Missing)'}`,
    actionableAdvice,
    clusterContext: clusterInfo.summary || ''
  };
}

/**
 * Creates a new version of an existing resume analysis record to track how specific
 * rewrites (STAR bullet upgrades, added skills, summary optimization) impact scores over time.
 *
 * @param {Object} baseResume - The existing resume record being iterated upon
 * @param {Object} rewritePayload - { versionLabel, rewriteNote, addedSkills, starBulletsAdded, summaryOptimized }
 * @returns {Object} New resume analysis record linked to the same resumeGroupId with updated scores and deltas
 */
export function createResumeRewriteVersion(baseResume, rewritePayload = {}) {
  if (!baseResume || typeof baseResume !== 'object') {
    throw new Error('baseResume is required to create a new resume version');
  }

  const resumeGroupId =
    baseResume.resumeGroupId ||
    baseResume.id ||
    `group_${(baseResume.candidateName || 'candidate').toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

  const previousVersionNumber = Number(baseResume.versionNumber) || 1;
  const nextVersionNumber = previousVersionNumber + 1;

  // Normalize added skills
  const rawAddedSkills = Array.isArray(rewritePayload.addedSkills)
    ? rewritePayload.addedSkills
    : typeof rewritePayload.addedSkills === 'string'
    ? rewritePayload.addedSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const existingSkills = Array.isArray(baseResume.skills?.all)
    ? baseResume.skills.all
    : Array.isArray(baseResume.skills)
    ? baseResume.skills
    : [];

  const existingLower = new Set(existingSkills.map((s) => String(s).toLowerCase()));
  const genuinelyNewSkills = rawAddedSkills.filter(
    (s) => s && !existingLower.has(String(s).toLowerCase())
  );

  const mergedSkills = [...existingSkills, ...genuinelyNewSkills];

  const starBulletsAdded = Math.max(0, Number(rewritePayload.starBulletsAdded ?? 2));
  const summaryOptimized = Boolean(rewritePayload.summaryOptimized ?? true);

  // Compute realistic score impacts from the specific rewrite actions
  const prevScores = {
    skills: Number(baseResume.scores?.skills ?? baseResume.overallScore ?? 75),
    impact: Number(baseResume.scores?.impact ?? baseResume.overallScore ?? 70),
    devops: Number(baseResume.scores?.devops ?? baseResume.overallScore ?? 72),
    layout: Number(baseResume.scores?.layout ?? 90),
    keywords: Number(baseResume.scores?.keywords ?? baseResume.overallScore ?? 74)
  };

  const cloudSkillPattern = /aws|docker|kubernetes|gcp|azure|ci\/cd|terraform|linux|kafka|redis/i;
  const newCloudSkillsCount = genuinelyNewSkills.filter((sk) => cloudSkillPattern.test(sk)).length;

  const skillsBoost = Math.min(14, genuinelyNewSkills.length * 3 + (summaryOptimized ? 1 : 0));
  const impactBoost = Math.min(18, starBulletsAdded * 4 + (summaryOptimized ? 2 : 0));
  const devopsBoost = Math.min(15, newCloudSkillsCount * 5 + (genuinelyNewSkills.length > 0 ? 2 : 0));
  const layoutBoost = summaryOptimized ? 2 : 0;
  const keywordsBoost = Math.min(14, genuinelyNewSkills.length * 3 + (summaryOptimized ? 2 : 0));

  const newScores = {
    skills: Math.min(99, Math.round(prevScores.skills + skillsBoost)),
    impact: Math.min(99, Math.round(prevScores.impact + impactBoost)),
    devops: Math.min(98, Math.round(prevScores.devops + devopsBoost)),
    layout: Math.min(99, Math.round(prevScores.layout + layoutBoost)),
    keywords: Math.min(99, Math.round(prevScores.keywords + keywordsBoost))
  };

  const newOverallScore = Math.min(
    99,
    Math.round(
      newScores.skills * 0.35 +
        newScores.impact * 0.25 +
        newScores.devops * 0.15 +
        newScores.keywords * 0.15 +
        newScores.layout * 0.1
    )
  );

  // Ensure a positive rewrite shows at least +2 overall if any improvement action was taken
  const guaranteedOverallScore =
    genuinelyNewSkills.length > 0 || starBulletsAdded > 0 || summaryOptimized
      ? Math.min(99, Math.max(newOverallScore, (Number(baseResume.overallScore) || 70) + 2))
      : newOverallScore;

  let scoreRating = 'Needs Attention';
  if (guaranteedOverallScore >= 85) scoreRating = 'Exceptional';
  else if (guaranteedOverallScore >= 75) scoreRating = 'Strong Match';
  else if (guaranteedOverallScore >= 65) scoreRating = 'Competitive';

  // Filter out gaps resolved by the rewrite
  const existingGaps = Array.isArray(baseResume.gaps) ? [...baseResume.gaps] : [];
  const remainingGaps = existingGaps.filter((gap) => {
    if (!gap) return false;
    const titleLower = String(gap.title || '').toLowerCase();
    if (starBulletsAdded >= 2 && (titleLower.includes('quantifiable') || titleLower.includes('metric'))) {
      return false;
    }
    if (newCloudSkillsCount >= 1 && (titleLower.includes('cloud') || titleLower.includes('container'))) {
      return false;
    }
    if (summaryOptimized && titleLower.includes('summary')) {
      return false;
    }
    if (
      genuinelyNewSkills.some((sk) => /test|jest|pytest|playwright|cypress/i.test(sk)) &&
      titleLower.includes('testing')
    ) {
      return false;
    }
    return true;
  });

  const resolvedGapsCount = Math.max(0, existingGaps.length - remainingGaps.length);
  const scoreDeltaFromParent = guaranteedOverallScore - (Number(baseResume.overallScore) || 0);

  const defaultLabel =
    rewritePayload.versionLabel?.trim() ||
    `v${nextVersionNumber}.0 — ${
      starBulletsAdded > 0 && genuinelyNewSkills.length > 0
        ? 'STAR Impact & Stack Rewrite'
        : starBulletsAdded > 0
        ? 'Quantified STAR Bullet Rewrite'
        : 'Targeted Keyword Optimization'
    }`;

  const defaultNote =
    rewritePayload.rewriteNote?.trim() ||
    [
      starBulletsAdded > 0 ? `Upgraded ${starBulletsAdded} experience bullets with STAR metrics` : null,
      genuinelyNewSkills.length > 0 ? `Added ${genuinelyNewSkills.join(', ')}` : null,
      summaryOptimized ? 'Refined executive summary alignment' : null
    ]
      .filter(Boolean)
      .join(' · ');

  return {
    ...baseResume,
    id: `res_v${nextVersionNumber}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    resumeGroupId,
    parentResumeId: baseResume.id,
    versionNumber: nextVersionNumber,
    versionLabel: defaultLabel,
    rewriteNote: defaultNote,
    rewriteChanges: {
      addedSkills: genuinelyNewSkills,
      starBulletsAdded,
      summaryOptimized,
      resolvedGapsCount,
      scoreDeltaFromParent
    },
    analyzedAt: new Date().toISOString(),
    overallScore: guaranteedOverallScore,
    scoreRating,
    scores: newScores,
    skills: {
      ...(baseResume.skills || {}),
      all: mergedSkills,
      count: mergedSkills.length
    },
    gaps: remainingGaps,
    gapsCount: remainingGaps.length
  };
}

/**
 * Groups an array of stored resume analysis sessions by resume lineage (resumeGroupId or candidateName)
 * and computes chronological version progressions (v1.0 -> v2.0 -> v3.0) and rewrite score impacts.
 *
 * @param {Array} sessions - Array of stored resume analysis records
 * @returns {Array} Array of resume version groups with sorted versions and cumulative deltas
 */
export function buildResumeVersionGroups(sessions = []) {
  if (!Array.isArray(sessions) || sessions.length === 0) {
    return [];
  }

  const groupsMap = new Map();

  sessions.forEach((session) => {
    if (!session) return;
    const candidateKey = String(session.candidateName || 'Candidate')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');
    const groupKey = session.resumeGroupId || `group_${candidateKey}`;

    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        groupId: groupKey,
        candidateName: session.candidateName || 'Candidate',
        targetRole: session.targetRole || 'Software Engineer',
        rawVersions: []
      });
    }
    groupsMap.get(groupKey).rawVersions.push(session);
  });

  const groups = [];

  for (const group of groupsMap.values()) {
    // Sort oldest to newest so v1.0 is first and latest rewrite is last
    const chronological = [...group.rawVersions].sort((a, b) => {
      const vA = Number(a.versionNumber) || 0;
      const vB = Number(b.versionNumber) || 0;
      if (vA !== vB && vA > 0 && vB > 0) return vA - vB;
      const tA = a.analyzedAt ? new Date(a.analyzedAt).getTime() : 0;
      const tB = b.analyzedAt ? new Date(b.analyzedAt).getTime() : 0;
      return tA - tB;
    });

    const baseline = chronological[0];
    const baselineScore = Number(baseline?.overallScore) || 0;

    const versions = chronological.map((ver, idx) => {
      const prev = idx > 0 ? chronological[idx - 1] : null;
      const currentScore = Number(ver.overallScore) || 0;
      const prevScore = prev ? Number(prev.overallScore) || 0 : currentScore;
      const deltaFromPrev = idx === 0 ? 0 : currentScore - prevScore;
      const deltaFromBaseline = currentScore - baselineScore;

      const versionNumber = Number(ver.versionNumber) || idx + 1;
      const versionLabel =
        ver.versionLabel ||
        (idx === 0 ? `v${versionNumber}.0 — Initial Baseline Scan` : `v${versionNumber}.0 — Rewrite Iteration`);

      const rewriteNote =
        ver.rewriteNote ||
        (idx === 0
          ? `Initial upload (${ver.filename || 'resume.pdf'})`
          : `Score ${deltaFromPrev >= 0 ? `+${deltaFromPrev}` : deltaFromPrev} pts vs previous version`);

      const dimDeltas = {
        skills: (Number(ver.scores?.skills) || 0) - (Number(prev?.scores?.skills ?? ver.scores?.skills) || 0),
        impact: (Number(ver.scores?.impact) || 0) - (Number(prev?.scores?.impact ?? ver.scores?.impact) || 0),
        devops: (Number(ver.scores?.devops) || 0) - (Number(prev?.scores?.devops ?? ver.scores?.devops) || 0),
        keywords: (Number(ver.scores?.keywords) || 0) - (Number(prev?.scores?.keywords ?? ver.scores?.keywords) || 0)
      };

      return {
        ...ver,
        resumeGroupId: group.groupId,
        versionNumber,
        versionTag: `v${versionNumber}.0`,
        versionLabel,
        rewriteNote,
        deltaFromPrev,
        deltaFromBaseline,
        dimDeltas,
        isBaseline: idx === 0,
        isLatestVersion: idx === chronological.length - 1
      };
    });

    const latest = versions[versions.length - 1];
    const totalScoreGain = (Number(latest?.overallScore) || 0) - baselineScore;

    groups.push({
      groupId: group.groupId,
      candidateName: latest?.candidateName || group.candidateName,
      targetRole: latest?.targetRole || group.targetRole,
      versionCount: versions.length,
      baselineScore,
      latestScore: Number(latest?.overallScore) || 0,
      totalScoreGain,
      latestAnalyzedAt: latest?.analyzedAt || '',
      versions
    });
  }

  // Sort groups by most recently updated version first
  return groups.sort((a, b) => {
    const tA = a.latestAnalyzedAt ? new Date(a.latestAnalyzedAt).getTime() : 0;
    const tB = b.latestAnalyzedAt ? new Date(b.latestAnalyzedAt).getTime() : 0;
    return tB - tA;
  });
}

/**
 * Global keyboard shortcuts catalog for the resume analysis workflow.
 */
export const RESUME_WORKFLOW_SHORTCUTS = [
  {
    id: 'save_version',
    combo: 'Ctrl+S',
    macCombo: '⌘+S',
    key: 's',
    requiresCtrlOrMeta: true,
    label: 'Save New Resume Version',
    description:
      'Instantly saves an optimized rewrite version of the active resume and logs score gains in History.'
  },
  {
    id: 'open_export_modal',
    combo: 'Ctrl+E',
    macCombo: '⌘+E',
    key: 'e',
    requiresCtrlOrMeta: true,
    label: 'Open Export Studio (PDF/PNG/JPEG)',
    description:
      'Opens the Export to PDF & Image studio with live template preview for the active resume.'
  },
  {
    id: 'toggle_history_drawer',
    combo: 'Ctrl+H',
    macCombo: '⌘+H',
    key: 'h',
    requiresCtrlOrMeta: true,
    label: 'Toggle Version History & D3 Trajectory',
    description:
      'Opens or closes the Resume Version History modal and D3 score growth chart.'
  },
  {
    id: 'jump_split_compare',
    combo: 'Ctrl+K',
    macCombo: '⌘+K',
    key: 'k',
    requiresCtrlOrMeta: true,
    label: 'Jump to Split-Screen Comparison',
    description: 'Scrolls directly to the side-by-side resume comparison workspace.'
  },
  {
    id: 'jump_upload_scanner',
    combo: 'Ctrl+U',
    macCombo: '⌘+U',
    key: 'u',
    requiresCtrlOrMeta: true,
    label: 'Jump to Resume Upload Scanner',
    description: 'Focuses the interactive resume file dropzone and multidimensional ATS scanner.'
  }
];

/**
 * Pure keyboard event matcher for the resume analysis workflow.
 *
 * @param {Object} eventLike - KeyboardEvent or plain object { key, ctrlKey, metaKey, altKey, shiftKey, targetTagName, isContentEditable }
 * @returns {Object|null} Matched shortcut entry from RESUME_WORKFLOW_SHORTCUTS or null
 */
export function resolveResumeKeyboardShortcut(eventLike) {
  if (!eventLike || typeof eventLike.key !== 'string') return null;

  const keyLower = eventLike.key.toLowerCase();
  const hasModifier = Boolean(eventLike.ctrlKey || eventLike.metaKey);

  if (!hasModifier || eventLike.altKey) {
    return null;
  }

  const matched = RESUME_WORKFLOW_SHORTCUTS.find(
    (shortcut) => shortcut.requiresCtrlOrMeta && shortcut.key === keyLower
  );

  return matched || null;
}

/**
 * Builds structured chronological trajectory data for the D3 visual comparison chart
 * inside the History modal, plotting resume scores and sub-dimension growth over time.
 *
 * @param {Array} sessions - Array of stored resume analysis sessions
 * @param {string|null} activeSessionId - Currently inspected session ID
 * @returns {Object} Structured D3 trajectory dataset and growth summary metrics
 */
export function buildHistoryD3TrajectoryData(sessions = [], activeSessionId = null) {
  if (!Array.isArray(sessions) || sessions.length === 0) {
    return {
      points: [],
      baselineScore: 0,
      latestScore: 0,
      peakScore: 0,
      netGrowth: 0,
      avgVelocityPerVersion: 0,
      shortlistThreshold: 80,
      yDomain: [45, 100]
    };
  }

  const sorted = [...sessions]
    .filter(Boolean)
    .sort((a, b) => {
      const tA = a.analyzedAt ? new Date(a.analyzedAt).getTime() : 0;
      const tB = b.analyzedAt ? new Date(b.analyzedAt).getTime() : 0;
      if (tA !== tB) return tA - tB;
      return (Number(a.versionNumber) || 1) - (Number(b.versionNumber) || 1);
    });

  const baselineScore = Number(sorted[0]?.overallScore) || 0;
  const peakScore = Math.max(...sorted.map((s) => Number(s.overallScore) || 0));

  let minRecordedVal = 100;

  const points = sorted.map((session, idx) => {
    const overallScore = Number(session.overallScore) || 0;
    const skillsScore = Number(session.scores?.skills ?? overallScore) || 0;
    const impactScore = Number(session.scores?.impact ?? overallScore) || 0;
    const devopsScore = Number(session.scores?.devops ?? overallScore) || 0;
    const keywordsScore = Number(session.scores?.keywords ?? overallScore) || 0;

    minRecordedVal = Math.min(
      minRecordedVal,
      overallScore,
      skillsScore,
      impactScore,
      devopsScore,
      keywordsScore
    );

    const prevOverall = idx > 0 ? Number(sorted[idx - 1].overallScore) || 0 : overallScore;
    const deltaFromPrevious = idx === 0 ? 0 : overallScore - prevOverall;
    const deltaFromBaseline = overallScore - baselineScore;

    const versionNumber = Number(session.versionNumber) || 1;
    const versionTag = `v${versionNumber}.0`;

    let dateLabel = `Scan #${idx + 1}`;
    if (session.analyzedAt) {
      const parsedDate = new Date(session.analyzedAt);
      if (!Number.isNaN(parsedDate.getTime())) {
        dateLabel = parsedDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric'
        });
      }
    }

    const firstName = String(session.candidateName || 'Candidate').split(' ')[0];

    return {
      index: idx,
      stepNumber: idx + 1,
      id: session.id || `node_${idx}`,
      candidateName: session.candidateName || 'Candidate',
      targetRole: session.targetRole || 'Software Engineer',
      versionNumber,
      versionTag,
      versionLabel: session.versionLabel || `${versionTag} — ${idx === 0 ? 'Baseline' : 'Optimized'}`,
      rewriteNote:
        session.rewriteNote ||
        (idx === 0
          ? `Baseline scan (${session.filename || 'resume.pdf'})`
          : `Score ${deltaFromPrevious >= 0 ? `+${deltaFromPrevious}` : deltaFromPrevious} pts vs previous scan`),
      shortLabel: `#${idx + 1} ${firstName} (${versionTag})`,
      axisLabel: `#${idx + 1} · ${versionTag}`,
      dateLabel,
      analyzedAt: session.analyzedAt || '',
      overallScore,
      skillsScore,
      impactScore,
      devopsScore,
      keywordsScore,
      deltaFromPrevious,
      deltaFromBaseline,
      isActive: Boolean(activeSessionId && session.id === activeSessionId),
      isPeak: overallScore === peakScore,
      rawSession: session
    };
  });

  const latestScore = points[points.length - 1]?.overallScore || 0;
  const netGrowth = latestScore - baselineScore;
  const avgVelocityPerVersion =
    points.length > 1 ? Number((netGrowth / (points.length - 1)).toFixed(1)) : 0;

  const yMin = Math.max(35, Math.min(60, Math.floor((minRecordedVal - 8) / 5) * 5));

  return {
    points,
    baselineScore,
    latestScore,
    peakScore,
    netGrowth,
    avgVelocityPerVersion,
    shortlistThreshold: 80,
    yDomain: [yMin, 100]
  };
}

