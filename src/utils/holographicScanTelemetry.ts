/**
 * Pure telemetry and document projection helpers for the Dashboard
 * Holographic Resume Scan effect.
 */

export type ScanStageStatus = 'pending' | 'scanning' | 'complete';

export interface HolographicScanStage {
  id: string;
  index: number;
  stepCode: string;
  label: string;
  title: string;
  detail: string;
  threshold: number;
  status: ScanStageStatus;
}

export interface HolographicScanSnapshot {
  progress: number;
  activeStageIndex: number;
  activeStage: HolographicScanStage;
  stages: HolographicScanStage[];
  documentLabel: string;
  previewLines: string[];
  highlightedLineIndex: number;
}

const DEFAULT_FALLBACK_LINES = [
  'CANDIDATE PROFILE & CONTACT HEADER',
  'EXECUTIVE SUMMARY & ROLE ALIGNMENT',
  'TECHNICAL SKILLS & CLOUD ARCHITECTURE',
  'EXPERIENCE METRICS & STAR IMPACT',
  'EDUCATION, CERTIFICATIONS & PROJECTS',
  'ATS PARSEABILITY & KEYWORD DENSITY'
];

/**
 * Clamps an arbitrary numeric progress input into [0, 100].
 */
export function clampScanProgress(progressPct: number): number {
  const num = Number(progressPct);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

/**
 * Builds the 4 ordered holographic scan pipeline stages for a given progress percentage.
 */
export function buildHolographicScanStages(
  progressPct: number,
  filename = 'resume.pdf'
): HolographicScanStage[] {
  const progress = clampScanProgress(progressPct);
  const safeName = (filename || 'resume.pdf').trim() || 'resume.pdf';

  const definitions = [
    {
      id: 'structure',
      index: 0,
      stepCode: '01',
      label: 'Document Structure',
      title: 'Scanning layout & section geometry',
      detail: `Reading "${safeName}" and mapping document hierarchy`,
      threshold: 0,
      completeAt: 28
    },
    {
      id: 'skills',
      index: 1,
      stepCode: '02',
      label: 'Skill Extraction',
      title: 'Indexing technical stack & entities',
      detail: 'Detecting verified languages, frameworks, and cloud infrastructure',
      threshold: 28,
      completeAt: 58
    },
    {
      id: 'ats-audit',
      index: 2,
      stepCode: '03',
      label: 'ATS & STAR Audit',
      title: 'Scoring quantified impact & parseability',
      detail: 'Evaluating action verbs, measurable outcomes, and ATS structure',
      threshold: 58,
      completeAt: 84
    },
    {
      id: 'synthesis',
      index: 3,
      stepCode: '04',
      label: 'Role & Market Sync',
      title: 'Calibrating skill gaps & job fit',
      detail: 'Aligning extracted competencies with live role benchmarks',
      threshold: 84,
      completeAt: 100
    }
  ];

  let activeIdx = 0;
  for (let i = definitions.length - 1; i >= 0; i -= 1) {
    if (progress >= definitions[i].threshold) {
      activeIdx = i;
      break;
    }
  }

  return definitions.map((def, idx) => {
    let status: ScanStageStatus = 'pending';
    if (progress >= 100 || idx < activeIdx) {
      status = 'complete';
    } else if (idx === activeIdx) {
      status = 'scanning';
    }
    return {
      id: def.id,
      index: def.index,
      stepCode: def.stepCode,
      label: def.label,
      title: def.title,
      detail: def.detail,
      threshold: def.threshold,
      status
    };
  });
}

/**
 * Extracts up to 6 clean, readable preview lines from user-supplied resume text
 * for the holographic document projection viewport. Falls back gracefully to
 * structured section descriptors for binary PDF/DOCX uploads before extraction.
 */
export function extractScanPreviewLines(
  rawText = '',
  filename = 'resume.pdf',
  maxLines = 6
): string[] {
  const safeMax = Math.max(1, Math.min(12, Math.floor(maxLines) || 6));
  const cleaned = String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 4)
    .map((line) => (line.length > 56 ? `${line.slice(0, 53).trimEnd()}...` : line));

  if (cleaned.length >= 3) {
    return cleaned.slice(0, safeMax);
  }

  const safeName = (filename || 'resume.pdf').trim();
  const seeded = [...cleaned];
  if (safeName && !seeded.some((l) => l.toLowerCase().includes(safeName.toLowerCase()))) {
    seeded.unshift(`SOURCE: ${safeName.length > 44 ? `${safeName.slice(0, 41)}...` : safeName}`);
  }

  for (const fallback of DEFAULT_FALLBACK_LINES) {
    if (seeded.length >= safeMax) break;
    seeded.push(fallback);
  }

  return seeded.slice(0, safeMax);
}

/**
 * Computes the complete holographic scan telemetry snapshot used by UI components.
 */
export function computeHolographicScanSnapshot(
  progressPct: number,
  filename = 'resume.pdf',
  rawText = ''
): HolographicScanSnapshot {
  const progress = clampScanProgress(progressPct);
  const stages = buildHolographicScanStages(progress, filename);
  const activeStage =
    stages.find((stage) => stage.status === 'scanning') || stages[stages.length - 1];
  const previewLines = extractScanPreviewLines(rawText, filename, 6);
  const highlightedLineIndex =
    previewLines.length > 0
      ? Math.min(
          previewLines.length - 1,
          Math.floor((progress / 100) * previewLines.length)
        )
      : 0;

  return {
    progress,
    activeStageIndex: activeStage.index,
    activeStage,
    stages,
    documentLabel: (filename || 'resume.pdf').trim() || 'resume.pdf',
    previewLines,
    highlightedLineIndex
  };
}
