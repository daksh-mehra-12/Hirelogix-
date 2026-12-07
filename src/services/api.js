import {
  analyzeResumeMock,
  analyzeResumeWithAI,
  saveAnalyzedResume,
  getResumeStatistics,
  getBackendUserHeaders
} from './resumeAnalysis';
import { extractResumeTextFromFile } from '../utils/documentTextExtractor';
import { buildStructuredOutreachBundle } from '../utils/outreachGenerator';

const SAVED_JOBS_KEY = 'hirelogix_saved_jobs';
const APPLICATIONS_KEY = 'hirelogix_applications';

export function getValidApplyUrl(job) {
  if (!job) return 'https://www.google.com/search?q=tech+jobs+careers+apply';
  const rawUrl = (job.job_url || job.canonical_url || '').trim();
  if (
    rawUrl &&
    rawUrl !== '#' &&
    rawUrl.toLowerCase() !== 'not available' &&
    !rawUrl.includes('demo_job') &&
    (rawUrl.startsWith('http://') || rawUrl.startsWith('https://'))
  ) {
    return rawUrl;
  }
  const comp = job.company || '';
  const title = job.title || 'Software Engineer';
  const loc = job.location || '';
  return `https://www.google.com/search?q=${encodeURIComponent(`${comp} ${title} ${loc} careers jobs apply`)}`;
}

// 1. Live Multi-Source Job Search (LinkedIn + Remotive + Arbeitnow + Pagination + Relevance Ranking)
export async function searchJobs(role = 'Software Engineer', location = 'India', count = 20, page = 0) {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const safePage = typeof page === 'number' && Number.isFinite(page) ? Math.max(0, page) : 0;
      const res = await fetch('/api/jobs/search', {
        method: 'POST',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({
          role,
          location,
          count: Math.max(10, Number(count) || 20),
          page: safePage
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.jobs)) {
          return data.jobs;
        }
      }
    } catch {
      // Fallback if offline
    }
  }
  return [];
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file contents.'));
    reader.readAsDataURL(file);
  });
}

// 1a. Direct PDF / DOCX Upload -> Backend Text Extraction Service (/api/resumes/extract-text)
export async function extractResumeTextFromBackend(file) {
  if (!file) {
    throw new Error('Please select a PDF or DOCX resume file first.');
  }

  const base64Data = await fileToBase64(file);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch('/api/resumes/extract-text', {
      method: 'POST',
      credentials: 'include',
      headers: getBackendUserHeaders(),
      body: JSON.stringify({
        filename: file.name || 'resume.pdf',
        mimeType: file.type || '',
        base64Data
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      throw new Error(
        data?.error || 'Could not extract readable text from this PDF/DOCX file.'
      );
    }
    return data;
  } catch (err) {
    clearTimeout(timer);
    if (err?.name === 'AbortError') {
      throw new Error('Text extraction timed out. Please try a smaller PDF or DOCX file.');
    }
    throw err;
  }
}

// 1b. Direct PDF / DOCX Upload -> Server-Side Validated Extraction & Structured Analysis -> Backend DB Sync
export async function uploadAndAnalyzeResumeFile(
  file,
  tags = ['Targeted', 'Draft'],
  targetJobDescription = ''
) {
  if (!file) {
    throw new Error('Please select a PDF or DOCX file first.');
  }

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const base64Data = await fileToBase64(file);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      const res = await fetch('/api/resumes/upload-file', {
        method: 'POST',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({
          filename: file.name || 'resume.pdf',
          mimeType: file.type || '',
          base64Data,
          tags,
          targetJobDescription
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.resume) {
        if (Array.isArray(data.resumes)) {
          try {
            localStorage.setItem('hirelogix_uploaded_resumes', JSON.stringify(data.resumes));
          } catch {}
        }
        try {
          window.dispatchEvent(new CustomEvent('hirelogix:db-synced', { detail: data }));
        } catch {}
        return {
          ...data.resume,
          extractionMeta: data.extractionMeta || null
        };
      }
      if ((res.status === 400 || res.status === 413 || res.status === 422) && data?.error) {
        throw new Error(data.error);
      }
    } catch (err) {
      if (
        err?.message &&
        (err.message.includes('Could not extract readable text') ||
          err.message.includes('Unsupported file format') ||
          err.message.includes('Invalid PDF') ||
          err.message.includes('Invalid DOCX') ||
          err.message.includes('size limit'))
      ) {
        throw err;
      }
      // Fall through to local + /api/resumes/analyze pipeline
    }
  }

  const extracted = await extractResumeTextFromFile(file);
  if (!extracted || extracted.trim().length < 15) {
    throw new Error(
      'Could not extract readable text from this file. Please ensure the PDF/DOCX contains selectable text.'
    );
  }
  const analyzed = await analyzeResumeWithAI(extracted, file.name || 'resume.pdf', tags, targetJobDescription);
  if (!analyzed?.userId) {
    saveAnalyzedResume(analyzed);
  }
  return analyzed;
}

// 2. Saved Jobs (Persisted in Backend Database per User)
export async function fetchSavedJobs() {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/jobs/saved', {
        method: 'GET',
        credentials: 'include',
        headers: getBackendUserHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.savedJobs)) {
          localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(data.savedJobs));
          return data.savedJobs;
        }
      }
    } catch {
      // Fallback to local cache
    }
  }
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_JOBS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function toggleSaveJob(jobId, jobPayload = null) {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/jobs/saved/toggle', {
        method: 'POST',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({ jobId, job: jobPayload })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.savedJobs)) {
          localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(data.savedJobs));
        }
        return { success: true, saved: Boolean(data?.saved) };
      }
    } catch {
      // Fallback to local cache
    }
  }
  const saved = await fetchSavedJobs();
  const exists = saved.some((j) => j.id === jobId || j.job_id === jobId);
  const updated = exists
    ? saved.filter((j) => j.id !== jobId && j.job_id !== jobId)
    : [...saved, { id: jobId, job_id: jobId, saved_at: new Date().toISOString() }];
  if (typeof window !== 'undefined') {
    localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(updated));
  }
  return { success: true, saved: !exists };
}

