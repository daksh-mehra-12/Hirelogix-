/**
 * HireLogix — Client-Side Resume Analysis & Statistics Engine
 * Provides mock/algorithmic resume parsing, key skill extraction,
 * gap identification, and persistent local storage statistics.
 */

import { createResumeRewriteVersion } from '../utils/metricExplainersAndVersions.js';
import {
  normalizeResumeTags,
  toggleTagOnList,
  computeResumeTagCounts,
  extractAuthenticDocumentMetadata
} from '../utils/resumeTagsAndTheme.js';
import { getInMemoryAuthToken } from './authTokenStore.js';

export function getBackendUserHeaders() {
  const headers = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  };
  if (typeof window === 'undefined') return headers;
  try {
    const token = getInMemoryAuthToken() || '';
    const rawUser =
      localStorage.getItem('hirelogix_user_data') ||
      localStorage.getItem('jobpilot_user_data') ||
      '';
    const parsedUser = rawUser ? JSON.parse(rawUser) : null;
    const email =
      parsedUser?.user?.email ||
      parsedUser?.profile?.email ||
      '';
    const userId =
      email ||
      parsedUser?.user?.id ||
      parsedUser?.profile?.id ||
      'usr_default_workspace';
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    headers['X-User-Id'] = String(userId);
    if (email) {
      headers['X-User-Email'] = String(email);
    }
  } catch {
    headers['X-User-Id'] = 'usr_default_workspace';
  }
  return headers;
}

function notifyDatabaseSynced(payload) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('hirelogix:db-synced', { detail: payload }));
  }
}

// Comprehensive technical, AI/ML, data, cloud & core CS skills dictionary
export const SKILLS_CATALOG = {
  languages: [
    'Python', 'JavaScript', 'TypeScript', 'Java', 'C++', 'C#', 'C', 'Go', 'Rust', 'SQL',
    'HTML', 'CSS', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'Dart', 'R', 'Scala', 'Bash'
  ],
  frameworks: [
    'React', 'Node.js', 'Next.js', 'FastAPI', 'Express', 'Django', 'Flask',
    'Vue', 'Angular', 'Svelte', 'Spring Boot', 'TailwindCSS', 'Bootstrap', 'Redux',
    'React Native', 'Flutter', 'NestJS', 'GraphQL', 'REST API', 'gRPC',
    'PyTorch', 'TensorFlow', 'Scikit-learn', 'Keras', 'Pandas', 'NumPy',
    'OpenCV', 'LangChain', 'LLM', 'GenAI', 'RAG', 'NLP', 'Machine Learning', 'Deep Learning'
  ],
  cloud_devops: [
    'AWS', 'Docker', 'Kubernetes', 'GCP', 'Azure', 'CI/CD', 'GitHub Actions',
    'GitLab CI', 'Jenkins', 'Terraform', 'Ansible', 'Linux', 'Nginx', 'Git', 'GitHub',
    'Kafka', 'RabbitMQ', 'Redis', 'Microservices', 'System Design', 'Vercel',
    'Postman', 'Jira', 'Agile', 'Figma', 'Webpack', 'Vite', 'Jest', 'Pytest',
    'Cypress', 'Playwright', 'Selenium', 'Unit Testing'
  ],
  databases: [
    'PostgreSQL', 'MongoDB', 'MySQL', 'Redis', 'SQLite', 'Elasticsearch',
    'Snowflake', 'DynamoDB', 'Supabase', 'Firebase', 'Oracle', 'Cassandra',
    'Neo4j', 'Prisma', 'DBMS', 'Data Structures', 'Algorithms', 'OOP',
    'Power BI', 'Tableau', 'Excel'
  ]
};

const SKILL_STOPWORDS = new Set([
  'and', 'or', 'the', 'with', 'for', 'in', 'on', 'to', 'of', 'at', 'by', 'from',
  'languages', 'frameworks', 'libraries', 'tools', 'databases', 'cloud', 'devops',
  'technical', 'skills', 'core', 'competencies', 'technologies', 'other', 'soft',
  'programming', 'web', 'development', 'frontend', 'backend', 'fullstack', 'full-stack',
  'experience', 'years', 'proficient', 'familiar', 'basic', 'intermediate', 'advanced'
]);

/**
 * Dynamically extracts explicitly listed skills from labeled lines such as:
 * "Languages: C, Python, Java" or under a "TECHNICAL SKILLS" section header.
 */
