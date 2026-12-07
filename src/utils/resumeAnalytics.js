import { jsPDF } from 'jspdf';
import { buildSkillIndustryHeatmapData } from './skillHeatmapData.js';

export const PDF_REPORT_TEMPLATES = {
  minimalist: {
    id: 'minimalist',
    label: 'Minimalist',
    tagline: 'Clean Monochrome & Concise 1-Page Layout',
    description:
      'Light editorial header with monochrome slate typography, ultra-clean dividers, and compact spacing ideal for quick recruiter skimming.',
    fontFamily: 'helvetica',
    headerBgRgb: [248, 250, 252],
    headerTextRgb: [15, 23, 42],
    headerSubtextRgb: [71, 85, 105],
    accentRgb: [30, 41, 59],
    secondaryAccentRgb: [71, 85, 105],
    showExecutiveBriefBox: false,
    compactMode: true,
    recommendedSections: {
      includeExecutiveSummary: true,
      includeSkillHighlights: true,
      includeIndustryHeatmap: false,
      includeScoreTrends: false,
      includeGapAssessment: true,
      includeStarRewrites: false
    }
  },
  detailed: {
    id: 'detailed',
    label: 'Detailed',
    tagline: 'Full Technical Audit & D3 Matrix Telemetry',
    description:
      'High-contrast dark header with coral-accented progress bars, D3 heatmap coverage matrix, score trend history, and full STAR rewrites.',
    fontFamily: 'helvetica',
    headerBgRgb: [18, 19, 22],
    headerTextRgb: [255, 255, 255],
    headerSubtextRgb: [203, 213, 225],
    accentRgb: [255, 107, 74],
    secondaryAccentRgb: [16, 185, 129],
    showExecutiveBriefBox: false,
    compactMode: false,
    recommendedSections: {
      includeExecutiveSummary: true,
      includeSkillHighlights: true,
      includeIndustryHeatmap: true,
      includeScoreTrends: true,
      includeGapAssessment: true,
      includeStarRewrites: true
    }
  },
  executive: {
    id: 'executive',
    label: 'Executive',
    tagline: 'Boardroom Navy & Gold Leadership Brief',
    description:
      ' Formal navy & warm gold executive presentation with a dedicated Leadership Readiness Synthesis box and formal serif headings.',
    fontFamily: 'times',
    headerBgRgb: [15, 23, 42],
    headerTextRgb: [255, 255, 255],
    headerSubtextRgb: [226, 232, 240],
    accentRgb: [217, 119, 6],
    secondaryAccentRgb: [30, 64, 175],
    showExecutiveBriefBox: true,
    compactMode: false,
    recommendedSections: {
      includeExecutiveSummary: true,
      includeSkillHighlights: true,
      includeIndustryHeatmap: true,
      includeScoreTrends: true,
      includeGapAssessment: true,
      includeStarRewrites: true
    }
  }
};

export function resolvePdfTemplateConfig(templateId = 'detailed') {
  const key = String(templateId || 'detailed').toLowerCase().trim();
  return PDF_REPORT_TEMPLATES[key] || PDF_REPORT_TEMPLATES.detailed;
}

export const EXPORT_FILE_FORMATS = {
  pdf: {
    id: 'pdf',
    label: 'PDF Document',
    shortLabel: 'PDF',
    extension: 'pdf',
    mimeType: 'application/pdf',
    resolutionLabel: 'Vector A4 (Print-Ready 300 DPI)',
    scaleFactor: 1
  },
  png: {
    id: 'png',
    label: 'High-Res PNG Image',
    shortLabel: 'PNG (Lossless)',
    extension: 'png',
    mimeType: 'image/png',
    resolutionLabel: '2480 × 3508 px (2x Retina Lossless)',
    scaleFactor: 2
  },
  jpeg: {
    id: 'jpeg',
    label: 'High-Res JPEG Image',
    shortLabel: 'JPEG (HQ)',
    extension: 'jpg',
    mimeType: 'image/jpeg',
    quality: 0.95,
    resolutionLabel: '2480 × 3508 px (95% High-Quality)',
    scaleFactor: 2
  }
};

export function resolveExportFormatConfig(formatId = 'pdf') {
  const key = String(formatId || 'pdf').toLowerCase().trim();
  if (key === 'jpg') return EXPORT_FILE_FORMATS.jpeg;
  return EXPORT_FILE_FORMATS[key] || EXPORT_FILE_FORMATS.pdf;
}

export const DEFAULT_PDF_EXPORT_OPTIONS = {
  template: 'detailed',
  includeExecutiveSummary: true,
  includeSkillHighlights: true,
  includeIndustryHeatmap: true,
  includeScoreTrends: true,
  includeGapAssessment: true,
  includeStarRewrites: true
};

/**
 * Pure function that compares two resume analysis records side-by-side
 * for the Split-Screen Comparison View.
 *
 * @param {Object} leftResume - Resume A (Baseline)
 * @param {Object} rightResume - Resume B (Comparison Target)
 * @returns {Object} Structured side-by-side comparison telemetry
 */
