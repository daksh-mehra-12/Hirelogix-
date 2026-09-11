import { getAuthToken, clearAuthSession } from './auth';

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '';

async function fetchWithAuth(url, options = {}) {
  const res = await fetch(url, options);
  if (res.status === 401) {
    clearAuthSession();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hirelogix:auth-expired'));
    }
  }
  return res;
}

function getAuthHeaders() {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
}

export function getValidApplyUrl(job) {
  if (!job) return "https://www.google.com/search?q=tech+jobs+careers+apply";
  const rawUrl = (job.job_url || job.canonical_url || "").trim();
  if (
    rawUrl &&
    rawUrl !== "#" &&
    rawUrl.toLowerCase() !== "not available" &&
    !rawUrl.includes("demo_job") &&
    (rawUrl.startsWith("http://") || rawUrl.startsWith("https://"))
  ) {
    return rawUrl;
  }
  const comp = job.company || "";
  const title = job.title || "Software Engineer";
  const loc = job.location || "";
  return `https://www.google.com/search?q=${encodeURIComponent(`${comp} ${title} ${loc} careers jobs apply`)}`;
}

// 1. Job Search
export async function searchJobs(role = "Software Engineer", location = "India", count = 10, demoMode = false) {
  const res = await fetchWithAuth(`${API_BASE}/api/jobs/search`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ role, location, count, demo_mode: demoMode })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    const errMsg = data?.error?.message || `Failed to aggregate jobs from servers (HTTP ${res.status})`;
    throw new Error(errMsg);
  }

  return data.data || [];
}

// 2. Saved Jobs
export async function fetchSavedJobs() {
  const res = await fetchWithAuth(`${API_BASE}/api/jobs/saved`, {
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error("Failed to fetch saved jobs");
  return await res.json();
}

export async function toggleSaveJob(jobId) {
  const res = await fetchWithAuth(`${API_BASE}/api/jobs/saved/${jobId}`, {
    method: "POST",
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error("Failed to toggle saved status");
  return await res.json();
}

// 3. Applications (Kanban Pipeline)
export async function fetchApplications() {
  const res = await fetchWithAuth(`${API_BASE}/api/applications`, {
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error("Failed to fetch applications pipeline");
  return await res.json();
}

export async function createApplication(jobId, status = "Saved", notes = "") {
  const res = await fetchWithAuth(`${API_BASE}/api/applications`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ job_id: jobId, status, notes })
  });
  if (!res.ok) throw new Error("Failed to record application in pipeline");
  return await res.json();
}

export async function updateApplicationStatus(appId, newStatus) {
  const res = await fetchWithAuth(`${API_BASE}/api/applications/${appId}/status`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ status: newStatus })
  });
  if (!res.ok) throw new Error("Failed to update application status");
  return await res.json();
}

export async function deleteApplication(appId) {
  const res = await fetchWithAuth(`${API_BASE}/api/applications/${appId}`, {
    method: "DELETE",
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error("Failed to delete application");
  return await res.json();
}

// 4. Resume Parsing & Profile
export async function parseResumeFile(file) {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetchWithAuth(`${API_BASE}/api/resume/parse-file`, {
    method: "POST",
    headers: token ? { "Authorization": `Bearer ${token}` } : {},
    body: formData
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || "Failed to extract text from resume document.");
  }
  return data.data;
}
export const parseResumePDF = parseResumeFile;

export async function updateUserProfile(profileData) {
  const res = await fetchWithAuth(`${API_BASE}/api/resume/profile`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(profileData)
  });
  if (!res.ok) throw new Error("Failed to update candidate profile");
  return await res.json();
}

export async function tailorResumeToJD(resumeText, jdText, profile = null, tone = "Executive & Impact-driven", depth = "Balanced") {
  const res = await fetchWithAuth(`${API_BASE}/api/tailor/analyze`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({
      resume_text: resumeText,
      jd_text: jdText,
      profile: profile,
      tone: tone,
      depth: depth
    })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || data.detail || "Tailoring analysis encountered an error");
  }
  return data;
}