function extractExplicitSkillTokens(text = '') {
  if (!text) return [];
  const customTokens = [];
  const lines = text.split('\n');
  let insideSkillsBlock = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Check if entering or leaving a dedicated SKILLS section
    if (/^(?:technical\s+skills|core\s+skills|skills|technologies|core\s+competencies|tech\s+stack)\s*:?$/i.test(line)) {
      insideSkillsBlock = true;
      continue;
    }
    if (
      insideSkillsBlock &&
      /^(?:work\s+experience|professional\s+experience|experience|education|projects|key\s+projects|certifications|achievements|awards|publications|summary|profile)\b/i.test(
        line
      )
    ) {
      insideSkillsBlock = false;
    }

    const labeledSkillLine = line.match(
      /^(?:languages|programming\s+languages|frameworks|libraries|tools|databases|cloud(?:\s*&\s*devops)?|technologies|frontend|backend|ai\/ml|data\s+science|skills|technical\s+skills)\s*:\s*(.+)$/i
    );

    if (labeledSkillLine || (insideSkillsBlock && (line.includes(',') || line.includes('|')))) {
      const targetStr = labeledSkillLine ? labeledSkillLine[1] : line.replace(/^[-•*▪‣]+\s*/, '');
      const parts = targetStr
        .split(/[,|•;/]+/)
        .map((p) => p.replace(/[()[\]]/g, '').trim())
        .filter(Boolean);

      for (const part of parts) {
        if (part.length < 2 || part.length > 26) continue;
        if (/^\d+$/.test(part)) continue;
        if (SKILL_STOPWORDS.has(part.toLowerCase())) continue;
        if (part.split(/\s+/).length <= 3) {
          customTokens.push(part);
        }
      }
    }
  }

  return customTokens;
}

// Potential gap evaluation rules
export const COMMON_GAP_TEMPLATES = [
  {
    id: 'metrics_gap',
    title: 'Lack of Quantifiable Outcomes',
    severity: 'High',
    category: 'Impact',
    description: 'Bullet points describe daily tasks rather than measurable results (e.g., latency reduction, revenue impact, percentage gains).',
    recommendation: 'Use the STAR format: start with a strong action verb, describe the context, and end with a quantified business or technical metric (e.g., "Reduced query latency by 42%").'
  },
  {
    id: 'cloud_devops_gap',
    title: 'Limited Cloud & Containerization Evidence',
    severity: 'Medium',
    category: 'Infrastructure',
    description: 'Modern engineering teams expect familiarity with containerized deployments (Docker) or cloud services (AWS/GCP).',
    recommendation: 'Highlight experience containerizing services, setting up automated CI/CD pipelines, or deploying to cloud infrastructure.'
  },
  {
    id: 'testing_gap',
    title: 'Automated Testing & QA Not Emphasized',
    severity: 'Medium',
    category: 'Code Quality',
    description: 'No explicit mention of unit testing, integration testing, or automated test suites (e.g., Jest, Pytest, Playwright).',
    recommendation: 'Add test coverage percentages or mention frameworks used to guarantee production reliability.'
  },
  {
    id: 'system_design_gap',
    title: 'System Design & Scalability Breadth',
    severity: 'Low',
    category: 'Architecture',
    description: 'Architecture details (microservices, caching layers, database indexing, API schema contracts) are sparse.',
    recommendation: 'Mention architecture decisions such as Redis caching, message queues (Kafka/RabbitMQ), or database indexing strategies.'
  },
  {
    id: 'summary_gap',
    title: 'Professional Summary Missing or Generic',
    severity: 'Low',
    category: 'Presentation',
    description: 'Opening summary does not front-load your core tech stack and years of relevant expertise.',
    recommendation: 'Replace generic phrases with an executive 2-3 sentence overview leading with your top 3 technologies and target role.'
  }
];

const STORAGE_KEY = 'hirelogix_uploaded_resumes';

/**
 * Matches a skill keyword against source text safely (handling special characters like C++, C#, Node.js, .NET).
 */
function matchesSkillInText(sourceText = '', skill = '') {
  const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // If skill ends with non-word char like C++ or C#, don't require trailing \b
  const prefix = /^[A-Za-z0-9]/.test(skill) ? '(?:^|[^A-Za-z0-9_])' : '';
  const suffix = /[A-Za-z0-9]$/.test(skill) ? '(?=$|[^A-Za-z0-9_])' : '(?=$|\\s|[,.;:|/)]+)';
  const regex = new RegExp(`${prefix}${escaped}${suffix}`, 'i');
  return regex.test(sourceText);
}

/**
 * Parses raw text or file metadata into structured skills, gaps, and scores.
 * Strictly extracts only authentic skills and metadata present in the document (no fake fallback skills or contact info).
 */