export function compareTwoResumeAnalyses(leftResume = {}, rightResume = {}) {
  const normalizeSide = (rec = {}, fallbackLabel = 'Candidate') => {
    const overallScore = Math.max(
      0,
      Math.min(100, Math.round(Number(rec?.overallScore ?? rec?.overall_score ?? 0)))
    );
    const skillsList = Array.isArray(rec?.skills?.all)
      ? rec.skills.all
      : Array.isArray(rec?.skills)
      ? rec.skills
      : Array.isArray(rec?.extracted_skills)
      ? rec.extracted_skills
      : [];
    const gapsList = Array.isArray(rec?.gaps) ? rec.gaps.filter(Boolean) : [];
    const scores = {
      skills: Math.round(Number(rec?.scores?.skills ?? overallScore)),
      impact: Math.round(Number(rec?.scores?.impact ?? overallScore)),
      devops: Math.round(Number(rec?.scores?.devops ?? overallScore)),
      layout: Math.round(Number(rec?.scores?.layout ?? overallScore)),
      keywords: Math.round(Number(rec?.scores?.keywords ?? overallScore))
    };

    return {
      id: rec?.id || `res_${fallbackLabel}`,
      candidateName: rec?.candidateName || fallbackLabel,
      targetRole: rec?.targetRole || 'Software Engineer',
      filename: rec?.filename || 'resume.pdf',
      analyzedAt: rec?.analyzedAt || new Date().toISOString(),
      overallScore,
      scoreRating:
        rec?.scoreRating ||
        (overallScore >= 85
          ? 'Exceptional'
          : overallScore >= 75
          ? 'Strong Match'
          : overallScore >= 65
          ? 'Competitive'
          : 'Needs Attention'),
      scores,
      skills: skillsList,
      gaps: gapsList
    };
  };

  const left = normalizeSide(leftResume, 'Resume A');
  const right = normalizeSide(rightResume, 'Resume B');

  const overallScoreDelta = right.overallScore - left.overallScore;
  let leader = 'tie';
  if (right.overallScore > left.overallScore) leader = 'right';
  else if (left.overallScore > right.overallScore) leader = 'left';

  const dimDefinitions = [
    { key: 'skills', label: 'Technical Skills Depth' },
    { key: 'impact', label: 'Quantified STAR Impact' },
    { key: 'devops', label: 'Cloud & Infrastructure' },
    { key: 'layout', label: 'ATS Parseability' },
    { key: 'keywords', label: 'Role Keyword Alignment' }
  ];

  const dimensionDeltas = dimDefinitions.map(({ key, label }) => {
    const leftScore = left.scores[key] ?? 0;
    const rightScore = right.scores[key] ?? 0;
    return {
      key,
      label,
      leftScore,
      rightScore,
      delta: rightScore - leftScore
    };
  });

  // Skill Venn comparison (case-insensitive matching, preserving display casing)
  const leftSkillMap = new Map(left.skills.map((s) => [String(s).toLowerCase(), s]));
  const rightSkillMap = new Map(right.skills.map((s) => [String(s).toLowerCase(), s]));

  const sharedSkills = [];
  const leftUniqueSkills = [];
  const rightUniqueSkills = [];

  leftSkillMap.forEach((displayVal, lowerKey) => {
    if (rightSkillMap.has(lowerKey)) {
      sharedSkills.push(displayVal);
    } else {
      leftUniqueSkills.push(displayVal);
    }
  });

  rightSkillMap.forEach((displayVal, lowerKey) => {
    if (!leftSkillMap.has(lowerKey)) {
      rightUniqueSkills.push(displayVal);
    }
  });

  // Gap Assessment comparison
  const leftGapTitles = new Set(left.gaps.map((g) => String(g.title).toLowerCase()));
  const rightGapTitles = new Set(right.gaps.map((g) => String(g.title).toLowerCase()));

  // Gaps that were in Left (Baseline) but resolved in Right (Target)
  const resolvedGaps = left.gaps.filter(
    (g) => !rightGapTitles.has(String(g.title).toLowerCase())
  );

  // Gaps in Right that were not in Left
  const newGaps = right.gaps.filter(
    (g) => !leftGapTitles.has(String(g.title).toLowerCase())
  );

  // Gaps present in both
  const persistentGaps = right.gaps.filter((g) =>
    leftGapTitles.has(String(g.title).toLowerCase())
  );

  return {
    left,
    right,
    overallScoreDelta,
    leader,
    dimensionDeltas,
    sharedSkills,
    leftUniqueSkills,
    rightUniqueSkills,
    resolvedGaps,
    newGaps,
    persistentGaps
  };
}

/**
 * Transforms an array of resume analysis records into chronological trend data
 * and summary telemetry for the Dashboard Recharts visualization.
 *
 * @param {Array} scanHistory - Array of resume scan objects
 * @returns {Object} { points, latestScore, earliestScore, scoreDelta, averageScore, peakScore, trendDirection }
 */
export function buildScoreTrendData(scanHistory = []) {
  if (!Array.isArray(scanHistory) || scanHistory.length === 0) {
    return {
      points: [],
      latestScore: 0,
      earliestScore: 0,
      scoreDelta: 0,
      averageScore: 0,
      peakScore: 0,
      trendDirection: 'flat'
    };
  }

  // Sort chronologically (oldest first) for left-to-right time series chart
  const sorted = [...scanHistory].sort((a, b) => {
    const timeA = a?.analyzedAt ? new Date(a.analyzedAt).getTime() : 0;
    const timeB = b?.analyzedAt ? new Date(b.analyzedAt).getTime() : 0;
    return (Number.isNaN(timeA) ? 0 : timeA) - (Number.isNaN(timeB) ? 0 : timeB);
  });

  const dateCounts = {};

  const points = sorted.map((item, idx) => {
    const rawDate = item?.analyzedAt ? new Date(item.analyzedAt) : new Date();
    const validDate = Number.isNaN(rawDate.getTime()) ? new Date() : rawDate;
    const shortDate = validDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });

    dateCounts[shortDate] = (dateCounts[shortDate] || 0) + 1;
    const label = dateCounts[shortDate] > 1 ? `${shortDate} (${dateCounts[shortDate]})` : shortDate;

    const overallScore = Math.max(
      0,
      Math.min(100, Math.round(Number(item?.overallScore ?? item?.overall_score ?? 0)))
    );
    const skillsScore = Math.max(
      0,
      Math.min(100, Math.round(Number(item?.scores?.skills ?? item?.breakdown?.skills_match ?? overallScore)))
    );
    const impactScore = Math.max(
      0,
      Math.min(100, Math.round(Number(item?.scores?.impact ?? item?.breakdown?.quantifiable_impact ?? overallScore)))
    );

    return {
      id: item?.id || `scan_${idx + 1}`,
      scanIndex: idx + 1,
      label,
      shortDate,
      analyzedAt: validDate.toISOString(),
      candidateName: item?.candidateName || item?.candidate_profile?.name || 'Candidate',
      targetRole: item?.targetRole || item?.primary_domain || 'Software Engineer',
      filename: item?.filename || 'resume.pdf',
      overallScore,
      skillsScore,
      impactScore,
      benchmark: 80
    };
  });

  const scores = points.map((p) => p.overallScore);
  const earliestScore = scores[0] ?? 0;
  const latestScore = scores[scores.length - 1] ?? 0;
  const scoreDelta = latestScore - earliestScore;
  const averageScore = Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length);
  const peakScore = Math.max(...scores);

  let trendDirection = 'flat';
  if (scoreDelta > 0) trendDirection = 'up';
  else if (scoreDelta < 0) trendDirection = 'down';

  return {
    points,
    latestScore,
    earliestScore,
    scoreDelta,
    averageScore,
    peakScore,
    trendDirection
  };
}

