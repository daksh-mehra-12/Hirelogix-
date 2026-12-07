/**
 * HireLogix — Pure Analytics Engine for Recharts Skill Gap Progression
 * and Industry Demand Trends driven by Job Search History & Resume Versions.
 */

export interface JobSearchHistoryEntry {
  id: string;
  role: string;
  location: string;
  timestamp: string;
  jobCount: number;
  avgMatchScore: number;
  topSkills: Array<{ skill: string; count: number; demandPct: number }>;
  missingSkills: Array<{ skill: string; count: number; demandPct: number }>;
}

export interface DemandSkillDatum {
  skill: string;
  marketDemand: number;
  yourReadiness: number;
  skillGap: number;
  postingsCount: number;
  isVerified: boolean;
}

export interface ProgressionPoint {
  label: string;
  context: string;
  readinessScore: number;
  marketCoverage: number;
  skillGapIndex: number;
  rolesAnalyzed: number;
}

export interface SkillDemandTrendsSummary {
  demandSeries: DemandSkillDatum[];
  progressionSeries: ProgressionPoint[];
  searchCount: number;
  totalPostingsAnalyzed: number;
  avgMatchScore: number;
  topDemandedSkill: string;
  topGapSkill: string | null;
  topGapDemandPct: number;
  gapImprovementDelta: number | null;
  availableRoleFilters: string[];
  dataSourceLabel: string;
}

const KNOWN_TRACKED_SKILLS = [
  'Python',
  'TypeScript',
  'JavaScript',
  'React',
  'Next.js',
  'Node.js',
  'FastAPI',
  'SQL',
  'PostgreSQL',
  'Docker',
  'Kubernetes',
  'AWS',
  'PyTorch',
  'LangChain',
  'LLM',
  'RAG',
  'Redis',
  'GraphQL',
  'CI/CD',
  'Terraform',
  'Java',
  'Go',
  'MongoDB',
  'TailwindCSS',
  'Machine Learning',
  'System Design'
];

function normalizeSkillKey(skill: string): string {
  return String(skill || '').trim().toLowerCase();
}

function canonicalSkillName(raw: string): string {
  const lower = normalizeSkillKey(raw);
  const found = KNOWN_TRACKED_SKILLS.find((s) => s.toLowerCase() === lower);
  if (found) return found;
  return String(raw || '').trim();
}

/**
 * Extracts a compact, persistable JobSearchHistoryEntry from a completed live job search.
 */