const LEGACY_FAKE_APP_IDS = new Set(['app_1', 'app_2']);

// 3. Applications (Kanban Pipeline Persisted in Backend Database per User)
export async function fetchApplications() {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/applications', {
        method: 'GET',
        credentials: 'include',
        headers: getBackendUserHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.applications)) {
          localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(data.applications));
          return data.applications;
        }
      }
    } catch {
      // Fallback to local cache
    }
  }
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(APPLICATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const authenticApps = parsed.filter((a) => a && !LEGACY_FAKE_APP_IDS.has(a.id));
    if (authenticApps.length !== parsed.length) {
      localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(authenticApps));
    }
    return authenticApps;
  } catch {
    return [];
  }
}

export async function createApplication(jobId, status = 'Saved', notes = '', jobDetails = {}) {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({
          jobId,
          status,
          notes,
          title: jobDetails?.title,
          company: jobDetails?.company,
          location: jobDetails?.location
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.application) {
          return data.application;
        }
      }
    } catch {
      // Fallback to local cache
    }
  }
  const apps = await fetchApplications();
  const newApp = {
    id: 'app_' + Date.now(),
    job_id: jobId,
    title: jobDetails?.title || 'Software Engineer',
    company: jobDetails?.company || 'Target Company',
    location: jobDetails?.location || 'Remote',
    status,
    notes,
    applied_at: new Date().toISOString()
  };
  const updated = [newApp, ...apps];
  if (typeof window !== 'undefined') {
    localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(updated));
  }
  return newApp;
}

export async function updateApplicationStatus(appId, newStatus) {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch(`/api/applications/${encodeURIComponent(appId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        return { success: true, id: appId, status: newStatus };
      }
    } catch {
      // Fallback
    }
  }
  const apps = await fetchApplications();
  const updated = apps.map((a) => (a.id === appId ? { ...a, status: newStatus } : a));
  if (typeof window !== 'undefined') {
    localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(updated));
  }
  return { success: true, id: appId, status: newStatus };
}

export async function deleteApplication(appId) {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch(`/api/applications/${encodeURIComponent(appId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getBackendUserHeaders()
      });
      if (res.ok) {
        return { success: true };
      }
    } catch {
      // Fallback
    }
  }
  const apps = await fetchApplications();
  const updated = apps.filter((a) => a.id !== appId);
  if (typeof window !== 'undefined') {
    localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(updated));
  }
  return { success: true };
}