export function analyzeResumeMock(rawContent, filename = 'resume.pdf', initialTags = ['Draft']) {
  const text = (typeof rawContent === 'string' ? rawContent : '').trim();
  const searchableSource = `${text}\n${String(filename || '').replace(/[._-]/g, ' ')}`;

  // 1. Extract 100% authentic candidate metadata from the actual text/filename
  const authenticMeta = extractAuthenticDocumentMetadata(text, filename);
  const {
    candidateName,
    email,
    phone,
    linkedin,
    github,
    experienceYears,
    educationLines,
    extractedBullets,
    quantifiedMetricsCount,
    actionVerbCount,
    layoutScore
  } = authenticMeta;

  // 2. Identify Strictly Verified Skills present in the document text
  const detectedSkills = {
    languages: [],
    frameworks: [],
    cloud_devops: [],
    databases: []
  };

  const allSkillsList = [];

  Object.entries(SKILLS_CATALOG).forEach(([category, skills]) => {
    skills.forEach((skill) => {
      if (matchesSkillInText(searchableSource, skill)) {
        detectedSkills[category].push(skill);
        if (!allSkillsList.some((s) => s.toLowerCase() === skill.toLowerCase())) {
          allSkillsList.push(skill);
        }
      }
    });
  });

  // 2b. Also include explicit custom skills listed in the candidate's Skills section
  const explicitCustomSkills = extractExplicitSkillTokens(text);
  explicitCustomSkills.forEach((customSk) => {
    if (!allSkillsList.some((s) => s.toLowerCase() === customSk.toLowerCase())) {
      allSkillsList.push(customSk);
      detectedSkills.frameworks.push(customSk);
    }
  });

  // Determine Primary Role from actual detected skills or explicit title in text
  let targetRole = 'Software Engineer';
  if (/\b(?:ai\s+engineer|machine\s+learning\s+engineer|ml\s+engineer|data\s+scientist|genai)\b/i.test(searchableSource)) {
    targetRole = 'AI / Machine Learning Engineer';
  } else if (/\bdata\s+analyst|business\s+intelligence|power\s*bi|tableau\b/i.test(searchableSource)) {
    targetRole = 'Data Analyst';
  } else if (/\bfull\s*stack\b/i.test(searchableSource)) {
    targetRole = 'Full Stack Engineer';
  } else if (/\bfrontend|front-end|ui\s+architect\b/i.test(searchableSource)) {
    targetRole = 'Frontend Architect';
  } else if (/\bbackend|back-end\b/i.test(searchableSource)) {
    targetRole = 'Backend Engineer';
  } else if (/\bdevops|cloud\s+architect|sre\b/i.test(searchableSource)) {
    targetRole = 'Cloud & DevOps Engineer';
  } else if (
    detectedSkills.frameworks.includes('React') &&
    !detectedSkills.frameworks.includes('FastAPI') &&
    !detectedSkills.frameworks.includes('Django')
  ) {
    targetRole = 'Frontend Engineer';
  } else if (
    (detectedSkills.languages.includes('Python') || detectedSkills.frameworks.includes('FastAPI')) &&
    !detectedSkills.frameworks.includes('React')
  ) {
    targetRole = 'Backend Engineer';
  } else if (
    detectedSkills.cloud_devops.includes('Kubernetes') ||
    detectedSkills.cloud_devops.includes('Terraform')
  ) {
    targetRole = 'Cloud & DevOps Engineer';
  } else if (allSkillsList.length >= 5) {
    targetRole = 'Full Stack Engineer';
  }

  // 3. Identify Gaps & Areas to Strengthen from actual evidence
  const identifiedGaps = [];

  const hasMetrics = quantifiedMetricsCount > 0;
  if (!hasMetrics) {
    identifiedGaps.push(COMMON_GAP_TEMPLATES.find((g) => g.id === 'metrics_gap'));
  }

  if (detectedSkills.cloud_devops.length < 2) {
    identifiedGaps.push(COMMON_GAP_TEMPLATES.find((g) => g.id === 'cloud_devops_gap'));
  }

  const hasTesting = /\b(?:testing|unit\s+test|pytest|jest|cypress|playwright|ci\/cd|tdd)\b/i.test(
    searchableSource
  );
  if (!hasTesting) {
    identifiedGaps.push(COMMON_GAP_TEMPLATES.find((g) => g.id === 'testing_gap'));
  }

  if (
    !/\b(?:architecture|system\s+design|microservices|distributed|scalability)\b/i.test(
      searchableSource
    )
  ) {
    identifiedGaps.push(COMMON_GAP_TEMPLATES.find((g) => g.id === 'system_design_gap'));
  }

  if (!/\b(summary|profile|objective)\b/i.test(searchableSource)) {
    identifiedGaps.push(COMMON_GAP_TEMPLATES.find((g) => g.id === 'summary_gap'));
  }

  // 4. Calculate Authentic Dimensional & Overall Scores (0-100)
  const skillsScore =
    allSkillsList.length === 0
      ? 40
      : Math.min(96, Math.max(50, allSkillsList.length * 8 + 30));
  const impactScore = Math.min(
    96,
    Math.max(48, 52 + quantifiedMetricsCount * 14 + actionVerbCount * 4)
  );
  const devopsScore =
    detectedSkills.cloud_devops.length >= 2
      ? Math.min(95, 82 + detectedSkills.cloud_devops.length * 3)
      : detectedSkills.cloud_devops.length === 1
      ? 74
      : 54;
  const keywordScore =
    allSkillsList.length === 0
      ? 45
      : Math.min(95, Math.max(55, allSkillsList.length * 6 + 42));

  const overallScore = Math.round(
    skillsScore * 0.35 +
      impactScore * 0.25 +
      devopsScore * 0.15 +
      keywordScore * 0.15 +
      layoutScore * 0.1
  );

  let scoreRating = 'Needs Attention';
  if (overallScore >= 85) scoreRating = 'Exceptional';
  else if (overallScore >= 75) scoreRating = 'Strong Match';
  else if (overallScore >= 65) scoreRating = 'Competitive';

  const primarySkill = allSkillsList[0] || 'Core Engineering';
  const secondarySkill = allSkillsList[1] || 'Modern Systems';
  const normalizedTags = normalizeResumeTags(
    Array.isArray(initialTags) && initialTags.length > 0 ? initialTags : ['Draft']
  );

  // Use an actual bullet from the candidate's resume if available
  const actualWeakBullet =
    (extractedBullets || []).find((b) => !/\d+%|\d+x|\d+\+/.test(b)) ||
    (extractedBullets || [])[0] ||
    `Worked on software projects and assisted with development using ${primarySkill}.`;

  const result = {
    id: 'res_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    filename,
    candidateName,
    email,
    phone,
    linkedin,
    github,
    experienceYears,
    educationLines: educationLines || [],
    extractedBullets: extractedBullets || [],
    targetRole,
    tags: normalizedTags,
    rawText: text,
    analyzedAt: new Date().toISOString(),
    overallScore,
    scoreRating,
    aiPowered: false,
    aiExecutiveDiagnostic:
      overallScore >= 80
        ? `Strong technical profile for ${targetRole} with ${allSkillsList.length} verified skills extracted from ${filename}. Adding further STAR-quantified metrics will maximize executive readiness.`
        : `Extracted ${allSkillsList.length} verified skills for ${candidateName} (${targetRole}). Strengthening passive bullet points with quantified outcomes and explicit architecture/testing keywords will significantly boost ATS ranking.`,
    scores: {
      skills: skillsScore,
      impact: impactScore,
      devops: devopsScore,
      layout: layoutScore,
      keywords: keywordScore
    },
    skills: {
      all: allSkillsList,
      categorized: detectedSkills,
      count: allSkillsList.length
    },
    gaps: identifiedGaps,
    gapsCount: identifiedGaps.length,
    sampleRewrite: {
      before: actualWeakBullet,
      after: `Architected and delivered production solutions using ${primarySkill} and ${secondarySkill}, improving [measurable outcome, e.g., latency or throughput] across [team/system scope].`
    }
  };

  return result;
}

