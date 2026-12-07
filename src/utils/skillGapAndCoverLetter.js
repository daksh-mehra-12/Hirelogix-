/**
 * Pure business logic for:
 * 1. 'Skill Gap' Tab: Comparing extracted resume skills against industry standards for the target job title
 *    and surfacing categorized missing keywords with priority ratings and resume integration snippets.
 * 2. Personalized Cover Letter Generator: Synthesizing a tailored cover letter from the currently analyzed
 *    resume and target job description (JD) text across selectable tone profiles.
 */

export const INDUSTRY_ROLE_STANDARDS = {
  'Full Stack AI Engineer': {
    roleTitle: 'Full Stack AI Engineer',
    benchmarkSummary:
      'Industry standard for Full Stack & Applied AI Engineers combining reactive TypeScript/React interfaces, high-concurrency Python/FastAPI backends, vector/relational data stores, and containerized cloud deployment.',
    keywords: [
      {
        keyword: 'Python',
        category: 'Core Languages',
        demandPct: 96,
        priority: 'Critical',
        suggestedContext: 'Architected asynchronous Python microservices for AI inference and data pipelines.'
      },
      {
        keyword: 'TypeScript',
        category: 'Core Languages',
        demandPct: 94,
        priority: 'Critical',
        suggestedContext: 'Engineered strictly typed TypeScript frontend and API contract layers.'
      },
      {
        keyword: 'React',
        category: 'Frameworks & APIs',
        demandPct: 95,
        priority: 'Critical',
        suggestedContext: 'Built low-latency streaming React interfaces for real-time AI telemetry.'
      },
      {
        keyword: 'FastAPI',
        category: 'Frameworks & APIs',
        demandPct: 89,
        priority: 'Critical',
        suggestedContext: 'Designed high-throughput REST and streaming endpoints in FastAPI.'
      },
      {
        keyword: 'Node.js',
        category: 'Frameworks & APIs',
        demandPct: 86,
        priority: 'High',
        suggestedContext: 'Developed Node.js BFF (Backend-for-Frontend) orchestration services.'
      },
      {
        keyword: 'Next.js',
        category: 'Frameworks & APIs',
        demandPct: 84,
        priority: 'High',
        suggestedContext: 'Delivered SSR/ISR web applications with Next.js App Router.'
      },
      {
        keyword: 'PostgreSQL',
        category: 'Data & Architecture',
        demandPct: 93,
        priority: 'Critical',
        suggestedContext: 'Optimized PostgreSQL indexing, query plans, and pgvector embeddings.'
      },
      {
        keyword: 'Redis',
        category: 'Data & Architecture',
        demandPct: 85,
        priority: 'High',
        suggestedContext: 'Implemented Redis caching and rate-limiting to reduce API latency across high-traffic endpoints.'
      },
      {
        keyword: 'Docker',
        category: 'Cloud & DevOps',
        demandPct: 92,
        priority: 'Critical',
        suggestedContext: 'Containerized multi-service stacks using multi-stage Docker builds.'
      },
      {
        keyword: 'AWS',
        category: 'Cloud & DevOps',
        demandPct: 91,
        priority: 'Critical',
        suggestedContext: 'Deployed resilient production workloads on AWS (ECS, Lambda, S3, CloudFront).'
      },
      {
        keyword: 'Kubernetes',
        category: 'Cloud & DevOps',
        demandPct: 84,
        priority: 'High',
        suggestedContext: 'Orchestrated auto-scaling inference pods on Kubernetes (EKS/GKE).'
      },
      {
        keyword: 'CI/CD',
        category: 'Cloud & DevOps',
        demandPct: 88,
        priority: 'Critical',
        suggestedContext: 'Automated build, lint, and zero-downtime deployment pipelines via GitHub Actions CI/CD.'
      },
      {
        keyword: 'LLM / RAG',
        category: 'Data & Architecture',
        demandPct: 90,
        priority: 'Critical',
        suggestedContext: 'Built Retrieval-Augmented Generation (RAG) pipelines with semantic chunking and evaluation.'
      },
      {
        keyword: 'GraphQL',
        category: 'Frameworks & APIs',
        demandPct: 78,
        priority: 'Recommended',
        suggestedContext: 'Unified federated data fetching across client apps with GraphQL schemas.'
      },
      {
        keyword: 'Automated Testing',
        category: 'Testing & Quality',
        demandPct: 86,
        priority: 'High',
        suggestedContext: 'Built automated unit and E2E test suites using Pytest, Jest, and Playwright.'
      },
      {
        keyword: 'System Design',
        category: 'Data & Architecture',
        demandPct: 87,
        priority: 'High',
        suggestedContext: 'Led distributed System Design reviews for high-availability microservices.'
      }
    ]
  },
  'Frontend Architect': {
    roleTitle: 'Frontend Architect',
    benchmarkSummary:
      'Industry standard for Senior & Staff Frontend Architects focusing on TypeScript strictness, React/Next.js performance, scalable design systems, Core Web Vitals, and automated browser testing.',
    keywords: [
      {
        keyword: 'TypeScript',
        category: 'Core Languages',
        demandPct: 97,
        priority: 'Critical',
        suggestedContext: 'Architected strict TypeScript component primitives and shared SDK types.'
      },
      {
        keyword: 'JavaScript',
        category: 'Core Languages',
        demandPct: 95,
        priority: 'Critical',
        suggestedContext: 'Optimized modern ESNext JavaScript execution and bundle tree-shaking.'
      },
      {
        keyword: 'React',
        category: 'Frameworks & APIs',
        demandPct: 96,
        priority: 'Critical',
        suggestedContext: 'Spearheaded modular React 19 architecture and concurrent rendering patterns.'
      },
      {
        keyword: 'Next.js',
        category: 'Frameworks & APIs',
        demandPct: 91,
        priority: 'Critical',
        suggestedContext: 'Scaled Next.js hybrid server/client rendering for sub-second LCP.'
      },
      {
        keyword: 'TailwindCSS',
        category: 'Frameworks & APIs',
        demandPct: 88,
        priority: 'Critical',
        suggestedContext: 'Standardized design tokens and responsive UI systems using TailwindCSS.'
      },
      {
        keyword: 'Redux',
        category: 'Frameworks & APIs',
        demandPct: 82,
        priority: 'High',
        suggestedContext: 'Managed complex client state synchronization with Redux Toolkit and React Query.'
      },
      {
        keyword: 'GraphQL',
        category: 'Frameworks & APIs',
        demandPct: 85,
        priority: 'High',
        suggestedContext: 'Integrated typed GraphQL client queries and optimistic UI updates.'
      },
      {
        keyword: 'Playwright',
        category: 'Testing & Quality',
        demandPct: 86,
        priority: 'High',
        suggestedContext: 'Automated cross-browser E2E regression suites with Playwright.'
      },
      {
        keyword: 'Jest',
        category: 'Testing & Quality',
        demandPct: 87,
        priority: 'High',
        suggestedContext: 'Maintained 90%+ component unit test coverage with Jest and Testing Library.'
      },
      {
        keyword: 'CI/CD',
        category: 'Cloud & DevOps',
        demandPct: 84,
        priority: 'High',
        suggestedContext: 'Configured automated Lighthouse performance budgets in CI/CD pipelines.'
      },
      {
        keyword: 'System Design',
        category: 'Data & Architecture',
        demandPct: 88,
        priority: 'Critical',
        suggestedContext: 'Defined micro-frontend System Design and cross-team accessibility (WCAG AA) standards.'
      },
      {
        keyword: 'Node.js',
        category: 'Frameworks & APIs',
        demandPct: 83,
        priority: 'High',
        suggestedContext: 'Built SSR middleware and edge API routes powered by Node.js.'
      },
      {
        keyword: 'Webpack',
        category: 'Cloud & DevOps',
        demandPct: 78,
        priority: 'Recommended',
        suggestedContext: 'Optimized production bundle payloads via Webpack/Vite code-splitting and lazy loading.'
      },
      {
        keyword: 'Docker',
        category: 'Cloud & DevOps',
        demandPct: 79,
        priority: 'Recommended',
        suggestedContext: 'Containerized frontend preview environments with Docker.'
      }
    ]
  },
  'Backend Developer': {
    roleTitle: 'Backend Developer',
    benchmarkSummary:
      'Industry standard for Backend & Platform Engineers building fault-tolerant APIs, relational/NoSQL data layers, distributed message queues, and cloud-native infrastructure.',
    keywords: [
      {
        keyword: 'Python',
        category: 'Core Languages',
        demandPct: 94,
        priority: 'Critical',
        suggestedContext: 'Engineered high-concurrency backend services in Python.'
      },
      {
        keyword: 'SQL',
        category: 'Core Languages',
        demandPct: 95,
        priority: 'Critical',
        suggestedContext: 'Authored complex SQL analytical queries and transactional stored procedures.'
      },
      {
        keyword: 'PostgreSQL',
        category: 'Data & Architecture',
        demandPct: 94,
        priority: 'Critical',
        suggestedContext: 'Designed normalized PostgreSQL schemas, partitioning, and read replicas.'
      },
      {
        keyword: 'Docker',
        category: 'Cloud & DevOps',
        demandPct: 93,
        priority: 'Critical',
        suggestedContext: 'Packaged stateless backend microservices into production Docker containers.'
      },
      {
        keyword: 'AWS',
        category: 'Cloud & DevOps',
        demandPct: 92,
        priority: 'Critical',
        suggestedContext: 'Architected cloud-native backend infrastructure on AWS (RDS, ECS, SQS, IAM).'
      },
      {
        keyword: 'Kubernetes',
        category: 'Cloud & DevOps',
        demandPct: 88,
        priority: 'Critical',
        suggestedContext: 'Managed horizontal pod autoscaling and service meshes in Kubernetes.'
      },
      {
        keyword: 'Redis',
        category: 'Data & Architecture',
        demandPct: 89,
        priority: 'Critical',
        suggestedContext: 'Reduced database read load with distributed Redis caching and TTL invalidation.'
      },
      {
        keyword: 'FastAPI',
        category: 'Frameworks & APIs',
        demandPct: 87,
        priority: 'High',
        suggestedContext: 'Built OpenAPI-documented asynchronous REST services with FastAPI.'
      },
      {
        keyword: 'Node.js',
        category: 'Frameworks & APIs',
        demandPct: 85,
        priority: 'High',
        suggestedContext: 'Developed event-driven microservices and webhooks in Node.js.'
      },
      {
        keyword: 'Kafka',
        category: 'Data & Architecture',
        demandPct: 82,
        priority: 'High',
        suggestedContext: 'Built high-throughput event streaming pipelines using Apache Kafka pub/sub.'
      },
      {
        keyword: 'Microservices',
        category: 'Data & Architecture',
        demandPct: 88,
        priority: 'Critical',
        suggestedContext: 'Decoupled monolithic billing workflows into fault-tolerant Microservices.'
      },
      {
        keyword: 'CI/CD',
        category: 'Cloud & DevOps',
        demandPct: 89,
        priority: 'Critical',
        suggestedContext: 'Implemented automated integration testing and canary deploys in CI/CD.'
      },
      {
        keyword: 'Automated Testing',
        category: 'Testing & Quality',
        demandPct: 87,
        priority: 'High',
        suggestedContext: 'Created contract and integration test suites using Pytest and Postman.'
      },
      {
        keyword: 'Terraform',
        category: 'Cloud & DevOps',
        demandPct: 81,
        priority: 'High',
        suggestedContext: 'Provisioned reproducible cloud infrastructure as code with Terraform.'
      }
    ]
  },
  'Cloud & DevOps Engineer': {
    roleTitle: 'Cloud & DevOps Engineer',
    benchmarkSummary:
      'Industry standard for Cloud Infrastructure, SRE, and DevOps Engineers specializing in Kubernetes orchestration, Terraform IaC, AWS/GCP reliability, and CI/CD automation.',
    keywords: [
      {
        keyword: 'AWS',
        category: 'Cloud & DevOps',
        demandPct: 97,
        priority: 'Critical',
        suggestedContext: 'Designed multi-AZ AWS VPCs, EKS clusters, and least-privilege IAM policies.'
      },
      {
        keyword: 'Kubernetes',
        category: 'Cloud & DevOps',
        demandPct: 96,
        priority: 'Critical',
        suggestedContext: 'Administered production Kubernetes clusters with Helm, ArgoCD, and HPA.'
      },
      {
        keyword: 'Docker',
        category: 'Cloud & DevOps',
        demandPct: 95,
        priority: 'Critical',
        suggestedContext: 'Hardened container images and multi-stage Docker builds for security compliance.'
      },
      {
        keyword: 'Terraform',
        category: 'Cloud & DevOps',
        demandPct: 94,
        priority: 'Critical',
        suggestedContext: 'Codified 100% of cloud infrastructure using modular Terraform state workflows.'
      },
      {
        keyword: 'CI/CD',
        category: 'Cloud & DevOps',
        demandPct: 95,
        priority: 'Critical',
        suggestedContext: 'Engineered GitHub Actions and GitLab CI/CD pipelines to automate testing and deployments.'
      },
      {
        keyword: 'Linux',
        category: 'Core Languages',
        demandPct: 91,
        priority: 'Critical',
        suggestedContext: 'Tuned Linux kernel networking and systemd services for high-throughput nodes.'
      },
      {
        keyword: 'Python',
        category: 'Core Languages',
        demandPct: 88,
        priority: 'Critical',
        suggestedContext: 'Automated cloud cost-optimization and incident remediation scripts in Python.'
      },
      {
        keyword: 'Go',
        category: 'Core Languages',
        demandPct: 82,
        priority: 'High',
        suggestedContext: 'Built custom Kubernetes operators and CLI tooling in Go.'
      },
      {
        keyword: 'PostgreSQL',
        category: 'Data & Architecture',
        demandPct: 83,
        priority: 'High',
        suggestedContext: 'Managed high-availability PostgreSQL failover and automated point-in-time recovery.'
      },
      {
        keyword: 'Redis',
        category: 'Data & Architecture',
        demandPct: 81,
        priority: 'High',
        suggestedContext: 'Deployed clustered Redis Sentinel/ElastiCache for sub-millisecond state.'
      },
      {
        keyword: 'System Design',
        category: 'Data & Architecture',
        demandPct: 87,
        priority: 'High',
        suggestedContext: 'Architected multi-region disaster recovery and high-availability System Design.'
      },
      {
        keyword: 'Git',
        category: 'Cloud & DevOps',
        demandPct: 90,
        priority: 'Critical',
        suggestedContext: 'Enforced GitOps declarative infrastructure workflows and branch protection.'
      }
    ]
  }
};