export function buildJobSearchHistoryEntry(
  role: string,
  location: string,
  jobs: any[] = [],
  candidateSkills: string[] = []
): JobSearchHistoryEntry {
  const safeJobs = Array.isArray(jobs) ? jobs : [];
  const candidateSet = new Set((candidateSkills || []).map(normalizeSkillKey));
  const counts = new Map<string, number>();

  let scoreSum = 0;
  let scoreCount = 0;

  for (const job of safeJobs) {
    if (typeof job?.match_score === 'number' && Number.isFinite(job.match_score)) {
      scoreSum += job.match_score;
      scoreCount += 1;
    }

    const jobSkills = new Set<string>();
    const rawLists = [
      ...(Array.isArray(job?.skills) ? job.skills : []),
      ...(Array.isArray(job?.required_skills) ? job.required_skills : []),
      ...(Array.isArray(job?.matching_skills) ? job.matching_skills : []),
      ...(Array.isArray(job?.missing_skills) ? job.missing_skills : [])
    ];

    for (const sk of rawLists) {
      const clean = canonicalSkillName(String(sk || ''));
      if (clean) jobSkills.add(clean);
    }

    // Fallback keyword scan on job title + description if structured skills are sparse
    if (jobSkills.size < 2) {
      const haystack = `${job?.title || ''} ${job?.description || ''}`.toLowerCase();
      for (const tracked of KNOWN_TRACKED_SKILLS) {
        const key = tracked.toLowerCase();
        if (key.length <= 2) {
          const re = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
          if (re.test(haystack)) jobSkills.add(tracked);
        } else if (haystack.includes(key)) {
          jobSkills.add(tracked);
        }
      }
    }

    for (const sk of jobSkills) {
      counts.set(sk, (counts.get(sk) || 0) + 1);
    }
  }

  const denom = Math.max(1, safeJobs.length);
  const sortedSkills = Array.from(counts.entries())
    .map(([skill, count]) => ({
      skill,
      count,
      demandPct: Math.min(100, Math.round((count / denom) * 100))
    }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill));

  const missingSkills = sortedSkills
    .filter((item) => !candidateSet.has(normalizeSkillKey(item.skill)))
    .slice(0, 6);

  return {
    id: `jsh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    role: String(role || 'Software Engineer').trim() || 'Software Engineer',
    location: String(location || 'Remote').trim() || 'Remote',
    timestamp: new Date().toISOString(),
    jobCount: safeJobs.length,
    avgMatchScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : 0,
    topSkills: sortedSkills.slice(0, 10),
    missingSkills
  };
}

function formatShortLabel(iso: string, fallbackIndex: number, role: string): string {
  const trimmedRole = String(role || '').trim();
  const shortRole =
    trimmedRole.length > 14 ? `${trimmedRole.slice(0, 13).trimEnd()}…` : trimmedRole;
  try {
    const dt = new Date(iso);
    if (!Number.isNaN(dt.getTime())) {
      const monthDay = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return shortRole ? `${monthDay} · ${shortRole}` : monthDay;
    }
  } catch {
    // ignore
  }
  return shortRole || `Search #${fallbackIndex + 1}`;
}

/**
 * Computes the complete Recharts dataset for Skill Gap Progression & Industry Demand Trends.
 */
export function computeSkillDemandTrends({
  searchHistory = [],
  liveJobs = [],
  resumes = [],
  activeResume = null,
  profileSkills = [],
  selectedRoleFilter = 'All'
}: {
  searchHistory?: JobSearchHistoryEntry[];
  liveJobs?: any[];
  resumes?: any[];
  activeResume?: any;
  profileSkills?: string[];
  selectedRoleFilter?: string;
}): SkillDemandTrendsSummary {
  const safeResumes = Array.isArray(resumes) ? resumes : [];
  const primaryResume = activeResume || safeResumes[0] || null;
  const activeSkills: string[] = Array.isArray(primaryResume?.skills?.all)
    ? primaryResume.skills.all
    : Array.isArray(profileSkills)
    ? profileSkills
    : [];
  const activeSkillSet = new Set(activeSkills.map(normalizeSkillKey));

  // Normalize search history and incorporate current liveJobs as a session snapshot if history is empty
  const safeHistory = Array.isArray(searchHistory) ? [...searchHistory] : [];
  const effectiveHistory: JobSearchHistoryEntry[] =
    safeHistory.length > 0
      ? safeHistory
      : Array.isArray(liveJobs) && liveJobs.length > 0
      ? [
          buildJobSearchHistoryEntry(
            primaryResume?.targetRole || 'Matched Live Roles',
            'Live Market',
            liveJobs,
            activeSkills
          )
        ]
      : [];

  const availableRoleFilters = Array.from(
    new Set(effectiveHistory.map((h) => h.role).filter(Boolean))
  ).slice(0, 6);

  const filteredHistory =
    selectedRoleFilter && selectedRoleFilter !== 'All'
      ? effectiveHistory.filter(
          (h) => h.role.toLowerCase() === selectedRoleFilter.toLowerCase()
        )
      : effectiveHistory;

  const workingHistory = filteredHistory.length > 0 ? filteredHistory : effectiveHistory;

  // 1. Aggregate Industry Skill Demand across job search history
  const skillAgg = new Map<string, { postingsCount: number; weightedDemandSum: number; appearances: number }>();
  let totalPostingsAnalyzed = 0;
  let weightedMatchSum = 0;

  for (const entry of workingHistory) {
    const jobCount = Math.max(1, Number(entry.jobCount) || 0);
    totalPostingsAnalyzed += Number(entry.jobCount) || 0;
    weightedMatchSum += (Number(entry.avgMatchScore) || 0) * jobCount;

    for (const sk of entry.topSkills || []) {
      const canonical = canonicalSkillName(sk.skill);
      const prev = skillAgg.get(canonical) || {
        postingsCount: 0,
        weightedDemandSum: 0,
        appearances: 0
      };
      prev.postingsCount += Number(sk.count) || 1;
      prev.weightedDemandSum += Number(sk.demandPct) || 0;
      prev.appearances += 1;
      skillAgg.set(canonical, prev);
    }
  }

  const baseOverallScore = Number(primaryResume?.overallScore) || 0;

  let demandSeries: DemandSkillDatum[] = [];
  if (skillAgg.size > 0) {
    const maxPostings = Math.max(
      1,
      ...Array.from(skillAgg.values()).map((v) => v.postingsCount)
    );
    demandSeries = Array.from(skillAgg.entries())
      .map(([skill, stats]) => {
        const avgDemand = Math.round(stats.weightedDemandSum / Math.max(1, stats.appearances));
        const normalizedDemand = Math.min(
          100,
          Math.max(10, Math.round(avgDemand * 0.7 + (stats.postingsCount / maxPostings) * 30))
        );
        const isVerified = activeSkillSet.has(normalizeSkillKey(skill));
        const yourReadiness = isVerified
          ? baseOverallScore > 0
            ? Math.min(98, Math.max(70, Math.round(baseOverallScore * 0.45 + 52)))
            : 80
          : 0;
        const skillGap = Math.max(0, normalizedDemand - yourReadiness);
        return {
          skill,
          marketDemand: normalizedDemand,
          yourReadiness,
          skillGap,
          postingsCount: stats.postingsCount,
          isVerified
        };
      })
      .sort((a, b) => b.marketDemand - a.marketDemand || b.postingsCount - a.postingsCount)
      .slice(0, 8);
  }

  // 2. Build Chronological Skill Gap Progression Series
  const progressionSeries: ProgressionPoint[] = [];

  if (workingHistory.length >= 2) {
    const chronological = [...workingHistory]
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .slice(-8);

    chronological.forEach((entry, idx) => {
      const topList = entry.topSkills || [];
      const matchedInSearch = topList.filter((s) =>
        activeSkillSet.has(normalizeSkillKey(s.skill))
      ).length;
      const marketCoverage =
        topList.length > 0
          ? Math.round((matchedInSearch / topList.length) * 100)
          : Math.min(100, baseOverallScore);
      const readinessScore =
        entry.avgMatchScore > 0
          ? Math.min(100, Math.round(entry.avgMatchScore * 0.65 + baseOverallScore * 0.35))
          : Math.round(marketCoverage * 0.6 + baseOverallScore * 0.4);
      const skillGapIndex = Math.max(0, Math.min(100, 100 - marketCoverage));

      progressionSeries.push({
        label: formatShortLabel(entry.timestamp, idx, entry.role),
        context: `${entry.role} (${entry.location}) · ${entry.jobCount} roles`,
        readinessScore,
        marketCoverage,
        skillGapIndex,
        rolesAnalyzed: entry.jobCount
      });
    });
  } else if (safeResumes.length >= 2) {
    // Use chronological resume version progression benchmarked against current demand
    const chronologicalResumes = [...safeResumes]
      .reverse()
      .slice(-6);

    const targetSkillKeys = demandSeries.map((d) => normalizeSkillKey(d.skill));

    chronologicalResumes.forEach((res, idx) => {
      const resSkills = new Set(
        (Array.isArray(res?.skills?.all) ? res.skills.all : []).map(normalizeSkillKey)
      );
      const matched = targetSkillKeys.filter((k) => resSkills.has(k)).length;
      const marketCoverage =
        targetSkillKeys.length > 0
          ? Math.round((matched / targetSkillKeys.length) * 100)
          : Number(res?.overallScore) || 60;
      const readinessScore = Math.min(100, Math.max(0, Number(res?.overallScore) || marketCoverage));
      const skillGapIndex = Math.max(0, 100 - marketCoverage);

      progressionSeries.push({
        label: res.versionLabel ? `v${res.versionNumber || idx + 1}` : `Scan ${idx + 1}`,
        context: `${res.filename || 'Resume'} · ${res.skills?.count || resSkills.size} verified skills`,
        readinessScore,
        marketCoverage,
        skillGapIndex,
        rolesAnalyzed: totalPostingsAnalyzed
      });
    });
  } else if (workingHistory.length === 1) {
    const entry = workingHistory[0];
    const topList = entry.topSkills || [];
    const matchedInSearch = topList.filter((s) =>
      activeSkillSet.has(normalizeSkillKey(s.skill))
    ).length;
    const marketCoverage =
      topList.length > 0 ? Math.round((matchedInSearch / topList.length) * 100) : 0;
    const readinessScore =
      entry.avgMatchScore > 0
        ? Math.min(100, Math.round(entry.avgMatchScore))
        : baseOverallScore;
    progressionSeries.push({
      label: formatShortLabel(entry.timestamp, 0, entry.role),
      context: `${entry.role} (${entry.location}) · ${entry.jobCount} roles`,
      readinessScore,
      marketCoverage,
      skillGapIndex: Math.max(0, 100 - marketCoverage),
      rolesAnalyzed: entry.jobCount
    });
  } else if (safeResumes.length === 1) {
    const res = safeResumes[0];
    const score = Math.min(100, Math.max(0, Number(res?.overallScore) || 0));
    progressionSeries.push({
      label: res.versionLabel ? `v${res.versionNumber || 1}` : 'Scan 1',
      context: `${res.filename || 'Resume'} · ${res.skills?.count || activeSkills.length} verified skills`,
      readinessScore: score,
      marketCoverage: 0,
      skillGapIndex: Math.max(0, 100 - score),
      rolesAnalyzed: 0
    });
  }

  const topDemandedSkill = demandSeries[0]?.skill || '';
  const sortedGaps = [...demandSeries]
    .filter((d) => !d.isVerified && d.skillGap > 0)
    .sort((a, b) => b.skillGap - a.skillGap || b.marketDemand - a.marketDemand);
  const topGap = sortedGaps[0] || null;

  const avgMatchScore =
    totalPostingsAnalyzed > 0
      ? Math.round(weightedMatchSum / totalPostingsAnalyzed)
      : primaryResume?.overallScore || 0;

  let gapImprovementDelta: number | null = null;
  if (progressionSeries.length >= 2) {
    const firstGap = progressionSeries[0].skillGapIndex;
    const latestGap = progressionSeries[progressionSeries.length - 1].skillGapIndex;
    gapImprovementDelta = firstGap - latestGap;
  }

  const dataSourceLabel =
    safeHistory.length > 0
      ? `Based on ${safeHistory.length} saved search${safeHistory.length === 1 ? '' : 'es'} · ${totalPostingsAnalyzed} live roles`
      : totalPostingsAnalyzed > 0
      ? `Based on ${totalPostingsAnalyzed} live matched roles`
      : 'No job searches recorded yet · Run a live job search to populate real demand trends';

  return {
    demandSeries,
    progressionSeries,
    searchCount: safeHistory.length,
    totalPostingsAnalyzed,
    avgMatchScore,
    topDemandedSkill,
    topGapSkill: topGap ? topGap.skill : null,
    topGapDemandPct: topGap ? topGap.marketDemand : 0,
    gapImprovementDelta,
    availableRoleFilters,
    dataSourceLabel
  };
}