/**
 * Calls server-side backend (/api/resumes/analyze) for real-time resume extraction,
 * optional Gemini AI semantic enrichment, and persistent database storage scoped to the user.
 */
export async function analyzeResumeWithAI(
  rawContent,
  filename = 'resume.pdf',
  initialTags = ['Draft'],
  targetJobDescription = ''
) {
  const baseResult = analyzeResumeMock(rawContent, filename, initialTags);
  if (
    typeof window === 'undefined' ||
    typeof fetch !== 'function' ||
    !rawContent ||
    String(rawContent).trim().length < 10
  ) {
    return baseResult;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const response = await fetch('/api/resumes/analyze', {
      method: 'POST',
      credentials: 'include',
      headers: getBackendUserHeaders(),
      body: JSON.stringify({
        resumeText: rawContent,
        filename,
        tags: initialTags,
        targetJobDescription
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (response.ok) {
      const data = await response.json();
      if (data?.resume) {
        if (Array.isArray(data.resumes)) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
        }
        notifyDatabaseSynced(data);
        return data.resume;
      }
    }
  } catch {
    // Fallback to direct database save via POST /api/resumes
  }

  try {
    const saveRes = await fetch('/api/resumes', {
      method: 'POST',
      credentials: 'include',
      headers: getBackendUserHeaders(),
      body: JSON.stringify({ resume: baseResult })
    });
    if (saveRes.ok) {
      const savedData = await saveRes.json();
      if (savedData?.resume) {
        if (Array.isArray(savedData.resumes)) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(savedData.resumes));
        }
        notifyDatabaseSynced(savedData);
        return savedData.resume;
      }
    }
  } catch {
    // Local fallback
  }

  return baseResult;
}

/**
 * Builds an intelligent, authentic upgraded resume text from the candidate's existing resume
 * when fixing identified gaps (used both as a baseline and when Gemini API is unreachable).
 */
export function buildIntelligentResumeUpgrade(baseResume) {
  const raw = String(baseResume?.rawText || '').trim();
  const targetRole = baseResume?.targetRole || 'Software Engineer';
  const existingSkills = Array.isArray(baseResume?.skills?.all) ? baseResume.skills.all : [];
  const expYears = Number(baseResume?.experienceYears) || 0;
  const primarySkill = existingSkills[0] || 'core engineering technologies';
  const secondarySkill = existingSkills[1] || 'production systems';

  const summaryBlock =
    !/\b(PROFESSIONAL SUMMARY|SUMMARY|PROFILE)\b/i.test(raw) && existingSkills.length > 0
      ? `\nPROFESSIONAL SUMMARY\n${targetRole}${
          expYears > 0 ? ` with ${expYears}+ years of experience` : ''
        } delivering production software using ${existingSkills
          .slice(0, 6)
          .join(', ')}.\n`
      : '';

  const starTemplateBullet = `Architected and delivered production workflows using ${primarySkill}${
    existingSkills[1] ? ` and ${secondarySkill}` : ''
  }, improving [insert verified metric, e.g., response time or reliability] across [insert system scope].`;

  const hasAchievementsHeader = /\b(KEY ACHIEVEMENTS|HIGHLIGHTS|IMPACT)\b/i.test(raw);
  const starAchievementsBlock = !hasAchievementsHeader
    ? `\nKEY ACHIEVEMENTS (STAR TEMPLATE — FILL IN VERIFIED METRICS)\n- ${starTemplateBullet}`
    : '';

  const optimizedResumeText = `${raw}${summaryBlock}${starAchievementsBlock}`.trim();

  return {
    optimizedResumeText,
    improvementSummary: `Structured ${targetRole} summary and STAR impact template using only your ${existingSkills.length} verified resume skills (zero invented metrics or unverified skills added).`,
    addedSkills: [],
    bulletUpgrades: [
      {
        before:
          baseResume?.sampleRewrite?.before ||
          `Existing experience bullet using ${primarySkill}.`,
        after: starTemplateBullet
      }
    ]
  };
}

/**
 * Uses Gemini AI (/api/ai/fix-resume) to automatically refine structure in the active resume,
 * rewrite weak bullets into STAR format without inventing facts, and save a new chronological version.
 */
export async function smartFixResumeWithAI(baseResume) {
  if (!baseResume) return null;

  let upgradePayload = null;
  let usedGemini = false;

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const response = await fetch('/api/ai/fix-resume', {
        method: 'POST',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({
          resumeText: baseResume.rawText || '',
          candidateName: baseResume.candidateName,
          targetRole: baseResume.targetRole,
          gaps: baseResume.gaps || [],
          missingKeywords: (baseResume.gaps || []).map((g) => g.title).filter(Boolean).slice(0, 4)
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (response.ok) {
        const data = await response.json();
        if (data?.result?.optimizedResumeText) {
          upgradePayload = data.result;
          usedGemini = true;
        }
      }
    } catch {
      // Fallback to local authentic structural upgrade
    }
  }

  if (!upgradePayload) {
    upgradePayload = buildIntelligentResumeUpgrade(baseResume);
  }

  const savedRecord = saveEditedResumeTextVersion(
    baseResume,
    upgradePayload.optimizedResumeText,
    usedGemini ? 'AI Optimized Resume (Gemini 4)' : 'Structured Resume Draft (STAR + ATS)',
    upgradePayload.improvementSummary ||
      'Structured resume summary and STAR bullet templates from verified skills.'
  );

  const realScore = Number(savedRecord.overallScore) || 0;

  const finalRecord = {
    ...savedRecord,
    aiPowered: usedGemini,
    aiFixed: true,
    aiImprovementSummary: upgradePayload.improvementSummary,
    overallScore: realScore,
    scoreRating:
      realScore >= 85
        ? 'Exceptional'
        : realScore >= 75
        ? 'Strong Match'
        : realScore >= 65
        ? 'Competitive'
        : 'Needs Attention',
    tags: normalizeResumeTags([...(baseResume.tags || []), 'Targeted', 'Final']),
    sampleRewrite:
      upgradePayload.bulletUpgrades?.[0] || savedRecord.sampleRewrite
  };

  saveAnalyzedResume(finalRecord);
  return finalRecord;
}

function ensureResumeTags(resume, index = 0) {
  if (!resume || typeof resume !== 'object') return resume;
  if (Array.isArray(resume.tags) && resume.tags.length > 0) {
    return {
      ...resume,
      tags: normalizeResumeTags(resume.tags)
    };
  }
  // Assign deterministic authentic tags for legacy records missing tags
  let defaultTags = ['Draft'];
  if (Number(resume.versionNumber) >= 2 || resume.overallScore >= 86) {
    defaultTags = ['Final', 'Targeted'];
  } else if (resume.id === 'res_seed_2' || resume.overallScore >= 80) {
    defaultTags = ['Targeted'];
  } else if (resume.id === 'res_seed_1_v1') {
    defaultTags = ['Baseline', 'Archived'];
  } else if (index === 0) {
    defaultTags = ['Targeted'];
  }
  return {
    ...resume,
    tags: normalizeResumeTags(defaultTags)
  };
}

const LEGACY_SEED_IDS = new Set([
  'res_seed_1',
  'res_seed_2',
  'res_seed_1_v1',
  'res_seed_3'
]);

/**
 * Retrieve saved resume analysis records from localStorage.
 * Never pre-populates fake candidate resumes — returns [] until the user actually uploads or inserts a resume.
 */
export function getStoredResumes() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [];
    }
    // Filter out any legacy pre-seeded fake resumes so only user-inserted resumes exist
    const authenticOnly = parsed.filter(
      (item) => item && !LEGACY_SEED_IDS.has(item.id)
    );
    if (authenticOnly.length !== parsed.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(authenticOnly));
    }
    return authenticOnly.map((item, idx) => ensureResumeTags(item, idx));
  } catch (e) {
    console.warn('Could not read stored resumes:', e);
    return [];
  }
}