/**
 * Resolves the best-matching industry role standard benchmark for a given target role title.
 *
 * @param {string} rawRoleTitle
 * @returns {Object} Role standard definition from INDUSTRY_ROLE_STANDARDS
 */
export function resolveIndustryRoleStandard(rawRoleTitle = '') {
  const normalized = String(rawRoleTitle || '').trim().toLowerCase();

  if (normalized.includes('frontend') || normalized.includes('ui') || normalized.includes('web')) {
    return INDUSTRY_ROLE_STANDARDS['Frontend Architect'];
  }
  if (
    normalized.includes('devops') ||
    normalized.includes('cloud') ||
    normalized.includes('sre') ||
    normalized.includes('infrastructure')
  ) {
    return INDUSTRY_ROLE_STANDARDS['Cloud & DevOps Engineer'];
  }
  if (normalized.includes('backend') || normalized.includes('platform') || normalized.includes('api')) {
    return INDUSTRY_ROLE_STANDARDS['Backend Developer'];
  }
  return INDUSTRY_ROLE_STANDARDS['Full Stack AI Engineer'];
}

/**
 * Normalizes a skill/keyword token for case-insensitive matching across aliases.
 */
function normalizeSkillToken(token) {
  const lower = String(token || '').trim().toLowerCase();
  if (lower === 'rag' || lower === 'llm' || lower === 'langchain' || lower === 'llm / rag') {
    return 'llm / rag';
  }
  if (lower === 'pytest' || lower === 'jest' || lower === 'unit testing' || lower === 'automated testing') {
    return 'automated testing';
  }
  if (lower === 'tailwind' || lower === 'tailwindcss') {
    return 'tailwindcss';
  }
  if (lower === 'postgres' || lower === 'postgresql') {
    return 'postgresql';
  }
  if (lower === 'node' || lower === 'nodejs' || lower === 'node.js') {
    return 'node.js';
  }
  if (lower === 'next' || lower === 'nextjs' || lower === 'next.js') {
    return 'next.js';
  }
  return lower;
}

