import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';

import Sidebar from './components/navigation/Sidebar';
import Header from './components/navigation/Header';
import SpaceBackground from './components/3d/SpaceBackground';
import Toast from './components/ui/Toast';
import { LayoutDashboard, Cpu, Search, FileCheck2, KanbanSquare } from 'lucide-react';

import OnboardingLoginView from './components/views/OnboardingLoginView';
import DashboardView from './components/views/DashboardView';
import JobSearchView from './components/views/JobSearchView';
import KanbanTrackerView from './components/views/KanbanTrackerView';
import ATSAnalyzerView from './components/views/ATSAnalyzerView';
import ResumeTailorView from './components/views/ResumeTailorView';
import OutreachStudioView from './components/views/OutreachStudioView';
import HolographicScannerView from './components/views/HolographicScannerView';
import SettingsView from './components/views/SettingsView';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { getStoredResumes } from './services/resumeAnalysis';
import { useFirebase } from './context/FirebaseContext';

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
  syncGoogleSessionWithBackend,
  logoutCandidate
} from './services/auth';
import { buildJobSearchHistoryEntry } from './utils/skillDemandTrends';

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
  const {
    firebaseUser,
    authReady,
    signInWithGoogle,
    signOutGoogle,
    syncApplication,
    removeApplication
  } = useFirebase();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isVerifyingSession, setIsVerifyingSession] = useState(true);
  const [currentTab, setTab] = useState('dashboard');
  const isLoggingOutRef = useRef(false);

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
      return saved ? Math.max(20, Number(saved)) : 20;
    } catch {
      return 20;
    }
  });
  const [workModes, setWorkModesState] = useState(() => {
    try {
      const saved = localStorage.getItem('hirelogix_work_modes');
      return saved ? JSON.parse(saved) : { remote: true, hybrid: true, onsite: true };
    } catch {
      return { remote: true, hybrid: true, onsite: true };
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
  const [jobSearchHistory, setJobSearchHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('hirelogix_job_search_history');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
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
    const defaultScore = 0;
    const defaultBatch = 20;
    const defaultModes = { remote: true, hybrid: true, onsite: true };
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
      localStorage.setItem('hirelogix_min_match_score', '0');
      localStorage.setItem('hirelogix_batch_count', '20');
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

  // Initial Authentication Verification (Wait for Firebase auth readiness; never auto-login unauthenticated guests)
  useEffect(() => {
    if (!authReady || isLoggingOutRef.current) return;
    let cancelled = false;

    async function checkAuth() {
      if (isLoggingOutRef.current) return;
      try {
        let sessionData = await verifyCurrentSession();
        if (cancelled || isLoggingOutRef.current) return;

        // If the user is actively signed in via Firebase Google Auth, establish their backend session
        if (!sessionData && firebaseUser && firebaseUser.email) {
          try {
            sessionData = await syncGoogleSessionWithBackend(firebaseUser);
          } catch {
            sessionData = null;
          }
        }

        if (!cancelled && sessionData && sessionData.user) {
          setIsAuthenticated(true);
          if (Array.isArray(sessionData.searchHistory)) {
            setJobSearchHistory(sessionData.searchHistory);
          }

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
              email: userObj.email || prof.email || '',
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
        } else if (!cancelled) {
          setIsAuthenticated(false);
          setProfile(null);
        }
      } catch (err) {
        console.warn('Session verification failed:', err);
        if (!cancelled) {
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) {
          setIsVerifyingSession(false);
        }
      }
    }
    checkAuth();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser?.uid]);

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
      email: user.email || resumeProf.email || '',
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

  const handleLogout = async () => {
    isLoggingOutRef.current = true;
    setIsAuthenticated(false);
    setProfile(null);
    setJobs([]);
    setJobSearchHistory([]);
    setSavedJobs([]);
    setApplications([]);
    try {
      localStorage.removeItem('hirelogix_profile');
      localStorage.removeItem('hirelogix_user_data');
      localStorage.removeItem('hirelogix_job_search_history');
    } catch {}

    await Promise.allSettled([
      logoutCandidate(),
      signOutGoogle().catch(() => {})
    ]);

    showToast('Signed out of session.', 'info');
    setTimeout(() => {
      isLoggingOutRef.current = false;
    }, 300);
  };

  const handleConnectGoogleSync = async () => {
    try {
      const user = await signInWithGoogle();
      setProfile((prev) => {
        const updated = {
          ...(prev || {}),
          name: user.displayName || prev?.name || 'Candidate',
          email: user.email || prev?.email || ''
        };
        try {
          localStorage.setItem('hirelogix_profile', JSON.stringify(updated));
        } catch {}
        return updated;
      });
      showToast(`Google Cloud Sync active for ${user.displayName || user.email}!`, 'success');
    } catch (err) {
      showToast(err?.message || 'Google Sign-In was cancelled.', 'info');
    }
  };

  const handleSearch = async (role, location, count, page = 0) => {
    setIsLoadingSearch(true);
    const isLoadMore = Number(page) > 0;
    showToast(
      isLoadMore
        ? `Loading more live postings for ${role} in ${location}...`
        : `Aggregating live postings for ${role} in ${location}...`,
      'info'
    );
    try {
      const results = await searchJobs(role, location, count, page);
      if (isLoadMore) {
        let addedCount = 0;
        setJobs((prev) => {
          const existingIds = new Set(prev.map((j) => j.id));
          const existingKeys = new Set(
            prev.map((j) => `${String(j.title || '').toLowerCase()}::${String(j.company || '').toLowerCase()}`)
          );
          const fresh = results.filter((j) => {
            const key = `${String(j.title || '').toLowerCase()}::${String(j.company || '').toLowerCase()}`;
            return !existingIds.has(j.id) && !existingKeys.has(key);
          });
          addedCount = fresh.length;
          return [...prev, ...fresh];
        });
        showToast(
          addedCount > 0
            ? `Loaded ${addedCount} additional live opportunities!`
            : 'All currently available live postings for this query are loaded.',
          addedCount > 0 ? 'success' : 'info'
        );
      } else {
        setJobs(results);
        if (results.length > 0) {
          setSelectedJob(results[0]);
          const activeSkills =
            getStoredResumes()[0]?.skills?.all || profile?.skills || [];
          const historyEntry = buildJobSearchHistoryEntry(
            role,
            location,
            results,
            activeSkills
          );
          setJobSearchHistory((prev) => {
            const next = [...prev, historyEntry].slice(-25);
            try {
              localStorage.setItem('hirelogix_job_search_history', JSON.stringify(next));
            } catch {}
            return next;
          });
          showToast(`Aggregated ${results.length} high-relevance opportunities!`, 'success');
        } else {
          showToast('No active postings found for this criteria.', 'warning');
        }
      }
      return results;
    } catch (err) {
      showToast(err.message || 'Error during job aggregation. Check your network connection.', 'error');
      return [];
    } finally {
      setIsLoadingSearch(false);
    }
  };

  // Toggle Save / Bookmark (persisting full live job metadata)
  const handleToggleSave = async (job) => {
    try {
      const res = await toggleSaveJob(job.id, job);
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
        if (firebaseUser) {
          syncApplication({
            id: `saved_${job.id}`,
            jobId: job.id,
            title: job.title,
            company: job.company,
            location: job.location || '',
            jobUrl: job.job_url || job.apply_url || '',
            status: 'Saved',
            matchScore: job.match_score || 0
          }).catch(() => {});
        }
        showToast(`Saved "${job.company}" to Pipeline!`, 'success');
      } else {
        setSavedJobs((prev) => prev.filter((j) => j.id !== job.id));
        if (firebaseUser) {
          removeApplication(`saved_${job.id}`).catch(() => {});
        }
        showToast(`Removed "${job.company}" from saved list.`, 'info');
      }
    } catch {
      showToast('Could not update saved status.', 'error');
    }
  };

  // Direct Apply Action: Open URL + Log Application in Pipeline with full job metadata
  const handleApplyJob = async (job) => {
    playClickSound();
    const url = getValidApplyUrl(job);
    window.open(url, '_blank', 'noopener,noreferrer');

    try {
      const appRecord = await createApplication(job.id, 'Applied', '', job);
      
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

      if (firebaseUser) {
        syncApplication({
          id: appRecord?.id || `app_${job.id}`,
          jobId: job.id,
          title: job.title,
          company: job.company,
          location: job.location || '',
          jobUrl: url,
          status: 'Applied',
          matchScore: job.match_score || 0
        }).catch(() => {});
      }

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

      {!isAuthenticated ? (
        <div key="onboarding-auth" className="relative z-10">
          <OnboardingLoginView
            onAuthSuccess={handleAuthSuccess}
            showToast={showToast}
          />
        </div>
      ) : (
        <div
          key="authenticated-workspace"
          className="flex min-h-screen relative z-10"
        >
            {/* Background 3D Particle Telemetry Canvas when enabled */}
            {enable3D && (
              <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-30">
                <HireLogix3DCanvas
                  targetRole={profile?.target_role || 'Career Workspace'}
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
              firebaseUser={firebaseUser}
              onConnectGoogle={handleConnectGoogleSync}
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

              <main className="flex-1 p-4 sm:p-6 lg:p-8 xl:p-10 w-full max-w-7xl 2xl:max-w-[1400px] mx-auto min-w-0 pb-20 md:pb-8">
                <ErrorBoundary
                  title="View Navigation Recovery"
                  description="We encountered an issue displaying this view. Click below to reload the view safely."
                >
                  {currentTab === 'dashboard' && (
                    <DashboardView
                      jobs={jobs}
                      jobSearchHistory={jobSearchHistory}
                      profile={profile}
                      setProfile={setProfile}
                      onNavigate={setTab}
                      onAnalyzeJob={handleAnalyzeJob}
                      onDraftEmail={handleDraftEmail}
                      onToggleSave={handleToggleSave}
                      onApplyJob={handleApplyJob}
                      showToast={showToast}
                    />
                  )}

                  {currentTab === 'holographic' && (
                    <HolographicScannerView
                      profile={profile}
                      setProfile={setProfile}
                      selectedJob={selectedJob}
                      showToast={showToast}
                    />
                  )}

                  {currentTab === 'search' && (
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
                  )}

                  {currentTab === 'ats-analyzer' && (
                    <ATSAnalyzerView
                      profile={profile}
                      setProfile={setProfile}
                      showToast={showToast}
                    />
                  )}

                  {currentTab === 'resume-tailor' && (
                    <ResumeTailorView
                      profile={profile}
                      setProfile={setProfile}
                      jobs={jobs}
                      selectedJob={selectedJob}
                      aiTone={aiTone}
                      analysisDepth={analysisDepth}
                      showToast={showToast}
                    />
                  )}

                  {currentTab === 'outreach' && (
                    <OutreachStudioView
                      profile={profile}
                      selectedJob={selectedJob}
                      savedJobs={savedJobs}
                      showToast={showToast}
                    />
                  )}

                  {currentTab === 'tracker' && (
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
                  )}

                  {currentTab === 'settings' && (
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
                  )}
                </ErrorBoundary>
              </main>

              {/* Mobile Bottom Navigation Bar */}
              <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-charcoal-900/95 backdrop-blur-xl border-t border-brand-border px-2 py-2 flex items-center justify-around shadow-2xl">
                {[
                  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                  { id: 'holographic', label: 'Scanner', icon: Cpu },
                  { id: 'search', label: 'Jobs', icon: Search },
                  { id: 'ats-analyzer', label: 'ATS', icon: FileCheck2 },
                  { id: 'tracker', label: 'Pipeline', icon: KanbanSquare }
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        playClickSound();
                        setTab(item.id);
                      }}
                      className={`flex flex-col items-center gap-0.5 text-[10px] font-mono transition-colors p-1 rounded-xl cursor-pointer ${
                        isActive ? 'text-coral-accent font-bold' : 'text-brand-muted hover:text-brand-primary'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
      )}
    </div>
  );
}
