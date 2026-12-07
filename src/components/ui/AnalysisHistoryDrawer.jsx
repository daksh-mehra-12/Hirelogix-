import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  History,
  TrendingUp,
  TrendingDown,
  FileText,
  CheckCircle2,
  Trash2,
  Download,
  ArrowRight,
  Clock,
  Sparkles,
  Layers,
  GitBranch,
  PlusCircle,
  Wand2
} from 'lucide-react';
import { computeSessionProgressSummary } from '../../services/linkedinSync';
import { buildResumeVersionGroups } from '../../utils/metricExplainersAndVersions';
import { saveResumeRewriteVersion } from '../../services/resumeAnalysis';
import { exportAnalysisToPdf } from '../../utils/resumeAnalytics';
import MetricExplainerTooltip from './MetricExplainerTooltip';
import HistoryScoreTrajectoryD3 from './HistoryScoreTrajectoryD3';
import { playClickSound, playSuccessSound } from '../../services/sound';

export default function AnalysisHistoryDrawer({
  isOpen,
  onClose,
  sessions = [],
  activeSessionId = null,
  onSelectSession,
  onDeleteSession,
  onRequestExportPdf,
  onVersionSaved,
  showToast
}) {
  const [viewTab, setViewTab] = useState('versions'); // 'versions' | 'chronological'
  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  const [targetBaseId, setTargetBaseId] = useState('');
  const [versionLabelInput, setVersionLabelInput] = useState('');
  const [rewriteNoteInput, setRewriteNoteInput] = useState(
    'Upgraded 3 experience bullets with quantified STAR metrics and added Kubernetes + Pytest'
  );
  const [addedSkillsInput, setAddedSkillsInput] = useState('Kubernetes, Pytest, AWS');
  const [starBulletsCount, setStarBulletsCount] = useState(3);
  const [summaryOptimized, setSummaryOptimized] = useState(true);

  const progress = useMemo(
    () => computeSessionProgressSummary(sessions, activeSessionId),
    [sessions, activeSessionId]
  );

  const versionGroups = useMemo(
    () => buildResumeVersionGroups(sessions),
    [sessions]
  );

  const {
    enrichedSessions,
    firstSession,
    latestSession,
    overallScoreGain,
    totalScans,
    peakScore,
    averageScore,
    uniqueSkillsUnlocked
  } = progress;

  const chronologicalNodes = useMemo(
    () => [...enrichedSessions].reverse(),
    [enrichedSessions]
  );

  const selectedBaseResume = useMemo(() => {
    if (targetBaseId) {
      const found = sessions.find((s) => s.id === targetBaseId);
      if (found) return found;
    }
    if (activeSessionId) {
      const activeFound = sessions.find((s) => s.id === activeSessionId);
      if (activeFound) return activeFound;
    }
    return sessions[0] || null;
  }, [targetBaseId, activeSessionId, sessions]);

  const handleOpenVersionCreator = (resumeItem = null) => {
    playClickSound();
    const base = resumeItem || selectedBaseResume || sessions[0];
    if (base) {
      setTargetBaseId(base.id);
      const nextVer = (Number(base.versionNumber) || 1) + 1;
      setVersionLabelInput(`v${nextVer}.0 — STAR Impact & Keyword Rewrite`);
    }
    setIsCreatingVersion(true);
  };

  const handleSaveNewVersion = (e) => {
    e.preventDefault();
    if (!selectedBaseResume) return;

    playClickSound();
    try {
      const parsedSkills = addedSkillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const createdVersion = saveResumeRewriteVersion(selectedBaseResume, {
        versionLabel: versionLabelInput,
        rewriteNote: rewriteNoteInput,
        addedSkills: parsedSkills,
        starBulletsAdded: Number(starBulletsCount) || 2,
        summaryOptimized
      });

      playSuccessSound();
      setIsCreatingVersion(false);

      if (onVersionSaved) {
        onVersionSaved(createdVersion);
      }

      if (showToast) {
        const delta = createdVersion.rewriteChanges?.scoreDeltaFromParent || 0;
        showToast(
          `Saved ${createdVersion.versionLabel} for ${createdVersion.candidateName} (${createdVersion.overallScore}% · ${delta >= 0 ? `+${delta}` : delta} pts)`,
          'success'
        );
      }
    } catch {
      if (showToast) {
        showToast('Could not save resume version. Please try again.', 'error');
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Resume Analysis History & Version Tracker"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              playClickSound();
              onClose();
            }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
          />

          {/* Slide-over Sidebar Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            data-testid="analysis-history-drawer"
            className="relative z-10 w-full max-w-xl bg-charcoal-900 border-l border-brand-border h-full flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Top Header */}
            <div className="p-6 border-b border-brand-border flex items-center justify-between bg-charcoal-950/60">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-coral-accent/15 border border-coral-accent/30 text-coral-accent">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display font-black text-xl text-brand-primary">
                      Resume Version History
                    </h2>
                    <span className="text-xs font-mono text-coral-accent">
                      · {totalScans} Saved Versions
                    </span>
                  </div>
                  <p className="text-xs text-brand-secondary">
                    Save different rewrite versions of the same resume & track score gains over time
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onClose();
                }}
                aria-label="Close History Sidebar"
                data-testid="close-history-drawer-btn"
                className="p-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-muted hover:text-brand-primary transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* 1. Progress Over Time Telemetry Card */}
              <div className="p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border space-y-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-coral-accent flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>REWRITE IMPACT & PROGRESS OVER TIME</span>
                  </span>

                  {totalScans > 1 && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-mono font-bold ${
                        overallScoreGain >= 0 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {overallScoreGain >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {overallScoreGain >= 0 ? `+${overallScoreGain}` : overallScoreGain} pts vs Session #1
                      </span>
                    </span>
                  )}
                </div>

                {/* 3 Progress Stat Cards with Metric Explainer Tooltips */}
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-charcoal-900 border border-brand-border">
                    <MetricExplainerTooltip
                      metricKey="overall"
                      scoreValue={latestSession?.overallScore || 0}
                      position="bottom"
                      className="w-full justify-center"
                    >
                      <div>
                        <span className="text-[10px] font-mono text-brand-muted uppercase block">
                          First ➔ Latest
                        </span>
                        <span className="font-display font-black text-base text-brand-primary">
                          {firstSession ? `${firstSession.overallScore}%` : '—'} ➔{' '}
                          <span className="text-coral-accent">
                            {latestSession ? `${latestSession.overallScore}%` : '—'}
                          </span>
                        </span>
                      </div>
                    </MetricExplainerTooltip>
                  </div>

                  <div className="p-3 rounded-2xl bg-charcoal-900 border border-brand-border">
                    <MetricExplainerTooltip
                      metricKey="peak_score"
                      scoreValue={peakScore}
                      position="bottom"
                      className="w-full justify-center"
                    >
                      <div>
                        <span className="text-[10px] font-mono text-brand-muted uppercase block">
                          Peak Score
                        </span>
                        <span className="font-display font-black text-base text-emerald-400">
                          {peakScore}%
                        </span>
                      </div>
                    </MetricExplainerTooltip>
                  </div>

                  <div className="p-3 rounded-2xl bg-charcoal-900 border border-brand-border">
                    <MetricExplainerTooltip
                      metricKey="skills"
                      scoreValue={averageScore}
                      position="bottom"
                      className="w-full justify-center"
                    >
                      <div>
                        <span className="text-[10px] font-mono text-brand-muted uppercase block">
                          Skills Catalog
                        </span>
                        <span className="font-display font-black text-base text-brand-primary">
                          {uniqueSkillsUnlocked} Total
                        </span>
                      </div>
                    </MetricExplainerTooltip>
                  </div>
                </div>

                {/* Action Bar: Save New Rewrite Version Button & View Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-brand-border/60">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-charcoal-900 border border-brand-border">
                    <button
                      type="button"
                      data-testid="history-tab-versions"
                      onClick={() => {
                        playClickSound();
                        setViewTab('versions');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewTab === 'versions'
                          ? 'bg-coral-accent text-charcoal-950 shadow-sm'
                          : 'text-brand-secondary hover:text-brand-primary'
                      }`}
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>Version Lineage ({versionGroups.length})</span>
                    </button>
                    <button
                      type="button"
                      data-testid="history-tab-chronological"
                      onClick={() => {
                        playClickSound();
                        setViewTab('chronological');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        viewTab === 'chronological'
                          ? 'bg-coral-accent text-charcoal-950 shadow-sm'
                          : 'text-brand-secondary hover:text-brand-primary'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>All Scans ({enrichedSessions.length})</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="open-save-version-form-btn"
                    onClick={() => handleOpenVersionCreator()}
                    className="px-3.5 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-black flex items-center gap-1.5 shadow-md hover:scale-[1.02] transition-all cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Save New Rewrite Version</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-charcoal-950/20 text-[10px] font-mono font-bold">
                      Ctrl+S
                    </kbd>
                  </button>
                </div>
              </div>

              {/* 1B. D3 Visual Score Trajectory Comparison Chart */}
              <HistoryScoreTrajectoryD3
                sessions={sessions}
                activeSessionId={activeSessionId}
                onSelectSession={onSelectSession}
              />

              {/* 2. Interactive "Save New Rewrite Version" Builder Form */}
              {isCreatingVersion && (
                <form
                  onSubmit={handleSaveNewVersion}
                  data-testid="save-resume-version-form"
                  className="p-5 rounded-3xl bg-charcoal-850 border-2 border-coral-accent/50 space-y-4 shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-brand-border pb-3">
                    <div className="flex items-center gap-2">
                      <Wand2 className="w-4 h-4 text-coral-accent" />
                      <h3 className="font-display font-bold text-sm text-brand-primary">
                        Save New Resume Rewrite Version
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCreatingVersion(false)}
                      className="text-xs font-mono text-brand-muted hover:text-brand-primary cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="version-base-resume-select"
                        className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
                      >
                        Base Resume to Version From
                      </label>
                      <select
                        id="version-base-resume-select"
                        data-testid="version-base-resume-select"
                        value={selectedBaseResume?.id || ''}
                        onChange={(e) => {
                          const newId = e.target.value;
                          setTargetBaseId(newId);
                          const found = sessions.find((s) => s.id === newId);
                          if (found) {
                            const nextV = (Number(found.versionNumber) || 1) + 1;
                            setVersionLabelInput(`v${nextV}.0 — STAR Impact & Keyword Rewrite`);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary font-semibold focus:outline-none focus:border-coral-accent"
                      >
                        {sessions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.candidateName} ({s.versionLabel || `v${s.versionNumber || 1}.0`} · {s.overallScore}%)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="version-label-input"
                        className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
                      >
                        Version Tag & Name
                      </label>
                      <input
                        id="version-label-input"
                        data-testid="version-label-input"
                        type="text"
                        value={versionLabelInput}
                        onChange={(e) => setVersionLabelInput(e.target.value)}
                        placeholder="e.g. v2.0 — STAR Metrics & Cloud Rewrite"
                        className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary focus:outline-none focus:border-coral-accent"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="version-rewrite-note-input"
                      className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
                    >
                      What Specific Rewrites Were Made in This Version?
                    </label>
                    <input
                      id="version-rewrite-note-input"
                      data-testid="version-rewrite-note-input"
                      type="text"
                      value={rewriteNoteInput}
                      onChange={(e) => setRewriteNoteInput(e.target.value)}
                      placeholder="Describe bullet rewrites, metrics added, or summary changes..."
                      className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary focus:outline-none focus:border-coral-accent"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="version-added-skills-input"
                        className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
                      >
                        Added Skills / Keywords (Comma-Separated)
                      </label>
                      <input
                        id="version-added-skills-input"
                        data-testid="version-added-skills-input"
                        type="text"
                        value={addedSkillsInput}
                        onChange={(e) => setAddedSkillsInput(e.target.value)}
                        placeholder="e.g. Kubernetes, Pytest, AWS"
                        className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary font-mono focus:outline-none focus:border-coral-accent"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="version-star-bullets-select"
                        className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
                      >
                        Quantified STAR Bullets Upgraded
                      </label>
                      <select
                        id="version-star-bullets-select"
                        data-testid="version-star-bullets-select"
                        value={starBulletsCount}
                        onChange={(e) => setStarBulletsCount(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary font-semibold focus:outline-none focus:border-coral-accent"
                      >
                        <option value={1}>1 Bullet Upgraded (+4% Impact)</option>
                        <option value={2}>2 Bullets Upgraded (+8% Impact)</option>
                        <option value={3}>3 Bullets Upgraded (+12% Impact)</option>
                        <option value={4}>4+ Bullets Upgraded (+16% Impact)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <label className="inline-flex items-center gap-2 text-xs text-brand-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={summaryOptimized}
                        onChange={(e) => setSummaryOptimized(e.target.checked)}
                        className="rounded border-brand-border text-coral-accent focus:ring-coral-accent"
                      />
                      <span>Executive Summary front-loaded with target role keywords</span>
                    </label>

                    <button
                      type="submit"
                      data-testid="submit-save-version-btn"
                      className="px-4 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>Save Version & Recalculate Score</span>
                    </button>
                  </div>
                </form>
              )}

              {/* 3. Main Content View: Version Lineage Groups OR All Chronological Sessions */}
              {viewTab === 'versions' ? (
                <div className="space-y-4" data-testid="version-lineage-groups-list">
                  {versionGroups.map((group) => (
                    <div
                      key={group.groupId}
                      data-testid={`version-group-${group.groupId}`}
                      className="p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border space-y-4 shadow-lg"
                    >
                      {/* Resume Group Header */}
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-border pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-display font-black text-base text-brand-primary">
                              {group.candidateName}
                            </h3>
                            <span className="text-xs font-mono text-brand-muted">
                              · {group.targetRole}
                            </span>
                          </div>
                          <p className="text-xs text-brand-secondary mt-0.5">
                            {group.versionCount} {group.versionCount === 1 ? 'Version' : 'Versions'} Tracked · Baseline{' '}
                            <strong className="text-brand-primary">{group.baselineScore}%</strong> ➔ Latest{' '}
                            <strong className="text-coral-accent">{group.latestScore}%</strong>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {group.versionCount > 1 && (
                            <span
                              className={`text-xs font-mono font-bold ${
                                group.totalScoreGain >= 0 ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {group.totalScoreGain >= 0
                                ? `+${group.totalScoreGain} pts Net Rewrite Gain`
                                : `${group.totalScoreGain} pts`}
                            </span>
                          )}
                          <button
                            type="button"
                            data-testid={`new-version-for-${group.groupId}`}
                            onClick={() =>
                              handleOpenVersionCreator(group.versions[group.versions.length - 1])
                            }
                            className="px-2.5 py-1 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-coral-accent/40 text-coral-accent text-[11px] font-mono font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <PlusCircle className="w-3 h-3" />
                            <span>+ New Version</span>
                          </button>
                        </div>
                      </div>

                      {/* Version Lineage Timeline Cards (v1.0 -> v2.0 -> v3.0) */}
                      <div className="space-y-3">
                        {group.versions.map((ver) => {
                          const isCurrentActive = ver.id === activeSessionId;
                          return (
                            <div
                              key={ver.id}
                              data-testid={`version-item-${ver.versionTag}`}
                              className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                                isCurrentActive
                                  ? 'bg-coral-accent/10 border-coral-accent shadow-md'
                                  : 'bg-charcoal-900/90 border-brand-border hover:border-brand-border/80'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono font-bold text-xs text-coral-accent">
                                      {ver.versionLabel}
                                    </span>
                                    {ver.deltaFromPrev !== 0 && (
                                      <span
                                        className={`text-xs font-mono font-bold ${
                                          ver.deltaFromPrev > 0 ? 'text-emerald-400' : 'text-rose-400'
                                        }`}
                                      >
                                        ({ver.deltaFromPrev > 0 ? `+${ver.deltaFromPrev}` : ver.deltaFromPrev} pts vs prev)
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-brand-secondary leading-snug">
                                    {ver.rewriteNote}
                                  </p>
                                </div>

                                <div className="text-right shrink-0">
                                  <span
                                    className={`font-display font-black text-xl ${
                                      ver.overallScore >= 85
                                        ? 'text-emerald-400'
                                        : ver.overallScore >= 75
                                        ? 'text-coral-accent'
                                        : 'text-amber-400'
                                    }`}
                                  >
                                    {ver.overallScore}%
                                  </span>
                                  <span className="block text-[10px] font-mono text-brand-muted">
                                    {ver.scoreRating}
                                  </span>
                                </div>
                              </div>

                              {/* Dimensional Rewrite Impact Breakdown */}
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-brand-secondary pt-1.5 border-t border-brand-border/50">
                                <div className="flex flex-wrap items-center gap-3">
                                  <span>
                                    Skills: <strong className="text-brand-primary">{ver.scores?.skills ?? 80}%</strong>
                                    {ver.dimDeltas?.skills > 0 ? (
                                      <span className="text-emerald-400"> (+{ver.dimDeltas.skills})</span>
                                    ) : null}
                                  </span>
                                  <span>·</span>
                                  <span>
                                    STAR Impact: <strong className="text-brand-primary">{ver.scores?.impact ?? 75}%</strong>
                                    {ver.dimDeltas?.impact > 0 ? (
                                      <span className="text-emerald-400"> (+{ver.dimDeltas.impact})</span>
                                    ) : null}
                                  </span>
                                  <span>·</span>
                                  <span>
                                    Gaps: <strong className="text-brand-primary">{ver.gaps?.length ?? 0}</strong>
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playClickSound();
                                      if (onSelectSession) onSelectSession(ver);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-brand-primary font-sans font-bold text-xs flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>{isCurrentActive ? 'Inspecting' : 'Inspect Version'}</span>
                                    <ArrowRight className="w-3 h-3 text-coral-accent" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      playClickSound();
                                      if (onRequestExportPdf) {
                                        onRequestExportPdf(ver);
                                        return;
                                      }
                                      try {
                                        exportAnalysisToPdf(ver);
                                      } catch {}
                                    }}
                                    className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-emerald-400 cursor-pointer"
                                    title="Export Version to PDF"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>

                                  {onDeleteSession && (
                                    <button
                                      type="button"
                                      onClick={(e) => onDeleteSession(ver.id, ver.candidateName, e)}
                                      className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-rose-900/30 text-brand-muted hover:text-rose-400 cursor-pointer"
                                      title="Delete Version"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Chronological Sessions List */
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-brand-primary uppercase tracking-wider font-mono">
                      Saved Analysis Sessions ({enrichedSessions.length})
                    </h3>
                    <span className="text-[10px] font-mono text-brand-muted">
                      Persisted in localStorage
                    </span>
                  </div>

                  {chronologicalNodes.length > 0 && (
                    <div className="flex items-end gap-2 pt-2 h-20 px-2 bg-charcoal-850/60 rounded-2xl border border-brand-border p-3">
                      {chronologicalNodes.map((node) => {
                        const heightPct = Math.max(25, Math.min(100, node.overallScore));
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => {
                              playClickSound();
                              if (onSelectSession) onSelectSession(node);
                            }}
                            title={`Session #${node.sessionNumber}: ${node.candidateName} (${node.overallScore}%)`}
                            className="flex-1 flex flex-col items-center gap-1 group cursor-pointer"
                          >
                            <span className="text-[9px] font-mono font-bold text-brand-secondary group-hover:text-coral-accent">
                              {node.overallScore}%
                            </span>
                            <div className="w-full bg-charcoal-900 rounded-t-lg overflow-hidden flex items-end h-10 border border-brand-border group-hover:border-coral-accent/60">
                              <div
                                className={`w-full transition-all ${
                                  node.isActive
                                    ? 'bg-coral-accent'
                                    : node.overallScore >= 80
                                    ? 'bg-emerald-400/75 group-hover:bg-emerald-400'
                                    : 'bg-amber-400/75 group-hover:bg-amber-400'
                                }`}
                                style={{ height: `${heightPct}%` }}
                              />
                            </div>
                            <span className="text-[9px] font-mono text-brand-muted">
                              #{node.sessionNumber}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {enrichedSessions.length === 0 ? (
                    <div className="p-8 rounded-3xl bg-charcoal-850/60 border border-brand-border text-center space-y-2">
                      <FileText className="w-8 h-8 text-brand-muted mx-auto" />
                      <p className="font-display font-bold text-sm text-brand-primary">
                        No Saved Analysis Sessions
                      </p>
                      <p className="text-xs text-brand-secondary">
                        Upload or analyze a resume to automatically save your session history here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {enrichedSessions.map((session) => (
                        <div
                          key={session.id}
                          className={`p-4 rounded-2xl border transition-all space-y-3 ${
                            session.isActive
                              ? 'bg-coral-accent/10 border-coral-accent shadow-lg'
                              : 'bg-charcoal-850/80 border-brand-border hover:border-coral-accent/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-mono font-bold text-coral-accent">
                                  Session #{session.sessionNumber}
                                </span>
                                {session.versionLabel && (
                                  <span className="text-[10px] font-mono text-brand-secondary">
                                    · {session.versionLabel}
                                  </span>
                                )}
                              </div>

                              <h4 className="font-display font-black text-base text-brand-primary truncate">
                                {session.candidateName}
                              </h4>
                              <p className="text-xs text-coral-accent font-semibold truncate">
                                {session.targetRole}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span
                                className={`font-display font-black text-2xl ${
                                  session.overallScore >= 80
                                    ? 'text-emerald-400'
                                    : session.overallScore >= 65
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                {session.overallScore}%
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                if (onSelectSession) onSelectSession(session);
                              }}
                              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                session.isActive
                                  ? 'bg-coral-accent/20 text-coral-accent border border-coral-accent/40'
                                  : 'btn-coral text-charcoal-950 shadow-md hover:scale-[1.01]'
                              }`}
                            >
                              <Layers className="w-3.5 h-3.5" />
                              <span>
                                {session.isActive ? 'Viewing This Session' : 'Switch to Session'}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenVersionCreator(session)}
                              className="px-2.5 py-2 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold cursor-pointer"
                              title="Save New Rewrite Version of This Resume"
                            >
                              + Version
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                playClickSound();
                                if (onRequestExportPdf) {
                                  onRequestExportPdf(session);
                                  return;
                                }
                                try {
                                  const exported = exportAnalysisToPdf(session);
                                  playSuccessSound();
                                  if (showToast) {
                                    showToast(`Exported PDF: ${exported.safeFilename}`, 'success');
                                  }
                                } catch {
                                  if (showToast) showToast('Failed to export PDF.', 'error');
                                }
                              }}
                              className="p-2 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-emerald-500/30 text-emerald-400 transition-all cursor-pointer"
                              title="Export to PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>

                            {onDeleteSession && (
                              <button
                                type="button"
                                onClick={(e) => onDeleteSession(session.id, session.candidateName, e)}
                                className="p-2 rounded-xl bg-charcoal-900 hover:bg-rose-900/30 border border-brand-border text-brand-muted hover:text-rose-400 transition-all cursor-pointer"
                                title="Delete Session"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-brand-border bg-charcoal-950/80 flex items-center justify-between text-xs font-mono text-brand-muted">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Auto-synced to browser localStorage</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onClose();
                }}
                className="px-4 py-1.5 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 text-brand-primary font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
