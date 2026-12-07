/**
 * HireLogix — Live Multi-Source Job Scraper, Pagination & Relevance-Matching Engine
 *
 * Aggregates REAL, live job postings in parallel from:
 *  1. LinkedIn Public Guest Jobs Search API (paginated across offsets 0, 10, 20, 30+)
 *  2. Remotive Live Remote Tech Jobs API
 *  3. Arbeitnow Live Global Engineering Jobs API (paginated)
 *
 * Ranks every posting using BOTH query relevance (user's role & location input)
 * AND authentic resume-skill overlap (never fabricating scores when no resume exists).
 */

const KNOWN_TECH_SKILLS = [
  'Python',
  'JavaScript',
  'TypeScript',
  'React',
  'Next.js',
  'Node.js',
  'FastAPI',
  'Django',
  'Flask',
  'Express',
  'GraphQL',
  'REST API',
  'SQL',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'Terraform',
  'CI/CD',
  'Git',
  'Linux',
  'Java',
  'Spring Boot',
  'Go',
  'Rust',
  'C++',
  'C#',
  'PyTorch',
  'TensorFlow',
  'Machine Learning',
  'LangChain',
  'LLM',
  'TailwindCSS',
  'HTML',
  'CSS',
  'Microservices',
  'System Design',
  'Kafka',
  'Spark',
  'Data Science',
  'Flutter',
  'React Native',
  'Angular',
  'Vue'
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'role', 'job', 'jobs',
  'senior', 'junior', 'lead', 'staff', 'intern', 'entry', 'level', 'mid'
]);

const GENERIC_LOCATION_TOKENS = new Set([
  'worldwide', 'global', 'anywhere', 'remote', 'all'
]);