/**
 * Compares extracted skills from a resume analysis against industry standards for the target job title,
 * returning matched skills, missing keywords with priority levels, and category coverage breakdowns.
 *
 * @param {Object} resumeAnalysis - Analyzed resume object (Dashboard or ATSAnalyzer format)
 * @param {string|null} targetRoleOverride - Optional role benchmark title override
 * @param {string} customJdText - Optional JD text to extract additional target keywords from
 * @returns {Object} Structured skill gap comparison report
 */
export function compareSkillsAgainstRoleStandards(
  resumeAnalysis,
  targetRoleOverride = null,
  customJdText = ''
) {
  const candidateSkillsRaw = Array.isArray(resumeAnalysis?.skills?.all)
    ? resumeAnalysis.skills.all
    : Array.isArray(resumeAnalysis?.extracted_skills)
    ? resumeAnalysis.extracted_skills
    : Array.isArray(resumeAnalysis?.skills)
    ? resumeAnalysis.skills
    : [];

  const rawResumeText = String(
    resumeAnalysis?.rawText || resumeAnalysis?.summary_replacement || ''
  ).toLowerCase();

  const normalizedCandidateSet = new Set();
  candidateSkillsRaw.forEach((sk) => {
    normalizedCandidateSet.add(normalizeSkillToken(sk));
    normalizedCandidateSet.add(String(sk || '').trim().toLowerCase());
  });

  // Also check if raw text explicitly mentions RAG/LLM or testing frameworks
  if (/\b(rag|langchain|llm|openai)\b/i.test(rawResumeText)) {
    normalizedCandidateSet.add('llm / rag');
  }
  if (/\b(pytest|jest|playwright|cypress|automated testing)\b/i.test(rawResumeText)) {
    normalizedCandidateSet.add('automated testing');
  }

  const effectiveRoleTitle =
    targetRoleOverride ||
    resumeAnalysis?.targetRole ||
    resumeAnalysis?.role_title ||
    'Full Stack AI Engineer';

  const standard = resolveIndustryRoleStandard(effectiveRoleTitle);

  // Merge any extra keywords found in customJdText that are in our global catalog
  const allKnownKeywordsMap = new Map();
  Object.values(INDUSTRY_ROLE_STANDARDS).forEach((roleStd) => {
    roleStd.keywords.forEach((kwObj) => {
      if (!allKnownKeywordsMap.has(kwObj.keyword.toLowerCase())) {
        allKnownKeywordsMap.set(kwObj.keyword.toLowerCase(), kwObj);
      }
    });
  });

  const activeBenchmarkKeywords = [...standard.keywords];
  const existingBenchmarkLower = new Set(
    activeBenchmarkKeywords.map((k) => k.keyword.toLowerCase())
  );

  if (customJdText && customJdText.trim().length > 0) {
    const jdLower = customJdText.toLowerCase();
    for (const [kwLower, kwObj] of allKnownKeywordsMap.entries()) {
      if (!existingBenchmarkLower.has(kwLower) && jdLower.includes(kwLower)) {
        activeBenchmarkKeywords.push({
          ...kwObj,
          fromCustomJd: true
        });
        existingBenchmarkLower.add(kwLower);
      }
    }
  }

  const matchedKeywords = [];
  const missingKeywords = [];

  activeBenchmarkKeywords.forEach((item) => {
    const normKey = normalizeSkillToken(item.keyword);
    const exactKey = item.keyword.toLowerCase();
    const isPresent =
      normalizedCandidateSet.has(normKey) ||
      normalizedCandidateSet.has(exactKey) ||
      (rawResumeText.length > 20 && rawResumeText.includes(exactKey));

    if (isPresent) {
      matchedKeywords.push({
        ...item,
        status: 'matched'
      });
    } else {
      missingKeywords.push({
        ...item,
        status: 'missing'
      });
    }
  });

  // Sort missing keywords by demandPct descending so highest priority keywords appear first
  missingKeywords.sort((a, b) => b.demandPct - a.demandPct);
  matchedKeywords.sort((a, b) => b.demandPct - a.demandPct);

  const totalStandards = activeBenchmarkKeywords.length || 1;
  const coverageScore = Math.round((matchedKeywords.length / totalStandards) * 100);
  const criticalMissingCount = missingKeywords.filter((k) => k.priority === 'Critical').length;

  // Group by category
  const categoryMap = new Map();
  activeBenchmarkKeywords.forEach((item) => {
    const cat = item.category || 'Core Engineering';
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, {
        category: cat,
        matchedCount: 0,
        totalCount: 0,
        missingKeywords: [],
        matchedKeywords: []
      });
    }
    const entry = categoryMap.get(cat);
    entry.totalCount += 1;
    const isMatched = matchedKeywords.some((m) => m.keyword === item.keyword);
    if (isMatched) {
      entry.matchedCount += 1;
      entry.matchedKeywords.push(item.keyword);
    } else {
      entry.missingKeywords.push(item.keyword);
    }
  });

  const categoryBreakdown = Array.from(categoryMap.values()).map((c) => ({
    ...c,
    coveragePct: Math.round((c.matchedCount / (c.totalCount || 1)) * 100)
  }));

  return {
    resolvedRoleTitle: standard.roleTitle,
    benchmarkSummary: standard.benchmarkSummary,
    availableRoleBenchmarks: Object.keys(INDUSTRY_ROLE_STANDARDS),
    totalStandards: activeBenchmarkKeywords.length,
    matchedCount: matchedKeywords.length,
    missingCount: missingKeywords.length,
    criticalMissingCount,
    coverageScore,
    matchedKeywords,
    missingKeywords,
    categoryBreakdown
  };
}

