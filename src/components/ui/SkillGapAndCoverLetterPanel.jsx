import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Download,
  FileText,
  Sparkles,
  Target,
  Wand2,
  Briefcase,
  Building2,
  UserCheck
} from 'lucide-react';
import {
  compareSkillsAgainstRoleStandards,
  generatePersonalizedCoverLetter
} from '../../utils/skillGapAndCoverLetter';
import { playClickSound, playSuccessSound } from '../../services/sound';

export function SkillGapTabPanel({
  resumeAnalysis,
  externalJdText = '',
  showToast
}) {
  const [selectedRoleBenchmark, setSelectedRoleBenchmark] = useState(
    resumeAnalysis?.targetRole || 'Full Stack AI Engineer'
  );
  const [priorityFilter, setPriorityFilter] = useState('all'); // 'all' | 'Critical' | 'High'
  const [copiedKeyword, setCopiedKeyword] = useState('');

  useEffect(() => {
    if (resumeAnalysis?.targetRole) {
      setSelectedRoleBenchmark(resumeAnalysis.targetRole);
    }
  }, [resumeAnalysis?.id, resumeAnalysis?.targetRole]);

  const gapReport = useMemo(
    () =>
      compareSkillsAgainstRoleStandards(
        resumeAnalysis,
        selectedRoleBenchmark,
        externalJdText
      ),
    [resumeAnalysis, selectedRoleBenchmark, externalJdText]
  );

  const filteredMissingKeywords = useMemo(() => {
    if (priorityFilter === 'all') return gapReport.missingKeywords;
    return gapReport.missingKeywords.filter((k) => k.priority === priorityFilter);
  }, [gapReport.missingKeywords, priorityFilter]);

  const handleCopySnippet = (keyword, snippet) => {
    playClickSound();
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(snippet).catch(() => {});
    }
    setCopiedKeyword(keyword);
    if (showToast) {
      showToast(`Copied "${keyword}" resume bullet integration to clipboard!`, 'success');
    }
    setTimeout(() => setCopiedKeyword(''), 2500);
  };

  return (
    <div
      data-testid="skill-gap-tab-panel"
      className="space-y-6"
    >
      {/* Top Control & Role Benchmark Bar */}
      <div className="p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <Target className="w-4 h-4" />
            </span>
            <h4 className="font-display font-black text-lg text-brand-primary">
              Skill Gap vs. Industry Role Standards
            </h4>
          </div>
          <p className="text-xs text-brand-secondary max-w-2xl">
            {gapReport.benchmarkSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label
            htmlFor="skill-gap-role-select"
            className="text-[10px] font-mono uppercase text-brand-muted font-bold"
          >
            Target Role Standard:
          </label>
          <select
            id="skill-gap-role-select"
            data-testid="skill-gap-role-select"
            value={gapReport.resolvedRoleTitle}
            onChange={(e) => {
              playClickSound();
              setSelectedRoleBenchmark(e.target.value);
            }}
            className="px-3.5 py-2 rounded-xl bg-charcoal-900 border border-coral-accent/40 text-xs font-mono font-bold text-coral-accent focus:outline-none focus:border-coral-accent cursor-pointer"
          >
            {gapReport.availableRoleBenchmarks.map((roleTitle) => (
              <option key={roleTitle} value={roleTitle}>
                {roleTitle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase text-brand-muted block">
            Industry Standard Fit
          </span>
          <span
            data-testid="skill-gap-coverage-score"
            className={`font-display font-black text-2xl ${
              gapReport.coverageScore >= 70
                ? 'text-emerald-400'
                : gapReport.coverageScore >= 50
                ? 'text-coral-accent'
                : 'text-amber-400'
            }`}
          >
            {gapReport.coverageScore}%
          </span>
          <span className="text-[10px] font-mono text-brand-secondary block">
            Role Benchmark Match
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase text-brand-muted block">
            Missing Keywords
          </span>
          <span
            data-testid="skill-gap-missing-count"
            className="font-display font-black text-2xl text-amber-400"
          >
            {gapReport.missingCount}
          </span>
          <span className="text-[10px] font-mono text-brand-secondary block">
            of {gapReport.totalStandards} Standard Skills
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase text-brand-muted block">
            Critical Gaps (88%+)
          </span>
          <span className="font-display font-black text-2xl text-rose-400">
            {gapReport.criticalMissingCount}
          </span>
          <span className="text-[10px] font-mono text-brand-secondary block">
            High-Frequency Blockers
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
          <span className="text-[10px] font-mono uppercase text-brand-muted block">
            Verified Standard Skills
          </span>
          <span className="font-display font-black text-2xl text-emerald-400">
            {gapReport.matchedCount}
          </span>
          <span className="text-[10px] font-mono text-brand-secondary block">
            Detected in Resume
          </span>
        </div>
      </div>

      {/* Main Split: Missing Keywords List vs Verified & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Missing Keywords List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <h5 className="font-display font-bold text-base text-brand-primary">
                Missing Industry Keywords for {gapReport.resolvedRoleTitle}
              </h5>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-charcoal-900 border border-brand-border">
              {['all', 'Critical', 'High'].map((filterKey) => (
                <button
                  key={filterKey}
                  type="button"
                  data-testid={`skill-gap-filter-${filterKey.toLowerCase()}`}
                  onClick={() => {
                    playClickSound();
                    setPriorityFilter(filterKey);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
                    priorityFilter === filterKey
                      ? 'bg-coral-accent text-charcoal-950'
                      : 'text-brand-secondary hover:text-brand-primary'
                  }`}
                >
                  {filterKey === 'all' ? `All (${gapReport.missingCount})` : filterKey}
                </button>
              ))}
            </div>
          </div>

          <div
            data-testid="skill-gap-missing-keywords-list"
            className="space-y-3 max-h-[460px] overflow-y-auto pr-1"
          >
            {filteredMissingKeywords.length === 0 ? (
              <div className="p-6 rounded-2xl bg-charcoal-850/70 border border-emerald-500/30 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                <p className="font-display font-bold text-sm text-brand-primary">
                  No Missing Keywords in This Priority Tier
                </p>
                <p className="text-xs text-brand-secondary">
                  Your resume already covers the benchmark keywords for this filter.
                </p>
              </div>
            ) : (
              filteredMissingKeywords.map((item) => {
                const isCopied = copiedKeyword === item.keyword;
                return (
                  <div
                    key={item.keyword}
                    data-testid={`missing-keyword-card-${item.keyword}`}
                    className="p-4 rounded-2xl bg-charcoal-850/90 border border-brand-border hover:border-coral-accent/40 transition-all space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono font-black text-xs">
                          + {item.keyword}
                        </span>
                        <span className="text-[10px] font-mono text-brand-muted px-2 py-0.5 rounded-md bg-charcoal-900 border border-brand-border">
                          {item.category}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-brand-secondary">
                          {item.demandPct}% Market Demand
                        </span>
                        <span
                          className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded-md ${
                            item.priority === 'Critical'
                              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                              : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {item.priority}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-charcoal-900/90 border border-brand-border/80 text-xs">
                      <p className="text-brand-secondary leading-snug">
                        <strong className="text-coral-accent font-mono text-[10px] uppercase mr-1.5">
                          Suggested Bullet:
                        </strong>
                        "{item.suggestedContext}"
                      </p>

                      <button
                        type="button"
                        data-testid={`copy-missing-keyword-${item.keyword}`}
                        onClick={() => handleCopySnippet(item.keyword, item.suggestedContext)}
                        className="px-2.5 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-coral-accent/30 text-coral-accent font-mono font-bold text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Bullet</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right 5 Cols: Category Coverage & Verified Standard Keywords */}
        <div className="lg:col-span-5 space-y-5">
          {/* Category Alignment Bars */}
          <div className="p-5 rounded-2xl bg-charcoal-850/90 border border-brand-border space-y-3.5">
            <h5 className="font-display font-bold text-sm text-brand-primary border-b border-brand-border pb-2.5">
              Domain Coverage vs. {gapReport.resolvedRoleTitle} Standard
            </h5>

            <div className="space-y-3">
              {gapReport.categoryBreakdown.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-brand-primary font-semibold">{cat.category}</span>
                    <span
                      className={
                        cat.coveragePct >= 70
                          ? 'text-emerald-400 font-bold'
                          : 'text-amber-400 font-bold'
                      }
                    >
                      {cat.matchedCount}/{cat.totalCount} ({cat.coveragePct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-charcoal-900 overflow-hidden border border-brand-border">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        cat.coveragePct >= 70 ? 'bg-emerald-400' : 'bg-coral-accent'
                      }`}
                      style={{ width: `${Math.max(8, cat.coveragePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Verified Industry Standard Keywords */}
          <div className="p-5 rounded-2xl bg-charcoal-850/90 border border-brand-border space-y-3">
            <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h5 className="font-display font-bold text-sm text-brand-primary">
                  Matched Industry Keywords
                </h5>
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-400">
                {gapReport.matchedCount} Verified
              </span>
            </div>

            <div
              data-testid="skill-gap-matched-keywords-list"
              className="flex flex-wrap gap-2"
            >
              {gapReport.matchedKeywords.map((item) => (
                <span
                  key={item.keyword}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>{item.keyword}</span>
                  <span className="text-[10px] text-emerald-400/80">({item.demandPct}%)</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CoverLetterGeneratorPanel({
  resumeAnalysis,
  initialJdText = '',
  showToast
}) {
  const [jdText, setJdText] = useState(initialJdText || '');
  const [targetRole, setTargetRole] = useState(resumeAnalysis?.targetRole || '');
  const [companyName, setCompanyName] = useState('');
  const [hiringManager, setHiringManager] = useState('Hiring Team');
  const [tone, setTone] = useState('technical'); // 'technical' | 'executive' | 'startup'
  const [customEditedText, setCustomEditedText] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiSubjectLine, setAiSubjectLine] = useState('');

  useEffect(() => {
    if (resumeAnalysis?.targetRole) {
      setTargetRole(resumeAnalysis.targetRole);
      setCustomEditedText(null);
      setAiSubjectLine('');
    }
  }, [resumeAnalysis?.id, resumeAnalysis?.targetRole]);

  const generated = useMemo(
    () =>
      generatePersonalizedCoverLetter(resumeAnalysis, {
        jdText,
        targetRole,
        companyName,
        hiringManager,
        tone
      }),
    [resumeAnalysis, jdText, targetRole, companyName, hiringManager, tone]
  );

  const displayedLetterText =
    customEditedText !== null ? customEditedText : generated.coverLetterText;

  const handleRegenerate = async () => {
    playClickSound();
    setIsGeneratingAi(true);
    try {
      const response = await fetch('/api/ai/cover-letter', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeText: resumeAnalysis?.rawText || '',
          candidateName: generated.candidateName,
          targetRole,
          companyName,
          hiringManager,
          jdText,
          tone,
          skills: resumeAnalysis?.skills?.all || []
        })
      });
      if (response.ok) {
        const data = await response.json();
        if (data?.result?.coverLetterText) {
          setCustomEditedText(data.result.coverLetterText);
          if (data.result.subjectLine) {
            setAiSubjectLine(data.result.subjectLine);
          }
          playSuccessSound();
          if (showToast) {
            showToast(`AI generated personalized ${generated.toneLabel} cover letter!`, 'success');
          }
          setIsGeneratingAi(false);
          return;
        }
      }
    } catch {
      // Fallback to deterministic synthesis
    }
    setIsGeneratingAi(false);
    playSuccessSound();
    setCustomEditedText(null);
    if (showToast) {
      showToast(
        `Generated personalized ${generated.toneLabel} cover letter for ${targetRole}!`,
        'success'
      );
    }
  };

  const handleCopyLetter = () => {
    playClickSound();
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(displayedLetterText).catch(() => {});
    }
    setIsCopied(true);
    if (showToast) {
      showToast('Copied personalized cover letter to clipboard!', 'success');
    }
    setTimeout(() => setIsCopied(false), 2500);
  };

  const handleDownloadTxt = () => {
    playClickSound();
    try {
      const blob = new Blob([displayedLetterText], {
        type: 'text/plain;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = generated.safeDownloadFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      playSuccessSound();
      if (showToast) {
        showToast(`Downloaded ${generated.safeDownloadFilename}`, 'success');
      }
    } catch {
      if (showToast) {
        showToast('Could not download cover letter file.', 'error');
      }
    }
  };

  return (
    <div
      data-testid="cover-letter-generator-panel"
      className="space-y-6"
    >
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border flex flex-col gap-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-coral-accent/15 border border-coral-accent/30 text-coral-accent">
              <Wand2 className="w-4 h-4" />
            </span>
            <h4 className="font-display font-black text-lg text-brand-primary">
              Personalized Cover Letter Generator
            </h4>
          </div>
          <p className="text-xs text-brand-secondary">
            Synthesizes a tailored cover letter weaving{' '}
            <strong className="text-brand-primary">{generated.candidateName}</strong>'s verified
            resume skills and STAR metrics directly into your target job description.
          </p>
        </div>

        {/* Tone Selector Pills */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-charcoal-900 border border-brand-border w-fit max-w-full">
          {[
            { id: 'technical', label: 'Technical & Metrics' },
            { id: 'executive', label: 'Executive & Strategic' },
            { id: 'startup', label: 'High-Growth Startup' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`cover-letter-tone-${t.id}`}
              onClick={() => {
                playClickSound();
                setTone(t.id);
                setCustomEditedText(null);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer whitespace-nowrap ${
                tone === t.id
                  ? 'bg-coral-accent text-charcoal-950 shadow-sm'
                  : 'text-brand-secondary hover:text-brand-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Column Studio: Left JD Configuration | Right Generated Cover Letter */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 5 Cols: Target JD Input & Role Metadata */}
        <div className="xl:col-span-5 p-5 rounded-3xl bg-charcoal-850/90 border border-brand-border space-y-4">
          <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
            <span className="font-display font-bold text-sm text-brand-primary flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-coral-accent" />
              <span>Target Job Description & Context</span>
            </span>
            <span className="text-[10px] font-mono text-emerald-400 font-bold">
              {generated.alignmentScore}% JD Alignment
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cover-letter-role-input"
                className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
              >
                Target Role Title
              </label>
              <div className="relative">
                <Briefcase className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                <input
                  id="cover-letter-role-input"
                  data-testid="cover-letter-role-input"
                  type="text"
                  value={targetRole}
                  onChange={(e) => {
                    setTargetRole(e.target.value);
                    setCustomEditedText(null);
                  }}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary font-semibold focus:outline-none focus:border-coral-accent"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="cover-letter-company-input"
                className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
              >
                Target Company
              </label>
              <div className="relative">
                <Building2 className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
                <input
                  id="cover-letter-company-input"
                  data-testid="cover-letter-company-input"
                  type="text"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    setCustomEditedText(null);
                  }}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary font-semibold focus:outline-none focus:border-coral-accent"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="cover-letter-manager-input"
              className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
            >
              Recipient / Hiring Manager
            </label>
            <div className="relative">
              <UserCheck className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-2.5" />
              <input
                id="cover-letter-manager-input"
                data-testid="cover-letter-manager-input"
                type="text"
                value={hiringManager}
                onChange={(e) => {
                  setHiringManager(e.target.value);
                  setCustomEditedText(null);
                }}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-primary focus:outline-none focus:border-coral-accent"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cover-letter-jd-input"
              className="block text-[10px] font-mono uppercase text-brand-muted mb-1"
            >
              Target Job Description Text
            </label>
            <textarea
              id="cover-letter-jd-input"
              data-testid="cover-letter-jd-input"
              rows={6}
              value={jdText}
              onChange={(e) => {
                setJdText(e.target.value);
                setCustomEditedText(null);
              }}
              placeholder="Paste the target job description requirements and responsibilities here..."
              className="w-full p-3 rounded-2xl bg-charcoal-900 border border-brand-border text-xs font-mono text-brand-primary focus:outline-none focus:border-coral-accent resize-none leading-relaxed"
            />
          </div>

          <button
            type="button"
            data-testid="generate-cover-letter-btn"
            onClick={handleRegenerate}
            className="w-full py-3 px-4 rounded-2xl btn-coral text-charcoal-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg hover:scale-[1.01] transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Personalized Cover Letter</span>
          </button>
        </div>

        {/* Right 7 Cols: Generated Cover Letter Preview & Export */}
        <div className="xl:col-span-7 p-5 rounded-3xl bg-charcoal-850/95 border border-coral-accent/30 space-y-4 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border pb-3">
            <div>
              <span className="text-[10px] font-mono uppercase text-coral-accent font-bold block">
                TAILORED COVER LETTER ({generated.toneLabel.toUpperCase()})
              </span>
              <h5 className="font-display font-bold text-base text-brand-primary">
                {generated.subjectLine}
              </h5>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="copy-cover-letter-btn"
                onClick={handleCopyLetter}
                className="px-3.5 py-2 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-coral-accent/40 text-coral-accent text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Letter</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="download-cover-letter-btn"
                onClick={handleDownloadTxt}
                className="px-3.5 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .TXT</span>
              </button>
            </div>
          </div>

          {/* Woven Keywords Telemetry Bar */}
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-charcoal-900/90 border border-brand-border text-[11px] font-mono">
            <span className="text-brand-muted uppercase text-[10px]">
              Resume Skills Woven In:
            </span>
            {generated.matchedJdSkills.map((sk) => (
              <span
                key={sk}
                className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold"
              >
                {sk}
              </span>
            ))}
            <span className="ml-auto text-brand-muted text-[10px]">
              {generated.wordCount} words
            </span>
          </div>

          {/* Editable Cover Letter Document Sheet */}
          <textarea
            data-testid="generated-cover-letter-output"
            rows={14}
            value={displayedLetterText}
            onChange={(e) => setCustomEditedText(e.target.value)}
            aria-label="Generated Personalized Cover Letter"
            className="w-full p-5 rounded-2xl bg-charcoal-950/90 border border-brand-border text-xs sm:text-sm font-sans text-brand-primary leading-relaxed focus:outline-none focus:border-coral-accent resize-y"
          />
        </div>
      </div>
    </div>
  );
}