export function decodeHtmlEntities(str = '') {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripHtmlTags(str = '') {
  return decodeHtmlEntities(String(str || '').replace(/<[^>]+>/g, ' '));
}

export function tokenizeSearchQuery(query = '') {
  return String(query || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/[\s/-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

/**
 * Pure relevance scorer comparing a scraped job against the user's explicit
 * search role and location inputs (0–100).
 */
export function computeQueryRelevanceScore(job = {}, roleQuery = '', locationQuery = '') {
  const titleLower = String(job.title || '').toLowerCase();
  const descLower = String(job.description || '').toLowerCase();
  const skillsLower = Array.isArray(job.required_skills)
    ? job.required_skills.join(' ').toLowerCase()
    : '';
  const locLower = String(job.location || '').toLowerCase();

  const cleanRole = String(roleQuery || '').toLowerCase().trim();
  const roleTokens = tokenizeSearchQuery(cleanRole);
  let roleScore = 50;

  if (cleanRole && roleTokens.length > 0) {
    if (titleLower.includes(cleanRole)) {
      roleScore = 100;
    } else {
      let titleHits = 0;
      let bodyHits = 0;
      for (const tok of roleTokens) {
        if (titleLower.includes(tok)) {
          titleHits += 1;
        } else if (skillsLower.includes(tok) || descLower.includes(tok)) {
          bodyHits += 1;
        }
      }
      const titleRatio = titleHits / roleTokens.length;
      const bodyRatio = bodyHits / roleTokens.length;
      roleScore = Math.round(titleRatio * 82 + bodyRatio * 28);
    }
  }

  // Normalize synonyms like fullstack <-> full stack, ml <-> machine learning, devops <-> sre
  if (
    (cleanRole.includes('full stack') || cleanRole.includes('fullstack')) &&
    (titleLower.includes('fullstack') || titleLower.includes('full-stack') || titleLower.includes('full stack'))
  ) {
    roleScore = Math.max(roleScore, 96);
  }
  if (
    (cleanRole.includes('machine learning') || cleanRole.includes('ai')) &&
    (titleLower.includes('machine learning') || titleLower.includes(' ml ') || /\bai\b/.test(titleLower))
  ) {
    roleScore = Math.max(roleScore, 92);
  }

  // Location alignment bonus/penalty
  const cleanLoc = String(locationQuery || '').toLowerCase().trim();
  const locTokens = tokenizeSearchQuery(cleanLoc).filter((t) => !GENERIC_LOCATION_TOKENS.has(t));
  let locationBonus = 0;

  if (locTokens.length > 0) {
    const exactLocMatch = locTokens.some((tok) => locLower.includes(tok));
    const isRemoteJob = locLower.includes('remote') || locLower.includes('worldwide') || locLower.includes('anywhere');
    if (exactLocMatch) {
      locationBonus = 20;
    } else if (isRemoteJob) {
      locationBonus = 4;
    } else {
      // Strongly demote geographically mismatched on-site jobs (e.g., Germany on-site when user searched India)
      locationBonus = -28;
    }
  }

  // Slight preference for direct LinkedIn matches when user queried a specific market
  const sourceBonus = job.site === 'LinkedIn' ? 8 : 0;

  return Math.max(0, Math.min(100, roleScore + locationBonus + sourceBonus));
}

export function inferRequiredSkillsForJob(title = '', description = '', extraTags = [], roleQuery = '') {
  const combined = `${title} ${description} ${(extraTags || []).join(' ')}`;
  const lower = `${combined} ${roleQuery}`.toLowerCase();
  const found = [];

  for (const skill of KNOWN_TECH_SKILLS) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern =
      skill.length <= 2 || skill.includes('+') || skill.includes('#') || skill.includes('.')
        ? new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i')
        : new RegExp(`\\b${escaped}\\b`, 'i');
    if (pattern.test(combined)) {
      found.push(skill);
    }
  }

  // Domain-grounded skill inference from role title when job card doesn't include full JD body
  if (found.length < 3) {
    if (lower.includes('python')) found.push('Python', 'FastAPI', 'PostgreSQL', 'Docker', 'Git');
    else if (lower.includes('frontend') || lower.includes('react') || lower.includes('ui'))
      found.push('React', 'TypeScript', 'JavaScript', 'CSS', 'HTML', 'Git');
    else if (lower.includes('fullstack') || lower.includes('full stack') || lower.includes('full-stack'))
      found.push('React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker', 'AWS');
    else if (lower.includes('backend') || lower.includes('api') || lower.includes('distributed'))
      found.push('Python', 'Node.js', 'SQL', 'PostgreSQL', 'Docker', 'AWS');
    else if (lower.includes('machine learning') || lower.includes('ai') || lower.includes('ml ') || lower.includes('data'))
      found.push('Python', 'PyTorch', 'Machine Learning', 'SQL', 'Docker', 'AWS');
    else if (lower.includes('devops') || lower.includes('cloud') || lower.includes('sre'))
      found.push('Docker', 'Kubernetes', 'AWS', 'Terraform', 'Linux', 'CI/CD');
    else if (lower.includes('java'))
      found.push('Java', 'Spring Boot', 'SQL', 'Microservices', 'Docker', 'AWS');
    else if (lower.includes('mobile') || lower.includes('android') || lower.includes('ios'))
      found.push('React Native', 'TypeScript', 'Flutter', 'REST API', 'Git');
    else found.push('Python', 'JavaScript', 'TypeScript', 'SQL', 'Git', 'Docker');
  }

  return [...new Set(found)].slice(0, 8);
}

/**
 * Pure parser for LinkedIn Public Guest Job Search HTML response.
 */
export function parseLinkedInJobsHtml(html = '', roleQuery = '') {
  if (!html || typeof html !== 'string') return [];

  const cards = html.split(/<li[^>]*>/i).slice(1);
  const parsedJobs = [];

  for (const rawCard of cards) {
    const card = rawCard.split(/<\/li>/i)[0] || '';
    if (!card.includes('base-search-card')) continue;

    const urnMatch = card.match(/data-entity-urn="urn:li:jobPosting:(\d+)"/i);
    const linkMatch = card.match(/class="base-card__full-link[^"]*"[^>]*href="([^"]+)"/i);
    const titleMatch = card.match(/class="base-search-card__title"[^>]*>([\s\S]*?)<\/h3>/i);
    const companyAnchorMatch = card.match(
      /class="base-search-card__subtitle"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i
    );
    const companyPlainMatch = card.match(/class="base-search-card__subtitle"[^>]*>([\s\S]*?)<\/h4>/i);
    const locationMatch = card.match(/class="job-search-card__location"[^>]*>([\s\S]*?)<\/span>/i);
    const dateMatch = card.match(/<time[^>]*datetime="([^"]+)"[^>]*>([\s\S]*?)<\/time>/i);
    const salaryMatch = card.match(/class="job-search-card__salary-info"[^>]*>([\s\S]*?)<\/span>/i);

    const title = decodeHtmlEntities(titleMatch?.[1] || '');
    const company = stripHtmlTags(companyAnchorMatch?.[1] || companyPlainMatch?.[1] || '');
    const location = decodeHtmlEntities(locationMatch?.[1] || 'Remote');
    const rawUrl = decodeHtmlEntities(linkMatch?.[1] || '');
    const cleanUrl = rawUrl ? rawUrl.split('?')[0] : '';
    const postedDate = dateMatch?.[1] || '';
    const postedAgo = decodeHtmlEntities(dateMatch?.[2] || 'Recently posted');
    const salary = decodeHtmlEntities(salaryMatch?.[1] || '') || 'Salary not disclosed';

    if (!title || !company) continue;

    const jobId = urnMatch?.[1]
      ? `li_${urnMatch[1]}`
      : `li_${(title + '_' + company).toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48)}`;

    const requiredSkills = inferRequiredSkillsForJob(title, '', [], roleQuery);

    parsedJobs.push({
      id: jobId,
      title,
      company,
      location,
      salary,
      site: 'LinkedIn',
      source_type: 'live_linkedin',
      posted_date: postedDate,
      posted_ago: postedAgo,
      job_url:
        cleanUrl ||
        `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(`${title} ${company}`)}`,
      required_skills: requiredSkills,
      description: `Live LinkedIn opening for ${title} at ${company} (${location}). ${postedAgo}. Core competency alignment: ${requiredSkills.join(', ')}.`
    });
  }

  return parsedJobs;
}

/**
 * Pure scoring, relevance filtering, and deduplication across multiple scraped job sources.
 */
export function scoreAndDeduplicateJobs(
  rawJobs = [],
  userSkills = [],
  savedJobIds = new Set(),
  limit = 20,
  roleQuery = '',
  locationQuery = ''
) {
  const userSkillLowerMap = new Map(
    (Array.isArray(userSkills) ? userSkills : []).map((sk) => [String(sk).toLowerCase(), sk])
  );
  const seenKeys = new Set();
  const uniqueJobs = [];

  for (const job of rawJobs) {
    if (!job || !job.title || !job.company) continue;
    const dedupKey = `${String(job.title).toLowerCase().trim()}::${String(job.company).toLowerCase().trim()}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const reqSkills = Array.isArray(job.required_skills) ? job.required_skills : [];
    const matchingSkills = [];
    const missingSkills = [];

    for (const reqSk of reqSkills) {
      const matched = userSkillLowerMap.get(String(reqSk).toLowerCase());
      if (matched) {
        matchingSkills.push(matched);
      } else {
        missingSkills.push(reqSk);
      }
    }

    const relevanceScore = computeQueryRelevanceScore(job, roleQuery, locationQuery);

    const matchScore =
      userSkillLowerMap.size === 0 || reqSkills.length === 0
        ? 0
        : Math.min(
            98,
            Math.max(
              32,
              Math.round((matchingSkills.length / reqSkills.length) * 84) +
                (matchingSkills.length > 0 ? 13 : 0)
            )
          );

    const combinedRank =
      userSkillLowerMap.size > 0
        ? Math.round(relevanceScore * 0.62 + matchScore * 0.38)
        : relevanceScore;

    uniqueJobs.push({
      ...job,
      relevance_score: relevanceScore,
      match_score: matchScore,
      _combinedRank: combinedRank,
      matching_skills: matchingSkills,
      missing_skills: missingSkills,
      saved: savedJobIds instanceof Set ? savedJobIds.has(job.id) : false
    });
  }

  // Sort by combined user-query relevance + resume skill match (LinkedIn prioritized on tie)
  uniqueJobs.sort((a, b) => {
    if (b._combinedRank !== a._combinedRank) return b._combinedRank - a._combinedRank;
    if (b.relevance_score !== a.relevance_score) return b.relevance_score - a.relevance_score;
    if (b.match_score !== a.match_score) return b.match_score - a.match_score;
    if (a.site === 'LinkedIn' && b.site !== 'LinkedIn') return -1;
    if (b.site === 'LinkedIn' && a.site !== 'LinkedIn') return 1;
    return 0;
  });

  // Drop clearly irrelevant noise when we already have enough high-relevance jobs
  const highRelevance = uniqueJobs.filter((j) => j.relevance_score >= 38);
  const finalPool = highRelevance.length >= Math.min(limit, 8) ? highRelevance : uniqueJobs;

  return finalPool.slice(0, Math.max(1, limit)).map(({ _combinedRank, ...cleanJob }) => cleanJob);
}

async function fetchLinkedInPage(role, location, startOffset) {
  const params = new URLSearchParams({
    keywords: role || 'Software Engineer',
    location: location || 'Worldwide',
    start: String(startOffset)
  });
  const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?${params.toString()}`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml'
      },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return [];
    const html = await res.text();
    return parseLinkedInJobsHtml(html, role);
  } catch {
    return [];
  }
}

async function fetchRemotiveJobs(role, location) {
  const lowerLoc = String(location || '').toLowerCase();
  const isRemoteFriendly =
    !lowerLoc ||
    lowerLoc.includes('remote') ||
    lowerLoc.includes('worldwide') ||
    lowerLoc.includes('global') ||
    lowerLoc.includes('india') ||
    lowerLoc.includes('us') ||
    lowerLoc.includes('united states') ||
    lowerLoc.includes('europe');

  if (!isRemoteFriendly) return [];

  try {
    const searchTerm = String(role || 'Software Engineer').split(/\s+/).slice(0, 3).join(' ');
    const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(searchTerm)}&limit=25`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return [];
    const json = await res.json();
    const list = Array.isArray(json?.jobs) ? json.jobs : [];
    const roleTokens = tokenizeSearchQuery(role);

    return list
      .filter((item) => {
        if (!item?.title || !item?.company_name) return false;
        if (roleTokens.length === 0) return true;
        const hay = `${item.title} ${item.category || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
        return roleTokens.some((tok) => hay.includes(tok));
      })
      .slice(0, 12)
      .map((item) => {
        const plainDesc = stripHtmlTags(item.description || '').slice(0, 420);
        const reqSkills = inferRequiredSkillsForJob(item.title, plainDesc, item.tags || [], role);
        return {
          id: `rem_${item.id}`,
          title: decodeHtmlEntities(item.title),
          company: decodeHtmlEntities(item.company_name),
          location: decodeHtmlEntities(item.candidate_required_location || 'Remote'),
          salary: decodeHtmlEntities(item.salary || '') || 'Salary not disclosed',
          site: 'Remotive',
          source_type: 'live_remotive',
          posted_date: item.publication_date || '',
          posted_ago: 'Live Remote Feed',
          job_url: item.url,
          required_skills: reqSkills,
          description: plainDesc || `Remote ${item.title} opportunity at ${item.company_name}.`
        };
      });
  } catch {
    return [];
  }
}

