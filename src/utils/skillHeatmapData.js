/**
 * HireLogix — Pure Data Engine for D3 Skill vs. Industry Requirements Heatmap
 * and Resume Scanning Progress Bar Telemetry.
 */

export const INDUSTRY_SKILL_DOMAINS = [
  {
    domain: 'Core Languages',
    shortLabel: 'Languages',
    skills: [
      { skill: 'Python', aliases: ['python'], industryDemand: 96 },
      { skill: 'TypeScript', aliases: ['typescript', 'ts'], industryDemand: 94 },
      { skill: 'JavaScript', aliases: ['javascript', 'js'], industryDemand: 91 },
      { skill: 'SQL', aliases: ['sql'], industryDemand: 89 },
      { skill: 'Go', aliases: ['go', 'golang'], industryDemand: 78 },
      { skill: 'Java', aliases: ['java'], industryDemand: 76 }
    ]
  },
  {
    domain: 'Frontend & UI',
    shortLabel: 'Frontend',
    skills: [
      { skill: 'React', aliases: ['react', 'reactjs'], industryDemand: 95 },
      { skill: 'Next.js', aliases: ['next.js', 'nextjs'], industryDemand: 88 },
      { skill: 'TailwindCSS', aliases: ['tailwindcss', 'tailwind'], industryDemand: 86 },
      { skill: 'HTML/CSS', aliases: ['html', 'css'], industryDemand: 84 },
      { skill: 'Redux', aliases: ['redux'], industryDemand: 72 },
      { skill: 'Vue', aliases: ['vue', 'vuejs'], industryDemand: 70 }
    ]
  },
  {
    domain: 'Backend & APIs',
    shortLabel: 'Backend',
    skills: [
      { skill: 'FastAPI', aliases: ['fastapi'], industryDemand: 90 },
      { skill: 'Node.js', aliases: ['node.js', 'nodejs'], industryDemand: 89 },
      { skill: 'Express', aliases: ['express', 'expressjs'], industryDemand: 79 },
      { skill: 'Django', aliases: ['django'], industryDemand: 77 },
      { skill: 'Flask', aliases: ['flask'], industryDemand: 71 },
      { skill: 'Spring Boot', aliases: ['spring boot', 'spring'], industryDemand: 74 }
    ]
  },
  {
    domain: 'Cloud & DevOps',
    shortLabel: 'Cloud/DevOps',
    skills: [
      { skill: 'Docker', aliases: ['docker'], industryDemand: 93 },
      { skill: 'AWS', aliases: ['aws', 'amazon web services'], industryDemand: 92 },
      { skill: 'Kubernetes', aliases: ['kubernetes', 'k8s'], industryDemand: 87 },
      { skill: 'CI/CD', aliases: ['ci/cd', 'github actions'], industryDemand: 86 },
      { skill: 'Git', aliases: ['git'], industryDemand: 90 },
      { skill: 'Terraform', aliases: ['terraform'], industryDemand: 76 }
    ]
  },
  {
    domain: 'Data & Storage',
    shortLabel: 'Databases',
    skills: [
      { skill: 'PostgreSQL', aliases: ['postgresql', 'postgres'], industryDemand: 93 },
      { skill: 'Redis', aliases: ['redis'], industryDemand: 85 },
      { skill: 'MongoDB', aliases: ['mongodb', 'mongo'], industryDemand: 80 },
      { skill: 'Supabase', aliases: ['supabase', 'firebase'], industryDemand: 75 },
      { skill: 'MySQL', aliases: ['mysql'], industryDemand: 76 },
      { skill: 'Kafka', aliases: ['kafka', 'elasticsearch'], industryDemand: 78 }
    ]
  }
];

export const TIER_COLUMNS = [' Core #1', 'Core #2', 'Core #3', 'Core #4', 'Core #5', 'Core #6'].map(
  (s) => s.trim()
);

/**
 * Builds the 2D matrix cells and summary insights for the D3 Skill vs. Industry Heatmap.
 *
 * @param {Object|null} activeResume - Currently inspected resume record
 * @param {Array} allResumes - List of all stored resumes
 * @param {string} filterMode - 'all' | 'underskilled' | 'strengths'
 * @returns {Object} Structured matrix data for D3 rendering
 */
