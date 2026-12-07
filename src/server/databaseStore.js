/**
 * HireLogix — Persistent User-Scoped Backend Database Engine
 *
 * Stores and queries user-specific resumes, skill extractions, version histories,
 * document tags, candidate profiles, preferences, saved jobs, and applications.
 * All dashboard metrics, skill extractions, and chart datasets are computed
 * from authentic database records scoped to the active user.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeResumeMock,
  getResumeStatistics
} from '../services/resumeAnalysis.js';
import { createResumeRewriteVersion as createResumeRewriteVersionForStore } from '../utils/metricExplainersAndVersions.js';
import { computeDashboardWidgetSummaries } from '../utils/dashboardWidgets.js';
import { buildSkillBubbleChartData } from '../utils/skillBubbleChartData.js';
import { buildSkillIndustryHeatmapData } from '../utils/skillHeatmapData.js';
import { normalizeResumeTags, toggleTagOnList } from '../utils/resumeTagsAndTheme.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DB_PATH = path.resolve(__dirname, '../../data/hirelogix_db.json');

/**
 * Zero static fake jobs — job matches are derived strictly from live scraped
 * job boards or the user's own saved jobs in the database.
 */
export const LIVE_JOB_BENCHMARKS = [];

function createEmptyDatabaseState() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    users: {},
    profiles: {},
    preferences: {},
    resumes: {},
    saved_jobs: {},
    applications: {},
    job_search_history: {}
  };
}

export class HireLogixDatabaseStore {
  constructor(dbFilePath = DEFAULT_DB_PATH) {
    this.dbFilePath = dbFilePath;
    this.state = createEmptyDatabaseState();
    this._loadFromDisk();
  }

  _loadFromDisk() {
    if (!this.dbFilePath) return;
    try {
      if (fs.existsSync(this.dbFilePath)) {
        const raw = fs.readFileSync(this.dbFilePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.state = {
            ...createEmptyDatabaseState(),
            ...parsed
          };
        }
      } else {
        this._persistToDisk();
      }
    } catch (err) {
      console.warn('Database initialization notice, starting with clean state:', err);
      this.state = createEmptyDatabaseState();
    }
  }

