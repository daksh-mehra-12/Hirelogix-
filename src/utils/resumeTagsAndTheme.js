/**
 * Pure, deterministic utilities for:
 * 1. Uploaded Resume Tagging System ('Targeted', 'Draft', 'Final', 'Baseline', 'Archived' + custom tags)
 * 2. Persistent Theme Mode Resolution ('light', 'dark', 'system')
 * 3. Authentic, Evidence-Only Resume Signal Extraction (zero fake or assumed skills/metrics)
 */

export const RESUME_TAG_PRESETS = [
  {
    id: 'Targeted',
    label: 'Targeted',
    color: 'coral',
    badgeClass:
      'bg-coral-accent/15 text-coral-accent border-coral-accent/40',
    description: 'Tailored for a specific job description or target company'
  },
  {
    id: 'Draft',
    label: 'Draft',
    color: 'amber',
    badgeClass:
      'bg-amber-500/15 text-amber-400 border-amber-500/35',
    description: 'Work-in-progress resume undergoing bullet or keyword edits'
  },
  {
    id: 'Final',
    label: 'Final',
    color: 'emerald',
    badgeClass:
      'bg-emerald-500/15 text-emerald-400 border-emerald-500/35',
    description: 'Verified, submission-ready master resume'
  },
  {
    id: 'Baseline',
    label: 'Baseline',
    color: 'indigo',
    badgeClass:
      'bg-indigo-500/15 text-indigo-400 border-indigo-500/35',
    description: 'Initial unedited resume upload used for score benchmarking'
  },
  {
    id: 'Archived',
    label: 'Archived',
    color: 'slate',
    badgeClass:
      'bg-charcoal-800 text-brand-muted border-brand-border',
    description: 'Historical version retained for longitudinal comparison'
  }
];

export const VALID_THEME_MODES = ['light', 'dark', 'system'];

/**
 * Normalizes and deduplicates an array of resume tag strings, preserving canonical casing
 * for preset tags ('Targeted', 'Draft', 'Final', 'Baseline', 'Archived').
 *
 * @param {Array<string>|string} rawTags
 * @returns {Array<string>}
 */
export function normalizeResumeTags(rawTags) {
  if (!rawTags) return [];
  const list = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === 'string'
    ? rawTags.split(',')
    : [];

  const presetMap = new Map(
    RESUME_TAG_PRESETS.map((p) => [p.label.toLowerCase(), p.label])
  );

  const seen = new Set();
  const result = [];

  list.forEach((item) => {
    const trimmed = String(item || '').trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    const canonical = presetMap.get(lower) || trimmed;
    const canonicalLower = canonical.toLowerCase();
    if (!seen.has(canonicalLower)) {
      seen.add(canonicalLower);
      result.push(canonical);
    }
  });

  return result;
}

/**
 * Returns styling metadata for any preset or custom resume tag.
 *
 * @param {string} tagLabel
 * @returns {Object}
 */
export function getResumeTagMeta(tagLabel) {
  const normalized = String(tagLabel || '').trim().toLowerCase();
  const found = RESUME_TAG_PRESETS.find(
    (p) => p.label.toLowerCase() === normalized
  );
  if (found) return found;

  return {
    id: tagLabel,
    label: tagLabel,
    color: 'cyan',
    badgeClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/35',
    description: 'Custom user organization tag'
  };
}

/**
 * Toggles a tag in a resume's tag array (adds if absent, removes if present).
 *
 * @param {Array<string>} currentTags
 * @param {string} tagToToggle
 * @returns {Array<string>}
 */
export function toggleTagOnList(currentTags = [], tagToToggle = '') {
  const normalizedCurrent = normalizeResumeTags(currentTags);
  const targetMeta = getResumeTagMeta(tagToToggle);
  const targetCanonical = targetMeta.label;
  const targetLower = targetCanonical.toLowerCase();

  const exists = normalizedCurrent.some(
    (t) => t.toLowerCase() === targetLower
  );

  if (exists) {
    return normalizedCurrent.filter((t) => t.toLowerCase() !== targetLower);
  }
  return [...normalizedCurrent, targetCanonical];
}

/**
 * Computes exact document counts per tag across the uploaded resume library.
 *
 * @param {Array<Object>} resumes
 * @returns {Object} Map of tag label -> count, including 'All'
 */