/**
 * Fetches real-time user-specific dashboard summary, metrics, skill extractions,
 * and chart datasets from the backend database (/api/dashboard/summary).
 */
export async function fetchDashboardSummaryFromBackend({
  resumeId = null,
  customJdText = '',
  filterMode = 'extracted'
} = {}) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }
  try {
    const params = new URLSearchParams();
    if (resumeId) params.set('resumeId', String(resumeId));
    if (customJdText) params.set('customJdText', String(customJdText));
    if (filterMode) params.set('filterMode', String(filterMode));

    const queryStr = params.toString();
    const res = await fetch(`/api/dashboard/summary${queryStr ? `?${queryStr}` : ''}`, {
      method: 'GET',
      headers: getBackendUserHeaders()
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && Array.isArray(data.resumes)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
    }
    return data;
  } catch {
    return null;
  }
}

/**
 * Fetches the authenticated user's stored resumes and statistics from the backend database.
 */
export async function fetchUserResumesFromBackend() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return getStoredResumes();
  }
  try {
    const res = await fetch('/api/resumes', {
      method: 'GET',
      headers: getBackendUserHeaders()
    });
    if (!res.ok) return getStoredResumes();
    const data = await res.json();
    if (Array.isArray(data?.resumes)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
      return data.resumes;
    }
    return getStoredResumes();
  } catch {
    return getStoredResumes();
  }
}