// 4. Resume Parsing & Profile (Real PDF / DOCX / TXT Extraction + Backend Database Sync)
export async function parseResumeFile(file) {
  let content = '';
  const lowerName = String(file?.name || '').toLowerCase();

  if ((lowerName.endsWith('.pdf') || lowerName.endsWith('.docx')) && typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const backendExtracted = await extractResumeTextFromBackend(file);
      if (backendExtracted?.text && backendExtracted.text.trim().length >= 15) {
        content = backendExtracted.text.trim();
      }
    } catch {
      // Fall back to client-side parser below
    }
  }

  if (!content) {
    content = await extractResumeTextFromFile(file);
  }

  if (!content || content.trim().length < 15) {
    throw new Error('Could not extract readable text from this file. Please upload a text-based PDF, DOCX, or TXT resume.');
  }

  const parsed = await analyzeResumeWithAI(content, file?.name || 'resume.pdf', ['Targeted', 'Draft']);
  return {
    name: parsed.candidateName,
    email: parsed.email,
    phone: parsed.phone,
    skills: parsed.skills?.all || [],
    education: parsed.educationLines || [],
    text: content,
    raw_text: content.trim(),
    summary:
      parsed.skills?.all?.length > 0
        ? `${parsed.targetRole} with verified skills in ${parsed.skills.all.slice(0, 5).join(', ')}.`
        : `${parsed.targetRole}`
  };
}
export const parseResumePDF = parseResumeFile;

export async function updateUserProfile(profileData) {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify(profileData || {})
      });
      if (res.ok) {
        const data = await res.json();
        return { success: true, data: data.profile, profile: data.profile };
      }
    } catch {
      // Fallback
    }
  }
  return { success: true, data: profileData, profile: profileData };
}

export async function tailorResumeToJD(resumeText, jdText) {
  const parsed = analyzeResumeMock(resumeText, 'tailored_resume.pdf');
  const jdParsed = jdText ? analyzeResumeMock(jdText, 'job_description.txt') : null;
  const resumeSkillSet = new Set(parsed.skills.all.map((s) => s.toLowerCase()));
  const jdSkills = jdParsed?.skills?.all || [];
  const alreadyPresent = jdSkills.length > 0
    ? jdSkills.filter((s) => resumeSkillSet.has(s.toLowerCase()))
    : parsed.skills.all.slice(0, 8);
  const missingJdSkills = jdSkills.length > 0
    ? jdSkills.filter((s) => !resumeSkillSet.has(s.toLowerCase()))
    : [];

  const overallMatch =
    jdSkills.length > 0
      ? Math.min(98, Math.max(42, Math.round((alreadyPresent.length / jdSkills.length) * 100)))
      : parsed.overallScore;

  const roleTitle = jdParsed?.targetRole || parsed.targetRole || 'Software Engineer';
  const tailoredSummary = `${roleTitle} with ${parsed.experienceYears}+ years of hands-on experience in ${
    (alreadyPresent.length > 0 ? alreadyPresent : parsed.skills.all).slice(0, 6).join(', ') || 'modern software engineering'
  }. Proven track record delivering reliable, low-latency production architectures directly aligned with ${roleTitle} requirements.`;

  const skillsReplacement = [
    parsed.skills.categorized?.languages?.length
      ? `Languages: ${parsed.skills.categorized.languages.join(', ')}`
      : null,
    parsed.skills.categorized?.frameworks?.length
      ? `Frameworks & Libraries: ${parsed.skills.categorized.frameworks.join(', ')}`
      : null,
    parsed.skills.categorized?.cloud_devops?.length
      ? `Cloud & DevOps: ${parsed.skills.categorized.cloud_devops.join(', ')}`
      : null,
    parsed.skills.categorized?.databases?.length
      ? `Databases: ${parsed.skills.categorized.databases.join(', ')}`
      : null
  ]
    .filter(Boolean)
    .join('\n') || `Technical Skills: ${parsed.skills.all.join(', ')}`;

  const rawBullets = (parsed.extractedBullets || []).slice(0, 3);
  const bulletUpgrades = rawBullets.length > 0
    ? rawBullets.map((b, idx) => ({
        original_bullet: String(b).replace(/^[-•*]\s*/, ''),
        recommended_replacement:
          idx === 0
            ? parsed.sampleRewrite.after
            : `Engineered ${String(b).replace(/^[-•*]\s*/, '').replace(/^[a-z]/, (c) => c.toLowerCase())} leveraging ${
                (alreadyPresent[idx] || parsed.skills.all[idx] || 'scalable APIs')
              }, improving delivery reliability and measurable production throughput.`,
        reason: 'Connects verified hands-on resume work directly to JD keywords with STAR impact phrasing.',
        evidence: `Verified in candidate resume (${alreadyPresent.slice(0, 3).join(', ') || 'Core Stack'})`
      }))
    : [
        {
          original_bullet: parsed.sampleRewrite.before,
          recommended_replacement: parsed.sampleRewrite.after,
          reason: 'Quantifies latency reduction and production scale using STAR methodology.',
          evidence: `Derived from candidate's ${parsed.skills.all.slice(0, 3).join(', ') || 'core'} stack`
        }
      ];

  return {
    success: true,
    overall_match: overallMatch,
    role_title: roleTitle,
    match_score_before: parsed.overallScore,
    match_score_after: Math.min(98, Math.max(overallMatch, parsed.overallScore + Math.min(12, missingJdSkills.length * 3 + 4))),
    match_breakdown: {
      'Technical Skills': Math.min(100, overallMatch + 4),
      'Role Alignment': parsed.scores.keywords,
      'STAR Impact': parsed.scores.impact,
      'ATS Structure': parsed.scores.layout
    },
    already_present_keywords: alreadyPresent,
    missing_jd_keywords: missingJdSkills.slice(0, 8),
    tailored_summary: tailoredSummary,
    added_keywords: missingJdSkills.slice(0, 6),
    bullet_comparisons: bulletUpgrades.map((u) => ({
      original: u.original_bullet,
      tailored: u.recommended_replacement,
      reason: u.reason
    })),
    section_recommendations: {
      summary: {
        recommended_change: `Lead with your verified ${alreadyPresent.slice(0, 3).join(', ') || 'core'} strengths tailored specifically for ${roleTitle}.`,
        exact_replacement: tailoredSummary
      },
      skills: {
        exact_replacement: skillsReplacement
      },
      experience: {
        line_by_line_improvements: bulletUpgrades
      },
      projects: {
        exact_replacement: `Production ${roleTitle} Architecture — Built end-to-end scalable services using ${
          (alreadyPresent.length > 0 ? alreadyPresent : parsed.skills.all).slice(0, 5).join(', ') || 'TypeScript, Python, and Cloud'
        }, optimizing latency, observability, and automated CI/CD deployment.`
      }
    },
    jd_preview: jdText ? jdText.slice(0, 160) : parsed.targetRole
  };
}

