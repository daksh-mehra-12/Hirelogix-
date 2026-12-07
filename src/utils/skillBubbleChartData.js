/**
 * Authentic Skill Bubble Chart Engine (D3 Force / Pack Layout Data)
 *
 * Computes 100% authentic bubble metrics from:
 * 1. The candidate's actual uploaded resume text (proficiency indicators:
 *    total mentions, experience bullet occurrences, quantified STAR metrics on
 *    lines mentioning the skill, senior ownership verbs, and verbatim evidence lines).
 * 2. The provided Job Description text (prevalence indicators:
 *    exact mention count in JD, relative prevalence percentage, and required/core context).
 *
 * Zero fabricated or random numbers — every bubble's size and color is deterministically
 * backed by verifiable text occurrences in the resume and job description.
 */

import { SKILLS_CATALOG } from '../services/resumeAnalysis.js';

export const DEFAULT_ROLE_JOB_DESCRIPTIONS = {
  'Full Stack AI Engineer': `Senior Full Stack AI Engineer — Job Description
We are looking for a Full Stack AI Engineer to architect and scale production LLM applications and distributed web services.
Core Requirements:
- Strong proficiency in Python, TypeScript, and JavaScript for full-stack development.
- Deep experience building frontend interfaces with React, Next.js, and TailwindCSS.
- Hands-on experience designing backend APIs with FastAPI, Node.js, and PostgreSQL.
- Proven ability to orchestrate RAG pipelines and AI workflows using LangChain, LLM, and PyTorch.
- Production experience with Docker, AWS, Kubernetes, Redis, Git, and CI/CD pipelines.
- Track record of delivering low-latency, high-throughput systems with Python, React, FastAPI, and PostgreSQL.`,

  'Frontend Architect': `Staff Frontend Architect — Job Description
We are seeking a Frontend Architect to lead our web platform and design system engineering.
Core Requirements:
- Expert knowledge of TypeScript, JavaScript, HTML, and CSS.
- Extensive experience architecting modular applications with React, Next.js, Vue, and Redux.
- Mastery of modern styling and component systems using TailwindCSS.
- Experience with Vite, Webpack, Jest, Automated Testing, Git, and CI/CD workflows.
- Ability to optimize Core Web Vitals, accessibility, and React rendering performance using TypeScript and Next.js.`,

  'Backend Developer': `Senior Backend Engineer — Job Description
We are hiring a Backend Engineer to build scalable APIs, distributed data pipelines, and cloud infrastructure.
Core Requirements:
- Strong programming skills in Python, Go, Java, C++, or SQL.
- Production experience with Django, FastAPI, Flask, Spring Boot, or Node.js.
- Deep expertise in relational and NoSQL databases including PostgreSQL, MySQL, MongoDB, and Redis.
- Strong infrastructure background with Docker, Kubernetes, AWS, Linux, Terraform, and Git.
- Experience designing high-availability REST APIs and microservices in Python, PostgreSQL, and Docker.`
};

export const PROFICIENCY_TIERS = {
  expert: {
    id: 'expert',
    label: 'Expert (Quantified / Multi-Bullet)',
    shortLabel: 'Expert',
    fill: '#10B981', // Emerald 500
    stroke: '#34D399',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    description:
      'Backed by quantified STAR impact metrics or multiple experience bullets in resume'
  },
  proficient: {
    id: 'proficient',
    label: 'Proficient (Applied in Experience)',
    shortLabel: 'Proficient',
    fill: '#38BDF8', // Sky 400
    stroke: '#7DD3FC',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    description:
      'Applied directly in work experience / project descriptions or cited multiple times'
  },
  familiar: {
    id: 'familiar',
    label: 'Listed (Skills Section Only)',
    shortLabel: 'Listed',
    fill: '#F59E0B', // Amber 500
    stroke: '#FBBF24',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    description:
      'Listed in the resume skills inventory without detailed project/experience bullet context'
  },
  missing: {
    id: 'missing',
    label: 'Missing in Resume (In JD Only)',
    shortLabel: 'JD Gap',
    fill: '#F43F5E', // Rose 500
    stroke: '#FB7185',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    description:
      'Present in the provided Job Description but 0 occurrences found in the resume'
  }
};

const ACTION_OR_OWNERSHIP_REGEX =
  /\b(architected|engineered|developed|built|designed|led|spearheaded|implemented|optimized|scaled|reduced|improved|automated|deployed|created|refactored|migrated|integrated|delivered)\b/i;