/**
 * Fetches real-time D3 Skill Bubble Chart dataset from the backend database (/api/charts/skill-bubbles).
 */
export async function fetchSkillBubblesFromBackend(
  resumeId = null,
  customJdText = '',
  filterMode = 'extracted'
) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }
  try {
    const res = await fetch('/api/charts/skill-bubbles', {
      method: 'POST',
      headers: getBackendUserHeaders(),
      body: JSON.stringify({ resumeId, customJdText, filterMode })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.skillBubbleData || null;
  } catch {
    return null;
  }
}

/**
 * Fetches real-time D3 Skill vs. Industry Heatmap dataset from the backend database (/api/charts/skill-heatmap).
 */
export async function fetchSkillHeatmapFromBackend(resumeId = null) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }
  try {
    const res = await fetch('/api/charts/skill-heatmap', {
      method: 'POST',
      headers: getBackendUserHeaders(),
      body: JSON.stringify({ resumeId })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.skillHeatmapData || null;
  } catch {
    return null;
  }
}

/**
 * Saves a new analyzed resume record into the backend database and local cache.
 */
export function saveAnalyzedResume(resumeRecord) {
  if (typeof window === 'undefined') return;
  try {
    const existing = getStoredResumes();
    const recordWithTags = {
      ...resumeRecord,
      tags: normalizeResumeTags(resumeRecord.tags?.length ? resumeRecord.tags : ['Draft'])
    };
    const filtered = existing.filter((r) => r.id !== recordWithTags.id);
    const updated = [recordWithTags, ...filtered].slice(0, 25);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    if (typeof fetch === 'function') {
      fetch('/api/resumes', {
        method: 'POST',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({ resume: recordWithTags })
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.resumes) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
            notifyDatabaseSynced(data);
          }
        })
        .catch(() => {});
    }

    return updated;
  } catch (e) {
    console.warn('Failed to save analyzed resume:', e);
  }
}