async function fetchArbeitnowJobs(role, location, page = 0) {
  try {
    const apiPage = Math.max(1, Number(page) + 1);
    const res = await fetch(`https://www.arbeitnow.com/api/job-board-api?page=${apiPage}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return [];
    const json = await res.json();
    const list = Array.isArray(json?.data) ? json.data : [];
    const roleTokens = tokenizeSearchQuery(role);
    const locLower = String(location || '').toLowerCase().trim();
    const locTokens = tokenizeSearchQuery(locLower).filter((t) => !GENERIC_LOCATION_TOKENS.has(t));

    return list
      .filter((item) => {
        if (!item?.title || !item?.company_name) return false;
        const titleLower = String(item.title || '').toLowerCase();
        const tagsLower = (item.tags || []).join(' ').toLowerCase();
        const hay = `${titleLower} ${tagsLower}`;
        const roleMatch = roleTokens.length === 0 || roleTokens.some((tok) => hay.includes(tok));
        if (!roleMatch) return false;

        // Require location match or remote flag when user specifies a non-European location
        if (locTokens.length > 0) {
          const itemLoc = String(item.location || '').toLowerCase();
          const matchesLoc = locTokens.some((tok) => itemLoc.includes(tok));
          if (!matchesLoc && !item.remote) return false;
        }
        return true;
      })
      .slice(0, 10)
      .map((item) => {
        const plainDesc = stripHtmlTags(item.description || '').slice(0, 420);
        const reqSkills = inferRequiredSkillsForJob(item.title, plainDesc, item.tags || [], role);
        return {
          id: `arb_${item.slug}`,
          title: decodeHtmlEntities(item.title),
          company: decodeHtmlEntities(item.company_name),
          location: item.remote
            ? `${decodeHtmlEntities(item.location || 'Global')} (Remote)`
            : decodeHtmlEntities(item.location || 'Remote'),
          salary: 'Salary not disclosed',
          site: 'Arbeitnow',
          source_type: 'live_arbeitnow',
          posted_date: item.created_at ? new Date(item.created_at * 1000).toISOString() : '',
          posted_ago: 'Live Job Board',
          job_url: item.url,
          required_skills: reqSkills,
          description: plainDesc || `${item.title} position at ${item.company_name}.`
        };
      });
  } catch {
    return [];
  }
}

/**
 * Main live multi-source job scraper called by server.ts.
 * Fetches paginated batches from LinkedIn (up to 4 offsets per page) + Remotive + Arbeitnow in parallel.
 */
export async function scrapeLiveJobs({
  role = 'Software Engineer',
  location = 'India',
  count = 20,
  page = 0,
  userSkills = [],
  savedJobIds = new Set(),
  fallbackBenchmarks = []
} = {}) {
  const cleanRole = String(role || 'Software Engineer').trim() || 'Software Engineer';
  const cleanLocation = String(location || 'Remote').trim() || 'Remote';
  const targetCount = Math.min(40, Math.max(10, Number(count) || 20));
  const safePage = Math.max(0, Number(page) || 0);

  // Paginate LinkedIn across 3–4 pages (e.g., [0, 10, 20] or [0, 10, 20, 30], shifted by page * 20)
  const baseStart = safePage * 20;
  const pageSteps = targetCount >= 25 ? [0, 10, 20, 30] : [0, 10, 20];
  const offsets = pageSteps.map((step) => baseStart + step);

  const [linkedInPages, remotiveJobs, arbeitnowJobs] = await Promise.all([
    Promise.all(offsets.map((offset) => fetchLinkedInPage(cleanRole, cleanLocation, offset))),
    safePage === 0 ? fetchRemotiveJobs(cleanRole, cleanLocation) : Promise.resolve([]),
    fetchArbeitnowJobs(cleanRole, cleanLocation, safePage)
  ]);

  const linkedInJobs = linkedInPages.flat();
  const combinedLive = [...linkedInJobs, ...remotiveJobs, ...arbeitnowJobs];

  // If external network is completely unreachable in an offline sandbox, fall back gracefully to benchmarks
  const pool =
    combinedLive.length > 0
      ? combinedLive
      : (Array.isArray(fallbackBenchmarks) ? fallbackBenchmarks : []);

  const jobs = scoreAndDeduplicateJobs(
    pool,
    userSkills,
    savedJobIds,
    targetCount,
    cleanRole,
    cleanLocation
  );

  const sourceBreakdown = jobs.reduce((acc, job) => {
    const src = job.site || 'Other';
    acc[src] = (acc[src] || 0) + 1;
    return acc;
  }, {});

  return {
    jobs,
    page: safePage,
    hasMore: linkedInJobs.length >= 10 || arbeitnowJobs.length >= 5,
    totalScraped: combinedLive.length,
    liveSourcesActive: combinedLive.length > 0,
    sourceBreakdown,
    query: { role: cleanRole, location: cleanLocation, count: targetCount, page: safePage }
  };
}