export function buildSkillIndustryHeatmapData(
  activeResume = null,
  allResumes = [],
  filterMode = 'all'
) {
  const safeResumes = Array.isArray(allResumes) ? allResumes : [];
  const primaryResume = activeResume || safeResumes[0] || null;

  // Gather active candidate's verified skills
  const rawCandidateSkills = Array.isArray(primaryResume?.skills?.all)
    ? primaryResume.skills.all
    : Array.isArray(primaryResume?.skills)
    ? primaryResume.skills
    : [];

  const candidateSkillSet = new Set(
    rawCandidateSkills.map((s) => String(s).trim().toLowerCase())
  );

  // Also compute portfolio frequency across all uploaded resumes
  const totalUploads = Math.max(1, safeResumes.length);
  const portfolioCounts = {};
  safeResumes.forEach((res) => {
    const skList = Array.isArray(res?.skills?.all) ? res.skills.all : [];
    skList.forEach((sk) => {
      const lower = String(sk).trim().toLowerCase();
      portfolioCounts[lower] = (portfolioCounts[lower] || 0) + 1;
    });
  });

  const cells = [];
  let weightedEarned = 0;
  let weightedTotal = 0;

  INDUSTRY_SKILL_DOMAINS.forEach((domainGroup, rowIdx) => {
    domainGroup.skills.forEach((item, colIdx) => {
      const isVerified = item.aliases.some((alias) => candidateSkillSet.has(alias));

      const portfolioCount = item.aliases.reduce(
        (maxC, alias) => Math.max(maxC, portfolioCounts[alias] || 0),
        0
      );
      const portfolioPct =
        safeResumes.length > 0
          ? Math.min(100, Math.round((portfolioCount / totalUploads) * 100))
          : isVerified
          ? 100
          : 0;

      // Candidate proficiency score (0 - 100)
      const candidateStrength = isVerified
        ? Math.min(98, Math.max(78, Math.round(item.industryDemand * 0.92 + (portfolioPct > 50 ? 6 : 2))))
        : portfolioPct > 0
        ? Math.round(portfolioPct * 0.45)
        : 18;

      const gapDelta = Math.max(0, item.industryDemand - candidateStrength);

      let status = 'emerging-upskill';
      let statusLabel = 'Emerging Upskill Area';
      if (isVerified && item.industryDemand >= 82) {
        status = 'high-demand-strength';
        statusLabel = 'High-Demand Strength';
      } else if (!isVerified && item.industryDemand >= 82) {
        status = 'underskilled-high-demand';
        statusLabel = 'High-Demand Underskilled Gap';
      } else if (isVerified) {
        status = 'verified-competency';
        statusLabel = 'Verified Competency';
      }

      weightedTotal += item.industryDemand;
      if (isVerified) {
        weightedEarned += item.industryDemand;
      }

      const matchesFilter =
        filterMode === 'all' ||
        (filterMode === 'underskilled' &&
          (status === 'underskilled-high-demand' || status === 'emerging-upskill')) ||
        (filterMode === 'strengths' &&
          (status === 'high-demand-strength' || status === 'verified-competency'));

      cells.push({
        id: `cell_${rowIdx}_${colIdx}`,
        domain: domainGroup.domain,
        shortDomain: domainGroup.shortLabel,
        rowIndex: rowIdx,
        colIndex: colIdx,
        colLabel: TIER_COLUMNS[colIdx],
        skill: item.skill,
        industryDemand: item.industryDemand,
        isVerified,
        candidateStrength,
        portfolioPct,
        gapDelta,
        status,
        statusLabel,
        dimmed: !matchesFilter
      });
    });
  });

  const highDemandStrengths = cells.filter((c) => c.status === 'high-demand-strength');
  const underskilledHighDemand = cells
    .filter((c) => c.status === 'underskilled-high-demand')
    .sort((a, b) => b.industryDemand - a.industryDemand);
  const verifiedCells = cells.filter((c) => c.isVerified);

  const industryAlignmentScore =
    weightedTotal > 0 ? Math.round((weightedEarned / weightedTotal) * 100) : 0;

  return {
    candidateName: primaryResume?.candidateName || 'Candidate Portfolio',
    targetRole: primaryResume?.targetRole || 'Full Stack AI Engineer',
    domains: INDUSTRY_SKILL_DOMAINS.map((d) => d.domain),
    tierColumns: TIER_COLUMNS,
    cells,
    totalSkillsEvaluated: cells.length,
    verifiedCount: verifiedCells.length,
    highDemandStrengthsCount: highDemandStrengths.length,
    underskilledHighDemandCount: underskilledHighDemand.length,
    industryAlignmentScore,
    topUnderskilledSkills: underskilledHighDemand.slice(0, 6),
    topStrengthSkills: highDemandStrengths
      .sort((a, b) => b.industryDemand - a.industryDemand)
      .slice(0, 6)
  };
}

/**
 * Pure helper for the Resume Upload & Analysis Scanning Progress Bar
 * that maps a 0-100 progress value into structured stage telemetry.
 */
export function computeScanningTelemetry(progressPct = 0, filename = 'resume.pdf') {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(progressPct) || 0)));

  let stageIndex = 1;
  let stageTitle = 'Ingesting Resume Document & Tokenizing Layout';
  let stageDetail = `Reading "${filename}" stream and isolating section headers...`;
  let badgeText = 'STAGE 01 // DOCUMENT OCR & TOKENIZER';

  if (clamped >= 75) {
    stageIndex = 4;
    stageTitle = 'Synthesizing Skill Gaps & D3 Industry Heatmap';
    stageDetail = 'Cross-referencing extracted skills against high-demand market benchmarks...';
    badgeText = 'STAGE 04 // GAP & HEATMAP SYNTHESIS';
  } else if (clamped >= 50) {
    stageIndex = 3;
    stageTitle = 'Auditing Quantified STAR Impact & ATS Parseability';
    stageDetail = 'Measuring action verb density, latency/revenue metrics, and formatting...';
    badgeText = 'STAGE 03 // MULTIDIMENSIONAL ATS AUDIT';
  } else if (clamped >= 25) {
    stageIndex = 2;
    stageTitle = 'Extracting Technical Competencies & Frameworks';
    stageDetail = 'Mapping languages, cloud infrastructure, and database entities...';
    badgeText = 'STAGE 02 // NER SKILL EXTRACTION';
  }

  return {
    clampedProgress: clamped,
    stageIndex,
    stageTitle,
    stageDetail,
    badgeText
  };
}