/**
 * Updates the tags array on a specific stored resume and persists to the backend database.
 */
export function updateResumeTags(id, newTags = []) {
  if (typeof window === 'undefined') return [];
  try {
    const existing = getStoredResumes();
    const normalized = normalizeResumeTags(newTags);
    const updated = existing.map((item) =>
      item.id === id ? { ...item, tags: normalized } : item
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    if (typeof fetch === 'function') {
      fetch(`/api/resumes/${encodeURIComponent(id)}/tags`, {
        method: 'PUT',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({ tags: normalized })
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.resumes) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
            notifyDatabaseSynced(data);
          }
        })
        .catch(() => {});
    }

    return updated;
  } catch (e) {
    console.warn('Failed to update resume tags:', e);
    return [];
  }
}

/**
 * Toggles a single tag ('Targeted', 'Draft', 'Final', 'Baseline', 'Archived', or custom)
 * on a stored resume record and persists to the backend database.
 */
export function toggleResumeTag(id, tagLabel) {
  if (typeof window === 'undefined') return null;
  try {
    const existing = getStoredResumes();
    let updatedItem = null;
    const updated = existing.map((item) => {
      if (item.id !== id) return item;
      const nextTags = toggleTagOnList(item.tags || [], tagLabel);
      updatedItem = { ...item, tags: nextTags };
      return updatedItem;
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    if (typeof fetch === 'function') {
      fetch(`/api/resumes/${encodeURIComponent(id)}/tags`, {
        method: 'POST',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({ tagLabel })
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.resumes) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
            notifyDatabaseSynced(data);
          }
        })
        .catch(() => {});
    }

    return updatedItem;
  } catch (e) {
    console.warn('Failed to toggle resume tag:', e);
    return null;
  }
}

/**
 * Creates and persists a new rewrite version of an existing resume in the backend database
 * so users can track how specific rewrites impact their analysis scores over time.
 */
export function saveResumeRewriteVersion(baseResume, rewritePayload = {}) {
  const newVersionRecord = createResumeRewriteVersion(baseResume, rewritePayload);
  const inheritedTags = normalizeResumeTags(
    rewritePayload.tags || [...(baseResume?.tags || []), 'Targeted']
  );
  const enrichedRecord = {
    ...newVersionRecord,
    tags: inheritedTags
  };
  saveAnalyzedResume(enrichedRecord);
  return enrichedRecord;
}

/**
 * Parses and saves a newly edited raw text snapshot as the next chronological version
 * of the current resume in the backend database.
 */