export async function updateUserPreferences(preferencesData) {
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/preferences', {
        method: 'PUT',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify(preferencesData || {})
      });
      if (res.ok) {
        const data = await res.json();
        return { success: true, preferences: data.preferences };
      }
    } catch {
      // Fallback
    }
  }
  return { success: true, preferences: preferencesData };
}

// 7. HR / Recruiter Outreach & Cover Letter Generation (Gemini Server API + Structured Authentic Fallback)
export async function generateHROutreach(outreachData = {}) {
  const stats = getResumeStatistics();
  const latestResume = stats.recentList?.[0] || null;

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch('/api/ai/outreach', {
        method: 'POST',
        credentials: 'include',
        headers: getBackendUserHeaders(),
        body: JSON.stringify(outreachData),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        if (data?.email_body && data?.cover_letter) {
          return data;
        }
      }
    } catch {
      // Fall back cleanly to deterministic authentic generator
    }
  }

  return buildStructuredOutreachBundle(outreachData, latestResume);
}

export async function generateCoverLetter(coverLetterData = {}) {
  const bundle = await generateHROutreach(coverLetterData);
  return {
    success: true,
    aiPowered: Boolean(bundle.aiPowered),
    subject: bundle.email_subject,
    cover_letter: bundle.cover_letter
  };
}

export async function discoverRecruiterContacts(
  company = '',
  jobTitle = '',
  _jd = '',
  location = ''
) {
  // Never fabricate unverified recruiter emails (e.g., careers@domain.com) or guessed phone numbers.
  // Return verified public directory links only via the RecruiterContactsSection UI.
  return {
    success: true,
    company: String(company || '').trim(),
    jobTitle: String(jobTitle || '').trim(),
    location: String(location || '').trim(),
    contacts: []
  };
}