/**
 * Normalizes resume analysis data from Dashboard/UploadCard, ATSAnalyzerView,
 * or HolographicScannerView into a unified structure for PDF generation.
 *
 * @param {Object} analysisData
 * @param {Object} options - Optional section toggles & context
 * @returns {Object} Normalized PDF report data
 */
export function formatAnalysisForPdf(analysisData = {}, options = {}) {
  const safeData = analysisData || {};
  const mergedOptions = {
    ...DEFAULT_PDF_EXPORT_OPTIONS,
    ...(options || {})
  };

  // Detect candidate name
  const candidateName =
    safeData.candidateName ||
    safeData.candidate_profile?.name ||
    safeData.name ||
    'Candidate Profile';

  // Detect target role
  const targetRole =
    safeData.targetRole ||
    safeData.jd_match?.role_title ||
    safeData.primary_domain ||
    safeData.score_title ||
    'Software & Systems Engineering';

  // Contact info
  const email = safeData.email || safeData.candidate_profile?.email || '';
  const phone = safeData.phone || safeData.candidate_profile?.phone || '';
  const expYears =
    typeof safeData.experienceYears === 'number'
      ? `${safeData.experienceYears}+ Years Exp`
      : safeData.candidate_profile?.experience_level || '';
  const contactInfo = [email, phone, expYears].filter(Boolean).join('  |  ') || 'HireLogix Verified Scan';

  const filename = safeData.filename || 'resume_analysis.pdf';
  const rawDate = safeData.analyzedAt ? new Date(safeData.analyzedAt) : new Date();
  const validDate = Number.isNaN(rawDate.getTime()) ? new Date() : rawDate;
  const generatedDateLabel = validDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  // Overall Score
  const rawOverall =
    safeData.overallScore ??
    safeData.overall_score ??
    safeData.resume_health?.overall_score ??
    safeData.ats_audit?.overall_score ??
    0;
  const overallScore = Math.max(0, Math.min(100, Math.round(Number(rawOverall) || 0)));

  let scoreRating = safeData.scoreRating || safeData.score_title || '';
  if (!scoreRating) {
    if (overallScore >= 85) scoreRating = 'Exceptional';
    else if (overallScore >= 75) scoreRating = 'Strong Match';
    else if (overallScore >= 65) scoreRating = 'Competitive';
    else scoreRating = 'Needs Attention';
  }

  // Dimensional scores
  const dimensions = [];
  if (safeData.scores && typeof safeData.scores === 'object') {
    const labelMap = {
      skills: 'Technical Skills Depth',
      impact: 'Quantified STAR Impact',
      devops: 'Cloud & Infrastructure',
      layout: 'ATS Parseability & Layout',
      keywords: 'Role Keyword Alignment'
    };
    Object.entries(safeData.scores).forEach(([key, val]) => {
      if (typeof val === 'number') {
        dimensions.push({
          label: labelMap[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          score: Math.round(val)
        });
      }
    });
  } else if (safeData.breakdown && typeof safeData.breakdown === 'object') {
    Object.entries(safeData.breakdown).forEach(([key, val]) => {
      if (typeof val === 'number') {
        dimensions.push({
          label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          score: Math.round(val)
        });
      }
    });
  } else if (safeData.resume_health?.sub_scores || safeData.ats_audit?.breakdown) {
    const sub = safeData.resume_health?.sub_scores || safeData.ats_audit?.breakdown || {};
    Object.entries(sub).forEach(([key, val]) => {
      if (typeof val === 'number') {
        dimensions.push({
          label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          score: Math.round(val)
        });
      }
    });
  }

  // Skills list
  let skills = [];
  if (Array.isArray(safeData.skills?.all)) {
    skills = safeData.skills.all;
  } else if (Array.isArray(safeData.skills)) {
    skills = safeData.skills;
  } else if (Array.isArray(safeData.extracted_skills)) {
    skills = safeData.extracted_skills;
  } else if (Array.isArray(safeData.candidate_profile?.skills)) {
    skills = safeData.candidate_profile.skills;
  } else if (Array.isArray(safeData.jd_match?.matching_skills)) {
    skills = safeData.jd_match.matching_skills;
  }

  // Gaps / Issues / Recommendations
  const gaps = [];
  if (Array.isArray(safeData.gaps) && safeData.gaps.length > 0) {
    safeData.gaps.forEach((g) => {
      if (!g) return;
      gaps.push({
        title: g.title || 'Improvement Opportunity',
        severity: g.severity || 'Medium',
        description: g.description || '',
        recommendation: g.recommendation || ''
      });
    });
  } else {
    const issues = safeData.high_priority_issues || safeData.ats_audit?.high_priority_issues || [];
    const recs = safeData.recommendations || safeData.ats_audit?.recommendations || [];
    const missingSkills = safeData.jd_match?.missing_skills || [];

    if (missingSkills.length > 0) {
      gaps.push({
        title: 'Target Role Missing Keywords',
        severity: 'High',
        description: `Missing competencies detected against target role: ${missingSkills.join(', ')}`,
        recommendation: 'Incorporate verifiable project experience or coursework covering these skills.'
      });
    }

    issues.forEach((issue, idx) => {
      gaps.push({
        title: `ATS Audit Priority #${idx + 1}`,
        severity: idx === 0 ? 'High' : 'Medium',
        description: String(issue),
        recommendation: recs[idx] ? String(recs[idx]) : 'Strengthen phrasing with measurable outcomes and active verbs.'
      });
    });

    if (gaps.length === 0 && recs.length > 0) {
      recs.forEach((rec, idx) => {
        gaps.push({
          title: `Actionable Recommendation #${idx + 1}`,
          severity: 'Medium',
          description: String(rec),
          recommendation: 'Apply this improvement to increase ATS compatibility and recruiter clarity.'
        });
      });
    }
  }

  // STAR Rewrites
  const rewrites = [];
  if (safeData.sampleRewrite?.before && safeData.sampleRewrite?.after) {
    rewrites.push({
      before: safeData.sampleRewrite.before,
      after: safeData.sampleRewrite.after
    });
  }
  if (Array.isArray(safeData.actionable_replacements)) {
    safeData.actionable_replacements.slice(0, 3).forEach((rep) => {
      if (rep?.original_phrase && rep?.exact_example) {
        rewrites.push({
          before: rep.original_phrase,
          after: rep.exact_example
        });
      }
    });
  }
  if (Array.isArray(safeData.bullet_upgrades)) {
    safeData.bullet_upgrades.slice(0, 3).forEach((up) => {
      if ((up?.original || up?.before) && (up?.upgraded || up?.after)) {
        rewrites.push({
          before: up.original || up.before,
          after: up.upgraded || up.after
        });
      }
    });
  }

  // Industry Heatmap Summary
  const heatmapSummary = buildSkillIndustryHeatmapData(
    { candidateName, targetRole, skills: { all: skills } },
    options?.scanHistory || []
  );

  // Score Trend Summary
  const trendSummary = buildScoreTrendData(
    Array.isArray(options?.scanHistory) && options.scanHistory.length > 0
      ? options.scanHistory
      : [{ candidateName, targetRole, overallScore, analyzedAt: validDate.toISOString() }]
  );

  const templateConfig = resolvePdfTemplateConfig(mergedOptions.template);
  mergedOptions.template = templateConfig.id;

  const formatConfig = resolveExportFormatConfig(options?.exportFormat || 'pdf');

  const cleanSlug = candidateName
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  const templateSuffix =
    templateConfig.id === 'detailed' ? '' : `_${templateConfig.label}`;
  const safeFilename = `HireLogix_Analysis_${cleanSlug || 'Report'}${templateSuffix}.${formatConfig.extension}`;

  const enabledSections = [];
  const orderedPreviewSections = [];
  let previewSecNum = 1;

  if (mergedOptions.includeExecutiveSummary) {
    enabledSections.push('executive_summary');
    orderedPreviewSections.push({
      id: 'executive_summary',
      number: previewSecNum++,
      title: 'MULTIDIMENSIONAL ATS AUDIT BREAKDOWN'
    });
  }
  if (mergedOptions.includeSkillHighlights) {
    enabledSections.push('skill_highlights');
    orderedPreviewSections.push({
      id: 'skill_highlights',
      number: previewSecNum++,
      title: `VERIFIED SKILL HIGHLIGHTS (${skills.length})`
    });
  }
  if (mergedOptions.includeIndustryHeatmap) {
    enabledSections.push('industry_heatmap');
    orderedPreviewSections.push({
      id: 'industry_heatmap',
      number: previewSecNum++,
      title: `INDUSTRY REQUIREMENTS HEATMAP MATRIX (${heatmapSummary.industryAlignmentScore}% COVERAGE)`
    });
  }
  if (mergedOptions.includeScoreTrends) {
    enabledSections.push('score_trends');
    orderedPreviewSections.push({
      id: 'score_trends',
      number: previewSecNum++,
      title: 'HISTORICAL SCORE TREND & TRAJECTORY'
    });
  }
  if (mergedOptions.includeGapAssessment) {
    enabledSections.push('gap_assessment');
    orderedPreviewSections.push({
      id: 'gap_assessment',
      number: previewSecNum++,
      title: `IDENTIFIED SKILL GAPS & ACTIONABLE PRIORITIES (${gaps.length})`
    });
  }
  if (mergedOptions.includeStarRewrites) {
    enabledSections.push('star_rewrites');
    orderedPreviewSections.push({
      id: 'star_rewrites',
      number: previewSecNum++,
      title: 'STAR METHOD IMPACT REWRITE EXAMPLES'
    });
  }

  const executiveSynthesis = `Executive Assessment: ${candidateName} achieved an overall ATS compatibility score of ${overallScore}/100 (${scoreRating}) for ${targetRole} roles, backed by ${skills.length} verified core competencies and ${heatmapSummary.industryAlignmentScore}% alignment against benchmarked industry requirements.`;

  const livePreviewModel = {
    templateId: templateConfig.id,
    templateLabel: templateConfig.label,
    fontFamilyClass: templateConfig.id === 'executive' ? 'font-serif' : 'font-sans',
    compactMode: Boolean(templateConfig.compactMode),
    showExecutiveBriefBox: Boolean(templateConfig.showExecutiveBriefBox),
    headerBgHex:
      templateConfig.id === 'minimalist'
        ? '#F8FAFC'
        : templateConfig.id === 'executive'
        ? '#0F172A'
        : '#121316',
    headerTextHex: templateConfig.id === 'minimalist' ? '#0F172A' : '#FFFFFF',
    headerSubtextHex: templateConfig.id === 'minimalist' ? '#475569' : '#CBD5E1',
    accentHex:
      templateConfig.id === 'minimalist'
        ? '#1E293B'
        : templateConfig.id === 'executive'
        ? '#D97706'
        : '#FF6B4A',
    kickerText: `HIRELOGIX // ${templateConfig.label.toUpperCase()} EDITION — ${(
      mergedOptions.customReportTitle || 'HireLogix — Resume & ATS Intelligence Report'
    ).toUpperCase()}`,
    orderedSections: orderedPreviewSections,
    footerText: `HireLogix Career Intelligence • Source: ${filename} • Template: ${templateConfig.label} • Format: ${formatConfig.shortLabel}`
  };

  return {
    title: mergedOptions.customReportTitle || 'HireLogix — Resume & ATS Intelligence Report',
    generatedDateLabel,
    candidateName,
    targetRole,
    contactInfo,
    filename,
    overallScore,
    scoreRating,
    dimensions,
    skills,
    gaps,
    rewrites,
    heatmapSummary,
    trendSummary,
    template: templateConfig.id,
    templateConfig,
    exportFormat: formatConfig.id,
    formatConfig,
    executiveSynthesis,
    livePreviewModel,
    options: mergedOptions,
    enabledSections,
    safeFilename
  };
}

/**
 * Generates and downloads a formatted PDF document of the resume analysis results,
 * respecting the user's selected section toggles from the PDF Export Modal.
 *
 * @param {Object} analysisData - Raw analysis object from any view
 * @param {Object} options - Optional section toggles
 * @returns {Object} The normalized report metadata
 */
export function exportAnalysisToPdf(analysisData, options = {}) {
  const report = formatAnalysisForPdf(analysisData, options);
  const opts = report.options;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;
  let sectionCounter = 1;

  const ensureSpace = (neededHeight) => {
    if (y + neededHeight > pageHeight - 18) {
      doc.addPage();
      y = 20;
    }
  };

  const tpl = report.templateConfig || resolvePdfTemplateConfig('detailed');
  const fontName = tpl.fontFamily || 'helvetica';
  const [accentR, accentG, accentB] = tpl.accentRgb;
  const [hdrBgR, hdrBgG, hdrBgB] = tpl.headerBgRgb;
  const [hdrTxtR, hdrTxtG, hdrTxtB] = tpl.headerTextRgb;
  const [hdrSubR, hdrSubG, hdrSubB] = tpl.headerSubtextRgb;

  // 1. Template-Styled Header Banner
  doc.setFillColor(hdrBgR, hdrBgG, hdrBgB);
  doc.rect(0, 0, pageWidth, 48, 'F');

  // Top Accent Strip
  doc.setFillColor(accentR, accentG, accentB);
  doc.rect(0, 0, pageWidth, tpl.id === 'minimalist' ? 1.5 : 3.5, 'F');

  if (tpl.id === 'minimalist') {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margin, 47, pageWidth - margin, 47);
  }

  // Brand / Template Style Kicker
  doc.setFont(fontName, 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(accentR, accentG, accentB);
  doc.text(
    `HIRELOGIX // ${tpl.label.toUpperCase()} EDITION — ${report.title.toUpperCase()}`.slice(0, 78),
    margin,
    13
  );

  // Candidate Name
  doc.setFont(fontName, 'bold');
  doc.setFontSize(20);
  doc.setTextColor(hdrTxtR, hdrTxtG, hdrTxtB);
  doc.text(String(report.candidateName).slice(0, 38), margin, 24);

  // Target Role & Contact Info
  doc.setFont(fontName, 'normal');
  doc.setFontSize(10);
  doc.setTextColor(hdrSubR, hdrSubG, hdrSubB);
  doc.text(`Target Role: ${report.targetRole}`, margin, 32);

  doc.setFontSize(8.5);
  doc.text(`${report.contactInfo}   |   Generated: ${report.generatedDateLabel}`, margin, 39);

  // Score Badge on Right of Header
  const badgeW = 42;
  const badgeH = 28;
  const badgeX = pageWidth - margin - badgeW;
  const badgeY = 11;

  if (tpl.id === 'minimalist') {
    doc.setFillColor(255, 255, 255);
  } else {
    doc.setFillColor(30, 35, 48);
  }
  doc.setDrawColor(accentR, accentG, accentB);
  doc.setLineWidth(0.6);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 3, 3, 'FD');

  doc.setFont(fontName, 'bold');
  doc.setFontSize(7);
  doc.setTextColor(hdrSubR, hdrSubG, hdrSubB);
  doc.text('ATS SCORE', badgeX + badgeW / 2, badgeY + 6.5, { align: 'center' });

  doc.setFontSize(18);
  doc.setTextColor(accentR, accentG, accentB);
  doc.text(`${report.overallScore}/100`, badgeX + badgeW / 2, badgeY + 17.5, { align: 'center' });

  doc.setFontSize(7.5);
  doc.setTextColor(tpl.id === 'minimalist' ? 15 : 52, tpl.id === 'minimalist' ? 118 : 211, tpl.id === 'minimalist' ? 110 : 153);
  doc.text(String(report.scoreRating).toUpperCase(), badgeX + badgeW / 2, badgeY + 24.5, { align: 'center' });

  y = 56;

  // Optional Executive Synthesis Callout Box (Executive Template)
  if (tpl.showExecutiveBriefBox && report.executiveSynthesis) {
    const execLines = doc.splitTextToSize(report.executiveSynthesis, contentWidth - 10);
    const execBoxH = execLines.length * 4.8 + 8;
    ensureSpace(execBoxH + 6);

    doc.setFillColor(254, 252, 232);
    doc.setDrawColor(accentR, accentG, accentB);
    doc.setLineWidth(0.5);
    doc.roundedRect(margin, y - 2, contentWidth, execBoxH, 2, 2, 'FD');

    doc.setFont(fontName, 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(execLines, margin + 5, y + 3.5);
    y += execBoxH + 6;
  }

  // SECTION A: Multidimensional ATS Score Breakdown
  if (opts.includeExecutiveSummary && report.dimensions.length > 0) {
    doc.setFont(fontName, 'bold');
    doc.setFontSize(11);
    doc.setTextColor(accentR, accentG, accentB);
    doc.text(`${sectionCounter++}. MULTIDIMENSIONAL ATS AUDIT BREAKDOWN`, margin, y);
    y += 5;

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    report.dimensions.forEach((dim) => {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(39, 39, 42);
      doc.text(dim.label, margin, y);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(234, 88, 12);
      doc.text(`${dim.score}%`, pageWidth - margin, y, { align: 'right' });

      const barY = y + 2;
      const barHeight = 2.5;
      doc.setFillColor(236, 238, 242);
      doc.roundedRect(margin, barY, contentWidth, barHeight, 1, 1, 'F');

      const fillW = Math.max(4, (Math.min(100, Math.max(0, dim.score)) / 100) * contentWidth);
      if (dim.score >= 80) {
        doc.setFillColor(16, 185, 129);
      } else if (dim.score >= 65) {
        doc.setFillColor(255, 107, 74);
      } else {
        doc.setFillColor(245, 158, 11);
      }
      doc.roundedRect(margin, barY, fillW, barHeight, 1, 1, 'F');

      y += 9.5;
    });

    y += 4;
  }

  // SECTION B: Verified Technical Competencies (Skill Highlights)
  if (opts.includeSkillHighlights) {
    ensureSpace(26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text(`${sectionCounter++}. VERIFIED SKILL HIGHLIGHTS (${report.skills.length})`, margin, y);
    y += 5;

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    if (report.skills.length > 0) {
      const skillsText = report.skills.join('   •   ');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(39, 39, 42);
      const wrappedSkills = doc.splitTextToSize(skillsText, contentWidth - 8);
      const boxHeight = wrappedSkills.length * 5.2 + 7;
      ensureSpace(boxHeight + 4);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(209, 213, 219);
      doc.roundedRect(margin, y - 3, contentWidth, boxHeight, 2, 2, 'FD');
      doc.text(wrappedSkills, margin + 4, y + 2.5);
      y += boxHeight + 7;
    } else {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(113, 113, 122);
      doc.text('No structured technical skills detected in this scan.', margin, y);
      y += 8;
    }
  }

  // SECTION C: D3 Skill vs. Industry Requirements Heatmap Summary
  if (opts.includeIndustryHeatmap && report.heatmapSummary) {
    const hm = report.heatmapSummary;
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text(
      `${sectionCounter++}. INDUSTRY REQUIREMENTS HEATMAP MATRIX (${hm.industryAlignmentScore}% COVERAGE)`,
      margin,
      y
    );
    y += 5;

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    const strengthsLine =
      hm.topStrengthSkills.map((c) => `${c.skill} (${c.industryDemand}% req)`).join(', ') ||
      'None detected';
    const underskilledLine =
      hm.topUnderskilledSkills.map((c) => `${c.skill} (${c.industryDemand}% req)`).join(', ') ||
      'None detected';

    const sLines = doc.splitTextToSize(`High-Demand Strengths: ${strengthsLine}`, contentWidth - 8);
    const uLines = doc.splitTextToSize(`High-Demand Underskilled Gaps: ${underskilledLine}`, contentWidth - 8);
    const hmBoxH = sLines.length * 4.8 + uLines.length * 4.8 + 10;
    ensureSpace(hmBoxH + 4);

    doc.setFillColor(245, 250, 248);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(margin, y - 2, contentWidth, hmBoxH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(6, 95, 70);
    doc.text(sLines, margin + 4, y + 3.5);

    const uY = y + 5 + sLines.length * 4.8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(194, 65, 12);
    doc.text(uLines, margin + 4, uY);

    y += hmBoxH + 6;
  }

  // SECTION D: Historical Score Trends Over Time
  if (opts.includeScoreTrends && report.trendSummary) {
    const tr = report.trendSummary;
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text(`${sectionCounter++}. HISTORICAL SCORE TREND & TRAJECTORY`, margin, y);
    y += 5;

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    const trendText = `Sessions Tracked: ${tr.points.length}   |   Latest: ${tr.latestScore}%   |   Average: ${tr.averageScore}%   |   Peak: ${tr.peakScore}%   |   Net Delta: ${tr.scoreDelta >= 0 ? `+${tr.scoreDelta}` : tr.scoreDelta} pts`;
    const timelineStr = tr.points
      .map((p) => `${p.label}: ${p.candidateName} (${p.overallScore}%)`)
      .join('  ->  ');
    const wrappedTimeline = doc.splitTextToSize(timelineStr, contentWidth - 8);
    const trBoxH = wrappedTimeline.length * 4.5 + 12;
    ensureSpace(trBoxH + 4);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y - 2, contentWidth, trBoxH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(24, 24, 27);
    doc.text(trendText, margin + 4, y + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 82, 91);
    doc.text(wrappedTimeline, margin + 4, y + 9);

    y += trBoxH + 6;
  }

  // SECTION E: Identified Gaps & Actionable Fixes
  if (opts.includeGapAssessment) {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text(
      `${sectionCounter++}. IDENTIFIED SKILL GAPS & ACTIONABLE PRIORITIES (${report.gaps.length})`,
      margin,
      y
    );
    y += 5;

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    if (report.gaps.length > 0) {
      report.gaps.forEach((gap, idx) => {
        const descLines = gap.description
          ? doc.splitTextToSize(gap.description, contentWidth - 8)
          : [];
        const recLines = gap.recommendation
          ? doc.splitTextToSize(`Fix Recommendation: ${gap.recommendation}`, contentWidth - 8)
          : [];
        const cardHeight = 10 + descLines.length * 4.5 + recLines.length * 4.5 + 6;
        ensureSpace(cardHeight + 4);

        doc.setFillColor(254, 252, 249);
        doc.setDrawColor(253, 186, 116);
        doc.roundedRect(margin, y - 2, contentWidth, cardHeight, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(24, 24, 27);
        doc.text(
          `${idx + 1}. ${gap.title} [${String(gap.severity || 'Medium').toUpperCase()} PRIORITY]`,
          margin + 4,
          y + 3.5
        );

        let innerY = y + 9;
        if (descLines.length > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(82, 82, 91);
          doc.text(descLines, margin + 4, innerY);
          innerY += descLines.length * 4.5 + 1.5;
        }

        if (recLines.length > 0) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(194, 65, 12);
          doc.text(recLines, margin + 4, innerY);
        }

        y += cardHeight + 4;
      });
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(16, 185, 129);
      doc.text('No critical structural or competency gaps detected.', margin, y);
      y += 8;
    }
  }

  // SECTION F: STAR Method High-Impact Rewrites
  if (opts.includeStarRewrites && report.rewrites.length > 0) {
    ensureSpace(34);
    y += 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text(`${sectionCounter++}. STAR METHOD IMPACT REWRITE EXAMPLES`, margin, y);
    y += 5;

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    report.rewrites.forEach((rw) => {
      const beforeLines = doc.splitTextToSize(`BEFORE: "${rw.before}"`, contentWidth - 8);
      const afterLines = doc.splitTextToSize(`AFTER (STAR): "${rw.after}"`, contentWidth - 8);
      const rwHeight = beforeLines.length * 4.5 + afterLines.length * 4.5 + 10;
      ensureSpace(rwHeight + 4);

      doc.setFillColor(244, 246, 250);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(margin, y - 2, contentWidth, rwHeight, 2, 2, 'FD');

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(113, 113, 122);
      doc.text(beforeLines, margin + 4, y + 3.5);

      const afterY = y + 5 + beforeLines.length * 4.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(5, 150, 105);
      doc.text(afterLines, margin + 4, afterY);

      y += rwHeight + 4;
    });
  }

  // Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(140, 145, 155);
    doc.text(
      `HireLogix Career Intelligence  •  Source: ${report.filename}  •  Sections: ${report.enabledSections.length}`,
      margin,
      pageHeight - 7.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 7.5, { align: 'right' });
  }

  doc.save(report.safeFilename);
  return report;
}

/**
 * Generates and downloads a high-resolution PNG or JPEG image of the resume report
 * using an HTML5 2D Canvas rendered at 2x Retina scale.
 *
 * @param {Object} analysisData - Raw analysis object
 * @param {Object} options - Export options including template, section toggles, and exportFormat ('png' | 'jpeg')
 * @returns {Object} Normalized report metadata with dataUrl
 */
export function exportAnalysisToImage(analysisData, options = {}) {
  const targetFormat =
    options?.exportFormat === 'jpeg' || options?.exportFormat === 'jpg' ? 'jpeg' : 'png';
  const report = formatAnalysisForPdf(analysisData, {
    ...options,
    exportFormat: targetFormat
  });

  if (typeof document === 'undefined') {
    return report;
  }

  const tpl = report.templateConfig || resolvePdfTemplateConfig('detailed');
  const opts = report.options;
  const scale = 2; // 2x Retina High-Resolution output
  const width = 900;

  // Estimate dynamic canvas height based on enabled sections
  let estimatedHeight = 240;
  if (tpl.showExecutiveBriefBox) estimatedHeight += 95;
  if (opts.includeExecutiveSummary) estimatedHeight += 70 + report.dimensions.length * 36;
  if (opts.includeSkillHighlights) estimatedHeight += 120;
  if (opts.includeIndustryHeatmap) estimatedHeight += 135;
  if (opts.includeScoreTrends) estimatedHeight += 115;
  if (opts.includeGapAssessment) estimatedHeight += 80 + Math.max(1, report.gaps.length) * 86;
  if (opts.includeStarRewrites && report.rewrites.length > 0) {
    estimatedHeight += 70 + report.rewrites.length * 88;
  }
  const height = Math.max(780, estimatedHeight + 60);

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  const fontStack =
    tpl.id === 'executive'
      ? 'Georgia, "Times New Roman", serif'
      : 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // Page Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Header Banner
  const preview = report.livePreviewModel;
  ctx.fillStyle = preview.headerBgHex;
  ctx.fillRect(0, 0, width, 165);

  // Top Accent Bar
  ctx.fillStyle = preview.accentHex;
  ctx.fillRect(0, 0, width, tpl.id === 'minimalist' ? 5 : 10);

  if (tpl.id === 'minimalist') {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(44, 164);
    ctx.lineTo(width - 44, 164);
    ctx.stroke();
  }

  // Header Kicker
  ctx.fillStyle = preview.accentHex;
  ctx.font = `bold 12px ${fontStack}`;
  ctx.fillText(preview.kickerText.slice(0, 82), 44, 42);

  // Candidate Name
  ctx.fillStyle = preview.headerTextHex;
  ctx.font = `bold 32px ${fontStack}`;
  ctx.fillText(String(report.candidateName).slice(0, 38), 44, 84);

  // Target Role & Contact
  ctx.fillStyle = preview.headerSubtextHex;
  ctx.font = `600 15px ${fontStack}`;
  ctx.fillText(`Target Role: ${report.targetRole}`, 44, 114);

  ctx.font = `400 12.5px ${fontStack}`;
  ctx.fillText(`${report.contactInfo}   •   Generated: ${report.generatedDateLabel}`, 44, 140);

  // Right Score Badge
  const badgeW = 148;
  const badgeH = 104;
  const badgeX = width - 44 - badgeW;
  const badgeY = 32;

  ctx.fillStyle = tpl.id === 'minimalist' ? '#FFFFFF' : '#1E2330';
  ctx.strokeStyle = preview.accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 12);
  } else {
    ctx.rect(badgeX, badgeY, badgeW, badgeH);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = preview.headerSubtextHex;
  ctx.font = `bold 11px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText('ATS SCORE', badgeX + badgeW / 2, badgeY + 24);

  ctx.fillStyle = preview.accentHex;
  ctx.font = `bold 28px ${fontStack}`;
  ctx.fillText(`${report.overallScore}/100`, badgeX + badgeW / 2, badgeY + 62);

  ctx.fillStyle = tpl.id === 'minimalist' ? '#0F766E' : '#34D399';
  ctx.font = `bold 11px ${fontStack}`;
  ctx.fillText(String(report.scoreRating).toUpperCase(), badgeX + badgeW / 2, badgeY + 86);
  ctx.textAlign = 'left';

  let y = 195;
  let secIdx = 1;

  // Helper to wrap text lines on canvas
  const wrapCanvasText = (text, maxWidth) => {
    const words = String(text || '').split(' ');
    const lines = [];
    let currentLine = words[0] || '';
    for (let i = 1; i < words.length; i++) {
      const word = words[i];
      const widthTest = ctx.measureText(`${currentLine} ${word}`).width;
      if (widthTest < maxWidth) {
        currentLine += ` ${word}`;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  };

  // Optional Executive Synthesis Callout
  if (tpl.showExecutiveBriefBox && report.executiveSynthesis) {
    ctx.font = `bold 13.5px ${fontStack}`;
    const execLines = wrapCanvasText(report.executiveSynthesis, width - 116);
    const boxH = execLines.length * 20 + 24;

    ctx.fillStyle = '#FEFCE8';
    ctx.strokeStyle = preview.accentHex;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(44, y, width - 88, boxH, 10);
    else ctx.rect(44, y, width - 88, boxH);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    execLines.forEach((line, idx) => {
      ctx.fillText(line, 58, y + 24 + idx * 20);
    });
    y += boxH + 26;
  }

  const drawSectionHeader = (titleText) => {
    ctx.fillStyle = preview.accentHex;
    ctx.font = `bold 15px ${fontStack}`;
    ctx.fillText(`${secIdx++}. ${titleText}`, 44, y);
    y += 10;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(44, y);
    ctx.lineTo(width - 44, y);
    ctx.stroke();
    y += 22;
  };

  // Section A: Multidimensional Breakdown
  if (opts.includeExecutiveSummary && report.dimensions.length > 0) {
    drawSectionHeader('MULTIDIMENSIONAL ATS AUDIT BREAKDOWN');
    report.dimensions.forEach((dim) => {
      ctx.fillStyle = '#1E293B';
      ctx.font = `bold 13px ${fontStack}`;
      ctx.fillText(dim.label, 44, y);

      ctx.fillStyle = preview.accentHex;
      ctx.textAlign = 'right';
      ctx.fillText(`${dim.score}%`, width - 44, y);
      ctx.textAlign = 'left';

      const barY = y + 7;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(44, barY, width - 88, 8);

      const fillW = Math.max(12, ((width - 88) * Math.min(100, Math.max(0, dim.score))) / 100);
      ctx.fillStyle = dim.score >= 80 ? '#10B981' : dim.score >= 65 ? preview.accentHex : '#F59E0B';
      ctx.fillRect(44, barY, fillW, 8);
      y += 32;
    });
    y += 10;
  }

  // Section B: Verified Skill Highlights
  if (opts.includeSkillHighlights) {
    drawSectionHeader(`VERIFIED SKILL HIGHLIGHTS (${report.skills.length})`);
    ctx.font = `500 13.5px ${fontStack}`;
    const skillStr = report.skills.length > 0 ? report.skills.join('   •   ') : 'No structured skills detected.';
    const skillLines = wrapCanvasText(skillStr, width - 116);
    const boxH = skillLines.length * 21 + 22;

    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.fillRect(44, y - 6, width - 88, boxH);
    ctx.strokeRect(44, y - 6, width - 88, boxH);

    ctx.fillStyle = '#1E293B';
    skillLines.forEach((line, idx) => {
      ctx.fillText(line, 58, y + 15 + idx * 21);
    });
    y += boxH + 24;
  }

  // Section C: Industry Heatmap Matrix
  if (opts.includeIndustryHeatmap && report.heatmapSummary) {
    const hm = report.heatmapSummary;
    drawSectionHeader(`INDUSTRY REQUIREMENTS HEATMAP MATRIX (${hm.industryAlignmentScore}% COVERAGE)`);
    ctx.font = `bold 13px ${fontStack}`;
    const sLine = `High-Demand Strengths: ${
      hm.topStrengthSkills.map((c) => `${c.skill} (${c.industryDemand}%)`).join(', ') || 'None'
    }`;
    const uLine = `High-Demand Underskilled Gaps: ${
      hm.topUnderskilledSkills.map((c) => `${c.skill} (${c.industryDemand}%)`).join(', ') || 'None'
    }`;
    const sWrapped = wrapCanvasText(sLine, width - 116);
    const uWrapped = wrapCanvasText(uLine, width - 116);
    const boxH = (sWrapped.length + uWrapped.length) * 20 + 28;

    ctx.fillStyle = '#F0FDF4';
    ctx.strokeStyle = '#86EFAC';
    ctx.fillRect(44, y - 6, width - 88, boxH);
    ctx.strokeRect(44, y - 6, width - 88, boxH);

    ctx.fillStyle = '#065F46';
    sWrapped.forEach((l, i) => ctx.fillText(l, 58, y + 16 + i * 20));
    const uOffset = y + 22 + sWrapped.length * 20;
    ctx.fillStyle = '#C2410C';
    uWrapped.forEach((l, i) => ctx.fillText(l, 58, uOffset + i * 20));
    y += boxH + 24;
  }

  // Section D: Score Trends
  if (opts.includeScoreTrends && report.trendSummary) {
    const tr = report.trendSummary;
    drawSectionHeader('HISTORICAL SCORE TREND & TRAJECTORY');
    const summaryLine = `Sessions Tracked: ${tr.points.length}  |  Latest: ${tr.latestScore}%  |  Average: ${tr.averageScore}%  |  Peak: ${tr.peakScore}%  |  Delta: ${
      tr.scoreDelta >= 0 ? `+${tr.scoreDelta}` : tr.scoreDelta
    } pts`;
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.fillRect(44, y - 6, width - 88, 64);
    ctx.strokeRect(44, y - 6, width - 88, 64);

    ctx.fillStyle = '#0F172A';
    ctx.font = `bold 13px ${fontStack}`;
    ctx.fillText(summaryLine, 58, y + 18);

    ctx.fillStyle = '#475569';
    ctx.font = `400 12px ${fontStack}`;
    const traj = tr.points.map((p) => `${p.label}: ${p.overallScore}%`).join('  →  ');
    ctx.fillText(traj.slice(0, 95), 58, y + 42);
    y += 84;
  }

  // Section E: Gap Assessments
  if (opts.includeGapAssessment) {
    drawSectionHeader(`IDENTIFIED SKILL GAPS & ACTIONABLE PRIORITIES (${report.gaps.length})`);
    report.gaps.slice(0, 4).forEach((gap, idx) => {
      ctx.fillStyle = '#FFFBEB';
      ctx.strokeStyle = '#FCD34D';
      ctx.fillRect(44, y - 6, width - 88, 66);
      ctx.strokeRect(44, y - 6, width - 88, 66);

      ctx.fillStyle = '#0F172A';
      ctx.font = `bold 13px ${fontStack}`;
      ctx.fillText(`${idx + 1}. ${gap.title} [${String(gap.severity || 'Medium').toUpperCase()}]`, 58, y + 16);

      ctx.fillStyle = '#B45309';
      ctx.font = `500 12px ${fontStack}`;
      const recShort = String(gap.recommendation || gap.description || '').slice(0, 105);
      ctx.fillText(`Fix: ${recShort}`, 58, y + 40);
      y += 78;
    });
    y += 8;
  }

  // Section F: STAR Rewrites
  if (opts.includeStarRewrites && report.rewrites.length > 0) {
    drawSectionHeader('STAR METHOD IMPACT REWRITE EXAMPLES');
    report.rewrites.slice(0, 2).forEach((rw) => {
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.fillRect(44, y - 6, width - 88, 66);
      ctx.strokeRect(44, y - 6, width - 88, 66);

      ctx.fillStyle = '#64748B';
      ctx.font = `italic 12px ${fontStack}`;
      ctx.fillText(`BEFORE: "${String(rw.before).slice(0, 92)}"`, 58, y + 16);

      ctx.fillStyle = '#047857';
      ctx.font = `bold 12.5px ${fontStack}`;
      ctx.fillText(`AFTER (STAR): "${String(rw.after).slice(0, 92)}"`, 58, y + 40);
      y += 78;
    });
  }

  // Footer
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(44, height - 38);
  ctx.lineTo(width - 44, height - 38);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `400 11.5px ${fontStack}`;
  ctx.fillText(preview.footerText, 44, height - 18);

  const mimeType = report.formatConfig.mimeType;
  const quality = report.formatConfig.quality;
  const dataUrl = quality ? canvas.toDataURL(mimeType, quality) : canvas.toDataURL(mimeType);

  const link = document.createElement('a');
  link.download = report.safeFilename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return {
    ...report,
    dataUrl
  };
}

/**
 * Unified export dispatcher supporting PDF (.pdf), High-Res PNG (.png), and High-Res JPEG (.jpg).
 */
export function exportAnalysisReport(analysisData, options = {}) {
  const formatCfg = resolveExportFormatConfig(options?.exportFormat || 'pdf');
  if (formatCfg.id === 'png' || formatCfg.id === 'jpeg') {
    return exportAnalysisToImage(analysisData, options);
  }
  return exportAnalysisToPdf(analysisData, options);
}
