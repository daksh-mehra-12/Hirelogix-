import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Search,
  ArrowRight,
  Briefcase,
  DollarSign,
  MapPin,
  Bookmark,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  FileText,
  BarChart3,
  TrendingUp,
  Trash2,
  Eye,
  Award,
  ShieldCheck,
  RefreshCw,
  Download,
  History,
  Columns,
  Tag,
  Plus,
  Filter,
  X,
  Layers,
  Sliders,
  Database
} from 'lucide-react';
import TiltCard from '../ui/TiltCard';
import CircularScore from '../ui/CircularScore';
import CompanyLogo from '../ui/CompanyLogo';
import JobDetailsModal from '../ui/JobDetailsModal';
import ResumeUploadAnalysisCard from '../ui/ResumeUploadAnalysisCard';
import ScoreTrendChart from '../ui/ScoreTrendChart';
import SkillIndustryHeatmapD3 from '../ui/SkillIndustryHeatmapD3';
import SkillPrevalenceBubbleChartD3 from '../ui/SkillPrevalenceBubbleChartD3';
import ResumeSplitComparisonView from '../ui/ResumeSplitComparisonView';
import PdfExportModal from '../ui/PdfExportModal';
import MetricExplainerTooltip from '../ui/MetricExplainerTooltip';
import LinkedInMarketSyncCard from '../ui/LinkedInMarketSyncCard';
import AnalysisHistoryDrawer from '../ui/AnalysisHistoryDrawer';
import KeyboardShortcutsHelpTooltip from '../ui/KeyboardShortcutsHelpTooltip';
import CollapsibleDashboardWidget from '../ui/CollapsibleDashboardWidget';
import DashboardOverviewGrid from '../ui/DashboardOverviewGrid';
import SkillTrendsRechartsCard from '../ui/SkillTrendsRechartsCard';
import { getValidApplyUrl, searchJobs } from '../../services/api';
import {
  getStoredResumes,
  getResumeStatistics,
  deleteStoredResume,
  saveResumeRewriteVersion,
  toggleResumeTag,
  fetchDashboardSummaryFromBackend
} from '../../services/resumeAnalysis';
import { resolveResumeKeyboardShortcut } from '../../utils/metricExplainersAndVersions';
import {
  RESUME_TAG_PRESETS,
  normalizeResumeTags,
  getResumeTagMeta,
  filterResumesByTag
} from '../../utils/resumeTagsAndTheme';
import {
  WIDGET_LAYOUT_PRESETS,
  buildWidgetStateForPreset,
  toggleWidgetExpansion,
  activateWorkspaceSectionWidget,
  computeDashboardWidgetSummaries,
  loadSavedWidgetState,
  saveWidgetState
} from '../../utils/dashboardWidgets';
import { playClickSound, playSuccessSound } from '../../services/sound';

