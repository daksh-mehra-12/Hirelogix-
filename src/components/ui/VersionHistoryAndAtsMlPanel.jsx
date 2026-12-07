import React, { useState, useEffect, useMemo } from 'react';
import {
  History,
  RotateCcw,
  Save,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileText,
  UploadCloud,
  Cpu,
  TrendingUp,
  Layers,
  Award,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Eye,
  Plus,
  Check
} from 'lucide-react';
import {
  computeAtsCompatibilityReport,
  buildChronologicalVersionHistory,
  buildRestoredResumeState
} from '../../utils/atsMlCompatibilityEngine';
import {
  getStoredResumes,
  saveEditedResumeTextVersion,
  restoreSavedResumeVersion
} from '../../services/resumeAnalysis';
import { playClickSound, playSuccessSound } from '../../services/sound';

// Authentic JD comparison requires user-supplied Job Description text (zero fake presets).

/**
 * 1. Version History Tab in the Resume Editor / Workspace
 * Displays a chronological list of saved versions for the current resume, allows editing and
 * saving new snapshots, and provides 1-click restoration of previous states.
 */
export function ResumeVersionHistoryTab({
  activeResume,
  externalResumeText = '',
  onSelectOrRestoreResume,
  onExternalTextChange,
  showToast
}) {
  const [storedResumes, setStoredResumes] = useState(() => getStoredResumes());
  const [selectedBaseResume, setSelectedBaseResume] = useState(
    () => activeResume || getStoredResumes()[0] || null
  );
  const [editorText, setEditorText] = useState('');
  const [versionLabelInput, setVersionLabelInput] = useState('');
  const [versionNoteInput, setVersionNoteInput] = useState('');
  const [expandedVersionId, setExpandedVersionId] = useState(null);
  const [lastRestoredBanner, setLastRestoredBanner] = useState(null);

  useEffect(() => {
    const fresh = getStoredResumes();
    setStoredResumes(fresh);
    if (activeResume) {
      setSelectedBaseResume(activeResume);
    } else if (!selectedBaseResume && fresh.length > 0) {
      setSelectedBaseResume(fresh[0]);
    }
  }, [activeResume]);

  const chronologicalVersions = useMemo(
    () => buildChronologicalVersionHistory(storedResumes, selectedBaseResume),
    [storedResumes, selectedBaseResume]
  );

  // Sync editor text when selectedBaseResume or externalResumeText changes
  useEffect(() => {
    if (externalResumeText && externalResumeText.trim()) {
      setEditorText(externalResumeText);
      return;
    }
    if (selectedBaseResume) {
      const matchingEnriched = chronologicalVersions.find(
        (v) => v.id === selectedBaseResume.id
      );
      setEditorText(
        selectedBaseResume.rawText ||
          matchingEnriched?.rawText ||
          ''
      );
    }
  }, [selectedBaseResume?.id, externalResumeText]);

  // Distinct candidate resume groups so user can inspect history for any uploaded resume
  const distinctCandidateGroups = useMemo(() => {
    const map = new Map();
    storedResumes.forEach((r) => {
      const key = r.resumeGroupId || r.candidateName || r.id;
      if (!map.has(key)) {
        map.set(key, r);
      }
    });
    return [...map.values()];
  }, [storedResumes]);

  const handleEditorChange = (val) => {
    setEditorText(val);
    if (onExternalTextChange) {
      onExternalTextChange(val);
    }
  };

  const handleSaveNewVersion = (e) => {
    e?.preventDefault();
    if (!editorText.trim()) {
      if (showToast) showToast('Resume editor text cannot be empty.', 'warning');
      return;
    }
    playSuccessSound();
    const base = selectedBaseResume || storedResumes[0] || {
      candidateName: 'Uploaded Candidate',
      filename: 'Edited_Resume.pdf'
    };
    const created = saveEditedResumeTextVersion(
      base,
      editorText,
      versionLabelInput,
      versionNoteInput
    );
    const refreshed = getStoredResumes();
    setStoredResumes(refreshed);
    setSelectedBaseResume(created);
    setVersionLabelInput('');
    setVersionNoteInput('');
    setLastRestoredBanner(null);

    if (onSelectOrRestoreResume) {
      onSelectOrRestoreResume(created);
    }
    if (showToast) {
      showToast(
        `Saved ${created.versionLabel} (${created.overallScore}% ATS Score)`,
        'success'
      );
    }
  };

  const handleRestoreVersion = (targetVer) => {
    playSuccessSound();
    const restoredState = buildRestoredResumeState(targetVer);
    const persisted = restoreSavedResumeVersion(restoredState);
    const refreshed = getStoredResumes();
    setStoredResumes(refreshed);
    setSelectedBaseResume(persisted);
    setEditorText(persisted.rawText || targetVer.rawText || '');
    if (onExternalTextChange) {
      onExternalTextChange(persisted.rawText || targetVer.rawText || '');
    }
    setLastRestoredBanner({
      version: targetVer.displayVersion,
      title: targetVer.versionTitle,
      score: targetVer.overallScore,
      restoredAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    });
    if (onSelectOrRestoreResume) {
      onSelectOrRestoreResume(persisted);
    }
    if (showToast) {
      showToast(
        `Restored resume state to ${targetVer.displayVersion} (${targetVer.overallScore}% ATS Score)`,
        'success'
      );
    }
  };

  return (
    <div
      data-testid="resume-version-history-tab"
      className="space-y-6"
    >
      {/* Top Header & Resume Series Selector */}
      <div className="p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-coral-accent/15 border border-coral-accent/30 text-coral-accent text-[10px] font-mono font-bold uppercase tracking-wider">
            <History className="w-3 h-3" />
            <span>CHRONOLOGICAL VERSION CONTROL & STATE RESTORATION</span>
          </div>
          <h4 className="font-display font-black text-xl text-brand-primary">
            Resume Version History ({chronologicalVersions.length} Saved State{chronologicalVersions.length === 1 ? '' : 's'})
          </h4>
          <p className="text-xs text-brand-secondary">
            Inspect the chronological evolution of your resume, edit and commit new snapshots, or restore any previous version state.
          </p>
        </div>

        {/* Resume Series Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-mono uppercase text-brand-muted font-bold">
            Active Document:
          </span>
          {distinctCandidateGroups.map((grp) => {
            const isSelected =
              (selectedBaseResume?.resumeGroupId &&
                selectedBaseResume.resumeGroupId === grp.resumeGroupId) ||
              selectedBaseResume?.candidateName === grp.candidateName;
            return (
              <button
                key={grp.id}
                type="button"
                data-testid={`version-group-select-${grp.id}`}
                onClick={() => {
                  playClickSound();
                  setSelectedBaseResume(grp);
                  setLastRestoredBanner(null);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                  isSelected
                    ? 'btn-coral text-charcoal-950 border-coral-accent shadow-sm'
                    : 'bg-charcoal-900 hover:bg-charcoal-800 text-brand-secondary border-brand-border'
                }`}
              >
                {grp.candidateName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Restored State Confirmation Banner */}
      {lastRestoredBanner && (
        <div
          data-testid="restored-state-banner"
          className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs text-emerald-300 font-mono">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong>RESTORED STATE ACTIVE:</strong> Reverted editor & analysis state to{' '}
              <strong className="text-white">{lastRestoredBanner.title}</strong> ({lastRestoredBanner.score}% ATS Score) at {lastRestoredBanner.restoredAt}.
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold uppercase">
            {lastRestoredBanner.version} Active
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Chronological Timeline of Saved Versions */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-mono uppercase tracking-wider text-brand-muted font-bold">
              Chronological Timeline (Oldest v1.0 ➔ Latest)
            </span>
            <span className="text-[11px] font-mono text-coral-accent">
              Click "Restore State" on any version to revert
            </span>
          </div>

          <div
            data-testid="chronological-version-list"
            className="space-y-3"
          >
            {chronologicalVersions.length === 0 && (
              <div className="p-8 rounded-2xl bg-charcoal-900/80 border border-brand-border text-center space-y-2">
                <History className="w-7 h-7 text-coral-accent mx-auto opacity-80" />
                <p className="text-sm font-display font-bold text-brand-primary">
                  No Saved Resume Versions Yet
                </p>
                <p className="text-xs text-brand-secondary max-w-md mx-auto">
                  Upload a resume on the Dashboard or paste your resume in the editor on the right to commit your first snapshot.
                </p>
              </div>
            )}
            {chronologicalVersions.map((ver, idx) => {
              const isCurrent = selectedBaseResume?.id === ver.id;
              const isExpanded = expandedVersionId === ver.id;

              return (
                <div
                  key={ver.id}
                  data-testid={`chronological-version-card-${ver.id}`}
                  className={`p-4 rounded-2xl border transition-all space-y-3 ${
                    isCurrent
                      ? 'bg-charcoal-850 border-coral-accent shadow-lg ring-1 ring-coral-accent/30'
                      : 'bg-charcoal-900/80 border-brand-border hover:border-coral-accent/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-charcoal-800 border border-brand-border text-[10px] font-mono font-bold text-brand-secondary">
                          #{ver.chronologicalOrder}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-coral-accent/15 border border-coral-accent/30 text-coral-accent text-xs font-mono font-black">
                          {ver.displayVersion}
                        </span>
                        {isCurrent && (
                          <span
                            data-testid={`active-version-indicator-${ver.id}`}
                            className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[10px] font-mono font-bold uppercase"
                          >
                            ✓ Current Active State
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-brand-muted">
                          {new Date(ver.analyzedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>

                      <h5 className="font-display font-bold text-sm text-brand-primary">
                        {ver.versionTitle}
                      </h5>
                      <p className="text-xs text-brand-secondary">
                        {ver.versionNote}
                      </p>
                    </div>

                    {/* Score & Delta Badge */}
                    <div className="flex items-center gap-2 shrink-0">
                      {idx > 0 && (
                        <span
                          className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border ${
                            ver.scoreDelta > 0
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : ver.scoreDelta < 0
                              ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              : 'bg-charcoal-800 text-brand-muted border-brand-border'
                          }`}
                        >
                          {ver.scoreDelta > 0 ? `+${ver.scoreDelta} pts` : `${ver.scoreDelta} pts`}
                        </span>
                      )}
                      <div className="px-3 py-1 rounded-xl bg-charcoal-800 border border-brand-border text-center">
                        <span className="font-mono font-black text-sm text-coral-accent block">
                          {ver.overallScore}%
                        </span>
                        <span className="text-[9px] font-mono text-brand-muted uppercase block">
                          ATS Score
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Skills & Word Count Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-brand-border/50 text-[11px] font-mono">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-brand-muted">
                        {ver.skills?.count || (ver.skills?.all || []).length} Skills • {ver.wordCount} Words
                      </span>
                      {ver.addedSkills?.length > 0 && (
                        <span className="text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                          +{ver.addedSkills.slice(0, 3).join(', ')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setExpandedVersionId(isExpanded ? null : ver.id);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-brand-border text-brand-secondary text-[10px] font-mono flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3 h-3 text-coral-accent" />
                        <span>{isExpanded ? 'Hide Snapshot' : 'Inspect Text'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`restore-version-btn-${ver.id}`}
                        onClick={() => handleRestoreVersion(ver)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          isCurrent
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'btn-coral text-charcoal-950 shadow-sm hover:scale-105'
                        }`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{isCurrent ? 'Reload State' : 'Restore State'}</span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2">
                      <pre className="p-3 rounded-xl bg-charcoal-950 border border-brand-border text-[11px] font-mono text-brand-secondary whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {ver.rawText}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Resume State Editor & Snapshot Committer */}
        <div
          data-testid="version-history-editor-box"
          className="lg:col-span-5 p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border space-y-4 shadow-xl sticky top-24"
        >
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <div>
              <h5 className="font-display font-bold text-base text-brand-primary flex items-center gap-2">
                <FileText className="w-4 h-4 text-coral-accent" />
                <span>Live Resume State Editor</span>
              </h5>
              <p className="text-[11px] text-brand-secondary">
                Edit your current resume state and save a new chronological version.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-charcoal-900 border border-brand-border text-[10px] font-mono text-coral-accent font-bold">
              {editorText.trim().split(/\s+/).filter(Boolean).length} words
            </span>
          </div>

          <form onSubmit={handleSaveNewVersion} className="space-y-3">
            <div>
              <label className="text-[11px] font-mono text-brand-secondary block mb-1">
                Version Label (Optional)
              </label>
              <input
                type="text"
                data-testid="version-snapshot-label-input"
                value={versionLabelInput}
                onChange={(e) => setVersionLabelInput(e.target.value)}
                placeholder={`e.g. v${chronologicalVersions.length + 1}.0 — Added Kubernetes & Metrics`}
                className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs font-mono text-brand-primary placeholder:text-brand-muted focus:border-coral-accent/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] font-mono text-brand-secondary block mb-1">
                Resume Content State (Restored or Edited)
              </label>
              <textarea
                rows={10}
                data-testid="version-snapshot-editor-textarea"
                value={editorText}
                onChange={(e) => handleEditorChange(e.target.value)}
                placeholder="Edit your resume text, skills, and quantified bullet points here..."
                className="w-full p-3 rounded-2xl bg-charcoal-900 border border-brand-border text-xs font-mono text-brand-primary placeholder:text-brand-muted resize-none focus:border-coral-accent/60 focus:outline-none leading-relaxed"
              />
            </div>

            <div>
              <label className="text-[11px] font-mono text-brand-secondary block mb-1">
                Change Note (Optional)
              </label>
              <input
                type="text"
                data-testid="version-snapshot-note-input"
                value={versionNoteInput}
                onChange={(e) => setVersionNoteInput(e.target.value)}
                placeholder="Describe what changed in this version..."
                className="w-full px-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs font-mono text-brand-primary placeholder:text-brand-muted focus:border-coral-accent/60 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              data-testid="save-new-version-snapshot-btn"
              className="w-full py-3 rounded-2xl btn-coral text-charcoal-950 text-xs font-black flex items-center justify-center gap-2 shadow-lg hover:scale-[1.01] active:scale-98 transition-all cursor-pointer"
            >
              <Save className="w-4 h-4 text-charcoal-950" />
              <span>Save New Version Snapshot (v{chronologicalVersions.length + 1}.0)</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/**
 * 2. ATS Compatibility Module (Supervised ML Model + Train/Test Verification + Keyword Alignment)
 * Computes a percentage score based on how well the resume keywords align with the uploaded
 * job description and highlights specific areas for improvement.
 */
export function AtsCompatibilityMlModule({
  activeResume,
  externalResumeText = '',
  externalJdText = '',
  onResumeVersionUpdated,
  showToast
}) {
  const [jdText, setJdText] = useState(() => externalJdText?.trim() || '');
  const [localResumeText, setLocalResumeText] = useState('');
  const [uploadedJdFileName, setUploadedJdFileName] = useState('');
  const [appliedImprovementIds, setAppliedImprovementIds] = useState([]);

  useEffect(() => {
    if (externalJdText && externalJdText.trim()) {
      setJdText(externalJdText);
    }
  }, [externalJdText]);

  useEffect(() => {
    if (externalResumeText && externalResumeText.trim()) {
      setLocalResumeText(externalResumeText);
    } else if (activeResume?.rawText) {
      setLocalResumeText(activeResume.rawText);
    } else {
      setLocalResumeText('');
    }
  }, [activeResume, externalResumeText]);

  const hasInputs = localResumeText.trim().length >= 15 && jdText.trim().length >= 15;

  const report = useMemo(
    () => (hasInputs ? computeAtsCompatibilityReport(localResumeText, jdText, activeResume) : null),
    [hasInputs, localResumeText, jdText, activeResume]
  );

  const handleJdFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playClickSound();
    try {
      const text = await file.text();
      if (text && text.trim().length > 10) {
        setJdText(text.trim());
        setUploadedJdFileName(file.name);
        if (showToast) {
          showToast(`Loaded Job Description from "${file.name}"`, 'success');
        }
      }
    } catch {
      if (showToast) {
        showToast('Could not read Job Description file.', 'error');
      }
    }
  };

  const handleApplyImprovement = (improvement) => {
    playSuccessSound();
    const updatedText = `${localResumeText.trim()}\n${improvement.suggestedAppendText.trim()}`;
    setLocalResumeText(updatedText);
    setAppliedImprovementIds((prev) => [...prev, improvement.id]);

    const base = activeResume || getStoredResumes()[0] || {
      candidateName: 'Uploaded Candidate',
      filename: 'ATS_Optimized_Resume.pdf'
    };
    const savedVer = saveEditedResumeTextVersion(
      base,
      updatedText,
      `ATS ML Fix — ${improvement.category}`,
      `Applied "${improvement.title}" (+${improvement.estimatedScoreGain}% projected ATS gain)`
    );

    if (onResumeVersionUpdated) {
      onResumeVersionUpdated(savedVer, updatedText);
    }
    if (showToast) {
      showToast(
        `Applied "${improvement.title}" & saved ${savedVer.versionLabel}!`,
        'success'
      );
    }
  };

  return (
    <div
      data-testid="ats-compatibility-ml-module"
      className="space-y-6"
    >
      {/* Top Banner: Keyword Alignment & Job Description Input */}
      <div className="p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-coral-accent/15 border border-coral-accent/30 text-coral-accent text-[10px] font-mono font-bold uppercase tracking-wider">
              <Cpu className="w-3 h-3" />
              <span>DETERMINISTIC TF-IDF &amp; KEYWORD ALIGNMENT ENGINE</span>
            </div>
            <h4 className="font-display font-black text-xl text-brand-primary">
              ATS Keyword Alignment &amp; Compatibility Scoring
            </h4>
            <p className="text-xs text-brand-secondary">
              Computes a deterministic compatibility score directly from your actual resume text and your pasted or uploaded Job Description.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-1.5 rounded-xl btn-coral text-charcoal-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer shadow-sm">
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload JD File</span>
              <input
                type="file"
                accept=".txt,.md"
                onChange={handleJdFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Target Job Description Textarea */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-brand-secondary font-bold">
              Target Job Description {uploadedJdFileName ? `(${uploadedJdFileName})` : ''}:
            </span>
            <span className="text-brand-muted">
              {report ? `${report.totalJdKeywords} ATS Keywords Extracted from JD` : 'Paste a JD below to score alignment'}
            </span>
          </div>
          <textarea
            rows={4}
            data-testid="ats-ml-jd-textarea"
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste or upload the target Job Description to compute authentic keyword alignment..."
            className="w-full p-3.5 rounded-2xl bg-charcoal-900 border border-brand-border text-xs font-mono text-brand-primary placeholder:text-brand-muted resize-none focus:border-coral-accent/60 focus:outline-none"
          />
        </div>
      </div>

      {!report ? (
        <div
          data-testid="ats-compatibility-empty-state"
          className="p-10 rounded-3xl bg-charcoal-900/90 border border-brand-border text-center space-y-2.5 shadow-xl"
        >
          <Cpu className="w-8 h-8 text-coral-accent mx-auto opacity-85" />
          <h5 className="font-display font-bold text-base text-brand-primary">
            {localResumeText.trim().length < 15
              ? 'Upload or Paste a Resume First'
              : 'Paste a Target Job Description Above'}
          </h5>
          <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
            {localResumeText.trim().length < 15
              ? 'No resume text is loaded yet. Upload a PDF/DOCX on the Dashboard or paste your resume in the Resume Editor tab, then paste your target JD above.'
              : 'Paste a real Job Description above (at least 15 characters) to compute exact keyword overlap, TF-IDF cosine similarity, and prioritized improvements.'}
          </p>
        </div>
      ) : (
      <>
      {/* Main Score HUD & 6-Feature Vector Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Compatibility Percentage Dial & Pass Telemetry */}
        <div className="lg:col-span-4 p-6 rounded-3xl bg-charcoal-900/90 border border-brand-border flex flex-col justify-between space-y-4 shadow-xl">
          <div className="text-center space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-brand-muted font-bold">
              ML ATS COMPATIBILITY SCORE
            </span>
            <div className="w-32 h-32 mx-auto rounded-full border-4 border-coral-accent/50 bg-charcoal-850 flex flex-col items-center justify-center shadow-2xl">
              <span
                data-testid="ats-ml-compatibility-score"
                className="font-display font-black text-4xl text-coral-accent"
              >
                {report.compatibilityScore}%
              </span>
              <span className="text-[10px] font-mono text-brand-muted">
                / 100 Match
              </span>
            </div>
            <div className="pt-1">
              <span
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold inline-block ${
                  report.compatibilityScore >= 80
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : report.compatibilityScore >= 65
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                }`}
              >
                {report.compatibilityTier}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-brand-border text-center font-mono">
            <div className="p-2.5 rounded-xl bg-charcoal-850 border border-brand-border">
              <span className="text-[9px] text-brand-muted uppercase block">Keyword Match</span>
              <span className="text-sm font-black text-emerald-400">{report.keywordOverlapPct}%</span>
            </div>
            <div className="p-2.5 rounded-xl bg-charcoal-850 border border-brand-border">
              <span className="text-[9px] text-brand-muted uppercase block">TF-IDF Cosine</span>
              <span className="text-sm font-black text-coral-accent">{report.tfIdfCosinePct}%</span>
            </div>
            <div className="p-2.5 rounded-xl bg-charcoal-850 border border-brand-border">
              <span className="text-[9px] text-brand-muted uppercase block">Pass Prob.</span>
              <span className="text-sm font-black text-brand-primary">{report.passProbability}%</span>
            </div>
          </div>
        </div>

        {/* Right: 6-Dimensional Feature Breakdown */}
        <div className="lg:col-span-8 p-6 rounded-3xl bg-charcoal-900/90 border border-brand-border space-y-4 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
            <div>
              <h5 className="font-display font-bold text-base text-brand-primary">
                6-Dimensional Compatibility Breakdown
              </h5>
              <p className="text-xs text-brand-secondary">
                Each dimension is extracted directly from your resume and pasted Job Description.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {report.featureBreakdown.map((feat) => (
              <div
                key={feat.key}
                className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-brand-primary">{feat.label}</span>
                  <span className="font-mono font-bold text-coral-accent">
                    {feat.percentageScore}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-charcoal-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-coral-accent transition-all duration-300"
                    style={{ width: `${feat.percentageScore}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-brand-muted">
                  <span>ML Weight w = {feat.weight} ({feat.relativeImportancePct}%)</span>
                  <span className="text-emerald-400">+{feat.pointContribution} pts</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Matched vs. Missing Keywords Alignment Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Matched JD Keywords */}
        <div className="p-5 rounded-3xl bg-charcoal-900/90 border border-emerald-500/30 space-y-3 shadow-lg">
          <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-display font-bold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span>Matched JD Keywords in Resume ({report.matchedKeywords.length})</span>
            </div>
            <span className="text-[10px] font-mono text-brand-muted uppercase">
              Verified Term Frequency
            </span>
          </div>

          <div
            data-testid="ats-matched-keywords-list"
            className="flex flex-wrap gap-1.5"
          >
            {report.matchedKeywords.length === 0 ? (
              <span className="text-xs font-mono text-brand-muted">
                No matching keywords detected between current resume and JD.
              </span>
            ) : (
              report.matchedKeywords.map((item) => (
                <span
                  key={item.token}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-semibold"
                >
                  <span>✓ {item.keyword}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-charcoal-900 text-emerald-400">
                    {item.resumeCount}x in CV / {item.jdCount}x in JD
                  </span>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Missing JD Keywords */}
        <div className="p-5 rounded-3xl bg-charcoal-900/90 border border-amber-500/30 space-y-3 shadow-lg">
          <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
            <div className="flex items-center gap-2 text-amber-400 font-display font-bold text-sm">
              <AlertTriangle className="w-4 h-4" />
              <span>Missing JD Keywords ({report.missingKeywords.length})</span>
            </div>
            <span className="text-[10px] font-mono text-brand-muted uppercase">
              Ranked by TF-IDF Weight
            </span>
          </div>

          <div
            data-testid="ats-missing-keywords-list"
            className="flex flex-wrap gap-1.5"
          >
            {report.missingKeywords.length === 0 ? (
              <span className="text-xs font-mono text-emerald-400">
                100% of extracted JD keywords are present in your resume!
              </span>
            ) : (
              report.missingKeywords.map((item) => (
                <span
                  key={item.token}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-mono font-semibold ${
                    item.priority === 'Critical'
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  }`}
                >
                  <span>⚠ {item.keyword}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-charcoal-900 text-brand-muted">
                    {item.priority} ({item.jdCount}x in JD)
                  </span>
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Specific Areas for Improvement with 1-Click Apply */}
      <div
        data-testid="ats-ml-improvements-list"
        className="p-6 rounded-3xl bg-charcoal-900/90 border border-brand-border space-y-4 shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
          <div>
            <h5 className="font-display font-bold text-lg text-brand-primary flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-coral-accent" />
              <span>Specific Areas for Improvement ({report.areasForImprovement.length})</span>
            </h5>
            <p className="text-xs text-brand-secondary">
              Actionable recommendations prioritized by the ML model's feature weights to maximize your ATS compatibility score.
            </p>
          </div>
          <span className="text-xs font-mono text-coral-accent font-bold">
            1-Click Apply & Auto-Save Version
          </span>
        </div>

        {report.areasForImprovement.length === 0 ? (
          <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center text-xs font-mono text-emerald-300">
            Your resume meets all keyword, TF-IDF density, metric quantification, and structural benchmarks for this Job Description!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {report.areasForImprovement.map((item) => {
              const isApplied = appliedImprovementIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  data-testid={`ats-improvement-card-${item.id}`}
                  className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                          item.priority === 'Critical'
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : item.priority === 'High'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30'
                        }`}
                      >
                        {item.priority} • {item.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-bold">
                        +{item.estimatedScoreGain}% Est. ATS Boost
                      </span>
                    </div>

                    <h6 className="font-display font-bold text-sm text-brand-primary">
                      {item.title}
                    </h6>
                    <div className="text-[11px] font-mono text-coral-accent">
                      Current Signal: {item.currentMetric}
                    </div>
                    <p className="text-xs text-brand-secondary leading-relaxed">
                      {item.description}
                    </p>
                    <div className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border/70 text-[11px] text-brand-primary">
                      <strong className="text-coral-accent">Recommendation:</strong> {item.actionableFix}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`ats-apply-improvement-btn-${item.id}`}
                    onClick={() => handleApplyImprovement(item)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isApplied
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'btn-coral text-charcoal-950 shadow-md hover:scale-[1.01]'
                    }`}
                  >
                    {isApplied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Applied & Saved to Version History</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Apply Fix & Save New Version</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