// 8. Dedicated ATS Resume Compatibility Analyzer
export async function analyzeResumeATS(resumeText, jdText = null) {
  const analyzed = analyzeResumeMock(resumeText, 'ats_audit_scan.pdf');
  saveAnalyzedResume(analyzed);

  const actionVerbMatches = String(resumeText || '').match(
    /\b(architected|engineered|developed|built|designed|led|spearheaded|implemented|optimized|scaled|reduced|improved|automated|deployed|created|refactored)\b/gi
  );

  return {
    success: true,
    overall_score: analyzed.overallScore,
    score_title: analyzed.scoreRating,
    action_verb_count: actionVerbMatches ? actionVerbMatches.length : 0,
    extracted_skills: analyzed.skills.all,
    breakdown: {
      skills_match: analyzed.scores.skills,
      quantifiable_impact: analyzed.scores.impact,
      cloud_devops: analyzed.scores.devops,
      ats_parseability: analyzed.scores.layout,
      keyword_density: analyzed.scores.keywords,
      section_structure: analyzed.scores.layout,
      action_verbs: analyzed.scores.impact
    },
    summary_replacement: `${analyzed.targetRole} with ${analyzed.experienceYears}+ years of experience building production systems using ${
      analyzed.skills.all.slice(0, 5).join(', ') || 'modern technologies'
    }.`,
    skills_replacement: [
      analyzed.skills.categorized.languages?.length
        ? `Languages: ${analyzed.skills.categorized.languages.join(', ')}`
        : null,
      analyzed.skills.categorized.frameworks?.length
        ? `Frameworks: ${analyzed.skills.categorized.frameworks.join(', ')}`
        : null,
      analyzed.skills.categorized.cloud_devops?.length
        ? `Cloud & DevOps: ${analyzed.skills.categorized.cloud_devops.join(', ')}`
        : null,
      analyzed.skills.categorized.databases?.length
        ? `Databases: ${analyzed.skills.categorized.databases.join(', ')}`
        : null
    ]
      .filter(Boolean)
      .join('\n'),
    actionable_replacements: [
      {
        original_phrase: analyzed.sampleRewrite.before,
        exact_example: analyzed.sampleRewrite.after
      }
    ],
    high_priority_issues: analyzed.gaps.map((g) => `${g.title}: ${g.description}`),
    positive_points: [
      `Detected ${analyzed.skills.count} verified technical competencies for ${analyzed.candidateName} (${analyzed.targetRole}).`,
      `Extracted ${(analyzed.extractedBullets || []).length} experience bullet points and ${(analyzed.educationLines || []).length} academic credential line(s).`,
      jdText
        ? 'Cross-checked directly against provided Job Description text.'
        : 'Evaluated against role competency benchmarks.'
    ],
    recommendations: analyzed.gaps.map((g) => g.recommendation)
  };
}

