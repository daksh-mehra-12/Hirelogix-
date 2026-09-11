import React, { useState, useEffect, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';

import Sidebar from './components/navigation/Sidebar';
import Header from './components/navigation/Header';
import SpaceBackground from './components/3d/SpaceBackground';
import Toast from './components/ui/Toast';

import OnboardingLoginView from './components/views/OnboardingLoginView';
import DashboardView from './components/views/DashboardView';

// Code-split heavy secondary views for rapid initial page load
const JobSearchView = lazy(() => import('./components/views/JobSearchView'));
const KanbanTrackerView = lazy(() => import('./components/views/KanbanTrackerView'));
const ATSAnalyzerView = lazy(() => import('./components/views/ATSAnalyzerView'));
const ResumeTailorView = lazy(() => import('./components/views/ResumeTailorView'));
const OutreachStudioView = lazy(() => import('./components/views/OutreachStudioView'));
const HolographicScannerView = lazy(() => import('./components/views/HolographicScannerView'));
const SettingsView = lazy(() => import('./components/views/SettingsView'));

function ViewLoadingFallback() {
  return (
    <div className="w-full min-h-[420px] flex items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-coral-accent/30 border-t-coral-accent animate-spin" />
        <span className="text-xs font-mono text-brand-muted">Loading module...</span>
      </div>
    </div>
  );
}

import {
  searchJobs,
  fetchApplications,
  createApplication,
  updateApplicationStatus,
  deleteApplication,
  toggleSaveJob,
  fetchSavedJobs,
  getValidApplyUrl,
  updateUserProfile,
  updateUserPreferences
} from './services/api';

import {
  verifyCurrentSession,
  logoutCandidate
} from './services/auth';

import {
  getStoredTheme,
  getStoredAccent,
  applyTheme,
  applyAccent,
  setupSystemThemeListener,
  ACCENT_PALETTES
} from './services/theme';

import { playClickSound, playSuccessSound, toggleSound, isSoundEnabled } from './services/sound';
import HireLogix3DCanvas from './components/3d/HireLogix3DCanvas';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isVerifyingSession, setIsVerifyingSession] = useState(true);
  const [currentTab, setTab] = useState('dashboard');

  // Unified Top-Level Settings State
  const [theme, setThemeState] = useState(() => getStoredTheme());
  const [accentColor, setAccentColorState] = useState(() => getStoredAccent());
  const [soundEnabled, setSoundEnabledState] = useState(() => isSoundEnabled());
  const [enable3D, setEnable3DState] = useState(() => {
    try {
      const saved = localStorage.getItem('hirelogix_3d_bg');
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const [minMatchScore, setMinMatchScoreState] = useState(() => {
    try {
      const saved = localStorage.getItem('hirelogix_min_match_score');
      return saved ? Number(saved) : 60;
    } catch {
      return 60;
    }
  });
  const [defaultBatchCount, setDefaultBatchCountState] = useState(() => {
    try {
      const saved = localStorage.getItem('hirelogix_batch_count');
      return saved ? Number(saved) : 10;
    } catch {
      return 10;
    }
  });
  const [workModes, setWorkModesState] = useState(() => {
    try {
      const saved = localStorage.getItem('hirelogix_work_modes');
      return saved ? JSON.parse(saved) : { remote: true, hybrid: true, onsite: false };
    } catch {
      return { remote: true, hybrid: true, onsite: false };
    }
  });
  const [aiTone, setAiToneState] = useState(() => {
    try {
      return localStorage.getItem('hirelogix_ai_tone') || 'Executive & Impact-driven';
    } catch {
      return 'Executive & Impact-driven';
    }
  });
  const [analysisDepth, setAnalysisDepthState] = useState(() => {
    try {
      return localStorage.getItem('hirelogix_analysis_depth') || 'Balanced';
    } catch {
      return 'Balanced';
    }
  });

  const [jobs, setJobs] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [profile, setProfile] = useState(() => {
    try {
      const saved = localStorage.getItem('hirelogix_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [selectedJob, setSelectedJob] = useState(null);
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Apply Theme & Accent on Initial Mount & Listen to OS changes
  useEffect(() => {
    applyTheme(theme, accentColor);
    const unlisten = setupSystemThemeListener(() => {
      setThemeState('system');
    });
    return () => unlisten();
  }, []);

  const handleThemeChange = (newTheme) => {
    applyTheme(newTheme, accentColor);
    setThemeState(newTheme);
    localStorage.setItem('hirelogix_theme', newTheme);
    updateUserPreferences({ theme: newTheme }).catch(() => {});
  };

  const handleAccentChange = (newAccent) => {
    applyAccent(newAccent, theme === 'light' ? 'light' : 'dark');
    setAccentColorState(newAccent);
    localStorage.setItem('hirelogix_accent_color', newAccent);
    updateUserPreferences({ accent_color: newAccent }).catch(() => {});
    showToast(`Accent updated to ${ACCENT_PALETTES[newAccent]?.name || newAccent}`, 'info');
  };

  const handleSoundToggle = (explicitVal) => {
    const next = toggleSound(explicitVal);
    setSoundEnabledState(next);
    localStorage.setItem('hirelogix_sound', String(next));
    updateUserPreferences({ sound_enabled: next }).catch(() => {});
    if (next) playClickSound();
    showToast(next ? 'Sound effects enabled' : 'Sound effects muted', 'info');
  };

  const handle3DToggle = (explicitVal) => {
    playClickSound();
    const next = explicitVal !== undefined ? explicitVal : !enable3D;
    setEnable3DState(next);
    try {
      localStorage.setItem('hirelogix_3d_bg', String(next));
    } catch {}
    updateUserPreferences({ particles_3d: next }).catch(() => {});
    showToast(next ? '3D Canvas Background active' : '3D Canvas Background paused', 'info');
  };

  const handleSaveJobPreferences = async ({ minMatchScore: ms, defaultBatchCount: bc, workModes: wm }) => {
    if (ms !== undefined) {
      setMinMatchScoreState(ms);
      localStorage.setItem('hirelogix_min_match_score', String(ms));
    }
    if (bc !== undefined) {
      setDefaultBatchCountState(bc);
      localStorage.setItem('hirelogix_batch_count', String(bc));
    }
    if (wm !== undefined) {
      setWorkModesState(wm);
      localStorage.setItem('hirelogix_work_modes', JSON.stringify(wm));
    }
    try {
      await updateUserPreferences({
        min_match_score: ms ?? minMatchScore,
        default_batch_count: bc ?? defaultBatchCount,
        work_modes: JSON.stringify(wm ?? workModes)
      });
      playSuccessSound();
      showToast('Job Preferences persisted successfully!', 'success');
    } catch {
      showToast('Job Preferences saved locally.', 'info');
    }
  };

  const handleSaveAiSettings = async ({ aiTone: at, analysisDepth: ad }) => {
    if (at !== undefined) {
      setAiToneState(at);
      localStorage.setItem('hirelogix_ai_tone', at);
    }
    if (ad !== undefined) {
      setAnalysisDepthState(ad);
      localStorage.setItem('hirelogix_analysis_depth', ad);
    }
    try {
      await updateUserPreferences({
        ai_tone: at ?? aiTone,
        analysis_depth: ad ?? analysisDepth
      });
      playSuccessSound();
      showToast('AI Intelligence settings persisted!', 'success');
    } catch {
      showToast('AI Settings saved locally.', 'info');
    }
  };

  const handleUpdateProfile = async (updatedData) => {
    try {
      const res = await updateUserProfile(updatedData);
      const newProfile = res.data || updatedData;
      setProfile(newProfile);
      localStorage.setItem('hirelogix_profile', JSON.stringify(newProfile));
      playSuccessSound();
      return newProfile;
    } catch (e) {
      console.error('Profile update failed:', e);
      throw e;
    }
  };

  const handleResetSettings = async () => {
    playClickSound();
    const defaultTheme = 'dark';
    const defaultAccent = 'coral';
    const defaultSound = true;
    const default3D = true;
    const defaultScore = 60;
    const defaultBatch = 10;
    const defaultModes = { remote: true, hybrid: true, onsite: false };
    const defaultTone = 'Executive & Impact-driven';
    const defaultDepth = 'Balanced';

    applyTheme(defaultTheme, defaultAccent);
    setThemeState(defaultTheme);
    setAccentColorState(defaultAccent);
    setSoundEnabledState(defaultSound);
    toggleSound(defaultSound);
    setEnable3DState(default3D);
    setMinMatchScoreState(defaultScore);
    setDefaultBatchCountState(defaultBatch);
    setWorkModesState(defaultModes);
    setAiToneState(defaultTone);
    setAnalysisDepthState(defaultDepth);

    try {
      localStorage.setItem('hirelogix_theme', defaultTheme);
      localStorage.setItem('hirelogix_accent_color', defaultAccent);
      localStorage.setItem('hirelogix_sound', 'true');
      localStorage.setItem('hirelogix_3d_bg', 'true');
      localStorage.setItem('hirelogix_min_match_score', '60');
      localStorage.setItem('hirelogix_batch_count', '10');
      localStorage.setItem('hirelogix_work_modes', JSON.stringify(defaultModes));
      localStorage.setItem('hirelogix_ai_tone', defaultTone);
      localStorage.setItem('hirelogix_analysis_depth', defaultDepth);
    } catch {}

    try {
      await updateUserPreferences({
        theme: defaultTheme,
        accent_color: defaultAccent,
        sound_enabled: defaultSound,
        particles_3d: default3D,
        min_match_score: defaultScore,
        default_batch_count: defaultBatch,
        work_modes: JSON.stringify(defaultModes),
        ai_tone: defaultTone,
        analysis_depth: defaultDepth
      });
      playSuccessSound();
      showToast('Settings restored to factory defaults.', 'success');
    } catch {
      showToast('Settings reset locally.', 'info');
    }
  };

  // Toast Notification System with Auto-Dismiss & Max Queue Limit
  const showToast = (message, type = 'info') => {
    const id = Date.now() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Initial Authentication Verification
  useEffect(() => {
    async function checkAuth() {
      try {
        const sessionData = await verifyCurrentSession();
        if (sessionData && sessionData.user) {
          setIsAuthenticated(true);

          // Restore and apply persisted preferences from DB
          if (sessionData.preferences) {
            const prefs = sessionData.preferences;
            const restoredTheme = prefs.theme || theme;
            const restoredAccent = prefs.accent_color || accentColor;

            applyTheme(restoredTheme, restoredAccent);
            setThemeState(restoredTheme);
            setAccentColorState(restoredAccent);

            if (prefs.sound_enabled !== undefined && prefs.sound_enabled !== null) {
              setSoundEnabledState(prefs.sound_enabled);
              toggleSound(prefs.sound_enabled);
              localStorage.setItem('hirelogix_sound', String(prefs.sound_enabled));
            }
            if (prefs.particles_3d !== undefined && prefs.particles_3d !== null) {
              setEnable3DState(prefs.particles_3d);
              localStorage.setItem('hirelogix_3d_bg', String(prefs.particles_3d));
            }
            if (prefs.min_match_score !== undefined && prefs.min_match_score !== null) {
              setMinMatchScoreState(prefs.min_match_score);
              localStorage.setItem('hirelogix_min_match_score', String(prefs.min_match_score));
            }
            if (prefs.default_batch_count !== undefined && prefs.default_batch_count !== null) {
              setDefaultBatchCountState(prefs.default_batch_count);
              localStorage.setItem('hirelogix_batch_count', String(prefs.default_batch_count));
            }
            if (prefs.work_modes !== undefined && prefs.work_modes !== null) {
              const wmParsed = typeof prefs.work_modes === 'string' ? JSON.parse(prefs.work_modes) : prefs.work_modes;
              setWorkModesState(wmParsed);
              localStorage.setItem('hirelogix_work_modes', JSON.stringify(wmParsed));
            }
            if (prefs.ai_tone) {
              setAiToneState(prefs.ai_tone);
              localStorage.setItem('hirelogix_ai_tone', prefs.ai_tone);
            }
            if (prefs.analysis_depth) {
              setAnalysisDepthState(prefs.analysis_depth);
              localStorage.setItem('hirelogix_analysis_depth', prefs.analysis_depth);
            }
          }

          // Authoritative profile restored directly from backend
          const prof = sessionData.profile;
          const userObj = sessionData.user;
          if (prof) {
            const parsedRoles = Array.isArray(prof.target_roles)
              ? prof.target_roles
              : (typeof prof.target_roles === 'string' ? JSON.parse(prof.target_roles || '[]') : (prof.target_role ? [prof.target_role] : []));
            const parsedSkills = Array.isArray(prof.skills)
              ? prof.skills
              : (typeof prof.skills === 'string' ? JSON.parse(prof.skills || '[]') : []);
            const parsedEdu = Array.isArray(prof.education)
              ? prof.education
              : (typeof prof.education === 'string' ? JSON.parse(prof.education || '[]') : []);

            const restoredProfile = {
              id: prof.id,
              name: prof.name || userObj.name || '',
              email: prof.email || userObj.email || '',
              phone: prof.phone || '',
              location: prof.location || '',
              target_salary: prof.target_salary || '',
              total_experience_years: prof.total_experience_years ?? 0,
              target_roles: parsedRoles,
              target_role: prof.target_role || parsedRoles[0] || '',
              skills: parsedSkills,
              education: parsedEdu,
              summary: prof.summary || ''
            };
            setProfile(restoredProfile);
            localStorage.setItem('hirelogix_profile', JSON.stringify(restoredProfile));
          } else {
            const emptyProfile = {
              name: userObj.name || '',
              email: userObj.email || '',
              phone: '',
              location: '',
              target_salary: '',
              total_experience_years: 0,
              target_roles: [],
              target_role: '',
              skills: [],
              education: [],
              summary: ''
            };
            setProfile(emptyProfile);
            localStorage.setItem('hirelogix_profile', JSON.stringify(emptyProfile));
          }
        }
      } catch (err) {
        console.warn('Session verification failed:', err);
      } finally {
        setIsVerifyingSession(false);
      }
    }
    checkAuth();
  }, []);

  // Listen for 401 Session Expiration from API Interceptor
  useEffect(() => {
    const handleAuthExpired = () => {
      setIsAuthenticated(false);
      setProfile(null);
      showToast('Your session has expired. Please sign in again.', 'warning');
    };
    window.addEventListener('hirelogix:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('hirelogix:auth-expired', handleAuthExpired);
  }, []);

  // Sync Initial Applications, Saved Jobs & Initial Job Stream
  useEffect(() => {
    if (!isAuthenticated) return;

    async function loadUserData() {
      try {
        const [apps, saved] = await Promise.all([
          fetchApplications().catch(() => []),
          fetchSavedJobs().catch(() => [])
        ]);
        setApplications(apps || []);
        setSavedJobs(saved || []);
      } catch (e) {
        console.warn('Could not load user pipeline data:', e);
      }
    }

    loadUserData();
  }, [isAuthenticated]);

  const handleAuthSuccess = (userData) => {
    setIsAuthenticated(true);
    if (!userData) return;
    const user = userData.user || userData;
    const resumeProf = userData.profile || userData.resume_profile || user;

    const parsedTargetRoles = () => {
      const raw = resumeProf.target_roles || user.target_roles || [];
      if (typeof raw === 'string') {
        try { return JSON.parse(raw); } catch { return raw ? [raw] : []; }
      }
      return Array.isArray(raw) ? raw : (raw ? [String(raw)] : []);
    };

    const parsedSkills = () => {
      const raw = resumeProf.skills || user.skills || [];
      if (typeof raw === 'string') {
        try { return JSON.parse(raw); } catch { return raw.split(',').map(s => s.trim()).filter(Boolean); }
      }
      return Array.isArray(raw) ? raw : (raw ? [String(raw)] : []);
    };

    const parsedEdu = () => {
      const raw = resumeProf.education || user.education || [];
      if (typeof raw === 'string') {
        try { return JSON.parse(raw); } catch { return raw ? [raw] : []; }
      }
      return Array.isArray(raw) ? raw : (raw ? [String(raw)] : []);
    };

    const targetRoles = parsedTargetRoles();
    const newProfile = {
      id: resumeProf.id || user.id,
      name: resumeProf.name || user.name || '',
      email: resumeProf.email || user.email || '',
      phone: resumeProf.phone || user.phone || '',
      location: resumeProf.location || user.location || '',
      target_salary: resumeProf.target_salary || user.target_salary || '',
      total_experience_years: resumeProf.total_experience_years ?? user.total_experience_years ?? 0,
      target_roles: targetRoles,
      target_role: resumeProf.target_role || targetRoles[0] || '',
      skills: parsedSkills(),
      education: parsedEdu(),
      summary: resumeProf.summary || user.summary || ''
    };

    setProfile(newProfile);
    localStorage.setItem('hirelogix_profile', JSON.stringify(newProfile));
    showToast(`Welcome back, ${newProfile.name || 'Candidate'}!`, 'success');
  };

  const handleLogout = () => {
    logoutCandidate();
    setIsAuthenticated(false);
    setProfile(null);
    setJobs([]);
    setSavedJobs([]);
    setApplications([]);
    try {
      localStorage.removeItem('hirelogix_profile');
      localStorage.removeItem('hirelogix_user_data');
    } catch {}
    showToast('Signed out of session.', 'info');
  };

  const handleSearch = async (role, location, count) => {
    setIsLoadingSearch(true);
    showToast(`Aggregating live postings for ${role} in ${location}...`, 'info');
    try {
      const results = await searchJobs(role, location, count, false);
      setJobs(results);
      if (results.length > 0) {
        setSelectedJob(results[0]);
        showToast(`Aggregated ${results.length} verified opportunities!`, 'success');
      } else {
        showToast('No active postings found for this criteria.', 'warning');
      }
    } catch (err) {
      showToast(err.message || 'Error during job aggregation. Check your network connection.', 'error');
    } finally {
      setIsLoadingSearch(false);
    }
  };

  // Toggle Save / Bookmark
  const handleToggleSave = async (job) => {
    try {
      const res = await toggleSaveJob(job.id);
      const isSaved = res.saved;

      // Update in jobs list
      setJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, saved: isSaved } : j))
      );

      // Update in savedJobs list
      if (isSaved) {
        setSavedJobs((prev) => {
          if (prev.some((j) => j.id === job.id)) return prev;
          return [...prev, { ...job, saved: true }];
        });
        showToast(`Saved "${job.company}" to Pipeline!`, 'success');
      } else {
        setSavedJobs((prev) => prev.filter((j) => j.id !== job.id));
        showToast(`Removed "${job.company}" from saved list.`, 'info');
      }
    } catch {
      showToast('Could not update saved status.', 'error');
    }
  };

  // Direct Apply Action: Open URL + Log Application in Pipeline
  const handleApplyJob = async (job) => {
    playClickSound();
    const url = getValidApplyUrl(job);
    window.open(url, '_blank', 'noopener,noreferrer');

    try {
      const appRecord = await createApplication(job.id, 'Applied');
      
      // Update applications state immediately
      setApplications((prev) => {
        const existingIdx = prev.findIndex((a) => a.job_id === job.id);
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = { ...appRecord, job };
          return updated;
        }
        return [{ ...appRecord, job }, ...prev];
      });

      // Mark applied in jobs
      setJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, applied: true, status: 'Applied' } : j))
      );

      playSuccessSound();
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 }
      });
      showToast(`Application logged! "${job.company}" moved to Pipeline!`, 'success');
    } catch (err) {
      console.warn('Could not auto-log application record:', err);
    }
  };

  const handleAnalyzeJob = (job) => {
    setSelectedJob(job);
    setTab('holographic');
    showToast(`Analyzing "${job.title}" in Holographic Intelligence Scanner!`, 'info');
  };

  const handleDraftEmail = (job) => {
    setSelectedJob(job);
    setTab('resume-tailor');
    showToast(`Loaded "${job.title}" for Resume Tailoring!`, 'info');
  };

  // Update Status in Pipeline (Move between Saved, Applied, Interview, Offer)
  const handleUpdateApplicationStatus = async (appId, newStatus, jobId) => {
    try {
      let updated;
      if (!appId || appId.startsWith('saved_')) {
        updated = await createApplication(jobId, newStatus);
      } else {
        updated = await updateApplicationStatus(appId, newStatus);
      }

      setApplications((prev) => {
        const existingIdx = prev.findIndex((a) => a.job_id === jobId || a.id === appId);
        if (existingIdx >= 0) {
          const arr = [...prev];
          arr[existingIdx] = { ...arr[existingIdx], ...updated, status: newStatus };
          return arr;
        }
        const jobObj = jobs.find((j) => j.id === jobId) || savedJobs.find((j) => j.id === jobId);
        return [{ ...updated, status: newStatus, job: jobObj }, ...prev];
      });

      showToast(`Moved to "${newStatus}" stage!`, 'success');
    } catch {
      showToast('Failed to update stage on server.', 'error');
    }
  };

  // Delete from Pipeline
  const handleDeleteApplication = async (appId, jobId, isSavedOnly) => {
    try {
      if (isSavedOnly || !appId || appId.startsWith('saved_')) {
        await toggleSaveJob(jobId);
        setSavedJobs((prev) => prev.filter((j) => j.id !== jobId));
        setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, saved: false } : j)));
      } else {
        await deleteApplication(appId);
        setApplications((prev) => prev.filter((a) => a.id !== appId && a.job_id !== jobId));
      }
      showToast('Removed from Pipeline.', 'info');
    } catch {
      showToast('Failed to remove from pipeline.', 'error');
    }
  };

  const handleExportCSV = () => {
    if (jobs.length === 0) {
      showToast('No jobs to export.', 'warning');
      return;
    }
    const headers = ['ID', 'Title', 'Company', 'Location', 'Site', 'Salary', 'URL', 'Match Score'];
    const rows = jobs.map((j) => [
      `"${j.id}"`,
      `"${j.title?.replace(/"/g, '""')}"`,
      `"${j.company?.replace(/"/g, '""')}"`,
      `"${j.location?.replace(/"/g, '""')}"`,
      `"${j.site}"`,
      `"${j.salary || ''}"`,
      `"${j.job_url || ''}"`,
      `"${j.match_score || 0}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `hirelogix_export_${new Date().toISOString().slice(0, 10)}.csv`);

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Job dataset exported as CSV.', 'success');
  };

  if (isVerifyingSession) {
    return (
      <div className="h-screen w-screen bg-charcoal-950 flex flex-col items-center justify-center text-coral-accent gap-4">
        <SpaceBackground />
        <div className="w-12 h-12 rounded-2xl bg-charcoal-850 border border-coral-accent/30 flex items-center justify-center animate-spin">
          <div className="w-4 h-4 rounded-full bg-coral-accent" />
        </div>
        <p className="font-mono text-xs text-brand-secondary font-bold uppercase tracking-widest">
          Verifying Identity Node...
        </p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-charcoal-950 text-brand-primary font-sans antialiased overflow-x-hidden">
      {/* 3D WebGL Floating Background Matrix */}
      <SpaceBackground />

      {/* Floating Toast Notification Stack */}
      <Toast toasts={toasts} onRemove={removeToast} />

      <AnimatePresence mode="wait">
        {!isAuthenticated ? (
          <motion.div
            key="onboarding-auth"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10"
          >
            <OnboardingLoginView
              onAuthSuccess={handleAuthSuccess}
              showToast={showToast}
            />
          </motion.div>
        ) : (
          <motion.div
            key="authenticated-workspace"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex min-h-screen relative z-10"
          >
            {/* Background 3D Particle Telemetry Canvas when enabled */}
            {enable3D && (
              <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-30">
                <HireLogix3DCanvas
                  targetRole={profile?.target_role || 'Python Developer'}
                  skills={profile?.skills || []}
                  className="w-full h-full"
                />
              </div>
            )}

            {/* Sidebar Navigation */}
            <Sidebar
              currentTab={currentTab}
              setTab={setTab}
              profile={profile}
              onSwitchProfile={handleLogout}
            />

            {/* Main Application Content Area */}
            <div className="flex-1 flex flex-col min-w-0 relative z-10">
              <Header
                jobsCount={jobs.length}
                savedCount={savedJobs.length || jobs.filter((j) => j.saved).length}
                appliedCount={applications.length}
                onExportCSV={handleExportCSV}
                theme={theme}
                onThemeToggle={handleThemeChange}
                soundOn={soundEnabled}
                onSoundToggle={handleSoundToggle}
                enable3D={enable3D}
                on3DToggle={handle3DToggle}
                onOpenSettings={() => setTab('settings')}
              />

              <main className="flex-1 p-4 sm:p-6 lg:p-8 xl:p-10 w-full max-w-7xl 2xl:max-w-[1400px] mx-auto min-w-0">
                <Suspense fallback={<ViewLoadingFallback />}>
                  <AnimatePresence mode="wait">
                    {currentTab === 'dashboard' && (
                      <motion.div
                        key="tab-dashboard"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <DashboardView
                          jobs={jobs}
                          profile={profile}
                          onNavigate={setTab}
                          onAnalyzeJob={handleAnalyzeJob}
                          onDraftEmail={handleDraftEmail}
                          onToggleSave={handleToggleSave}
                          onApplyJob={handleApplyJob}
                          showToast={showToast}
                        />
                      </motion.div>
                    )}

                    {currentTab === 'holographic' && (
                      <motion.div
                        key="tab-holographic"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <HolographicScannerView
                          profile={profile}
                          setProfile={setProfile}
                          selectedJob={selectedJob}
                          showToast={showToast}
                        />
                      </motion.div>
                    )}

                    {currentTab === 'search' && (
                      <motion.div
                        key="tab-search"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <JobSearchView
                          jobs={jobs}
                          onSearch={handleSearch}
                          isLoading={isLoadingSearch}
                          onAnalyzeJob={handleAnalyzeJob}
                          onDraftEmail={handleDraftEmail}
                          onToggleSave={handleToggleSave}
                          onApplyJob={handleApplyJob}
                          profile={profile}
                          minMatchScore={minMatchScore}
                          defaultBatchCount={defaultBatchCount}
                          workModes={workModes}
                          showToast={showToast}
                        />
                      </motion.div>
                    )}


                    {currentTab === 'ats-analyzer' && (
                      <motion.div
                        key="tab-ats"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <ATSAnalyzerView
                          profile={profile}
                          setProfile={setProfile}
                          showToast={showToast}
                        />
                      </motion.div>
                    )}

                    {currentTab === 'resume-tailor' && (
                      <motion.div
                        key="tab-tailor"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <ResumeTailorView
                          profile={profile}
                          setProfile={setProfile}
                          jobs={jobs}
                          selectedJob={selectedJob}
                          aiTone={aiTone}
                          analysisDepth={analysisDepth}
                          showToast={showToast}
                        />
                      </motion.div>
                    )}

                    {currentTab === 'outreach' && (
                      <motion.div
                        key="tab-outreach"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <OutreachStudioView
                          profile={profile}
                          selectedJob={selectedJob}
                          savedJobs={savedJobs}
                          showToast={showToast}
                        />
                      </motion.div>
                    )}

                    {currentTab === 'tracker' && (
                      <motion.div
                        key="tab-tracker"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <KanbanTrackerView
                          jobs={jobs}
                          savedJobs={savedJobs}
                          applications={applications}
                          onUpdateStatus={handleUpdateApplicationStatus}
                          onDeleteApplication={handleDeleteApplication}
                          onToggleSave={handleToggleSave}
                          onAnalyzeJob={handleAnalyzeJob}
                          onNavigate={setTab}
                          profile={profile}
                          showToast={showToast}
                        />

                      </motion.div>
                    )}

                    {currentTab === 'settings' && (
                      <motion.div
                        key="tab-settings"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <SettingsView
                          theme={theme}
                          onThemeChange={handleThemeChange}
                          accentColor={accentColor}
                          onAccentChange={handleAccentChange}
                          soundActive={soundEnabled}
                          onSoundToggle={handleSoundToggle}
                          enable3D={enable3D}
                          on3DToggle={handle3DToggle}
                          minMatchScore={minMatchScore}
                          defaultBatchCount={defaultBatchCount}
                          workModes={workModes}
                          onSaveJobPreferences={handleSaveJobPreferences}
                          aiTone={aiTone}
                          analysisDepth={analysisDepth}
                          onSaveAiSettings={handleSaveAiSettings}
                          profile={profile}
                          onUpdateProfile={handleUpdateProfile}
                          onResetSettings={handleResetSettings}
                          onExportCSV={handleExportCSV}
                          onSwitchProfile={handleLogout}
                          showToast={showToast}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Suspense>
              </main>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