export async function updateUserPreferences(preferencesData) {
  const res = await fetchWithAuth(`${API_BASE}/api/auth/preferences`, {
    method: "PUT",
    headers: getAuthHeaders(),
    body: JSON.stringify(preferencesData)
  });
  if (!res.ok) throw new Error("Failed to update user preferences");
  return await res.json();
}

// 7. HR / Recruiter Outreach & Contact Discovery (Feature 1)
export async function generateHROutreach(outreachData) {
  const res = await fetchWithAuth(`${API_BASE}/api/outreach/generate`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(outreachData)
  });
  if (!res.ok) throw new Error("Failed to generate outreach pitch");
  return await res.json();
}

export async function generateCoverLetter(coverLetterData) {
  const res = await fetchWithAuth(`${API_BASE}/api/outreach/cover-letter`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(coverLetterData)
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.detail || data.error || "Failed to generate company cover letter");
  }
  return data;
}

export async function discoverRecruiterContacts(company, jobTitle = "Software Engineer", jobDescription = "", location = "India", forceRefresh = false) {
  const res = await fetchWithAuth(`${API_BASE}/api/outreach/recruiters/discover`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({
      company,
      job_title: jobTitle,
      job_description: jobDescription,
      location,
      force_refresh: forceRefresh
    })
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.detail || data.message || "Failed to discover recruiter contacts for this company");
  }
  return data;
}


// 8. Dedicated ATS Resume Compatibility Analyzer (Feature 3)
export async function analyzeResumeATS(resumeText, jdText = null) {
  const res = await fetchWithAuth(`${API_BASE}/api/ats/analyze`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ resume_text: resumeText, jd_text: jdText })
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || "ATS analysis service unavailable");
  }
  return data;
}

// 10. Holographic AI Resume Intelligence Scanner
export async function scanHolographicResumeText(resumeText, jdText = null) {
  const res = await fetchWithAuth(`${API_BASE}/api/holographic/scan-text`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ resume_text: resumeText, jd_text: jdText })
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.detail || data.error || "Holographic scan failed");
  }
  return data;
}

export async function scanHolographicResumeFile(file, jdText = null) {
  const formData = new FormData();
  formData.append("file", file);
  if (jdText) {
    formData.append("jd_text", jdText);
  }

  const token = getAuthToken();
  const headers = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }


  const res = await fetchWithAuth(`${API_BASE}/api/holographic/scan-file`, {
    method: "POST",
    headers,
    body: formData
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.detail || data.error || "Holographic file scan failed");
  }
  return data;
}

// 11. Career Intelligence Layer: Deep Job Fit & Strategy API
export async function fetchJobMatchIntelligence(job, profile = null, applicationStatus = null) {
  const res = await fetchWithAuth(`${API_BASE}/api/match`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ job, profile, application_status: applicationStatus })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Match intelligence service unavailable");
  }
  return data;
}

// 12. Application Pipeline: Mark Recruiter Contacted
export async function markRecruiterContacted(appId, { recruiter_name = "", recruiter_email = "", follow_up_in_days = 3 } = {}) {
  const res = await fetchWithAuth(`${API_BASE}/api/applications/${appId}/recruiter-contacted`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ recruiter_name, recruiter_email, follow_up_in_days })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Failed to update recruiter contact status");
  }
  return data;
}

// 13. Application Pipeline: Follow-Up Action Logging
export async function logFollowUp(appId, { notes = "", next_follow_up_in_days = null, mark_status = null } = {}) {
  const res = await fetchWithAuth(`${API_BASE}/api/applications/${appId}/follow-up`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ notes, next_follow_up_in_days, mark_status })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Failed to log application follow-up");
  }
  return data;
}

// 14. Career Intelligence: Live Snapshot Summary
export async function fetchCareerIntelligenceSummary() {
  const res = await fetchWithAuth(`${API_BASE}/api/applications/intelligence/summary`, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Failed to load career intelligence summary");
  }
  return data;
}