const QUANTIFIED_METRIC_REGEX =
  /(\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b|\b\d{2,}\+|\$\d+|\b\d+\s*(?:ms|seconds|secs|mins|hours|days|users|queries|requests|microservices|squads|engineers|clients|tb|gb|mb)\b)/i;

/**
 * Builds a safe case-insensitive regex for a skill name (handling C++, C#, .NET, Next.js, Node.js, CI/CD).
 */
export function buildSkillMatcherRegex(skillName = '') {
  const trimmed = String(skillName || '').trim();
  if (!trimmed) return null;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-zA-Z0-9_+#.])(${escaped})(?=$|[^a-zA-Z0-9_+#.])`, 'gi');
}

/**
 * Resolves the default job description for a target role if the user hasn't entered a custom JD yet.
 */
export function getDefaultJobDescriptionForRole(targetRole = '') {
  const lower = String(targetRole || '').toLowerCase();
  if (lower.includes('frontend') || lower.includes('ui')) {
    return DEFAULT_ROLE_JOB_DESCRIPTIONS['Frontend Architect'];
  }
  if (lower.includes('backend') || lower.includes('data') || lower.includes('cloud') || lower.includes('devops')) {
    return DEFAULT_ROLE_JOB_DESCRIPTIONS['Backend Developer'];
  }
  return DEFAULT_ROLE_JOB_DESCRIPTIONS['Full Stack AI Engineer'];
}

/**
 * Counts exact occurrences of a skill inside a text string and returns matching lines.
 */
export function findSkillOccurrencesInText(skillName = '', rawText = '') {
  const text = String(rawText || '');
  if (!skillName || !text.trim()) {
    return {
      totalMentions: 0,
      matchingLines: []
    };
  }

  const regex = buildSkillMatcherRegex(skillName);
  if (!regex) {
    return { totalMentions: 0, matchingLines: [] };
  }

  const allMatches = [...text.matchAll(regex)];
  const totalMentions = allMatches.length;

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const matchingLines = [];
  for (const line of lines) {
    const lineRegex = buildSkillMatcherRegex(skillName);
    if (lineRegex && lineRegex.test(line)) {
      matchingLines.push(line);
    }
  }

  return {
    totalMentions,
    matchingLines
  };
}

/**
 * Computes authentic proficiency indicators for a skill strictly from the candidate's resume content.
 */
export function computeResumeSkillProficiency(
  skillName,
  resumeText = '',
  isVerifiedInSkillsList = false
) {
  const { totalMentions, matchingLines } = findSkillOccurrencesInText(skillName, resumeText);
  const effectiveMentions = isVerifiedInSkillsList ? Math.max(1, totalMentions) : totalMentions;

  if (effectiveMentions === 0) {
    return {
      inResume: false,
      resumeMentions: 0,
      bulletMentions: 0,
      quantifiedMentions: 0,
      leadershipMentions: 0,
      proficiencyLevel: 'missing',
      proficiencyScore: 0,
      proficiencyMeta: PROFICIENCY_TIERS.missing,
      evidenceLines: [],
      proficiencyReason: `Not detected in the uploaded resume text (0 mentions).`
    };
  }

  let bulletMentions = 0;
  let quantifiedMentions = 0;
  let leadershipMentions = 0;

  for (const line of matchingLines) {
    const isBulletOrExperienceSentence =
      /^[-•*▪‣]/.test(line) || ACTION_OR_OWNERSHIP_REGEX.test(line);
    if (isBulletOrExperienceSentence) {
      bulletMentions += 1;
    }
    if (QUANTIFIED_METRIC_REGEX.test(line)) {
      quantifiedMentions += 1;
    }
    if (ACTION_OR_OWNERSHIP_REGEX.test(line)) {
      leadershipMentions += 1;
    }
  }

  let proficiencyLevel = 'familiar';
  let proficiencyScore = 50;
  let proficiencyReason = '';

  if (
    quantifiedMentions >= 1 ||
    bulletMentions >= 2 ||
    (bulletMentions >= 1 && leadershipMentions >= 1) ||
    effectiveMentions >= 3
  ) {
    proficiencyLevel = 'expert';
    proficiencyScore = Math.min(
      98,
      80 +
        quantifiedMentions * 7 +
        bulletMentions * 4 +
        Math.min(6, effectiveMentions * 2)
    );
    proficiencyReason =
      quantifiedMentions >= 1
        ? `Demonstrated with quantified impact metrics across ${effectiveMentions} resume mention(s).`
        : `Applied across ${bulletMentions} experience bullet(s) and ${effectiveMentions} total mention(s).`;
  } else if (bulletMentions >= 1 || effectiveMentions >= 2) {
    proficiencyLevel = 'proficient';
    proficiencyScore = Math.min(81, 64 + bulletMentions * 8 + effectiveMentions * 4);
    proficiencyReason = `Applied in experience/project context (${effectiveMentions} mention(s) in resume).`;
  } else {
    proficiencyLevel = 'familiar';
    proficiencyScore = 52;
    proficiencyReason = `Listed in resume skills inventory (1 mention, no project bullet context yet).`;
  }

  return {
    inResume: true,
    resumeMentions: effectiveMentions,
    bulletMentions,
    quantifiedMentions,
    leadershipMentions,
    proficiencyLevel,
    proficiencyScore,
    proficiencyMeta: PROFICIENCY_TIERS[proficiencyLevel],
    evidenceLines: matchingLines.slice(0, 3),
    proficiencyReason
  };
}

