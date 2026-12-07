import React, { useState, useMemo, useEffect } from 'react';
import {
  Columns,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileDown,
  ShieldCheck,
  Layers
} from 'lucide-react';
import { compareTwoResumeAnalyses } from '../../utils/resumeAnalytics';
import MetricExplainerTooltip from './MetricExplainerTooltip';

export default function ResumeSplitComparisonView({
  resumes = [],
  onOpenPdfModal
}) {
  const safeResumes = useMemo(() => (Array.isArray(resumes) ? resumes : []), [resumes]);

  const [leftId, setLeftId] = useState(() => safeResumes[1]?.id || safeResumes[0]?.id || '');
  const [rightId, setRightId] = useState(() => safeResumes[0]?.id || '');

  useEffect(() => {
    if (safeResumes.length === 0) return;
    const leftExists = safeResumes.some((r) => r.id === leftId);
    const rightExists = safeResumes.some((r) => r.id === rightId);

    if (!rightExists) {
      setRightId(safeResumes[0].id);
    }
    if (!leftExists) {
      const fallbackLeft = safeResumes.length > 1 ? safeResumes[1].id : safeResumes[0].id;
      setLeftId(fallbackLeft);
    }
  }, [safeResumes, leftId, rightId]);

  const leftResume = useMemo(
    () => safeResumes.find((r) => r.id === leftId) || safeResumes[1] || safeResumes[0] || null,
    [safeResumes, leftId]
  );

  const rightResume = useMemo(
    () => safeResumes.find((r) => r.id === rightId) || safeResumes[0] || null,
    [safeResumes, rightId]
  );

  const comparison = useMemo(() => {
    if (!leftResume || !rightResume) return null;
    return compareTwoResumeAnalyses(leftResume, rightResume);
  }, [leftResume, rightResume]);

  const handleSwapResumes = () => {
    const prevLeft = leftId;
    setLeftId(rightId);
    setRightId(prevLeft);
  };

  if (!comparison || safeResumes.length === 0) {
    return null;
  }

  const {
    left,
    right,
    overallScoreDelta,
    dimensionDeltas,
    sharedSkills,
    leftUniqueSkills,
    rightUniqueSkills,
    resolvedGaps
  } = comparison;

  const formatDeltaBadge = (delta) => {
    if (delta > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <TrendingUp className="w-3.5 h-3.5" />
          +{delta} pts
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
          <TrendingDown className="w-3.5 h-3.5" />
          {delta} pts
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-gray-500/10 text-gray-600 dark:text-gray-400 border border-gray-500/20">
        <Minus className="w-3.5 h-3.5" />
        0 pts
      </span>
    );
  };

  return (
    <section
      id="split-screen-comparison-section"
      aria-label="Split-Screen Resume Analysis Comparison"
      data-testid="resume-split-comparison-view"
      className="glass-panel rounded-2xl p-6 border border-gray-300 dark:border-white/10 shadow-xl space-y-6"
    >
      {/* Header & Selector Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-gray-200 dark:border-white/10">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Columns className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Split-Screen Resume Analysis Comparison
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  Side-by-Side Diff
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Select any two resume analyses to compare multidimensional skill scores, shared stack, and gap assessments side-by-side.
              </p>
            </div>
          </div>
        </div>

        {/* Selector Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex flex-col">
            <label
              htmlFor="compare-left-select"
              className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1"
            >
              Baseline Resume (Left / A)
            </label>
            <select
              id="compare-left-select"
              aria-label="Select Baseline Resume A"
              data-testid="compare-left-select"
              value={leftResume?.id || ''}
              onChange={(e) => setLeftId(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-[#0D1322] text-gray-900 dark:text-white border border-amber-500/30 focus:outline-none focus:border-amber-500"
            >
              {safeResumes.map((res) => (
                <option key={`left-${res.id}`} value={res.id}>
                  {res.candidateName} — {res.overallScore}% ({res.targetRole})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwapResumes}
            aria-label="Swap Baseline and Target Resumes"
            data-testid="swap-comparison-resumes-btn"
            title="Swap Resume A and Resume B"
            className="mt-0 sm:mt-4 px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-white/10 transition-colors flex items-center justify-center gap-1.5 shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-500" />
            <span>Swap A ⇄ B</span>
          </button>

          <div className="flex flex-col">
            <label
              htmlFor="compare-right-select"
              className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1"
            >
              Target Resume (Right / B)
            </label>
            <select
              id="compare-right-select"
              aria-label="Select Target Resume B"
              data-testid="compare-right-select"
              value={rightResume?.id || ''}
              onChange={(e) => setRightId(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-[#0D1322] text-gray-900 dark:text-white border border-indigo-500/30 focus:outline-none focus:border-indigo-500"
            >
              {safeResumes.map((res) => (
                <option key={`right-${res.id}`} value={res.id}>
                  {res.candidateName} — {res.overallScore}% ({res.targetRole})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 1. Split-Screen Candidate Score Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Resume Card (A) */}
        <div
          data-testid="comparison-card-left"
          className="p-5 rounded-2xl bg-amber-500/[0.04] dark:bg-amber-500/[0.03] border border-amber-500/25 flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 mb-1.5">
                Resume A • Baseline
              </span>
              <h4 className="text-base font-bold text-gray-900 dark:text-white">
                {left.candidateName}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {left.targetRole} • <span className="font-mono">{left.filename}</span>
              </p>
            </div>

            <div className="text-right">
              <MetricExplainerTooltip
                metricKey="overall"
                scoreValue={left.overallScore}
                position="left"
              >
                <div>
                  <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                    {left.overallScore}%
                  </div>
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    {left.scoreRating}
                  </span>
                </div>
              </MetricExplainerTooltip>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-amber-500/15 text-xs">
            <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
              <span>
                <strong>{left.skills.length}</strong> Verified Skills
              </span>
              <span>•</span>
              <span>
                <strong>{left.gaps.length}</strong> Identified Gaps
              </span>
            </div>

            {onOpenPdfModal && (
              <button
                type="button"
                onClick={() => onOpenPdfModal(leftResume)}
                data-testid="export-left-resume-pdf-btn"
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-white/5 hover:bg-amber-500/10 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-white/10 transition-colors flex items-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5 text-amber-500" />
                Export to PDF
              </button>
            )}
          </div>
        </div>

        {/* Right Resume Card (B) */}
        <div
          data-testid="comparison-card-right"
          className="p-5 rounded-2xl bg-indigo-500/[0.04] dark:bg-indigo-500/[0.04] border border-indigo-500/30 flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25">
                  Resume B • Comparison Target
                </span>
                {formatDeltaBadge(overallScoreDelta)}
              </div>
              <h4 className="text-base font-bold text-gray-900 dark:text-white">
                {right.candidateName}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {right.targetRole} • <span className="font-mono">{right.filename}</span>
              </p>
            </div>

            <div className="text-right">
              <MetricExplainerTooltip
                metricKey="overall"
                scoreValue={right.overallScore}
                position="left"
              >
                <div>
                  <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    {right.overallScore}%
                  </div>
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    {right.scoreRating}
                  </span>
                </div>
              </MetricExplainerTooltip>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-indigo-500/15 text-xs">
            <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
              <span>
                <strong>{right.skills.length}</strong> Verified Skills
              </span>
              <span>•</span>
              <span>
                <strong>{right.gaps.length}</strong> Identified Gaps
              </span>
            </div>

            {onOpenPdfModal && (
              <button
                type="button"
                onClick={() => onOpenPdfModal(rightResume)}
                data-testid="export-right-resume-pdf-btn"
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-white/5 hover:bg-indigo-500/10 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-white/10 transition-colors flex items-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5 text-indigo-500" />
                Export to PDF
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Side-by-Side Multidimensional Skill & ATS Score Bars */}
      <div className="p-5 rounded-2xl bg-gray-50/80 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
              Dimensional Skill Score Comparison (Resume A vs. Resume B)
            </h4>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
              A: {left.candidateName}
            </span>
            <span className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" />
              B: {right.candidateName}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {dimensionDeltas.map((dim) => (
            <div key={dim.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <MetricExplainerTooltip
                  metricKey={dim.key}
                  scoreValue={dim.rightScore}
                  position="top"
                >
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {dim.label}
                  </span>
                </MetricExplainerTooltip>
                <div className="flex items-center gap-3">
                  <span className="text-amber-600 dark:text-amber-400 font-bold">
                    A: {dim.leftScore}%
                  </span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                    B: {dim.rightScore}%
                  </span>
                  {formatDeltaBadge(dim.delta)}
                </div>
              </div>

              {/* Dual Progress Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="h-2.5 w-full bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${dim.leftScore}%` }}
                  />
                </div>
                <div className="h-2.5 w-full bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                    style={{ width: `${dim.rightScore}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Side-by-Side Skill Venn Comparison (Exclusive A | Shared | Exclusive B) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Left Exclusive Skills */}
        <div className="p-4 rounded-xl bg-amber-500/[0.03] border border-amber-500/20">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Only in {left.candidateName}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
              {leftUniqueSkills.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {leftUniqueSkills.length > 0 ? (
              leftUniqueSkills.map((skill) => (
                <span
                  key={`left-only-${skill}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                >
                  {skill}
                </span>
              ))
            ) : (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                No exclusive skills outside shared stack.
              </p>
            )}
          </div>
        </div>

        {/* Shared Core Competencies */}
        <div className="p-4 rounded-xl bg-emerald-500/[0.03] border border-emerald-500/20">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Shared Core Stack
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              {sharedSkills.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {sharedSkills.length > 0 ? (
              sharedSkills.map((skill) => (
                <span
                  key={`shared-${skill}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                >
                  {skill}
                </span>
              ))
            ) : (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Distinct technical stacks with 0 overlapping keywords.
              </p>
            )}
          </div>
        </div>

        {/* Right Exclusive Skills */}
        <div className="p-4 rounded-xl bg-indigo-500/[0.04] border border-indigo-500/25">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Only in {right.candidateName}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              {rightUniqueSkills.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rightUniqueSkills.length > 0 ? (
              rightUniqueSkills.map((skill) => (
                <span
                  key={`right-only-${skill}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25"
                >
                  {skill}
                </span>
              ))
            ) : (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                No exclusive skills outside shared stack.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 4. Side-by-Side Gap Assessments & Resolution Diff */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Resume Gap Assessment */}
        <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Resume A Gap Assessments ({left.candidateName})
            </h5>
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              {left.gaps.length} {left.gaps.length === 1 ? 'Gap' : 'Gaps'}
            </span>
          </div>

          <div className="space-y-2.5">
            {left.gaps.map((gap, idx) => {
              const isResolvedInRight = resolvedGaps.some((rg) => rg.title === gap.title);
              return (
                <div
                  key={`left-gap-${idx}`}
                  className="p-3 rounded-xl bg-white dark:bg-[#0D1322] border border-gray-200 dark:border-white/10"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-gray-900 dark:text-white">
                      {gap.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isResolvedInRight && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" />
                          Resolved in B
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          gap.severity === 'High'
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {gap.severity}
                      </span>
                    </div>
                  </div>
                  {gap.description && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                      {gap.description}
                    </p>
                  )}
                  {gap.recommendation && (
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1.5 font-medium">
                      Fix: {gap.recommendation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Resume Gap Assessment */}
        <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-500" />
              Resume B Gap Assessments ({right.candidateName})
            </h5>
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              {right.gaps.length} {right.gaps.length === 1 ? 'Gap' : 'Gaps'}
            </span>
          </div>

          <div className="space-y-2.5">
            {right.gaps.map((gap, idx) => (
              <div
                key={`right-gap-${idx}`}
                className="p-3 rounded-xl bg-white dark:bg-[#0D1322] border border-gray-200 dark:border-white/10"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-gray-900 dark:text-white">
                    {gap.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                      gap.severity === 'High'
                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    {gap.severity}
                  </span>
                </div>
                {gap.description && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                    {gap.description}
                  </p>
                )}
                {gap.recommendation && (
                  <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1.5 font-medium">
                    Fix: {gap.recommendation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