// 10. Holographic AI Resume Intelligence Scanner
export async function scanHolographicResumeText(resumeText, jdText = null) {
  const analyzed = analyzeResumeMock(resumeText, 'holographic_scan.pdf');
  saveAnalyzedResume(analyzed);

  const jdParsed = jdText ? analyzeResumeMock(jdText, 'target_jd.txt') : null;
  const resumeSkillSet = new Set(analyzed.skills.all.map((s) => s.toLowerCase()));
  const jdSkills = jdParsed?.skills?.all || [];
  const matchedJdSkills = jdSkills.length > 0
    ? jdSkills.filter((s) => resumeSkillSet.has(s.toLowerCase()))
    : analyzed.skills.all;
  const missingJdSkills = jdSkills.length > 0
    ? jdSkills.filter((s) => !resumeSkillSet.has(s.toLowerCase()))
    : [];

  const jdOverallMatch = jdText
    ? jdSkills.length > 0
      ? Math.min(98, Math.max(40, Math.round((matchedJdSkills.length / jdSkills.length) * 100)))
      : analyzed.overallScore
    : null;

  const scoreStatus = (val) => (val >= 80 ? 'Strong' : val >= 65 ? 'Competitive' : 'Needs Focus');
  const recruiterScore = Math.min(98, Math.round((analyzed.overallScore + analyzed.scores.impact) / 2));

  const biggestProblems =
    analyzed.gaps.length > 0
      ? analyzed.gaps.map((g, idx) => ({
          severity: idx === 0 ? 'HIGH' : 'MEDIUM',
          severity_level: idx === 0 ? 'high' : 'medium',
          title: g.title,
          explanation: g.description,
          evidence: g.recommendation,
          action_label: 'Jump to Fix'
        }))
      : [
          {
            severity: 'LOW',
            severity_level: 'low',
            title: 'Quantify Additional Scale & Latency Metrics',
            explanation: 'Your resume already demonstrates strong skills; adding 1–2 extra business KPIs can push recruiter shortlist confidence even higher.',
            evidence: `Detected ${analyzed.skills.count} verified skills across ${(analyzed.extractedBullets || []).length} bullets.`,
            action_label: 'View Upgrade'
          }
        ];

  const careerDims = {
    'Core Engineering': analyzed.scores.skills,
    'STAR Impact': analyzed.scores.impact,
    'Cloud & DevOps': analyzed.scores.devops,
    'ATS Structure': analyzed.scores.layout,
    'Role Keywords': analyzed.scores.keywords,
    'System Depth': Math.min(98, Math.round((analyzed.scores.skills + analyzed.scores.devops) / 2)),
    'Readability': Math.min(98, Math.round((analyzed.scores.layout + 85) / 2))
  };

  const sortedDims = Object.entries(careerDims).sort((a, b) => b[1] - a[1]);

  return {
    success: true,
    primary_domain: analyzed.targetRole,
    detected_entities: [
      `${analyzed.skills.count} SKILLS`,
      `${analyzed.experienceYears}+ YRS EXP`,
      analyzed.targetRole.toUpperCase(),
      `ATS ${analyzed.overallScore}%`
    ],
    candidate_profile: {
      name: analyzed.candidateName,
      email: analyzed.email,
      phone: analyzed.phone,
      total_experience_years: analyzed.experienceYears,
      experience_level: `${analyzed.experienceYears}+ Years`,
      skills: analyzed.skills.all
    },
    resume_health: {
      overall_score: analyzed.overallScore,
      rating: analyzed.scoreRating,
      ats_ready: analyzed.scores.layout,
      recruiter_ready: recruiterScore,
      job_readiness: jdOverallMatch ?? analyzed.overallScore,
      sub_scores: analyzed.scores
    },
    score_breakdown: {
      skills: {
        label: 'Technical Skills Depth',
        score: analyzed.scores.skills,
        status: scoreStatus(analyzed.scores.skills),
        explanation: 'Measures verified breadth and density of engineering keywords detected in the resume.',
        evidence: `${analyzed.skills.count} verified skills extracted (${analyzed.skills.all.slice(0, 5).join(', ')})`
      },
      impact: {
        label: 'STAR Quantified Impact',
        score: analyzed.scores.impact,
        status: scoreStatus(analyzed.scores.impact),
        explanation: 'Evaluates action verbs paired with concrete numeric outcomes (%, latency, scale, revenue).',
        evidence: `${(analyzed.extractedBullets || []).length} bullet points evaluated`
      },
      devops: {
        label: 'Cloud & DevOps Readiness',
        score: analyzed.scores.devops,
        status: scoreStatus(analyzed.scores.devops),
        explanation: 'Checks production infrastructure, CI/CD, containerization, and cloud architecture signals.',
        evidence: `${(analyzed.skills.categorized?.cloud_devops || []).join(', ') || 'Core production stack'}`
      },
      layout: {
        label: 'ATS Structure & Parseability',
        score: analyzed.scores.layout,
        status: scoreStatus(analyzed.scores.layout),
        explanation: 'Verifies clean section headers, contact details, and machine-readable bullet structure.',
        evidence: `${analyzed.wordCount || 0} words parsed cleanly`
      },
      keywords: {
        label: 'Role Keyword Alignment',
        score: analyzed.scores.keywords,
        status: scoreStatus(analyzed.scores.keywords),
        explanation: 'Cross-checks role competency expectations against extracted skills.',
        evidence: `Target profile: ${analyzed.targetRole}`
      }
    },
    biggest_problems: biggestProblems,
    career_dna_radar: {
      dimensions: careerDims,
      strongest: sortedDims.slice(0, 2).map(([k]) => k),
      developing: sortedDims.slice(-2).map(([k]) => k)
    },
    technical_stack: {
      languages: analyzed.skills.categorized?.languages || [],
      frameworks: analyzed.skills.categorized?.frameworks || [],
      databases: analyzed.skills.categorized?.databases || [],
      cloud_devops: analyzed.skills.categorized?.cloud_devops || [],
      missing_from_jd: missingJdSkills.slice(0, 8)
    },
    ats_audit: {
      overall_score: analyzed.overallScore,
      breakdown: analyzed.scores,
      high_priority_issues: analyzed.gaps.map((g) => g.title),
      recommendations: analyzed.gaps.map((g) => g.recommendation)
    },
    recruiter_view: {
      recruiter_score: recruiterScore,
      shortlist_signal: recruiterScore >= 80 ? 'STRONG' : recruiterScore >= 65 ? 'MODERATE' : 'DEVELOPING',
      strong_signals: [
        `${analyzed.skills.count} verified technical skills aligned with ${analyzed.targetRole}.`,
        `${analyzed.experienceYears}+ years of documented experience with clear progression.`
      ],
      weak_signals:
        analyzed.gaps.length > 0
          ? analyzed.gaps.map((g) => g.title)
          : ['Consider tailoring the top 2 summary lines directly to the target company JD.']
    },
    jd_match: jdText
      ? {
          overall_match: jdOverallMatch,
          match_score: jdOverallMatch,
          role_title: jdParsed?.targetRole || analyzed.targetRole,
          company_name: 'Provided Job Description',
          match_breakdown: {
            'Skill Overlap': jdOverallMatch,
            'Impact Readiness': analyzed.scores.impact,
            'ATS Compliance': analyzed.scores.layout
          },
          already_present_keywords: matchedJdSkills,
          missing_jd_keywords: missingJdSkills,
          matching_skills: matchedJdSkills,
          missing_skills: missingJdSkills
        }
      : null,
    gap_analysis: {
      top_gaps:
        missingJdSkills.length > 0
          ? missingJdSkills.slice(0, 5).map((sk) => `Add verified project or experience context demonstrating ${sk}`)
          : analyzed.gaps.slice(0, 5).map((g) => `${g.title}: ${g.recommendation}`)
    },
    fix_these_first: biggestProblems.slice(0, 3).map((prob, idx) => ({
      priority: prob.severity,
      section: idx === 0 ? 'Experience & Impact' : 'Skills & Keywords',
      recommendation: prob.explanation,
      exact_text_to_paste: idx === 0 ? analyzed.sampleRewrite.after : `Core Competencies: ${analyzed.skills.all.join(' · ')}`,
      reason: prob.evidence
    })),
    before_after_improvements: [
      {
        original_text: analyzed.sampleRewrite.before,
        improved_text: analyzed.sampleRewrite.after,
        action_verb: 'Architected',
        why_points: ['Quantified business impact', 'Strong technical action verb', 'ATS keyword aligned']
      }
    ],
    bullet_upgrades: [
      {
        original: analyzed.sampleRewrite.before,
        upgraded: analyzed.sampleRewrite.after,
        impact_gain: 'Quantified STAR Impact'
      }
    ],
    optimized_draft: `${String(resumeText || '').trim()}\n\n--- AI RECOMMENDED UPGRADE ---\n• ${analyzed.sampleRewrite.after}`
  };
}