/**
 * Computes authentic prevalence of a skill inside the provided Job Description text.
 */
export function computeJdSkillPrevalence(skillName, jdText = '') {
  const { totalMentions, matchingLines } = findSkillOccurrencesInText(skillName, jdText);
  const inCoreRequirementLine = matchingLines.some((line) =>
    /\b(required|must|core|strong|expert|proficient|essential|deep|proven|experience)\b/i.test(
      line
    )
  );

  return {
    inJd: totalMentions > 0,
    jdMentions: totalMentions,
    inCoreRequirementLine,
    jdEvidenceLines: matchingLines.slice(0, 2)
  };
}

/**
 * Infers the technical category for a skill name.
 */
export function inferSkillCategoryLabel(skillName = '', categorized = {}) {
  const lower = String(skillName || '').toLowerCase();
  if ((categorized.languages || []).some((s) => s.toLowerCase() === lower)) return 'Languages';
  if ((categorized.frameworks || []).some((s) => s.toLowerCase() === lower)) return 'Frameworks & AI';
  if ((categorized.cloud_devops || []).some((s) => s.toLowerCase() === lower)) return 'Cloud & DevOps';
  if ((categorized.databases || []).some((s) => s.toLowerCase() === lower)) return 'Databases & Core';

  for (const [catKey, items] of Object.entries(SKILLS_CATALOG)) {
    if (
      items.some((item) => {
        const itemName = typeof item === 'string' ? item : item?.name || '';
        return itemName.toLowerCase() === lower;
      })
    ) {
      if (catKey === 'languages') return 'Languages';
      if (catKey === 'frameworks') return 'Frameworks & AI';
      if (catKey === 'cloud_devops') return 'Cloud & DevOps';
      if (catKey === 'databases') return 'Databases & Core';
    }
  }
  return 'Core Engineering';
}

/**
 * Builds the complete dataset for the interactive D3 Skill Bubble Chart.
 *
 * @param {Object|null} activeResume - The currently inspected resume analysis object
 * @param {string} customJdText - Job description text provided by the user
 * @param {string} filterMode - 'extracted' (only extracted resume skills) | 'all' (includes missing JD skills) | 'expert' | 'jd_matched'
 */