export function computeResumeTagCounts(resumes = []) {
  const counts = {
    All: Array.isArray(resumes) ? resumes.length : 0,
    Untagged: 0
  };

  RESUME_TAG_PRESETS.forEach((preset) => {
    counts[preset.label] = 0;
  });

  if (!Array.isArray(resumes)) return counts;

  resumes.forEach((resume) => {
    const tags = normalizeResumeTags(resume?.tags);
    if (tags.length === 0) {
      counts.Untagged += 1;
    }
    tags.forEach((tag) => {
      counts[tag] = (counts[tag] || 0) + 1;
    });
  });

  return counts;
}

/**
 * Filters a list of uploaded resumes by selected tag and optional search query.
 *
 * @param {Array<Object>} resumes
 * @param {string} activeTag - 'All', 'Untagged', or a specific tag label ('Targeted', 'Draft', 'Final', etc.)
 * @param {string} searchQuery - Optional text search across candidateName, filename, targetRole, skills, and tags
 * @returns {Array<Object>}
 */
export function filterResumesByTag(
  resumes = [],
  activeTag = 'All',
  searchQuery = ''
) {
  if (!Array.isArray(resumes)) return [];

  const normalizedTagFilter = String(activeTag || 'All').trim().toLowerCase();
  const query = String(searchQuery || '').trim().toLowerCase();

  return resumes.filter((resume) => {
    if (!resume) return false;
    const resumeTags = normalizeResumeTags(resume.tags);

    if (normalizedTagFilter === 'untagged') {
      if (resumeTags.length > 0) return false;
    } else if (normalizedTagFilter !== 'all') {
      const hasMatchingTag = resumeTags.some(
        (t) => t.toLowerCase() === normalizedTagFilter
      );
      if (!hasMatchingTag) return false;
    }

    if (query) {
      const haystack = [
        resume.candidateName,
        resume.filename,
        resume.targetRole,
        resume.jobRole,
        resume.versionLabel,
        ...(resume.skills?.all || []),
        ...resumeTags
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Resolves a theme preference ('light' | 'dark' | 'system') into full display state.
 *
 * @param {string} preference - 'light' | 'dark' | 'system'
 * @param {boolean} systemPrefersDark - Whether OS prefers dark color scheme
 * @returns {Object} { preference, effectiveTheme, label, statusDescription }
 */
export function resolveThemeState(preference = 'dark', systemPrefersDark = true) {
  const normalizedPref = VALID_THEME_MODES.includes(preference)
    ? preference
    : 'dark';

  const effectiveTheme =
    normalizedPref === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : normalizedPref;

  const labels = {
    light: 'Light Mode',
    dark: 'Dark Mode',
    system: `System Default (${effectiveTheme === 'dark' ? 'Dark' : 'Light'})`
  };

  const descriptions = {
    light: 'High-contrast editorial daylight palette active across all views.',
    dark: 'Deep charcoal luminescence palette active across all views.',
    system: `Automatically synchronized with your operating system (${
      effectiveTheme === 'dark' ? 'OS Dark preference detected' : 'OS Light preference detected'
    }).`
  };

  return {
    preference: normalizedPref,
    effectiveTheme,
    label: labels[normalizedPref],
    statusDescription: descriptions[normalizedPref]
  };
}

const SECTION_HEADER_WORDS = new Set([
  'resume',
  'curriculum vitae',
  'cv',
  'professional summary',
  'executive summary',
  'summary',
  'career objective',
  'objective',
  'profile',
  'about me',
  'about',
  'skills',
  'technical skills',
  'core skills',
  'core competencies',
  'technologies',
  'work experience',
  'professional experience',
  'experience',
  'employment history',
  'projects',
  'key projects',
  'academic projects',
  'personal projects',
  'education',
  'academic background',
  'qualifications',
  'certifications',
  'achievements',
  'awards',
  'publications',
  'languages',
  'interests',
  'references',
  'contact',
  'contact information',
  'personal details'
]);

const ROLE_TITLE_KEYWORDS =
  /\b(engineer|developer|architect|manager|analyst|scientist|designer|consultant|intern|specialist|lead|director|administrator|student|fresher|graduate|programmer)\b/i;

/**
 * Cleans a filename into a human-friendly fallback candidate name, stripping 'resume', 'cv', years, etc.
 */
export function cleanFilenameToCandidateName(filename = 'resume.pdf') {
  const base = String(filename || 'resume.pdf')
    .replace(/\.(pdf|docx|doc|txt|md|rtf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(resume|cv|curriculum|vitae|final|updated|latest|draft|copy|v\d+|\d{4})\b/gi, ' ')
    .replace(/\(\d+\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!base || base.length < 2) {
    return 'Uploaded Candidate';
  }
  return base
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Extracts 100% authentic, evidence-backed candidate details, experience years,
 * education, experience bullets, and structural sections from raw resume text.
 *
 * @param {string} rawText
 * @param {string} filename
 * @returns {Object}
 */
export function extractAuthenticDocumentMetadata(rawText = '', filename = 'resume.pdf') {
  const text = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  const lowerText = text.toLowerCase();

  let candidateName = cleanFilenameToCandidateName(filename);

  const lines = text
    .split('\n')
    .map((l) => l.replace(/^[\s#*>•▪▫‣⁃–—-]+/, '').trim())
    .filter(Boolean);

  if (lines.length > 0) {
    // 1a. Check for explicit "Name: John Doe" pattern in top 10 lines
    for (const line of lines.slice(0, 10)) {
      const explicitName = line.match(/^(?:candidate\s+name|full\s+name|name)\s*[:=-]\s*(.+)$/i);
      if (explicitName && explicitName[1]) {
        const cleaned = explicitName[1].split(/[|•,/]/)[0].trim();
        if (cleaned.length >= 2 && cleaned.length <= 45) {
          candidateName = cleaned;
          break;
        }
      }
    }

    // 1b. Scan top 10 lines for a genuine human name
    if (candidateName === cleanFilenameToCandidateName(filename)) {
      for (const rawLine of lines.slice(0, 10)) {
        // If line is "Daksh Mehra | Full Stack Developer" or "Daksh Mehra - Resume", take first segment
        const firstSegment = rawLine.split(/\s*(?:\||•|—|–|\s-\s|,)\s*/)[0].trim();
        const lowerSeg = firstSegment.toLowerCase();

        if (!firstSegment || firstSegment.length < 2 || firstSegment.length > 42) continue;
        if (SECTION_HEADER_WORDS.has(lowerSeg)) continue;
        if (firstSegment.includes('@') || /https?:\/\/|www\.|linkedin\.com|github\.com/i.test(firstSegment)) continue;
        if (/\d/.test(firstSegment)) continue;
        if (/^%PDF|obj\b|endobj|stream\b|xref/i.test(firstSegment)) continue;
        if (ROLE_TITLE_KEYWORDS.test(firstSegment) && firstSegment.split(/\s+/).length > 2) continue;

        const words = firstSegment.split(/\s+/);
        const allAlphabetic = words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w));
        if (words.length >= 1 && words.length <= 4 && allAlphabetic) {
          // Avoid single word if it's a common header or role keyword
          if (words.length === 1 && ROLE_TITLE_KEYWORDS.test(words[0])) continue;
          candidateName = words
            .map((w) =>
              w === w.toUpperCase() && w.length > 2
                ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
                : w
            )
            .join(' ');
          break;
        }
      }
    }
  }

  // 2. Email, Phone, LinkedIn & GitHub: Only report what is genuinely present in the text
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : 'Not listed in document';

  // Supports US (+1 (555) 123-4567), Indian (+91 98765 43210 / 9876543210), and international phone formats
  const phoneMatch = text.match(
    /(?:\+?\d{1,3}[-.\s]?)?(?:\(\d{2,5}\)[-.\s]?|\d{3,5}[-.\s]?)?\d{3,5}[-.\s]?\d{4,5}\b/
  );
  const phoneCandidate = phoneMatch ? phoneMatch[0].trim() : '';
  const digitsOnly = phoneCandidate.replace(/\D/g, '');
  const phone =
    digitsOnly.length >= 10 && digitsOnly.length <= 15 && !/^(19|20)\d{2}(19|20)\d{2}$/.test(digitsOnly)
      ? phoneCandidate
      : 'Not listed in document';

  const linkedinMatch = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
  const githubMatch = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_.-]+/i);

  // 3. Experience Years: Parse explicit "X+ years" OR calculate from WORK EXPERIENCE year range
  let experienceYears = 0;
  const explicitExpMatch = lowerText.match(
    /(\d+(?:\.\d+)?)\+?\s*(?:years|yrs)\s*(?:of\s+)?(?:hands-on\s+|professional\s+|industry\s+|work\s+)?experience/i
  ) || lowerText.match(/(\d+)\+\s*(?:years|yrs)\b/i);

  if (explicitExpMatch) {
    experienceYears = Math.min(40, Math.round(parseFloat(explicitExpMatch[1])));
  } else if (text) {
    // Isolate experience section if present so graduation years don't inflate work experience
    const expSectionMatch = text.match(
      /\b(?:work\s+experience|professional\s+experience|employment|experience)\b([\s\S]*?)(?:\b(?:education|academic|certifications|awards)\b|$)/i
    );
    const expSource = expSectionMatch ? expSectionMatch[1] : text;
    const yearMatches = [...expSource.matchAll(/\b(199\d|20[0-2]\d)\b/g)].map((m) =>
      parseInt(m[1], 10)
    );
    if (yearMatches.length >= 1) {
      const minYear = Math.min(...yearMatches);
      const hasPresent = /\b(present|current|now|till\s+date)\b/i.test(expSource);
      const currentYear = Math.min(2026, new Date().getFullYear());
      const maxYear = hasPresent
        ? Math.max(currentYear, ...yearMatches)
        : Math.max(...yearMatches);
      experienceYears = Math.max(0, Math.min(35, maxYear - minYear));
    }
  }

  // 4. Extract Authentic Education Lines, Experience/Project Highlights & Actual Bullet Points
  const educationLines = [];
  const extractedBullets = [];

  for (const rawLine of text.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (
      /\b(b\.?\s*tech|m\.?\s*tech|b\.?\s*e\.?|b\.?\s*s\.?|m\.?\s*s\.?|b\.?\s*sc|m\.?\s*sc|bca|mca|mba|ph\.?d|bachelor|master|university|institute\s+of\s+technology|college|cgpa|gpa)\b/i.test(
        trimmed
      ) &&
      trimmed.length <= 140
    ) {
      educationLines.push(trimmed.replace(/^[-•*▪‣]+\s*/, ''));
    }

    const isBulletLine = /^[-•*▪▫‣⁃]\s+/.test(trimmed);
    const startsWithVerb =
      /^(architected|engineered|developed|built|spearheaded|optimized|reduced|scaled|designed|implemented|refactored|deployed|containerized|automated|led|mentored|delivered|shipped|migrated|created|managed|maintained|worked|assisted|handled|wrote|collaborated|integrated)\b/i.test(
        trimmed.replace(/^[-•*▪▫‣⁃]\s*/, '')
      );

    if ((isBulletLine || startsWithVerb) && trimmed.length >= 25 && trimmed.length <= 260) {
      const cleanBullet = trimmed.replace(/^[-•*▪▫‣⁃]\s*/, '').trim();
      if (!extractedBullets.includes(cleanBullet)) {
        extractedBullets.push(cleanBullet);
      }
    }
  }

  // 5. Authentic Structural Sections & Quantified Outcomes Count
  const hasSummarySection = /\b(summary|objective|profile|about)\b/i.test(lowerText);
  const hasExperienceSection = /\b(experience|employment|work history|intern|internship|projects)\b/i.test(
    lowerText
  );
  const hasEducationSection =
    educationLines.length > 0 ||
    /\b(education|university|degree|college|school)\b/i.test(lowerText);
  const hasSkillsSection = /\b(skills|technologies|competencies|stack|tools)\b/i.test(lowerText);

  const metricMatches = [
    ...text.matchAll(
      /\b\d+(?:[.,]\d+)?\s*(?:%|k\+|m\+|\b(?:x|k|m|ms|sec|s|hrs|hours|days|users|queries|requests|rps|qps|endpoints|squads|screens|clients|customers|clusters|services|pipelines|accuracy|f1|latency|uptime)\b)/gi
    )
  ];
  const quantifiedMetricsCount = metricMatches.length;

  const actionVerbMatches = [
    ...lowerText.matchAll(
      /\b(architected|engineered|developed|built|spearheaded|optimized|reduced|scaled|designed|implemented|refactored|deployed|containerized|automated|led|mentored|delivered|shipped|migrated|integrated|streamlined)\b/g
    )
  ];
  const actionVerbCount = actionVerbMatches.length;

  const sectionCount = [
    hasSummarySection,
    hasExperienceSection,
    hasEducationSection,
    hasSkillsSection,
    email !== 'Not listed in document'
  ].filter(Boolean).length;

  const layoutScore = text
    ? Math.min(98, Math.max(50, 48 + sectionCount * 10))
    : 50;

  return {
    candidateName,
    email,
    phone,
    linkedin: linkedinMatch ? linkedinMatch[0] : null,
    github: githubMatch ? githubMatch[0] : null,
    experienceYears,
    educationLines: educationLines.slice(0, 4),
    extractedBullets: extractedBullets.slice(0, 8),
    quantifiedMetricsCount,
    actionVerbCount,
    sectionCount,
    layoutScore
  };
}