/**
 * Generates a personalized, multi-paragraph cover letter grounded in the currently analyzed
 * resume and the target job description text.
 *
 * @param {Object} resumeAnalysis - Analyzed resume object
 * @param {Object} options - { jdText, targetRole, companyName, hiringManager, tone }
 * @returns {Object} Structured cover letter result with paragraphs, full text, and keyword telemetry
 */
export function generatePersonalizedCoverLetter(resumeAnalysis = {}, options = {}) {
  const candidateName =
    resumeAnalysis?.candidateName || resumeAnalysis?.name || 'Candidate';
  const candidateEmail =
    resumeAnalysis?.email && !String(resumeAnalysis.email).includes('Not listed')
      ? resumeAnalysis.email
      : '';
  const candidatePhone =
    resumeAnalysis?.phone && !String(resumeAnalysis.phone).includes('Not listed')
      ? resumeAnalysis.phone
      : '';
  const experienceYears = Number(resumeAnalysis?.experienceYears) || 0;
  const overallScore =
    Number(resumeAnalysis?.overallScore ?? resumeAnalysis?.overall_score) || 0;

  const extractedSkills = Array.isArray(resumeAnalysis?.skills?.all)
    ? resumeAnalysis.skills.all
    : Array.isArray(resumeAnalysis?.extracted_skills)
    ? resumeAnalysis.extracted_skills
    : [];

  const rawJdText = String(options.jdText || '').trim();
  const effectiveJdText = rawJdText;

  const targetRole =
    String(options.targetRole || '').trim() ||
    resumeAnalysis?.targetRole ||
    'Target Role';

  const companyName =
    String(options.companyName || '').trim() ||
    'your engineering organization';

  const hiringManager =
    String(options.hiringManager || '').trim() ||
    'Hiring Team';

  const tone = options.tone || 'technical'; // 'technical' | 'executive' | 'startup'

  // Compare resume against role standards + JD text to identify matched & bridged keywords
  const gapComparison = compareSkillsAgainstRoleStandards(
    resumeAnalysis,
    targetRole,
    effectiveJdText
  );

  // Extract keywords explicitly mentioned in the JD text
  const jdLower = effectiveJdText.toLowerCase();
  const jdMatchedSkills = effectiveJdText
    ? extractedSkills.filter((sk) => jdLower.includes(String(sk).toLowerCase()))
    : [];

  const primaryHighlightSkills =
    jdMatchedSkills.length >= 3
      ? jdMatchedSkills.slice(0, 6)
      : [...new Set([...jdMatchedSkills, ...extractedSkills])].slice(0, 6);

  const skillsPhrase =
    primaryHighlightSkills.length > 0
      ? primaryHighlightSkills.join(', ')
      : 'software engineering and system delivery';

  const topThreeSkillsPhrase =
    primaryHighlightSkills.length > 0
      ? primaryHighlightSkills.slice(0, 3).join(', ')
      : 'my engineering background';

  const bridgedSkills = gapComparison.missingKeywords
    .slice(0, 3)
    .map((m) => m.keyword);

  const firstVerifiedBullet =
    Array.isArray(resumeAnalysis?.extractedBullets) && resumeAnalysis.extractedBullets.length > 0
      ? resumeAnalysis.extractedBullets[0]
      : '';

  const providedRewriteHighlight =
    typeof resumeAnalysis?.sampleRewrite?.after === 'string' &&
    resumeAnalysis.sampleRewrite.after.trim().length > 15
      ? resumeAnalysis.sampleRewrite.after.trim()
      : '';

  const starAchievement =
    firstVerifiedBullet ||
    providedRewriteHighlight ||
    (primaryHighlightSkills.length > 0
      ? `Delivered production software using ${topThreeSkillsPhrase} aligned with core team reliability and quality goals.`
      : `Delivered production software solutions aligned with core team reliability and quality goals.`);

  const expClause =
    experienceYears > 0
      ? `With ${experienceYears}+ years of experience`
      : 'With hands-on engineering experience';

  let openingHook = '';
  let technicalBody = '';
  let impactAndBridgeBody = '';
  let closingParagraph = '';
  let toneLabel = 'Technical & Metrics-Driven';

  if (tone === 'executive') {
    toneLabel = 'Executive & Strategic Leadership';
    openingHook = `Dear ${hiringManager},\n\nI am writing to express my strong interest in the ${targetRole} position at ${companyName}. ${expClause} building and delivering software systems, I focus on aligning engineering execution with measurable product outcomes.`;
    technicalBody = `In reviewing your requirements for the ${targetRole} role, my background directly aligns with your technical priorities. Across my recent work, I have delivered production initiatives using ${skillsPhrase}—turning complex product requirements into resilient, maintainable platforms.`;
    impactAndBridgeBody = `A highlight from my documented work: "${starAchievement}"${
      bridgedSkills.length > 0
        ? ` I am also expanding my workflow around ${bridgedSkills.join(
            ' and '
          )} to further support long-term architectural needs.`
        : ''
    }`;
    closingParagraph = `I would welcome the opportunity to discuss how my experience in ${topThreeSkillsPhrase} can support ${companyName}'s roadmap. Thank you for your time and consideration.`;
  } else if (tone === 'startup') {
    toneLabel = 'High-Growth Startup & Product Velocity';
    openingHook = `Dear ${hiringManager},\n\nBuilding fast, resilient, and user-focused products is what motivates my engineering work—which is why I am excited to apply for the ${targetRole} role at ${companyName}. ${expClause} shipping full-lifecycle features, I thrive in high-ownership engineering environments.`;
    technicalBody = `Your role emphasizes execution across ${skillsPhrase}. I bring practical experience across these technologies, allowing me to contribute to ${companyName}'s codebase while maintaining clean abstractions and reliability.`;
    impactAndBridgeBody = `In my recent work, I contributed directly to product delivery: "${starAchievement}"${
      bridgedSkills.length > 0
        ? ` I also bring adaptability across areas such as ${bridgedSkills.join(
            ', '
          )} to help the team ship smoothly.`
        : ''
    }`;
    closingParagraph = `I am excited by what ${companyName} is building and would love to discuss how I can contribute as your next ${targetRole}.`;
  } else {
    toneLabel = 'Technical & Metrics-Driven';
    openingHook = `Dear ${hiringManager},\n\nI am excited to submit my application for the ${targetRole} role at ${companyName}. ${expClause} building production software, I focus on clean architecture, reliable APIs, and responsive user experiences.`;
    technicalBody = `Your job description highlights a need for proficiency in ${skillsPhrase}. My verified resume experience spans these core technologies with a focus on maintainable engineering, testing discipline, and clear system boundaries.`;
    impactAndBridgeBody = `Specifically, my recent work includes: "${starAchievement}"${
      bridgedSkills.length > 0
        ? ` In parallel with my core stack, I am actively deepening my knowledge in ${bridgedSkills.join(
            ' and '
          )} aligned with ${targetRole} standards.`
        : ''
    }`;
    closingParagraph = `I would appreciate the opportunity to discuss how my technical experience in ${topThreeSkillsPhrase} can contribute to ${companyName}'s engineering goals. Thank you for reviewing my application.`;
  }

  const contactLine = [candidateEmail, candidatePhone].filter(Boolean).join(' | ');
  const headerBlock = contactLine
    ? `${candidateName}\n${contactLine}\nTarget Role: ${targetRole} — ${companyName}`
    : `${candidateName}\nTarget Role: ${targetRole} — ${companyName}`;
  const signOffBlock = `Sincerely,\n${candidateName}`;

  const paragraphs = [
    openingHook,
    technicalBody,
    impactAndBridgeBody,
    closingParagraph
  ];

  const coverLetterText = `${headerBlock}\n\n${paragraphs.join('\n\n')}\n\n${signOffBlock}`;
  const wordCount = coverLetterText
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const alignmentScore =
    extractedSkills.length === 0
      ? 0
      : Math.min(
          99,
          Math.max(
            0,
            overallScore > 0
              ? Math.round(gapComparison.coverageScore * 0.5 + overallScore * 0.5)
              : gapComparison.coverageScore
          )
        );

  return {
    candidateName,
    candidateEmail,
    targetRole,
    companyName,
    hiringManager,
    tone,
    toneLabel,
    subjectLine: `Application for ${targetRole} — ${candidateName}`,
    headerBlock,
    paragraphs,
    signOffBlock,
    coverLetterText,
    wordCount,
    alignmentScore,
    matchedJdSkills: primaryHighlightSkills,
    bridgedSkills,
    safeDownloadFilename: `Cover_Letter_${candidateName.replace(/[^a-zA-Z0-9]+/g, '_')}_${targetRole.replace(/[^a-zA-Z0-9]+/g, '_')}.txt`
  };
}