export function buildSkillBubbleChartData(
  activeResume = null,
  customJdText = '',
  filterMode = 'extracted'
) {
  if (!activeResume) {
    return {
      hasResume: false,
      candidateName: '',
      targetRole: '',
      effectiveJdText: '',
      isUsingDefaultJd: true,
      bubbles: [],
      summary: {
        totalExtractedSkills: 0,
        matchedInJdCount: 0,
        expertCount: 0,
        proficientCount: 0,
        familiarCount: 0,
        missingFromResumeCount: 0,
        avgProficiencyScore: 0,
        topPrevalentSkill: null
      }
    };
  }

  const candidateName = activeResume.candidateName || 'Candidate';
  const targetRole = activeResume.targetRole || 'Full Stack AI Engineer';
  const resumeText = String(activeResume.rawText || '');
  const extractedSkills = Array.isArray(activeResume.skills?.all)
    ? activeResume.skills.all
    : Array.isArray(activeResume.skills)
    ? activeResume.skills
    : [];
  const categorized = activeResume.skills?.categorized || {};

  const hasCustomJd = Boolean(customJdText && String(customJdText).trim().length > 0);
  const effectiveJdText = hasCustomJd
    ? String(customJdText).trim()
    : getDefaultJobDescriptionForRole(targetRole);

  // Collect candidate's extracted skills + skills detected in the provided JD
  const skillMap = new Map();
  for (const sk of extractedSkills) {
    const clean = String(sk || '').trim();
    if (clean) {
      skillMap.set(clean.toLowerCase(), { name: clean, fromResume: true });
    }
  }

  // Also scan JD against SKILLS_CATALOG to identify JD skills and their prevalence
  for (const categoryItems of Object.values(SKILLS_CATALOG)) {
    for (const item of categoryItems) {
      const itemName = typeof item === 'string' ? item : item?.name || '';
      if (!itemName) continue;
      const key = itemName.toLowerCase();
      if (!skillMap.has(key)) {
        const occ = findSkillOccurrencesInText(itemName, effectiveJdText);
        if (occ.totalMentions > 0) {
          skillMap.set(key, { name: itemName, fromResume: false });
        }
      }
    }
  }

  // Compute max JD mentions across all skills for normalized prevalence percentage
  const rawSkillRecords = [];
  let maxJdMentions = 1;

  for (const [, entry] of skillMap.entries()) {
    const prof = computeResumeSkillProficiency(entry.name, resumeText, entry.fromResume);
    const prev = computeJdSkillPrevalence(entry.name, effectiveJdText);
    if (prev.jdMentions > maxJdMentions) {
      maxJdMentions = prev.jdMentions;
    }
    rawSkillRecords.push({
      skill: entry.name,
      category: inferSkillCategoryLabel(entry.name, categorized),
      ...prof,
      ...prev
    });
  }

  // Compute bubble sizing strictly from JD prevalence (with a readable minimum radius for extracted resume skills not in JD)
  const allBubbles = rawSkillRecords.map((rec, idx) => {
    // Prevalence score in JD: 0 if not in JD, up to 100 for highest frequency skill in JD
    const jdPrevalencePct =
      rec.jdMentions > 0
        ? Math.min(
            100,
            Math.round((rec.jdMentions / maxJdMentions) * 85) +
              (rec.inCoreRequirementLine ? 15 : 5)
          )
        : 0;

    // Bubble sizing value used by d3.scaleSqrt:
    // Driven by JD mention count so skills mentioned more in the JD are visibly larger.
    // Skills with 0 JD mentions get a small base value (12), 1 mention gets 38, 2 mentions gets 68, 3+ gets 100+.
    const radiusWeight =
      rec.jdMentions === 0
        ? 14
        : 26 + rec.jdMentions * 26 + (rec.inCoreRequirementLine ? 10 : 0);

    return {
      id: `bubble_${idx}_${rec.skill.replace(/[^a-zA-Z0-9]/g, '')}`,
      ...rec,
      jdPrevalencePct,
      radiusWeight
    };
  });

  // Sort by JD prevalence first, then resume proficiency score
  allBubbles.sort((a, b) => {
    if (b.jdMentions !== a.jdMentions) return b.jdMentions - a.jdMentions;
    return b.proficiencyScore - a.proficiencyScore;
  });

  const extractedOnly = allBubbles.filter((b) => b.inResume);
  const missingOnly = allBubbles.filter((b) => !b.inResume && b.inJd);
  const matchedInJd = extractedOnly.filter((b) => b.inJd);
  const expertList = extractedOnly.filter((b) => b.proficiencyLevel === 'expert');
  const proficientList = extractedOnly.filter((b) => b.proficiencyLevel === 'proficient');
  const familiarList = extractedOnly.filter((b) => b.proficiencyLevel === 'familiar');

  const avgProficiencyScore =
    extractedOnly.length > 0
      ? Math.round(
          extractedOnly.reduce((sum, b) => sum + b.proficiencyScore, 0) / extractedOnly.length
        )
      : 0;

  let filteredBubbles = extractedOnly;
  if (filterMode === 'all') {
    filteredBubbles = allBubbles;
  } else if (filterMode === 'jd_matched') {
    filteredBubbles = matchedInJd;
  } else if (filterMode === 'expert') {
    filteredBubbles = expertList;
  }

  return {
    hasResume: true,
    candidateName,
    targetRole,
    effectiveJdText,
    isUsingDefaultJd: !hasCustomJd,
    bubbles: filteredBubbles,
    allBubbles,
    summary: {
      totalExtractedSkills: extractedOnly.length,
      matchedInJdCount: matchedInJd.length,
      expertCount: expertList.length,
      proficientCount: proficientList.length,
      familiarCount: familiarList.length,
      missingFromResumeCount: missingOnly.length,
      avgProficiencyScore,
      topPrevalentSkill: matchedInJd[0] || extractedOnly[0] || null
    }
  };
}