export function saveEditedResumeTextVersion(
  baseResume,
  editedRawText = '',
  customLabel = '',
  customNote = ''
) {
  const existing = getStoredResumes();
  const groupId =
    baseResume?.resumeGroupId ||
    `group_${String(baseResume?.candidateName || 'candidate')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')}`;

  const groupMembers = existing.filter(
    (r) =>
      r.resumeGroupId === groupId ||
      (baseResume?.candidateName &&
        String(r.candidateName || '').toLowerCase() ===
          String(baseResume.candidateName).toLowerCase())
  );
  const maxVer = groupMembers.reduce(
    (max, r) => Math.max(max, Number(r.versionNumber) || 1),
    Number(baseResume?.versionNumber) || 1
  );
  const nextVer = maxVer + 1;

  const parsed = analyzeResumeMock(
    editedRawText,
    baseResume?.filename || `Resume_v${nextVer}.pdf`,
    baseResume?.tags || ['Targeted', 'Draft']
  );

  const newRecord = {
    ...parsed,
    id: `res_ver_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    resumeGroupId: groupId,
    parentResumeId: baseResume?.id || null,
    versionNumber: nextVer,
    versionLabel:
      customLabel.trim() || `v${nextVer}.0 — Editor Snapshot`,
    rewriteNote:
      customNote.trim() ||
      `Saved v${nextVer}.0 snapshot from Resume Editor (${
        parsed.skills?.count || 0
      } verified skills, ${parsed.overallScore}% ATS score)`,
    candidateName: baseResume?.candidateName || parsed.candidateName,
    rawText: editedRawText
  };

  saveAnalyzedResume(newRecord);
  return newRecord;
}

/**
 * Restores a selected historical version state as the active resume in the backend database
 * without deleting any chronological history.
 */
export function restoreSavedResumeVersion(targetVersion) {
  if (!targetVersion || typeof targetVersion !== 'object') return null;
  if (typeof window === 'undefined') return targetVersion;
  try {
    const existing = getStoredResumes();
    const restoredRecord = {
      ...targetVersion,
      restoredAt: new Date().toISOString()
    };
    const others = existing.filter((r) => r.id !== targetVersion.id);
    const updated = [restoredRecord, ...others];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    if (typeof fetch === 'function' && targetVersion.id) {
      fetch(`/api/resumes/${encodeURIComponent(targetVersion.id)}/restore`, {
        method: 'POST',
        headers: getBackendUserHeaders()
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.resumes) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
            notifyDatabaseSynced(data);
          }
        })
        .catch(() => {});
    }

    return restoredRecord;
  } catch (e) {
    console.warn('Failed to restore resume version:', e);
    return targetVersion;
  }
}

/**
 * Removes an analyzed resume record from the backend database and local cache.
 */
export function deleteStoredResume(id) {
  if (typeof window === 'undefined') return [];
  try {
    const existing = getStoredResumes();
    const updated = existing.filter((r) => r.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    if (typeof fetch === 'function' && id) {
      fetch(`/api/resumes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getBackendUserHeaders()
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.resumes) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.resumes));
            notifyDatabaseSynced(data);
          }
        })
        .catch(() => {});
    }

    return updated;
  } catch (e) {
    console.warn('Failed to delete resume:', e);
    return [];
  }
}

/**
 * Computes high-level aggregated statistics across all uploaded resumes
 */
export function getResumeStatistics(resumes = null) {
  const items = resumes || getStoredResumes();
  if (!items || items.length === 0) {
    return {
      totalResumes: 0,
      averageScore: 0,
      topScore: 0,
      lowestScore: 0,
      exceptionalCount: 0,
      competitiveCount: 0,
      needsWorkCount: 0,
      topSkills: [],
      mostFrequentGaps: [],
      tagCounts: computeResumeTagCounts([]),
      recentList: []
    };
  }

  const scores = items.map((r) => r.overallScore || 0);
  const totalResumes = items.length;
  const averageScore = Math.round(scores.reduce((a, b) => a + b, 0) / totalResumes);
  const topScore = Math.max(...scores);
  const lowestScore = Math.min(...scores);

  const exceptionalCount = items.filter((r) => r.overallScore >= 80).length;
  const competitiveCount = items.filter(
    (r) => r.overallScore >= 65 && r.overallScore < 80
  ).length;
  const needsWorkCount = items.filter((r) => r.overallScore < 65).length;

  // Aggregate top detected skills across all resumes
  const skillCountMap = {};
  items.forEach((r) => {
    (r.skills?.all || []).forEach((sk) => {
      skillCountMap[sk] = (skillCountMap[sk] || 0) + 1;
    });
  });

  const topSkills = Object.entries(skillCountMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([skill, count]) => ({
      skill,
      count,
      percentage: Math.round((count / totalResumes) * 100)
    }));

  // Aggregate most frequent gaps
  const gapCountMap = {};
  items.forEach((r) => {
    (r.gaps || []).forEach((g) => {
      gapCountMap[g.title] = (gapCountMap[g.title] || 0) + 1;
    });
  });

  const mostFrequentGaps = Object.entries(gapCountMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([title, count]) => ({
      title,
      count,
      percentage: Math.round((count / totalResumes) * 100)
    }));

  return {
    totalResumes,
    averageScore,
    topScore,
    lowestScore,
    exceptionalCount,
    competitiveCount,
    needsWorkCount,
    topSkills,
    mostFrequentGaps,
    tagCounts: computeResumeTagCounts(items),
    recentList: items.slice(0, 10)
  };
}