export default function DashboardView({
  jobs = [],
  jobSearchHistory = [],
  profile,
  setProfile,
  onNavigate,
  onAnalyzeJob,
  onToggleSave,
  onApplyJob,
  showToast
}) {
  const [inspectingJob, setInspectingJob] = useState(null);

  // Uploaded Resumes Statistics & Persisted Analyzed Resume State
  const [resumeStats, setResumeStats] = useState(() => getResumeStatistics());
  const [analyzedResume, setAnalyzedResume] = useState(() => {
    try {
      const stored = getStoredResumes();
      if (stored.length > 0) return stored[0];
      const cached = localStorage.getItem('hirelogix_active_analyzed_resume');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return getStoredResumes()[0] || null;
    }
  });
  const selectedInspectionResume = analyzedResume;
  const setSelectedInspectionResume = (nextOrUpdater) => {
    setAnalyzedResume((prev) => {
      const resolved =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      try {
        if (resolved) {
          localStorage.setItem('hirelogix_active_analyzed_resume', JSON.stringify(resolved));
        } else {
          localStorage.removeItem('hirelogix_active_analyzed_resume');
        }
      } catch {}
      return resolved;
    });
  };
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [pdfExportTarget, setPdfExportTarget] = useState(null);
  const [lastTriggeredShortcut, setLastTriggeredShortcut] = useState(null);

  // Modular Collapsible Widget State (Default: 'focus' — high-level insights prioritized, advanced metrics collapsed)
  const [widgetState, setWidgetState] = useState(() => loadSavedWidgetState());
  const [activeWorkspaceSection, setActiveWorkspaceSection] = useState('library');

  // Document Library Tagging & Filtering State
  const [selectedTagFilter, setSelectedTagFilter] = useState('All');
  const [librarySearchQuery, setLibrarySearchQuery] = useState('');
  const [addingCustomTagForId, setAddingCustomTagForId] = useState(null);
  const [customTagInputText, setCustomTagInputText] = useState('');
  const [dbMatchedJobs, setDbMatchedJobs] = useState([]);
  const [dbSearchHistory, setDbSearchHistory] = useState([]);
  const [isSyncingDb, setIsSyncingDb] = useState(false);
  const [scanStatus, setScanStatus] = useState({
    isAnalyzing: false,
    progress: 0,
    filename: '',
    mode: 'analysis'
  });
  const [dbSyncMeta, setDbSyncMeta] = useState({
    synced: false,
    userId: 'usr_default_workspace',
    lastSyncedAt: null
  });

  const applyBackendSummaryPayload = (data) => {
    if (!data || typeof data !== 'object') return;
    if (data.statistics) {
      setResumeStats(data.statistics);
    } else if (Array.isArray(data.resumes)) {
      setResumeStats(getResumeStatistics(data.resumes));
    }
    if (Array.isArray(data.searchHistory) && data.searchHistory.length > 0) {
      setDbSearchHistory(data.searchHistory);
    }
    if (Array.isArray(data.matchedJobs) && data.matchedJobs.length > 0) {
      setDbMatchedJobs((prev) => {
        const hasLiveJobs = prev.some((j) => j.source_type && j.source_type.startsWith('live_'));
        return hasLiveJobs ? prev : data.matchedJobs;
      });
    }
    if (data.lastSyncedAt || data.userId) {
      setDbSyncMeta((prev) => ({
        synced: true,
        userId: data.userId || prev.userId,
        lastSyncedAt: data.lastSyncedAt || new Date().toISOString()
      }));
    }
    if (Array.isArray(data.resumes)) {
      if (data.resumes.length === 0) {
        setSelectedInspectionResume(null);
      } else {
        setSelectedInspectionResume((prev) => {
          if (!prev) return data.activeResume || data.resumes[0];
          const updatedMatch = data.resumes.find((r) => r.id === prev.id);
          return updatedMatch || data.activeResume || data.resumes[0];
        });
      }
    }
  };

  const syncDashboardWithBackendDatabase = async (showNotification = false) => {
    setIsSyncingDb(true);
    try {
      const data = await fetchDashboardSummaryFromBackend({
        resumeId: selectedInspectionResume?.id || null
      });
      if (data) {
        applyBackendSummaryPayload(data);
        if (showNotification && showToast) {
          showToast(
            `Synced ${data.statistics?.totalResumes ?? 0} resume record(s) from Backend Database`,
            'info'
          );
        }
      } else {
        setResumeStats(getResumeStatistics());
      }
    } finally {
      setIsSyncingDb(false);
    }
  };

  const refreshResumeStats = () => {
    const stats = getResumeStatistics();
    setResumeStats(stats);
    syncDashboardWithBackendDatabase(false);
  };

  const handleApplyPreset = (presetId) => {
    playClickSound();
    const nextState = buildWidgetStateForPreset(presetId);
    setWidgetState(nextState);
    saveWidgetState(nextState);
    if (showToast) {
      const meta = WIDGET_LAYOUT_PRESETS[presetId];
      if (meta) {
        showToast(`Switched layout to ${meta.label}`, 'info');
      }
    }
  };

  const handleToggleWidget = (widgetId) => {
    setWidgetState((prev) => {
      const next = toggleWidgetExpansion(prev, widgetId);
      saveWidgetState(next);
      return next;
    });
  };

  const handleQuickJumpSection = (sectionKey) => {
    playClickSound();
    setActiveWorkspaceSection(sectionKey);
    const { widgetId, state: nextState } = activateWorkspaceSectionWidget(widgetState, sectionKey);
    setWidgetState(nextState);
    saveWidgetState(nextState);
    setTimeout(() => {
      const el = document.getElementById(`dashboard-widget-section-${widgetId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleToggleTagOnResume = (resumeId, tagLabel, e) => {
    e?.stopPropagation();
    playClickSound();
    const updatedItem = toggleResumeTag(resumeId, tagLabel);
    refreshResumeStats();
    if (updatedItem && selectedInspectionResume?.id === resumeId) {
      setSelectedInspectionResume({ ...updatedItem, _selectedAt: Date.now() });
    }
    if (showToast && updatedItem) {
      const hasTagNow = (updatedItem.tags || []).includes(tagLabel);
      showToast(
        `${hasTagNow ? 'Added' : 'Removed'} "${tagLabel}" tag on ${updatedItem.candidateName}`,
        'info'
      );
    }
  };

  const handleAddCustomTagSubmit = (resumeId, e) => {
    e?.preventDefault();
    e?.stopPropagation();
    const trimmed = customTagInputText.trim();
    if (!trimmed) {
      setAddingCustomTagForId(null);
      return;
    }
    playSuccessSound();
    const updatedItem = toggleResumeTag(resumeId, trimmed);
    refreshResumeStats();
    if (updatedItem && selectedInspectionResume?.id === resumeId) {
      setSelectedInspectionResume({ ...updatedItem, _selectedAt: Date.now() });
    }
    setCustomTagInputText('');
    setAddingCustomTagForId(null);
    if (showToast && updatedItem) {
      showToast(`Tagged ${updatedItem.candidateName} as "${trimmed}"`, 'success');
    }
  };

  const executeWorkflowShortcut = (shortcutId) => {
    setLastTriggeredShortcut(shortcutId);
    const activeTarget =
      selectedInspectionResume || getStoredResumes()[0] || resumeStats.recentList[0];

    if (shortcutId === 'save_version') {
      if (!activeTarget) return;
      try {
        const nextVer = (Number(activeTarget.versionNumber) || 1) + 1;
        const created = saveResumeRewriteVersion(activeTarget, {
          versionLabel: `v${nextVer}.0 — Quick Keyboard Snapshot (Ctrl+S)`,
          rewriteNote:
            'Authentic state snapshot saved via Ctrl+S shortcut from active resume text',
          addedSkills: [],
          starBulletsAdded: 0,
          summaryOptimized: false
        });
        playSuccessSound();
        refreshResumeStats();
        setSelectedInspectionResume({ ...created, _selectedAt: Date.now() });
        setIsHistoryDrawerOpen(true);
        if (showToast) {
          const delta = created.rewriteChanges?.scoreDeltaFromParent || 0;
          showToast(
            `Shortcut Ctrl+S: Saved ${created.versionLabel} (${created.overallScore}% · ${delta >= 0 ? `+${delta}` : delta} pts)`,
            'success'
          );
        }
      } catch {
        if (showToast) showToast('Could not save version via shortcut.', 'error');
      }
      return;
    }

    if (shortcutId === 'open_export_modal') {
      if (!activeTarget) return;
      playClickSound();
      setPdfExportTarget(activeTarget);
      if (showToast) {
        showToast(`Shortcut Ctrl+E: Opened Export Studio for ${activeTarget.candidateName}`, 'info');
      }
      return;
    }

    if (shortcutId === 'toggle_history_drawer') {
      playClickSound();
      setIsHistoryDrawerOpen((prev) => !prev);
      return;
    }

    if (shortcutId === 'jump_split_compare') {
      handleQuickJumpSection('compare');
      return;
    }

    if (shortcutId === 'jump_upload_scanner') {
      playClickSound();
      const el = document.getElementById('resume-upload-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      const matched = resolveResumeKeyboardShortcut(e);
      if (!matched) return;
      e.preventDefault();
      executeWorkflowShortcut(matched.id);
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  });

  useEffect(() => {
    syncDashboardWithBackendDatabase(false);
    const handleDbSynced = (event) => {
      if (event?.detail) {
        applyBackendSummaryPayload(event.detail);
      } else {
        syncDashboardWithBackendDatabase(false);
      }
    };
    window.addEventListener('hirelogix:db-synced', handleDbSynced);
    return () => window.removeEventListener('hirelogix:db-synced', handleDbSynced);
  }, [profile?.email]);

  // Fetch live matched LinkedIn & remote job recommendations for the Dashboard Overview Grid
  useEffect(() => {
    let cancelled = false;
    const activeRole =
      analyzedResume?.targetRole ||
      resumeStats.recentList?.[0]?.targetRole ||
      profile?.target_role ||
      'Software Engineer';

    if (jobs.length > 0 || activeRole === 'Awaiting Resume Upload') return;

    searchJobs(activeRole, profile?.location || 'India', 20, 0)
      .then((liveJobs) => {
        if (!cancelled && Array.isArray(liveJobs) && liveJobs.length > 0) {
          setDbMatchedJobs(liveJobs);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [analyzedResume?.id, resumeStats.totalResumes]);

  const handleDeleteResume = (id, candidateName, e) => {
    e?.stopPropagation();
    playClickSound();
    deleteStoredResume(id);
    if (selectedInspectionResume?.id === id) {
      const remaining = getStoredResumes().filter((r) => r.id !== id);
      setSelectedInspectionResume(remaining[0] || null);
    }
    refreshResumeStats();
    if (showToast) showToast(`Removed "${candidateName}" from database`, 'info');
  };

  const effectiveJobs = jobs.length > 0 ? jobs : dbMatchedJobs;

  const topMatches = [...effectiveJobs]
    .sort((a, b) => (b.match_score || 0) - (a.match_score || 0))
    .slice(0, 6);

  const filteredLibraryResumes = filterResumesByTag(
    resumeStats.recentList,
    selectedTagFilter,
    librarySearchQuery
  );

  const highLevelSummary = computeDashboardWidgetSummaries(
    resumeStats,
    selectedInspectionResume,
    effectiveJobs
  );

  const handleApplyClick = (e, job) => {
    e.stopPropagation();
    playClickSound();
    if (onApplyJob) {
      onApplyJob(job);
    } else {
      const url = getValidApplyUrl(job);
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-7 pb-14 w-full">
      {/* 1. HIGH-LEVEL EXECUTIVE INSIGHTS & WIDGET LAYOUT COMMAND HEADER */}
      <div
        className={`p-6 sm:p-7 rounded-3xl glass-panel border space-y-5 shadow-xl relative overflow-hidden transition-colors duration-300 ${
          scanStatus.isAnalyzing ? 'border-coral-accent/55' : 'border-brand-border'
        }`}
      >
        {scanStatus.isAnalyzing && (
          <div
            data-testid="dashboard-hero-scan-bar"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-charcoal-850 overflow-hidden"
          >
            <div
              className="h-full bg-coral-accent transition-all duration-300 ease-out relative overflow-hidden shadow-[0_0_16px_var(--accent)]"
              style={{ width: `${Math.max(10, scanStatus.progress)}%` }}
            >
              <div className="absolute inset-0 holo-shimmer-sweep bg-gradient-to-r from-transparent via-white/45 to-transparent" />
            </div>
          </div>
        )}
        <div className="flex flex-col gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-coral-accent text-xs font-mono font-bold tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-coral-accent" />
              <span>
                {scanStatus.isAnalyzing
                  ? `HOLOGRAPHIC SCAN IN PROGRESS · ${Math.round(scanStatus.progress)}%`
                  : 'MODULAR CAREER INTELLIGENCE & ATS WORKSPACE'}
              </span>
            </div>
            <h1 className="font-display font-black text-2xl sm:text-3xl text-brand-primary tracking-tight">
              Executive Resume Insights &amp; ATS Command
            </h1>
            <p className="text-brand-secondary text-xs sm:text-sm leading-relaxed">
              High-level readiness insights are prioritized below. Deep-dive heatmaps, version diffs, and live job alignment are one click away.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onNavigate('search');
              }}
              className="px-4 py-2 rounded-xl btn-coral text-xs font-black text-charcoal-950 flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-charcoal-950" />
              <span>Find Matching Jobs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              data-testid="open-history-drawer-btn"
              onClick={() => {
                playClickSound();
                setIsHistoryDrawerOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-primary text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-coral-accent" />
              <span>History ({resumeStats.totalResumes})</span>
            </button>

            <KeyboardShortcutsHelpTooltip
              onTriggerShortcut={executeWorkflowShortcut}
              lastTriggeredShortcut={lastTriggeredShortcut}
              align="right"
            />
          </div>
        </div>

        {/* 4 High-Level KPI Summary Widgets */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2 border-t border-brand-border/60">
          {/* KPI 1: Resumes Uploaded */}
          <div className="p-4 rounded-2xl bg-charcoal-900/90 border border-brand-border space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-brand-muted font-bold tracking-wider">
                Resumes Uploaded
              </span>
              <FileText className="w-4 h-4 text-coral-accent" />
            </div>
            <div className="flex items-baseline gap-2">
              <span
                data-testid="stat-total-resumes-uploaded"
                className="font-display font-black text-2xl sm:text-3xl text-brand-primary tabular-nums"
              >
                {resumeStats.totalResumes}
              </span>
              <span className="text-xs font-mono text-emerald-400 font-bold">
                {resumeStats.totalResumes > 0 ? 'Active' : 'Awaiting Upload'}
              </span>
            </div>
          </div>

          {/* KPI 2: Average ATS Score */}
          <div className="p-4 rounded-2xl bg-charcoal-900/90 border border-brand-border space-y-1">
            <MetricExplainerTooltip
              metricKey="average_ats"
              scoreValue={resumeStats.averageScore}
              position="bottom"
              className="w-full"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-brand-muted font-bold tracking-wider">
                    Average ATS Score
                  </span>
                  <Award className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-display font-black text-2xl sm:text-3xl text-emerald-400 tabular-nums whitespace-nowrap">
                    {resumeStats.totalResumes > 0 ? `${resumeStats.averageScore}%` : '--'}
                  </span>
                  <span className="text-[11px] font-mono text-brand-secondary">
                    {resumeStats.totalResumes === 0
                      ? 'No Resume Yet'
                      : resumeStats.averageScore >= 80
                      ? 'Strong Fit'
                      : 'Competitive'}
                  </span>
                </div>
              </div>
            </MetricExplainerTooltip>
          </div>

          {/* KPI 3: Peak Score Attained */}
          <div className="p-4 rounded-2xl bg-charcoal-900/90 border border-brand-border space-y-1">
            <MetricExplainerTooltip
              metricKey="peak_score"
              scoreValue={resumeStats.topScore}
              position="bottom"
              className="w-full"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-brand-muted font-bold tracking-wider">
                    Peak Score Attained
                  </span>
                  <TrendingUp className="w-4 h-4 text-coral-accent" />
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-display font-black text-2xl sm:text-3xl text-coral-accent tabular-nums whitespace-nowrap">
                    {resumeStats.totalResumes > 0 ? `${resumeStats.topScore}%` : '--'}
                  </span>
                  <span className="text-xs font-mono text-brand-secondary">/ 100 Max</span>
                </div>
              </div>
            </MetricExplainerTooltip>
          </div>

          {/* KPI 4: High-Readiness Tier Count */}
          <div className="p-4 rounded-2xl bg-charcoal-900/90 border border-brand-border space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-brand-muted font-bold tracking-wider">
                80+ Ready Profiles
              </span>
              <ShieldCheck className="w-4 h-4 text-brand-warning" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display font-black text-2xl sm:text-3xl text-brand-primary tabular-nums">
                {resumeStats.exceptionalCount}
              </span>
              <span className="text-xs font-mono text-brand-secondary">
                of {resumeStats.totalResumes} rated 80+
              </span>
            </div>
          </div>
        </div>

        {/* High-Level Executive Takeaway Strip + Modular Widget Density Switcher */}
        <div
          data-testid="high-level-executive-insight-strip"
          className="p-4 rounded-2xl bg-charcoal-900/95 border border-brand-border flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span
              className={`px-2.5 py-1 rounded-xl text-[10px] font-mono font-bold uppercase tracking-wider shrink-0 border ${
                highLevelSummary.hasData
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-coral-accent/15 text-coral-accent border-coral-accent/30'
              }`}
            >
              {highLevelSummary.readinessTier}
            </span>

            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-display font-bold text-brand-primary leading-snug">
                {highLevelSummary.executiveHeadline}
                {highLevelSummary.scoreDelta !== null && (
                  <span className="ml-2 text-xs font-mono text-emerald-400">
                    ({highLevelSummary.scoreDelta >= 0 ? `+${highLevelSummary.scoreDelta}` : highLevelSummary.scoreDelta} pts latest)
                  </span>
                )}
              </p>
              <p className="text-[11px] text-brand-secondary leading-relaxed mt-0.5">
                {highLevelSummary.executiveActionHint}
              </p>
            </div>
          </div>

          {/* Widget Layout Mode Switcher */}
          <div
            data-testid="dashboard-widget-controls"
            className="flex flex-wrap items-center gap-1.5 shrink-0"
          >
            <span className="text-[10px] font-mono uppercase text-brand-muted font-bold flex items-center gap-1 mr-1">
              <Sliders className="w-3 h-3 text-coral-accent" />
              <span>Widget View:</span>
            </span>
            {Object.values(WIDGET_LAYOUT_PRESETS).map((preset) => {
              const isSelected = widgetState.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`widget-preset-${preset.id}`}
                  onClick={() => handleApplyPreset(preset.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer border ${
                    isSelected
                      ? 'btn-coral text-charcoal-950 border-coral-accent shadow-sm font-black'
                      : 'bg-charcoal-850 hover:bg-charcoal-800 text-brand-secondary hover:text-brand-primary border-brand-border'
                  }`}
                  title={preset.description}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. PRIMARY CORE WIDGET: AI RESUME SCANNER & EXECUTIVE SUMMARY */}
      <div id="resume-upload-section" className="scroll-mt-6">
        <ResumeUploadAnalysisCard
          selectedResume={selectedInspectionResume}
          defaultResume={resumeStats.recentList[0] || null}
          forceExpandAdvanced={Boolean(widgetState.advancedScannerExpanded)}
          onAnalyzingChange={setScanStatus}
          onAnalysisComplete={(analyzedResult) => {
            refreshResumeStats();
            setSelectedInspectionResume(analyzedResult);
            if (analyzedResult && typeof profile === 'object') {
              const isPlaceholder = (val) => {
                if (typeof val !== 'string' || !val.trim()) return true;
                const lower = val.trim().toLowerCase();
                return (
                  lower.includes('not listed') ||
                  lower.includes('not specified') ||
                  lower.includes('awaiting resume') ||
                  lower === 'candidate' ||
                  lower === 'unknown'
                );
              };

              const parsedSkills = Array.isArray(analyzedResult.skills?.all)
                ? analyzedResult.skills.all
                : [];
              // Strictly preserve logged-in user's account credentials (name, email, phone)
              // so uploading another person's resume never replaces account identity.
              const updatedProfile = {
                ...profile,
                target_role: !isPlaceholder(analyzedResult.targetRole)
                  ? analyzedResult.targetRole.trim()
                  : profile?.target_role || '',
                skills: parsedSkills.length > 0 ? parsedSkills : profile?.skills || []
              };
              if (setProfile) {
                setProfile(updatedProfile);
              }
              try {
                localStorage.setItem('hirelogix_profile', JSON.stringify(updatedProfile));
              } catch {}
            }
          }}
          onOpenHistory={() => setIsHistoryDrawerOpen(true)}
          onRequestExportPdf={(res) => setPdfExportTarget(res)}
          sessionsCount={resumeStats.totalResumes}
          showToast={showToast}
        />
      </div>

      {/* 2b. CLEAN MODERN 3-COLUMN GRID: PARSED RESUME DATA · SKILL SCORES · LIVE JOB RECOMMENDATIONS */}
      <DashboardOverviewGrid
        activeResume={selectedInspectionResume || resumeStats.recentList[0] || null}
        recommendedJobs={[...effectiveJobs].sort((a, b) => (b.match_score || 0) - (a.match_score || 0))}
        isAnalyzing={scanStatus.isAnalyzing}
        scanProgress={scanStatus.progress}
        onApplyJob={onApplyJob}
        onToggleSave={onToggleSave}
        onNavigate={onNavigate}
        onInspectJob={(job) => setInspectingJob(job)}
        onScrollToUpload={() => {
          const el = document.getElementById('resume-upload-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      {/* 2c. RECHARTS SKILL GAP PROGRESSION & INDUSTRY DEMAND TRENDS (JOB SEARCH HISTORY) */}
      <SkillTrendsRechartsCard
        searchHistory={
          Array.isArray(jobSearchHistory) && jobSearchHistory.length > 0
            ? jobSearchHistory
            : dbSearchHistory
        }
        liveJobs={effectiveJobs}
        resumes={resumeStats.recentList}
        activeResume={selectedInspectionResume || resumeStats.recentList[0] || null}
        profileSkills={profile?.skills || []}
        onNavigate={onNavigate}
      />

      {/* 3. MODULAR COLLAPSIBLE WIDGETS STACK (ADVANCED METRICS HIDDEN UNTIL EXPANDED) */}
      <div id="dashboard-post-upload-workspace" className="space-y-4">
        {resumeStats.totalResumes === 0 ? (
          <div
            data-testid="awaiting-resume-upload-banner"
            className="p-6 rounded-3xl bg-charcoal-900/90 border border-brand-border flex flex-col sm:flex-row items-center justify-between gap-5 shadow-lg"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-2xl bg-coral-accent/15 border border-coral-accent/30 text-coral-accent shrink-0 flex items-center justify-center">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-emerald-400">
                  Modular Widget Workspace • Zero Pre-Seeded Fake Resumes
                </span>
                <h3 className="font-display font-bold text-base text-brand-primary">
                  5 Collapsible Analytical Widgets Unlock Upon First Resume Scan
                </h3>
                <p className="text-xs text-brand-secondary max-w-2xl leading-relaxed">
                  Analyze a resume above to unlock your collapsible <strong>Document Library</strong>, <strong>Skill Footprint Telemetry</strong>, <strong>D3 Industry Heatmap</strong>, <strong>Side-by-Side Version Diff</strong>, and <strong>Market Role Fit</strong> widgets.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="banner-focus-upload-btn"
              onClick={() => {
                playClickSound();
                const el = document.getElementById('resume-upload-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-5 py-2.5 rounded-xl btn-coral text-charcoal-950 text-xs font-mono font-black shrink-0 shadow-md cursor-pointer"
            >
              Upload Resume Above
            </button>
          </div>
        ) : (
          <div data-testid="dashboard-modular-widgets-grid" className="space-y-4">
            {/* Quick-Jump Widget Navigation Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2.5 rounded-2xl bg-charcoal-900/95 border border-brand-border">
              <div
                data-testid="dashboard-workspace-tabs"
                className="flex flex-wrap items-center gap-1.5"
              >
                {[
                  {
                    id: 'library',
                    widgetId: 'library',
                    label: `Library (${resumeStats.totalResumes})`,
                    icon: Tag
                  },
                  {
                    id: 'analytics',
                    widgetId: 'visual_analytics',
                    label: 'D3 Bubble & Heatmap',
                    icon: BarChart3
                  },
                  {
                    id: 'compare',
                    widgetId: 'version_compare',
                    label: 'Side-by-Side Diff',
                    icon: Columns
                  },
                  {
                    id: 'opportunities',
                    widgetId: 'market_sync',
                    label: 'Market Role Fit',
                    icon: Briefcase
                  }
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isExpanded = Boolean(widgetState.expanded?.[tab.widgetId]);
                  const isActive = activeWorkspaceSection === tab.id && isExpanded;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`dashboard-section-tab-${tab.id}`}
                      onClick={() => handleQuickJumpSection(tab.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isActive
                          ? 'btn-coral text-charcoal-950 shadow-sm font-black'
                          : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pr-1">
                <button
                  type="button"
                  data-testid="jump-to-split-compare-btn"
                  onClick={() => handleQuickJumpSection('compare')}
                  className="px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Columns className="w-3.5 h-3.5 text-coral-accent" />
                  <span>Compare Versions</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    refreshResumeStats();
                  }}
                  className="p-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-muted hover:text-brand-primary transition-all cursor-pointer"
                  title="Refresh Widget Metrics"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* PRIMARY INTERACTIVE D3 SKILL PREVALENCE & PROFICIENCY BUBBLE CHART */}
            <div id="d3-skill-bubble-section" className="scroll-mt-6">
              <SkillPrevalenceBubbleChartD3
                activeResume={selectedInspectionResume}
                allResumes={resumeStats.recentList}
              />
            </div>

            {/* WIDGET 1: UPLOADED RESUME LIBRARY & TAG ORGANIZER */}
            <CollapsibleDashboardWidget
              id="library"
              title="Uploaded Resume Library & Tag Organizer"
              subtitle="Organize uploaded documents with Targeted, Draft, and Final tags and export tailored PDF reports."
              icon={Tag}
              badgeLabel="Core Workspace"
              category="core"
              summaryPill={highLevelSummary.widgetPills.library}
              isExpanded={Boolean(widgetState.expanded?.library)}
              onToggle={handleToggleWidget}
              headerActions={
                resumeStats.recentList.length > 0 ? (
                  <button
                    type="button"
                    data-testid="dashboard-export-pdf-btn"
                    onClick={() => {
                      playClickSound();
                      setPdfExportTarget(selectedInspectionResume || resumeStats.recentList[0]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-coral-accent/15 hover:bg-coral-accent/25 border border-coral-accent/40 text-coral-accent text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export PDF</span>
                  </button>
                ) : null
              }
            >
              <div data-testid="uploaded-resumes-library" className="space-y-4">
                {/* Document Library Tag Filter Bar & Search Input */}
                <div
                  data-testid="library-tag-filter-bar"
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-2xl bg-charcoal-850/90 border border-brand-border"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-brand-muted font-bold flex items-center gap-1 mr-1">
                      <Filter className="w-3 h-3 text-coral-accent" />
                      <span>Filter by Tag:</span>
                    </span>

                    {['All', ...RESUME_TAG_PRESETS.map((p) => p.label)].map((tagLabel) => {
                      const isSelected = selectedTagFilter === tagLabel;
                      const count = resumeStats.tagCounts?.[tagLabel] ?? 0;
                      return (
                        <button
                          key={tagLabel}
                          type="button"
                          data-testid={`library-filter-tag-${tagLabel}`}
                          onClick={() => {
                            playClickSound();
                            setSelectedTagFilter(tagLabel);
                          }}
                          className={`px-3 py-1 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                            isSelected
                              ? 'btn-coral text-charcoal-950 border-coral-accent shadow-sm'
                              : 'bg-charcoal-900 hover:bg-charcoal-800 text-brand-secondary hover:text-brand-primary border-brand-border'
                          }`}
                        >
                          <span>{tagLabel}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                              isSelected
                                ? 'bg-charcoal-950/20 text-charcoal-950 font-black'
                                : 'bg-charcoal-800 text-brand-muted'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full md:w-64">
                    <Search className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      data-testid="library-search-input"
                      value={librarySearchQuery}
                      onChange={(e) => setLibrarySearchQuery(e.target.value)}
                      placeholder="Search file, candidate, tag..."
                      className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-charcoal-900 border border-brand-border text-xs font-mono text-brand-primary placeholder:text-brand-muted focus:border-coral-accent/60 focus:outline-none"
                    />
                    {librarySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setLibrarySearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-primary cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-brand-border/60 text-brand-muted font-mono text-[10px] uppercase">
                        <th className="py-2.5 px-3">Candidate / File</th>
                        <th className="py-2.5 px-3">Library Tags</th>
                        <th className="py-2.5 px-3">Target Role</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3 text-center">ATS Score</th>
                        <th className="py-2.5 px-3">Skills Detected</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border/40">
                      {filteredLibraryResumes.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-brand-muted font-mono text-xs">
                            No uploaded resumes match the tag filter "{selectedTagFilter}"
                            {librarySearchQuery ? ` and search "${librarySearchQuery}"` : ''}.
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTagFilter('All');
                                setLibrarySearchQuery('');
                              }}
                              className="ml-2 text-coral-accent underline cursor-pointer font-bold"
                            >
                              Reset Filters
                            </button>
                          </td>
                        </tr>
                      ) : (
                        filteredLibraryResumes.map((item) => {
                          const itemTags = normalizeResumeTags(item.tags);
                          const quickPresets = ['Targeted', 'Draft', 'Final'];
                          return (
                            <tr
                              key={item.id}
                              data-testid={`library-resume-row-${item.id}`}
                              className="hover:bg-charcoal-850/40 transition-colors"
                            >
                              <td className="py-3 px-3">
                                <div className="font-bold text-brand-primary">{item.candidateName}</div>
                                <div className="text-[10px] font-mono text-brand-muted truncate max-w-[180px]">
                                  {item.filename}
                                </div>
                              </td>
                              <td
                                className="py-3 px-3"
                                data-testid={`resume-tags-cell-${item.id}`}
                              >
                                <div className="space-y-1.5 min-w-[185px]">
                                  <div className="flex flex-wrap items-center gap-1">
                                    {itemTags.length === 0 ? (
                                      <span className="text-[10px] font-mono text-brand-muted italic">
                                        Untagged
                                      </span>
                                    ) : (
                                      itemTags.map((tag) => {
                                        const meta = getResumeTagMeta(tag);
                                        return (
                                          <span
                                            key={tag}
                                            data-testid={`active-tag-badge-${item.id}-${tag}`}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border ${meta.badgeClass}`}
                                          >
                                            <Tag className="w-2.5 h-2.5" />
                                            <span>{meta.label}</span>
                                            <button
                                              type="button"
                                              onClick={(e) => handleToggleTagOnResume(item.id, tag, e)}
                                              className="hover:opacity-75 cursor-pointer ml-0.5"
                                              title={`Remove ${meta.label} tag`}
                                            >
                                              <X className="w-2.5 h-2.5" />
                                            </button>
                                          </span>
                                        );
                                      })
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1">
                                    {quickPresets.map((preset) => {
                                      const isTagged = itemTags.some(
                                        (t) => t.toLowerCase() === preset.toLowerCase()
                                      );
                                      return (
                                        <button
                                          key={preset}
                                          type="button"
                                          data-testid={`toggle-tag-${item.id}-${preset}`}
                                          onClick={(e) => handleToggleTagOnResume(item.id, preset, e)}
                                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono transition-all cursor-pointer border ${
                                            isTagged
                                              ? 'bg-charcoal-800 text-brand-primary border-coral-accent/40 font-bold'
                                              : 'bg-charcoal-900/70 text-brand-muted hover:text-brand-secondary border-brand-border/60'
                                          }`}
                                        >
                                          {isTagged ? `✓ ${preset}` : `+ ${preset}`}
                                        </button>
                                      );
                                    })}

                                    {addingCustomTagForId === item.id ? (
                                      <form
                                        onSubmit={(e) => handleAddCustomTagSubmit(item.id, e)}
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center gap-1"
                                      >
                                        <input
                                          type="text"
                                          data-testid={`custom-tag-input-${item.id}`}
                                          value={customTagInputText}
                                          onChange={(e) => setCustomTagInputText(e.target.value)}
                                          placeholder="Tag..."
                                          autoFocus
                                          className="w-16 px-1.5 py-0.5 rounded bg-charcoal-950 border border-coral-accent text-[9px] font-mono text-brand-primary focus:outline-none"
                                        />
                                        <button
                                          type="submit"
                                          className="px-1.5 py-0.5 rounded bg-coral-accent text-charcoal-950 text-[9px] font-mono font-bold cursor-pointer"
                                        >
                                          Add
                                        </button>
                                      </form>
                                    ) : (
                                      <button
                                        type="button"
                                        data-testid={`add-custom-tag-btn-${item.id}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          playClickSound();
                                          setAddingCustomTagForId(item.id);
                                          setCustomTagInputText('');
                                        }}
                                        className="px-1.5 py-0.5 rounded bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border/70 text-[9px] font-mono text-brand-muted hover:text-coral-accent inline-flex items-center gap-0.5 cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                        <span>Custom</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-semibold text-coral-accent">{item.targetRole}</span>
                              </td>
                              <td className="py-3 px-3 font-mono text-brand-secondary text-[11px]">
                                {new Date(item.analyzedAt).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric'
                                })}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span
                                  className={`inline-block px-2.5 py-1 rounded-xl font-mono font-bold text-xs tabular-nums ${
                                    item.overallScore >= 80
                                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                      : item.overallScore >= 65
                                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                      : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                  }`}
                                >
                                  {item.overallScore}%
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex flex-wrap gap-1 max-w-xs">
                                  {(item.skills?.all || []).slice(0, 3).map((sk, idx) => (
                                    <span
                                      key={idx}
                                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-charcoal-800 text-brand-secondary border border-brand-border"
                                    >
                                      {sk}
                                    </span>
                                  ))}
                                  {(item.skills?.all || []).length > 3 && (
                                    <span className="text-[10px] font-mono text-brand-muted">
                                      +{item.skills.all.length - 3}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedInspectionResume({
                                        ...item,
                                        _selectedAt: Date.now()
                                      });
                                      const uploadEl = document.getElementById(
                                        'resume-upload-section'
                                      );
                                      if (uploadEl) uploadEl.scrollIntoView({ behavior: 'smooth' });
                                      if (showToast) {
                                        showToast(
                                          `Viewing analysis breakdown for ${item.candidateName}`,
                                          'info'
                                        );
                                      }
                                    }}
                                    className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-coral-accent border border-coral-accent/30 transition-all cursor-pointer"
                                    title="Inspect Details"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playClickSound();
                                      setPdfExportTarget(item);
                                    }}
                                    className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-emerald-400 border border-emerald-500/30 transition-all cursor-pointer"
                                    title={`Export to PDF for ${item.candidateName}`}
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) =>
                                      handleDeleteResume(item.id, item.candidateName, e)
                                    }
                                    className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-rose-900/30 text-brand-muted hover:text-rose-400 border border-brand-border transition-all cursor-pointer"
                                    title="Delete Scan"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </CollapsibleDashboardWidget>

            {/* WIDGET 2: SKILL FOOTPRINT & RECURRENT GAP TELEMETRY */}
            <CollapsibleDashboardWidget
              id="skill_footprint"
              title="Skill Footprint & Recurrent Gap Telemetry"
              subtitle="Cross-document skill frequency distribution and most common areas requiring reinforcement."
              icon={CheckCircle2}
              badgeLabel="Advanced Telemetry"
              category="advanced"
              summaryPill={highLevelSummary.widgetPills.skill_footprint}
              isExpanded={Boolean(widgetState.expanded?.skill_footprint)}
              onToggle={handleToggleWidget}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 p-5 rounded-2xl bg-charcoal-900/80 border border-brand-border space-y-4">
                  <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <h4 className="font-display font-bold text-sm text-brand-primary">
                        Top Detected Skills Across Uploads
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-brand-muted uppercase">
                      Frequency
                    </span>
                  </div>

                  <div className="space-y-3">
                    {resumeStats.topSkills.map((item, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-brand-primary">
                            {item.skill}
                          </span>
                          <span className="font-mono text-emerald-400 font-bold tabular-nums">
                            {item.percentage}% ({item.count})
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-charcoal-800 overflow-hidden border border-brand-border">
                          <div
                            className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(15, item.percentage))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6 p-5 rounded-2xl bg-charcoal-900/80 border border-brand-border space-y-4">
                  <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <h4 className="font-display font-bold text-sm text-brand-primary">
                        Most Frequent Areas to Strengthen
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-brand-muted uppercase">
                      Occurrence
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {resumeStats.mostFrequentGaps.map((gap, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-charcoal-850/80 border border-brand-border flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="font-display font-bold text-xs text-brand-primary block truncate">
                            {gap.title}
                          </span>
                          <span className="text-[10px] text-brand-muted font-mono block">
                            Detected in {gap.count} candidate document{gap.count > 1 ? 's' : ''}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-bold text-amber-400 px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/20 shrink-0 tabular-nums">
                          {gap.percentage}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CollapsibleDashboardWidget>

            {/* WIDGET 3: VISUAL ANALYTICS (SCORE TRAJECTORY & D3 INDUSTRY HEATMAP) */}
            <CollapsibleDashboardWidget
              id="visual_analytics"
              title="Visual Analytics: Score Trajectory & D3 Industry Heatmap"
              subtitle="Interactive D3 skill-vs-industry demand matrix and multi-version ATS score progression chart."
              icon={BarChart3}
              badgeLabel="Advanced D3 Metrics"
              category="advanced"
              summaryPill={highLevelSummary.widgetPills.visual_analytics}
              isExpanded={Boolean(widgetState.expanded?.visual_analytics)}
              onToggle={handleToggleWidget}
            >
              <div className="space-y-6">
                <ScoreTrendChart
                  scanHistory={resumeStats.recentList}
                  onSelectScan={(item) => {
                    playClickSound();
                    setSelectedInspectionResume({ ...item, _selectedAt: Date.now() });
                    const uploadEl = document.getElementById('resume-upload-section');
                    if (uploadEl) uploadEl.scrollIntoView({ behavior: 'smooth' });
                    if (showToast) {
                      showToast(`Viewing analysis breakdown for ${item.candidateName}`, 'info');
                    }
                  }}
                />

                <SkillIndustryHeatmapD3
                  activeResume={selectedInspectionResume}
                  allResumes={resumeStats.recentList}
                />
              </div>
            </CollapsibleDashboardWidget>

            {/* WIDGET 4: SIDE-BY-SIDE RESUME VERSION COMPARISON */}
            <CollapsibleDashboardWidget
              id="version_compare"
              title="Side-by-Side Resume Version Comparison"
              subtitle="Compare two uploaded or AI-upgraded resume versions across sub-scores, skills, and resolved gaps."
              icon={Columns}
              badgeLabel="Advanced Diff Tool"
              category="advanced"
              summaryPill={highLevelSummary.widgetPills.version_compare}
              isExpanded={Boolean(widgetState.expanded?.version_compare)}
              onToggle={handleToggleWidget}
            >
              <div id="split-screen-comparison-section">
                <ResumeSplitComparisonView
                  resumes={resumeStats.recentList}
                  onOpenPdfModal={(res) => {
                    playClickSound();
                    setPdfExportTarget(res);
                  }}
                />
              </div>
            </CollapsibleDashboardWidget>

            {/* WIDGET 5: MARKET SYNC & LIVE ROLE FIT OPPORTUNITIES */}
            <CollapsibleDashboardWidget
              id="market_sync"
              title="Market Sync & Live Role Fit Opportunities"
              subtitle="Benchmark your active resume against live market roles and LinkedIn demand signals."
              icon={Briefcase}
              badgeLabel="Market Intelligence"
              category="advanced"
              summaryPill={highLevelSummary.widgetPills.market_sync}
              isExpanded={Boolean(widgetState.expanded?.market_sync)}
              onToggle={handleToggleWidget}
            >
              <div className="space-y-6">
                <LinkedInMarketSyncCard
                  activeResume={selectedInspectionResume}
                  fallbackResume={resumeStats.recentList[0]}
                  liveJobs={effectiveJobs}
                  onNavigate={onNavigate}
                  showToast={showToast}
                />

                {topMatches.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {topMatches.map((job) => {
                      const jobScore =
                        typeof job.match_score === 'number' && job.match_score > 0
                          ? job.match_score
                          : null;
                      return (
                        <TiltCard
                          key={job.id}
                          className="p-6 flex flex-col justify-between glass-card border border-brand-border cursor-pointer group hover:border-coral-accent/40 shadow-xl"
                          glowColor="rgba(255, 107, 74, 0.12)"
                          onClick={() => {
                            playClickSound();
                            setInspectingJob(job);
                          }}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3 mb-4">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <CompanyLogo
                                  company={job.company}
                                  logoUrl={job.company_logo || job.logo_url}
                                  className="w-10 h-10 rounded-xl shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <h3 className="font-display font-bold text-base text-brand-primary line-clamp-1 group-hover:text-coral-accent transition-colors">
                                    {job.title}
                                  </h3>
                                  <p className="text-xs text-brand-secondary font-semibold">
                                    {job.company}
                                  </p>
                                </div>
                              </div>
                              {jobScore && (
                                <CircularScore score={jobScore} size={46} strokeWidth={4} />
                              )}
                            </div>

                            <div className="space-y-1.5 mb-4 text-xs text-brand-secondary">
                              <div className="flex items-center gap-1.5 text-brand-muted text-[11px]">
                                <MapPin className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{job.location || 'Remote'}</span>
                              </div>
                              {job.salary && (
                                <div className="font-mono text-coral-accent font-semibold flex items-center gap-1.5">
                                  <DollarSign className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{job.salary}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-3 border-t border-brand-border/60">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playClickSound();
                                if (onToggleSave) onToggleSave(job);
                              }}
                              className="p-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-muted hover:text-brand-primary cursor-pointer"
                            >
                              <Bookmark className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleApplyClick(e, job)}
                              className="flex-1 py-2 px-3 rounded-xl btn-coral text-xs font-bold text-charcoal-950 shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <span>View Fit & Apply</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </TiltCard>
                      );
                    })}
                  </div>
                )}
              </div>
            </CollapsibleDashboardWidget>
          </div>
        )}
      </div>

      {/* Full Job & Recruiter Details Modal */}
      <JobDetailsModal
        isOpen={Boolean(inspectingJob)}
        onClose={() => setInspectingJob(null)}
        job={inspectingJob}
        profile={profile}
        onApplyJob={onApplyJob}
        onToggleSave={onToggleSave}
        onAnalyzeJob={onAnalyzeJob}
        showToast={showToast}
      />

      {/* Past Resume Analysis History Sidebar Drawer */}
      <AnalysisHistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        sessions={resumeStats.recentList}
        activeSessionId={selectedInspectionResume?.id || resumeStats.recentList[0]?.id}
        onSelectSession={(session) => {
          setSelectedInspectionResume({ ...session, _selectedAt: Date.now() });
          setIsHistoryDrawerOpen(false);
          const uploadEl = document.getElementById('resume-upload-section');
          if (uploadEl) uploadEl.scrollIntoView({ behavior: 'smooth' });
          if (showToast) {
            showToast(
              `Switched to ${session.candidateName} (${session.overallScore}%)`,
              'info'
            );
          }
        }}
        onDeleteSession={handleDeleteResume}
        onRequestExportPdf={(session) => {
          setIsHistoryDrawerOpen(false);
          setPdfExportTarget(session);
        }}
        onVersionSaved={(createdVersion) => {
          refreshResumeStats();
          setSelectedInspectionResume({ ...createdVersion, _selectedAt: Date.now() });
        }}
        showToast={showToast}
      />

      {/* Custom PDF Export Section Configuration Modal */}
      <PdfExportModal
        isOpen={Boolean(pdfExportTarget)}
        onClose={() => setPdfExportTarget(null)}
        targetResume={pdfExportTarget}
        scanHistory={resumeStats.recentList}
        showToast={showToast}
      />
    </div>
  );
}