  _persistToDisk() {
    if (!this.dbFilePath) return false;
    try {
      const dir = path.dirname(this.dbFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      this.state.updatedAt = new Date().toISOString();
      const tmpPath = `${this.dbFilePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.dbFilePath);
      return true;
    } catch (err) {
      console.warn('Failed to persist database state to disk:', err);
      return false;
    }
  }

  normalizeUserId(rawUserId = '') {
    const cleaned = String(rawUserId || '')
      .trim()
      .toLowerCase();
    if (!cleaned || cleaned === 'anonymous' || cleaned === 'null' || cleaned === 'undefined') {
      return 'usr_default_workspace';
    }
    return cleaned.replace(/[^a-z0-9@._-]/g, '_');
  }

  ensureUserRecord(rawUserId = '', email = '', name = '') {
    const userId = this.normalizeUserId(rawUserId || email);
    if (!this.state.users[userId]) {
      this.state.users[userId] = {
        id: userId,
        email: email || (userId.includes('@') ? userId : ''),
        name: name || 'Candidate',
        createdAt: new Date().toISOString()
      };
    } else {
      if (email && !this.state.users[userId].email) {
        this.state.users[userId].email = email;
      }
      if (name && name !== 'Candidate') {
        this.state.users[userId].name = name;
      }
    }

    if (!this.state.profiles[userId]) {
      this.state.profiles[userId] = {
        id: `prof_${userId}`,
        userId,
        name: this.state.users[userId].name || 'Candidate',
        email: this.state.users[userId].email || '',
        phone: '',
        location: '',
        target_salary: '',
        total_experience_years: 0,
        target_role: 'Awaiting Resume Upload',
        target_roles: [],
        skills: [],
        education: [],
        summary: '',
        updatedAt: new Date().toISOString()
      };
    }

    if (!this.state.preferences[userId]) {
      this.state.preferences[userId] = {
        theme: 'dark',
        accent_color: 'coral',
        sound_enabled: true,
        particles_3d: true,
        min_match_score: 60,
        default_batch_count: 10,
        work_modes: { remote: true, hybrid: true, onsite: false },
        ai_tone: 'Executive & Impact-driven',
        analysis_depth: 'Balanced'
      };
    }

    if (!Array.isArray(this.state.resumes[userId])) {
      this.state.resumes[userId] = [];
    }
    if (!Array.isArray(this.state.saved_jobs[userId])) {
      this.state.saved_jobs[userId] = [];
    }
    if (!Array.isArray(this.state.applications[userId])) {
      this.state.applications[userId] = [];
    }
    if (!this.state.job_search_history || typeof this.state.job_search_history !== 'object') {
      this.state.job_search_history = {};
    }
    if (!Array.isArray(this.state.job_search_history[userId])) {
      this.state.job_search_history[userId] = [];
    }

    return {
      userId,
      user: this.getSanitizedUser(userId),
      profile: this.state.profiles[userId],
      preferences: this.state.preferences[userId]
    };
  }

  getSanitizedUser(rawUserId) {
    const userId = this.normalizeUserId(rawUserId);
    const record = this.state.users[userId];
    if (!record) return null;
    const { passwordHash: _omitted, ...publicUser } = record;
    return publicUser;
  }

  getUserAuthRecord(email = '') {
    const userId = this.normalizeUserId(email);
    return this.state.users[userId] || null;
  }

  setUserPasswordHash(rawUserId, passwordHash) {
    const { userId } = this.ensureUserRecord(rawUserId);
    this.state.users[userId].passwordHash = passwordHash;
    this.state.users[userId].authProvider = 'password';
    this._persistToDisk();
    return this.getSanitizedUser(userId);
  }

  setUserAuthProvider(rawUserId, provider = 'firebase', firebaseUid = '') {
    const { userId } = this.ensureUserRecord(rawUserId);
    this.state.users[userId].authProvider = provider;
    if (firebaseUid) {
      this.state.users[userId].firebaseUid = String(firebaseUid);
    }
    this._persistToDisk();
    return this.getSanitizedUser(userId);
  }

  getJobSearchHistory(rawUserId) {
    const { userId } = this.ensureUserRecord(rawUserId);
    return this.state.job_search_history[userId] || [];
  }

  recordJobSearchHistory(rawUserId, entry) {
    const { userId } = this.ensureUserRecord(rawUserId);
    if (!entry || typeof entry !== 'object') {
      return this.state.job_search_history[userId] || [];
    }
    const existing = this.state.job_search_history[userId] || [];
    const updated = [...existing, entry].slice(-25);
    this.state.job_search_history[userId] = updated;
    this._persistToDisk();
    return updated;
  }

  /**
   * Synchronizes resume-derived job-matching fields (skills, target role, experience, education)
   * with the user's latest analyzed resume while strictly preserving the authenticated account's
   * identity credentials (user.name, user.email, profile.name, profile.email, profile.phone).
   */
  _syncProfileFromResumes(userId) {
    const resumes = this.state.resumes[userId] || [];
    const profile = this.state.profiles[userId];
    if (!profile) return;

    if (resumes.length === 0) {
      profile.skills = [];
      profile.target_role = 'Awaiting Resume Upload';
      profile.target_roles = [];
      profile.total_experience_years = 0;
      profile.updatedAt = new Date().toISOString();
      return;
    }

    const latest = resumes[0];
    const extractedSkills = Array.isArray(latest.skills?.all) ? latest.skills.all : [];
    // Account identity (name, email, phone) belongs strictly to the authenticated account
    // and must NEVER be overwritten when a user uploads or scans someone else's resume.
    profile.target_role = latest.targetRole || 'Software Engineer';
    profile.target_roles = [profile.target_role];
    profile.skills = extractedSkills;
    profile.total_experience_years = Number(latest.experienceYears) || 0;
    profile.education = Array.isArray(latest.educationLines) ? latest.educationLines : [];
    profile.summary = latest.aiExecutiveDiagnostic || '';
    profile.updatedAt = new Date().toISOString();
  }

  getUserResumes(rawUserId) {
    const { userId } = this.ensureUserRecord(rawUserId);
    return this.state.resumes[userId] || [];
  }

  /**
   * Analyzes raw resume text (with optional Gemini AI enrichment payload) and stores
   * the resulting record in the user's database table.
   */
  analyzeAndSaveResume(
    rawUserId,
    {
      rawText = '',
      filename = 'resume.pdf',
      tags = ['Targeted', 'Draft'],
      aiAnalysis = null,
      aiModel = null,
      existingRecord = null
    } = {}
  ) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const baseResult = existingRecord || analyzeResumeMock(rawText, filename, tags);

    let finalRecord = {
      ...baseResult,
      userId,
      tags: normalizeResumeTags(tags?.length ? tags : baseResult.tags || ['Draft']),
      analyzedAt: existingRecord?.analyzedAt || new Date().toISOString()
    };

    if (aiAnalysis && typeof aiAnalysis === 'object') {
      const mergedCategorized = {
        languages: Array.from(
          new Set([
            ...(baseResult.skills?.categorized?.languages || []),
            ...(Array.isArray(aiAnalysis.categorizedSkills?.languages)
              ? aiAnalysis.categorizedSkills.languages
              : [])
          ])
        ),
        frameworks: Array.from(
          new Set([
            ...(baseResult.skills?.categorized?.frameworks || []),
            ...(Array.isArray(aiAnalysis.categorizedSkills?.frameworks)
              ? aiAnalysis.categorizedSkills.frameworks
              : [])
          ])
        ),
        cloud_devops: Array.from(
          new Set([
            ...(baseResult.skills?.categorized?.cloud_devops || []),
            ...(Array.isArray(aiAnalysis.categorizedSkills?.cloud_devops)
              ? aiAnalysis.categorizedSkills.cloud_devops
              : [])
          ])
        ),
        databases: Array.from(
          new Set([
            ...(baseResult.skills?.categorized?.databases || []),
            ...(Array.isArray(aiAnalysis.categorizedSkills?.databases)
              ? aiAnalysis.categorizedSkills.databases
              : [])
          ])
        )
      };

      const mergedAllSkills = Array.from(
        new Set([
          ...mergedCategorized.languages,
          ...mergedCategorized.frameworks,
          ...mergedCategorized.cloud_devops,
          ...mergedCategorized.databases
        ])
      );

      const clampScore = (val, fallback) => {
        const num = Number(val);
        if (!Number.isFinite(num) || num <= 0) return fallback;
        return Math.min(98, Math.max(35, Math.round(num)));
      };

      const mergedScores = {
        skills: clampScore(aiAnalysis.scores?.skills, baseResult.scores.skills),
        impact: clampScore(aiAnalysis.scores?.impact, baseResult.scores.impact),
        devops: clampScore(aiAnalysis.scores?.devops, baseResult.scores.devops),
        layout: clampScore(aiAnalysis.scores?.layout, baseResult.scores.layout),
        keywords: clampScore(aiAnalysis.scores?.keywords, baseResult.scores.keywords)
      };

      const mergedOverall = clampScore(
        aiAnalysis.overallScore,
        Math.round(
          mergedScores.skills * 0.35 +
            mergedScores.impact * 0.25 +
            mergedScores.devops * 0.15 +
            mergedScores.keywords * 0.15 +
            mergedScores.layout * 0.1
        )
      );

      let scoreRating = 'Needs Attention';
      if (mergedOverall >= 85) scoreRating = 'Exceptional';
      else if (mergedOverall >= 75) scoreRating = 'Strong Match';
      else if (mergedOverall >= 65) scoreRating = 'Competitive';

      const aiGaps =
        Array.isArray(aiAnalysis.gaps) && aiAnalysis.gaps.length > 0
          ? aiAnalysis.gaps.map((g, idx) => ({
              id: `ai_gap_${idx + 1}`,
              title: g.title || 'Opportunity to Strengthen Impact',
              severity: ['High', 'Medium', 'Low'].includes(g.severity) ? g.severity : 'Medium',
              category: g.category || 'AI Diagnostic',
              description: g.description || '',
              recommendation: g.recommendation || ''
            }))
          : baseResult.gaps;

      finalRecord = {
        ...finalRecord,
        candidateName:
          aiAnalysis.candidateName && aiAnalysis.candidateName !== 'Unknown'
            ? aiAnalysis.candidateName
            : baseResult.candidateName,
        email: aiAnalysis.email || baseResult.email,
        phone: aiAnalysis.phone || baseResult.phone,
        experienceYears:
          typeof aiAnalysis.experienceYears === 'number' && aiAnalysis.experienceYears > 0
            ? aiAnalysis.experienceYears
            : baseResult.experienceYears,
        targetRole: aiAnalysis.targetRole || baseResult.targetRole,
        aiPowered: true,
        aiModel: aiModel || 'gemini-4-hydrogen',
        aiExecutiveDiagnostic:
          aiAnalysis.aiExecutiveDiagnostic || baseResult.aiExecutiveDiagnostic,
        overallScore: mergedOverall,
        scoreRating,
        scores: mergedScores,
        skills: {
          all: mergedAllSkills,
          categorized: mergedCategorized,
          count: mergedAllSkills.length
        },
        gaps: aiGaps,
        gapsCount: aiGaps.length,
        sampleRewrite:
          aiAnalysis.sampleRewrite?.before && aiAnalysis.sampleRewrite?.after
            ? aiAnalysis.sampleRewrite
            : baseResult.sampleRewrite
      };
    }

    const existingList = this.state.resumes[userId] || [];
    const filtered = existingList.filter((r) => r.id !== finalRecord.id);
    this.state.resumes[userId] = [finalRecord, ...filtered].slice(0, 30);

    this._syncProfileFromResumes(userId);
    this._persistToDisk();

    return {
      resume: finalRecord,
      resumes: this.state.resumes[userId],
      statistics: getResumeStatistics(this.state.resumes[userId]),
      profile: this.state.profiles[userId],
      matchedJobs: this.computeJobMatchesForUser(userId)
    };
  }

  toggleResumeTag(rawUserId, resumeId, tagLabel) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const list = this.state.resumes[userId] || [];
    let updatedItem = null;

    this.state.resumes[userId] = list.map((item) => {
      if (item.id !== resumeId) return item;
      const nextTags = toggleTagOnList(item.tags || [], tagLabel);
      updatedItem = { ...item, tags: nextTags };
      return updatedItem;
    });

    this._persistToDisk();
    return {
      resume: updatedItem,
      resumes: this.state.resumes[userId],
      statistics: getResumeStatistics(this.state.resumes[userId])
    };
  }

  updateResumeTags(rawUserId, resumeId, newTags = []) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const list = this.state.resumes[userId] || [];
    const normalized = normalizeResumeTags(newTags);
    let updatedItem = null;

    this.state.resumes[userId] = list.map((item) => {
      if (item.id !== resumeId) return item;
      updatedItem = { ...item, tags: normalized };
      return updatedItem;
    });

    this._persistToDisk();
    return {
      resume: updatedItem,
      resumes: this.state.resumes[userId],
      statistics: getResumeStatistics(this.state.resumes[userId])
    };
  }

  saveResumeRewriteVersion(rawUserId, baseResumeId, rewritePayload = {}) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const list = this.state.resumes[userId] || [];
    const baseResume =
      list.find((r) => r.id === baseResumeId) || rewritePayload.baseResume || list[0];
    if (!baseResume) {
      return { resume: null, resumes: list, statistics: getResumeStatistics(list) };
    }

    let newRecord = null;
    if (typeof rewritePayload.editedRawText === 'string') {
      const groupId =
        baseResume.resumeGroupId ||
        `group_${String(baseResume.candidateName || 'candidate')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')}`;
      const groupMembers = list.filter(
        (r) =>
          r.resumeGroupId === groupId ||
          (baseResume.candidateName &&
            String(r.candidateName || '').toLowerCase() ===
              String(baseResume.candidateName).toLowerCase())
      );
      const maxVer = groupMembers.reduce(
        (max, r) => Math.max(max, Number(r.versionNumber) || 1),
        Number(baseResume.versionNumber) || 1
      );
      const nextVer = maxVer + 1;
      const parsed = analyzeResumeMock(
        rewritePayload.editedRawText,
        baseResume.filename || `Resume_v${nextVer}.pdf`,
        baseResume.tags || ['Targeted', 'Draft']
      );

      newRecord = {
        ...parsed,
        id: `res_ver_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId,
        resumeGroupId: groupId,
        parentResumeId: baseResume.id,
        versionNumber: nextVer,
        versionLabel:
          (rewritePayload.versionLabel || '').trim() || `v${nextVer}.0 — Editor Snapshot`,
        rewriteNote:
          (rewritePayload.rewriteNote || '').trim() ||
          `Saved v${nextVer}.0 snapshot from Resume Editor (${
            parsed.skills?.count || 0
          } verified skills, ${parsed.overallScore}% ATS score)`,
        candidateName: baseResume.candidateName || parsed.candidateName,
        rawText: rewritePayload.editedRawText
      };
    } else {
      const created = createResumeRewriteVersionForStore(baseResume, rewritePayload);
      newRecord = {
        ...created,
        userId,
        tags: normalizeResumeTags(
          rewritePayload.tags || [...(baseResume.tags || []), 'Targeted']
        )
      };
    }

    const filtered = list.filter((r) => r.id !== newRecord.id);
    this.state.resumes[userId] = [newRecord, ...filtered].slice(0, 30);
    this._syncProfileFromResumes(userId);
    this._persistToDisk();

    return {
      resume: newRecord,
      resumes: this.state.resumes[userId],
      statistics: getResumeStatistics(this.state.resumes[userId]),
      profile: this.state.profiles[userId]
    };
  }

  restoreResumeVersion(rawUserId, targetResumeId) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const list = this.state.resumes[userId] || [];
    const target = list.find((r) => r.id === targetResumeId);
    if (!target) {
      return { resume: null, resumes: list, statistics: getResumeStatistics(list) };
    }

    const restoredRecord = {
      ...target,
      restoredAt: new Date().toISOString()
    };
    const others = list.filter((r) => r.id !== targetResumeId);
    this.state.resumes[userId] = [restoredRecord, ...others];
    this._syncProfileFromResumes(userId);
    this._persistToDisk();

    return {
      resume: restoredRecord,
      resumes: this.state.resumes[userId],
      statistics: getResumeStatistics(this.state.resumes[userId]),
      profile: this.state.profiles[userId]
    };
  }

  deleteResume(rawUserId, resumeId) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const list = this.state.resumes[userId] || [];
    this.state.resumes[userId] = list.filter((r) => r.id !== resumeId);
    this._syncProfileFromResumes(userId);
    this._persistToDisk();

    return {
      resumes: this.state.resumes[userId],
      statistics: getResumeStatistics(this.state.resumes[userId]),
      profile: this.state.profiles[userId],
      matchedJobs: this.computeJobMatchesForUser(userId)
    };
  }

  /**
   * Computes authentic job matches dynamically from the user's actual extracted resume
   * skills in the database. If the user has not uploaded a resume yet, match_score is 0
   * and matching_skills is [] — never fake hardcoded numbers.
   */
  computeJobMatchesForUser(rawUserId, roleQuery = '', locationQuery = '', limit = 10) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const resumes = this.state.resumes[userId] || [];
    const activeResume = resumes[0] || null;
    const savedJobs = this.state.saved_jobs[userId] || [];
    const savedSet = new Set(savedJobs.map((j) => j.id || j.job_id));

    const userSkills = Array.isArray(activeResume?.skills?.all)
      ? activeResume.skills.all
      : Array.isArray(this.state.profiles[userId]?.skills)
      ? this.state.profiles[userId].skills
      : [];
    const userSkillLowerMap = new Map(
      userSkills.map((sk) => [String(sk).toLowerCase(), sk])
    );

    const pool = Array.isArray(savedJobs) ? [...savedJobs] : [];
    if (pool.length === 0) {
      return [];
    }

    const filteredPool = roleQuery && roleQuery.trim()
      ? pool.filter((j) =>
          `${j.title || ''} ${j.company || ''} ${j.description || ''}`
            .toLowerCase()
            .includes(roleQuery.trim().toLowerCase())
        )
      : pool;

    const scoredJobs = filteredPool.map((job) => {
      const reqSkills = Array.isArray(job.required_skills)
        ? job.required_skills
        : Array.isArray(job.skills)
        ? job.skills
        : [];
      const matchingSkills = [];
      const missingSkills = [];

      reqSkills.forEach((reqSk) => {
        const matched = userSkillLowerMap.get(String(reqSk).toLowerCase());
        if (matched) {
          matchingSkills.push(matched);
        } else {
          missingSkills.push(reqSk);
        }
      });

      const matchScore =
        userSkills.length === 0 || reqSkills.length === 0
          ? 0
          : Math.min(
              98,
              Math.max(
                10,
                Math.round((matchingSkills.length / reqSkills.length) * 100)
              )
            );

      return {
        ...job,
        match_score: matchScore,
        matching_skills: matchingSkills,
        missing_skills: missingSkills,
        saved: savedSet.has(job.id || job.job_id)
      };
    });

    if (userSkills.length > 0) {
      scoredJobs.sort((a, b) => b.match_score - a.match_score);
    }

    return scoredJobs.slice(0, limit);
  }

  /**
   * Returns the complete, real-time Dashboard summary for the authenticated user
   * directly from the backend database.
   */
  getDashboardSummary(rawUserId, { resumeId = null, customJdText = '', filterMode = 'extracted' } = {}) {
    const { userId, user, profile, preferences } = this.ensureUserRecord(rawUserId);
    const resumes = this.state.resumes[userId] || [];
    const activeResume =
      (resumeId && resumes.find((r) => r.id === resumeId)) || resumes[0] || null;

    const statistics = getResumeStatistics(resumes);
    const matchedJobs = this.computeJobMatchesForUser(userId);
    const highLevelSummary = computeDashboardWidgetSummaries(
      statistics,
      activeResume,
      matchedJobs
    );
    const skillBubbleData = buildSkillBubbleChartData(
      activeResume,
      customJdText,
      filterMode
    );
    const skillHeatmapData = buildSkillIndustryHeatmapData(activeResume, resumes, 'all');

    return {
      ok: true,
      userId,
      user: this.getSanitizedUser(userId) || user,
      profile,
      preferences,
      resumes,
      activeResume,
      statistics,
      highLevelSummary,
      skillBubbleData,
      skillHeatmapData,
      matchedJobs,
      savedJobs: this.state.saved_jobs[userId] || [],
      applications: this.state.applications[userId] || [],
      searchHistory: this.state.job_search_history?.[userId] || [],
      lastSyncedAt: new Date().toISOString()
    };
  }

  getSavedJobs(rawUserId) {
    const { userId } = this.ensureUserRecord(rawUserId);
    return this.state.saved_jobs[userId] || [];
  }

  toggleSaveJob(rawUserId, jobPayload) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const jobId = typeof jobPayload === 'string' ? jobPayload : jobPayload?.id || jobPayload?.job_id;
    const saved = this.state.saved_jobs[userId] || [];
    const exists = saved.some((j) => j.id === jobId || j.job_id === jobId);

    if (exists) {
      this.state.saved_jobs[userId] = saved.filter((j) => j.id !== jobId && j.job_id !== jobId);
    } else {
      const benchmark = LIVE_JOB_BENCHMARKS.find((b) => b.id === jobId) || {};
      const entry =
        typeof jobPayload === 'object' && jobPayload !== null
          ? { ...benchmark, ...jobPayload, id: jobId, job_id: jobId, saved_at: new Date().toISOString() }
          : { ...benchmark, id: jobId, job_id: jobId, saved_at: new Date().toISOString() };
      this.state.saved_jobs[userId] = [entry, ...saved];
    }

    this._persistToDisk();
    return {
      ok: true,
      saved: !exists,
      savedJobs: this.state.saved_jobs[userId]
    };
  }

  getApplications(rawUserId) {
    const { userId } = this.ensureUserRecord(rawUserId);
    return this.state.applications[userId] || [];
  }

  createApplication(rawUserId, { jobId, title, company, location, status = 'Saved', notes = '' } = {}) {
    const { userId } = this.ensureUserRecord(rawUserId);
    const matchedJob = LIVE_JOB_BENCHMARKS.find((j) => j.id === jobId) || {};
    const newApp = {
      id: `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId,
      job_id: jobId || `job_${Date.now()}`,
      title: title || matchedJob.title || 'Software Engineer',
      company: company || matchedJob.company || 'Target Company',
      location: location || matchedJob.location || 'Remote',
      status,
      notes,
      applied_at: new Date().toISOString()
    };
    this.state.applications[userId] = [newApp, ...(this.state.applications[userId] || [])];
    this._persistToDisk();
    return newApp;
  }

  updateApplicationStatus(rawUserId, appId, newStatus) {
    const { userId } = this.ensureUserRecord(rawUserId);
    let updatedApp = null;
    this.state.applications[userId] = (this.state.applications[userId] || []).map((app) => {
      if (app.id !== appId) return app;
      updatedApp = { ...app, status: newStatus, updated_at: new Date().toISOString() };
      return updatedApp;
    });
    this._persistToDisk();
    return updatedApp;
  }

  deleteApplication(rawUserId, appId) {
    const { userId } = this.ensureUserRecord(rawUserId);
    this.state.applications[userId] = (this.state.applications[userId] || []).filter(
      (app) => app.id !== appId
    );
    this._persistToDisk();
    return { ok: true, applications: this.state.applications[userId] };
  }

  updateProfile(rawUserId, profileData = {}) {
    const { userId } = this.ensureUserRecord(rawUserId, profileData.email, profileData.name);
    this.state.profiles[userId] = {
      ...this.state.profiles[userId],
      ...profileData,
      userId,
      updatedAt: new Date().toISOString()
    };
    if (profileData.name && this.state.users[userId]) {
      this.state.users[userId].name = profileData.name;
    }
    this._persistToDisk();
    return this.state.profiles[userId];
  }

  updatePreferences(rawUserId, prefsData = {}) {
    const { userId } = this.ensureUserRecord(rawUserId);
    this.state.preferences[userId] = {
      ...this.state.preferences[userId],
      ...prefsData
    };
    this._persistToDisk();
    return this.state.preferences[userId];
  }
}

export const dbStore = new HireLogixDatabaseStore();