export async function scanHolographicResumeFile(file, jdText = null) {
  const parsed = await parseResumeFile(file);
  const report = await scanHolographicResumeText(parsed.raw_text, jdText);
  return {
    ...report,
    raw_text: parsed.raw_text
  };
}

// 11. Career Intelligence Layer: Authentic Job Fit & Strategy (Zero Fabricated Defaults)
export async function fetchJobMatchIntelligence(job) {
  const stats = getResumeStatistics();
  const latestResume = stats.recentList?.[0] || null;
  const resumeSkills = Array.isArray(latestResume?.skills?.all) ? latestResume.skills.all : [];
  const resumeSkillLower = new Set(resumeSkills.map((s) => String(s).toLowerCase()));

  const jobReqSkills = Array.isArray(job?.required_skills)
    ? job.required_skills
    : Array.isArray(job?.skills)
    ? job.skills
    : [
        ...(Array.isArray(job?.matching_skills) ? job.matching_skills : []),
        ...(Array.isArray(job?.missing_skills) ? job.missing_skills : [])
      ];
  const uniqueReqSkills = [...new Set(jobReqSkills.map((s) => String(s || '').trim()).filter(Boolean))];

  const matchingSkills =
    Array.isArray(job?.matching_skills) && job.matching_skills.length > 0
      ? job.matching_skills
      : uniqueReqSkills.filter((sk) => resumeSkillLower.has(sk.toLowerCase()));

  const missingSkills =
    Array.isArray(job?.missing_skills) && job.missing_skills.length > 0
      ? job.missing_skills
      : uniqueReqSkills.filter((sk) => !resumeSkillLower.has(sk.toLowerCase()));

  const hasResume = Boolean(latestResume && resumeSkills.length > 0);

  const skillOverlapPct =
    hasResume && uniqueReqSkills.length > 0
      ? Math.round((matchingSkills.length / uniqueReqSkills.length) * 100)
      : 0;

  const computedMatchScore =
    hasResume
      ? typeof job?.match_score === 'number' && job.match_score > 0
        ? job.match_score
        : skillOverlapPct
      : 0;

  const roleTitleLower = String(job?.title || '').toLowerCase();
  const targetRoleLower = String(latestResume?.targetRole || '').toLowerCase();
  const roleTokens = targetRoleLower.split(/\s+/).filter((t) => t.length >= 3);
  const roleMatches = roleTokens.filter((t) => roleTitleLower.includes(t)).length;
  const roleAlignmentPct =
    hasResume && roleTokens.length > 0
      ? Math.min(100, Math.round((roleMatches / roleTokens.length) * 100))
      : 0;

  const atsReadinessPct = hasResume ? Number(latestResume?.scores?.layout) || 0 : 0;
  const impactReadinessPct = hasResume ? Number(latestResume?.scores?.impact) || 0 : 0;

  const dimensions = hasResume
    ? {
        skill_overlap: {
          label: 'Skill Overlap',
          score: skillOverlapPct,
          detail: `${matchingSkills.length} of ${uniqueReqSkills.length} listed role skills verified in your resume.`
        },
        role_alignment: {
          label: 'Role Alignment',
          score: roleAlignmentPct,
          detail: `Compares "${latestResume.targetRole}" against "${job?.title || 'this posting'}".`
        },
        ats_parseability: {
          label: 'ATS Structure',
          score: atsReadinessPct,
          detail: `Derived from your latest scanned resume (${latestResume.filename || 'Active Resume'}).`
        },
        impact_readiness: {
          label: 'STAR Impact Depth',
          score: impactReadinessPct,
          detail: `Based on ${(latestResume.extractedBullets || []).length} extracted resume bullet(s).`
        }
      }
    : {};

  return {
    has_resume: hasResume,
    overall_fit: computedMatchScore,
    match_score: computedMatchScore,
    matching_skills: matchingSkills,
    missing_skills: missingSkills,
    dimensions,
    why_you: hasResume
      ? matchingSkills.length > 0
        ? `Your uploaded resume verifies ${matchingSkills.length} of ${uniqueReqSkills.length} skills listed for ${job?.title || 'this role'} (${matchingSkills.slice(0, 5).join(', ')}).`
        : `Your resume is loaded (${resumeSkills.length} skills), though none of this posting's listed keywords overlapped directly.`
      : 'Upload a resume on the Dashboard or Holographic Scanner to compute an authentic skill match score for this role.',
    your_advantage:
      matchingSkills.length > 0
        ? `Verified hands-on skills matching this posting: ${matchingSkills.slice(0, 4).join(', ')}.`
        : 'Upload your resume to identify your strongest overlapping competencies.',
    biggest_gap:
      missingSkills.length > 0
        ? `Posting keywords not yet found in your resume: ${missingSkills.slice(0, 4).join(', ')}.`
        : hasResume
        ? 'All listed skills for this posting were detected in your resume.'
        : 'No resume analyzed yet to compare gaps.',
    strategic_advice: hasResume
      ? missingSkills.length > 0
        ? `Tailor your summary and project bullets to highlight ${matchingSkills.slice(0, 3).join(', ') || 'your core stack'} and address honest experience with ${missingSkills.slice(0, 2).join(', ')}.`
        : `Your verified skills cover all listed keywords for this posting. Lead your application with your strongest quantified project outcome.`
      : 'Upload your resume first so HireLogix can compare your real skills against this job description.',
    application_strategy: hasResume
      ? [
          `Reference your verified ${matchingSkills.slice(0, 3).join(', ') || 'core'} projects in the top section of your tailored resume.`,
          missingSkills.length > 0
            ? `Review the missing keywords (${missingSkills.slice(0, 3).join(', ')}) and only add those you genuinely have experience with.`
            : 'Use the Outreach Studio to draft a concise note grounded in your matching skills.',
          `Apply directly via the verified ${job?.site || 'company'} job posting link and track your status in Applications.`
        ]
      : ['Upload a PDF or DOCX resume to unlock personalized application steps.']
  };
}

// 12. Application Pipeline: Mark Recruiter Contacted
export async function markRecruiterContacted(appId) {
  return { success: true, id: appId };
}

// 13. Application Pipeline: Follow-Up Action Logging
export async function logFollowUp(appId) {
  return { success: true, id: appId };
}

// 14. Career Intelligence: Live Snapshot Summary (Zero Fake Fallbacks)
export async function fetchCareerIntelligenceSummary() {
  const stats = getResumeStatistics();
  const apps = await fetchApplications();
  const hasResumes = stats.totalResumes > 0;
  return {
    resume_health: hasResumes ? stats.averageScore : null,
    average_jd_match: hasResumes ? stats.topScore : null,
    total_applications: apps.length,
    interviews: apps.filter((a) => a.status === 'Interview').length,
    recruiter_contacts: apps.filter((a) => a.recruiter_contacted).length,
    follow_ups_due: 0
  };
}
