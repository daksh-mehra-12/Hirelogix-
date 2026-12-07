import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Target,
  Sparkles,
  AlertCircle,
  ArrowRight,
  Zap,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Send,
  Loader2,
  Award,
  Layers,
  GraduationCap
} from 'lucide-react';
import CircularScore from './CircularScore';
import { fetchJobMatchIntelligence } from '../../services/api';
import { playClickSound } from '../../services/sound';

export default function JobMatchIntelligence({
  job,
  profile,
  applicationStatus = null,
  onFindRecruiter,
  onOpenOutreach,
  onOptimizeResume
}) {
  const [loading, setLoading] = useState(false);
  const [matchData, setMatchData] = useState(null);
  const [selectedDimension, setSelectedDimension] = useState(null);
  const [showGapGuide, setShowGapGuide] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (!job) return;

    async function loadIntelligence() {
      setLoading(true);
      try {
        const res = await fetchJobMatchIntelligence(job, profile, applicationStatus);
        if (isMounted) {
          setMatchData(res);
        }
      } catch (err) {
        console.error("Match intelligence load failed:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadIntelligence();
    return () => {
      isMounted = false;
    };
  }, [job?.id, profile?.skills?.length, applicationStatus]);

  if (loading && !matchData) {
    return (
      <div className="p-8 rounded-3xl bg-charcoal-900/60 border border-brand-border flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="w-8 h-8 text-coral-accent animate-spin" />
        <p className="text-xs text-brand-secondary font-medium">
          Synthesizing multi-dimensional Career Intelligence from JD & Resume...
        </p>
      </div>
    );
  }

  const score = typeof matchData?.match_score === 'number' ? matchData.match_score : (typeof job?.match_score === 'number' ? job.match_score : null);
  const dimensions = matchData?.dimensions || {};
  const whyYou = matchData?.why_you || {
    strong_matches: job?.matching_skills || [],
    partial_matches: [],
    skill_gaps: job?.missing_skills || []
  };
  const advantage = matchData?.your_advantage || "Review your technical skills and resume alignment with this opportunity.";
  const gap = matchData?.biggest_gap || "Review required prerequisites to ensure full alignment.";
  const gapImprovement = matchData?.biggest_gap_improvement || "Emphasize relevant technical projects and verified skills without claiming unverified experience.";

  const hasScore = typeof score === 'number';
  const profileSkillsCount = profile?.skills?.length || 0;
  const computedResumeQuality = profileSkillsCount > 0 ? Math.min(95, 60 + profileSkillsCount * 3) : null;
  const computedProfileStrength = profileSkillsCount > 0 ? Math.min(90, 50 + profileSkillsCount * 4) : null;
  const computedOutreach = (computedResumeQuality && hasScore) ? Math.round((computedResumeQuality + score) / 2) : null;
  const computedAppReadiness = hasScore ? Math.round(((computedResumeQuality || score) * 0.3) + (score * 0.4) + ((computedProfileStrength || score) * 0.3)) : null;

  const strategy = matchData?.application_strategy || {
    recommendation_level: hasScore ? (score >= 75 ? "APPLY_NOW" : score >= 50 ? "APPLY_AFTER_IMPROVEMENTS" : "LOW_PRIORITY") : "EVALUATING",
    recommendation_title: hasScore ? (score >= 75 ? "Apply Now" : score >= 50 ? "Apply After Improvements" : "Low Priority") : "Not Analyzed",
    action_steps: [
      "Upload or verify your resume profile.",
      "Review alignment with the required skills in the job description.",
      "Connect with relevant recruiter contacts if available."
    ],
    application_readiness: computedAppReadiness,
    readiness_breakdown: {
      resume_quality: computedResumeQuality,
      jd_alignment: hasScore ? score : null,
      profile_strength: computedProfileStrength,
      outreach_readiness: computedOutreach
    }
  };
  const nextAction = matchData?.next_best_action || {
    action_type: score >= 75 ? "FIND_RECRUITER" : "OPTIMIZE_RESUME",
    title: score >= 75 ? "Connect with Relevant Recruiter" : "Tailor Resume for this Role",
    description: score >= 75
      ? "Your technical foundation is strong. Reach out to a recruiter before applying."
      : "Optimize your resume to highlight matching skills before applying.",
    button_text: score >= 75 ? "Find Recruiter" : "Optimize Resume"
  };
  const hasResumeAnalyzed = Boolean(matchData?.has_resume);
  const outreachReadiness = matchData?.outreach_readiness || {
    candidate_profile_ready: Boolean(profile?.skills?.length),
    resume_analyzed: hasResumeAnalyzed,
    job_identified: Boolean(job?.title),
    recruiter_identified: Boolean(job?.company),
    jd_analyzed: Boolean(job?.description),
    is_ready: hasResumeAnalyzed && Boolean(job?.title)
  };

  const getDimensionIcon = (key) => {
    switch (key) {
      case 'skills': return <Zap className="w-4 h-4 text-coral-accent" />;
      case 'experience': return <Briefcase className="w-4 h-4 text-brand-warning" />;
      case 'projects': return <Layers className="w-4 h-4 text-coral-accent" />;
      case 'keywords': return <Target className="w-4 h-4 text-brand-secondary" />;
      case 'education': return <GraduationCap className="w-4 h-4 text-coral-accent" />;
      case 'responsibilities': return <Award className="w-4 h-4 text-brand-warning" />;
      default: return <Sparkles className="w-4 h-4 text-coral-accent" />;
    }
  };

  const getLevelBadgeClass = (level) => {
    switch (level) {
      case 'APPLY_NOW':
        return 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30';
      case 'APPLY_AFTER_IMPROVEMENTS':
        return 'bg-brand-warning/15 text-brand-warning border border-brand-warning/30';
      default:
        return 'bg-rose-500/15 text-rose-400 border border-rose-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. WHY YOU? SECTION */}
      <div className="p-6 rounded-3xl bg-charcoal-900/80 border border-brand-border space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-border pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-coral-accent/10 border border-coral-accent/20">
              <Target className="w-5 h-5 text-coral-accent" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-black text-lg text-brand-primary">
                  🎯 WHY YOU?
                </h3>
                <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded-full bg-coral-accent/15 text-coral-accent border border-coral-accent/30">
                  Career Intelligence
                </span>
              </div>
              <p className="text-xs text-brand-secondary mt-0.5">
                {matchData?.ai_explanation || "Detailed fit analysis derived from your resume and this job posting."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-center">
            <div className="text-right">
              <span className="text-[10px] font-mono text-brand-muted block uppercase">Overall Fit</span>
              <span className="text-xs font-bold text-coral-accent">{matchData?.grade || "Evaluated"}</span>
            </div>
            <CircularScore score={score} size={48} strokeWidth={4} />
          </div>
        </div>

        {/* 3 Columns: Strong Match, Partial Match, Skill Gaps */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Strong Match */}
          <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>STRONG MATCH</span>
              <span className="text-[10px] font-mono text-brand-muted ml-auto">({whyYou.strong_matches?.length || 0})</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(whyYou.strong_matches || []).length > 0 ? (
                whyYou.strong_matches.map((sk, idx) => (
                  <span
                    key={idx}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono flex items-center gap-1"
                  >
                    <span>✓</span>
                    <span>{sk}</span>
                  </span>
                ))
              ) : (
                <p className="text-xs text-brand-muted italic">No direct matches identified.</p>
              )}
            </div>
          </div>

          {/* Partial Match */}
          <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-brand-warning">
              <span className="w-2 h-2 rounded-full bg-brand-warning"></span>
              <span>PARTIAL / RELATED</span>
              <span className="text-[10px] font-mono text-brand-muted ml-auto">({whyYou.partial_matches?.length || 0})</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(whyYou.partial_matches || []).length > 0 ? (
                whyYou.partial_matches.map((sk, idx) => (
                  <span
                    key={idx}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-brand-warning/10 border border-brand-warning/25 text-brand-warning font-mono flex items-center gap-1"
                  >
                    <span>◐</span>
                    <span>{sk}</span>
                  </span>
                ))
              ) : (
                <p className="text-xs text-brand-muted italic">No partial alias matches.</p>
              )}
            </div>
          </div>

          {/* Skill Gaps */}
          <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-400">
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              <span>SKILL GAPS</span>
              <span className="text-[10px] font-mono text-brand-muted ml-auto">({whyYou.skill_gaps?.length || 0})</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(whyYou.skill_gaps || []).length > 0 ? (
                whyYou.skill_gaps.map((sk, idx) => (
                  <span
                    key={idx}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 font-mono flex items-center gap-1"
                  >
                    <span>✕</span>
                    <span>{sk}</span>
                  </span>
                ))
              ) : (
                <p className="text-xs text-emerald-400 font-medium">✓ No major skill blockers!</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. MATCH BREAKDOWN DIMENSIONS */}
      <div className="p-6 rounded-3xl bg-charcoal-900/80 border border-brand-border space-y-4">
        <div className="flex items-center justify-between border-b border-brand-border pb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-coral-accent" />
            <h4 className="font-display font-bold text-sm text-brand-primary">
              Multi-Dimensional Match Breakdown
            </h4>
          </div>
          <span className="text-[10px] text-brand-muted font-mono">
            Click any dimension to reveal reasoning
          </span>
        </div>

        {Object.keys(dimensions).length === 0 ? (
          <div className="p-5 rounded-2xl bg-charcoal-850 border border-brand-border text-center text-xs text-brand-secondary">
            Upload a resume on the Dashboard or add skills to your profile to unlock multi-dimensional match scoring for this role.
          </div>
        ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Object.entries(dimensions).map(([dimKey, dimVal]) => {
            const isSelected = selectedDimension === dimKey;
            const dimScore = dimVal.score || 0;
            const formattedKey = dimKey.charAt(0).toUpperCase() + dimKey.slice(1);

            return (
              <button
                key={dimKey}
                type="button"
                onClick={() => {
                  playClickSound();
                  setSelectedDimension(isSelected ? null : dimKey);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-coral-accent/15 border-coral-accent/60 shadow-lg scale-[1.02]'
                    : 'bg-charcoal-850 hover:bg-charcoal-800 border-brand-border'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div className="p-1.5 rounded-lg bg-charcoal-900 border border-brand-border">
                    {getDimensionIcon(dimKey)}
                  </div>
                  <span className="font-mono font-bold text-xs text-coral-accent">
                    {dimScore}%
                  </span>
                </div>
                <div>
                  <h5 className="font-display font-bold text-xs text-brand-primary line-clamp-1">
                    {formattedKey}
                  </h5>
                  <div className="w-full bg-charcoal-950 h-1.5 rounded-full overflow-hidden mt-1.5 border border-brand-border/50">
                    <div
                      className="h-full bg-gradient-to-r from-coral-accent to-brand-warning rounded-full transition-all duration-500"
                      style={{ width: `${dimScore}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        )}

        {/* Selected Dimension Detail Drawer (WHAT, WHY, WHAT TO DO) */}
        <AnimatePresence>
          {selectedDimension && dimensions[selectedDimension] && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-5 rounded-2xl bg-charcoal-850 border border-coral-accent/30 space-y-3 overflow-hidden text-xs"
            >
              <div className="flex items-center justify-between border-b border-brand-border pb-2">
                <div className="flex items-center gap-2">
                  {getDimensionIcon(selectedDimension)}
                  <h5 className="font-display font-bold text-sm text-brand-primary">
                    {selectedDimension.toUpperCase()} MATCH — {dimensions[selectedDimension].score}%
                  </h5>
                </div>
                <button
                  onClick={() => setSelectedDimension(null)}
                  className="text-brand-muted hover:text-brand-primary text-xs font-bold"
                >
                  ✕ Close
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-brand-muted uppercase tracking-wider block">
                    WHAT
                  </span>
                  <div className="space-y-1 text-brand-secondary">
                    {dimensions[selectedDimension].matched?.length > 0 && (
                      <p className="text-emerald-400">
                        ✓ Matched: {dimensions[selectedDimension].matched.join(', ')}
                      </p>
                    )}
                    {dimensions[selectedDimension].missing?.length > 0 && (
                      <p className="text-rose-400">
                        ✕ Missing: {dimensions[selectedDimension].missing.join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-brand-muted uppercase tracking-wider block">
                    WHY
                  </span>
                  <p className="text-brand-secondary leading-relaxed">
                    {dimensions[selectedDimension].explanation}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-coral-accent uppercase tracking-wider block">
                    WHAT TO DO
                  </span>
                  <p className="text-brand-primary leading-relaxed font-medium">
                    {dimensions[selectedDimension].recommendation}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 3. YOUR ADVANTAGE & BIGGEST GAP */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Your Advantage */}
        <div className="p-5 rounded-3xl bg-charcoal-900/80 border border-brand-border space-y-2 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Sparkles className="w-4 h-4" />
              </span>
              <h4 className="font-display font-bold text-sm text-brand-primary">
                💪 YOUR ADVANTAGE
              </h4>
            </div>
            <p className="text-xs text-brand-secondary leading-relaxed pt-1">
              {advantage}
            </p>
          </div>
          <div className="pt-3 border-t border-brand-border/60 text-[10px] font-mono text-emerald-400">
            ✓ Supported by resume evidence
          </div>
        </div>

        {/* Biggest Gap */}
        <div className="p-5 rounded-3xl bg-charcoal-900/80 border border-brand-border space-y-2 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  <AlertCircle className="w-4 h-4" />
                </span>
                <h4 className="font-display font-bold text-sm text-brand-primary">
                  ⚠ BIGGEST GAP
                </h4>
              </div>

              <button
                type="button"
                onClick={() => setShowGapGuide(!showGapGuide)}
                className="text-[11px] font-bold text-coral-accent hover:text-coral-hover flex items-center gap-1 cursor-pointer"
              >
                <span>{showGapGuide ? 'Hide Guide' : 'How to Improve'}</span>
                {showGapGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            <p className="text-xs text-brand-secondary leading-relaxed pt-1">
              {gap}
            </p>

            {showGapGuide && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 rounded-xl bg-charcoal-850 border border-brand-border text-xs text-brand-primary leading-relaxed"
              >
                <p className="font-semibold text-coral-accent mb-1">Improvement Recommendation:</p>
                <p>{gapImprovement}</p>
              </motion.div>
            )}
          </div>

          <div className="pt-3 border-t border-brand-border/60 text-[10px] font-mono text-brand-muted">
            ⚠ Genuine skill gap — do not fabricate
          </div>
        </div>
      </div>

      {/* 4. FLAGSHIP APPLICATION STRATEGY & READINESS */}
      <div className="p-6 rounded-3xl bg-charcoal-900/90 border border-coral-accent/30 space-y-6 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-border pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="font-display font-black text-lg text-brand-primary">
                🚀 APPLICATION STRATEGY
              </h3>
              <span className={`text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded-full ${getLevelBadgeClass(strategy.recommendation_level)}`}>
                {strategy.recommendation_title}
              </span>
            </div>
            <p className="text-xs text-brand-secondary">
              Recommended candidate trajectory derived from multi-layer evaluation.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-charcoal-850 px-4 py-2 rounded-2xl border border-brand-border">
            <div className="text-right">
              <span className="text-[10px] font-mono text-brand-muted uppercase block">Application Readiness</span>
              <span className="text-sm font-bold text-coral-accent">
                {strategy.application_readiness !== null ? `${strategy.application_readiness} / 100` : "Not analyzed"}
              </span>
            </div>
            <div className="w-2.5 h-2.5 rounded-full bg-coral-accent animate-pulse"></div>
          </div>
        </div>

        {/* 2-Column: Checklist + Readiness Bars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Action Checklist */}
          <div className="lg:col-span-7 space-y-3">
            <h5 className="text-xs font-bold text-brand-muted uppercase tracking-wider font-mono">
              Actionable Checklist Before Applying:
            </h5>
            <div className="space-y-2">
              {(strategy.action_steps || []).map((step, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border flex items-start gap-3"
                >
                  <span className="w-5 h-5 rounded-full bg-coral-accent/15 text-coral-accent font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <p className="text-xs text-brand-primary leading-relaxed">
                    {step}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Readiness Indicators */}
          <div className="lg:col-span-5 p-5 rounded-2xl bg-charcoal-850 border border-brand-border space-y-4">
            <h5 className="text-xs font-bold text-brand-muted uppercase tracking-wider font-mono">
              Readiness Signal Breakdown:
            </h5>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-brand-secondary">Resume Quality</span>
                  <span className="font-mono font-bold text-brand-primary">
                    {strategy.readiness_breakdown?.resume_quality !== null && strategy.readiness_breakdown?.resume_quality !== undefined
                      ? `${strategy.readiness_breakdown.resume_quality}%`
                      : "—"}
                  </span>
                </div>
                <div className="w-full bg-charcoal-950 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-coral-accent rounded-full transition-all"
                    style={{ width: `${strategy.readiness_breakdown?.resume_quality || 0}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-brand-secondary">JD Alignment</span>
                  <span className="font-mono font-bold text-brand-primary">
                    {strategy.readiness_breakdown?.jd_alignment !== null && strategy.readiness_breakdown?.jd_alignment !== undefined
                      ? `${strategy.readiness_breakdown.jd_alignment}%`
                      : "—"}
                  </span>
                </div>
                <div className="w-full bg-charcoal-950 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-warning rounded-full transition-all"
                    style={{ width: `${strategy.readiness_breakdown?.jd_alignment || 0}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-brand-secondary">Profile Strength</span>
                  <span className="font-mono font-bold text-brand-primary">
                    {strategy.readiness_breakdown?.profile_strength !== null && strategy.readiness_breakdown?.profile_strength !== undefined
                      ? `${strategy.readiness_breakdown.profile_strength}%`
                      : "—"}
                  </span>
                </div>
                <div className="w-full bg-charcoal-950 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 rounded-full transition-all"
                    style={{ width: `${strategy.readiness_breakdown?.profile_strength || 0}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-brand-secondary">Outreach Readiness</span>
                  <span className="font-mono font-bold text-brand-primary">
                    {strategy.readiness_breakdown?.outreach_readiness !== null && strategy.readiness_breakdown?.outreach_readiness !== undefined
                      ? `${strategy.readiness_breakdown.outreach_readiness}%`
                      : "—"}
                  </span>
                </div>
                <div className="w-full bg-charcoal-950 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-coral-accent rounded-full transition-all"
                    style={{ width: `${strategy.readiness_breakdown?.outreach_readiness || 0}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="text-[10px] text-brand-muted leading-relaxed pt-2 border-t border-brand-border font-mono">
              * Application readiness based on available profile, resume, and JD signals. Not a hiring guarantee.
            </p>
          </div>
        </div>

        {/* 5. NEXT BEST ACTION BANNER */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-coral-accent/15 via-charcoal-850 to-charcoal-850 border border-coral-accent/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-coral-accent text-charcoal-950 font-bold mt-0.5">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono text-coral-accent uppercase font-bold tracking-wider">
                🎯 NEXT BEST ACTION
              </span>
              <h4 className="font-display font-bold text-sm text-brand-primary mt-0.5">
                {nextAction.title}
              </h4>
              <p className="text-xs text-brand-secondary">
                {nextAction.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {nextAction.action_type === 'FIND_RECRUITER' && onFindRecruiter && (
              <button
                type="button"
                onClick={onFindRecruiter}
                className="px-5 py-2.5 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center gap-1.5 shadow-lg hover:scale-105 transition-all cursor-pointer"
              >
                <span>{nextAction.button_text}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {nextAction.action_type === 'OPTIMIZE_RESUME' && onOptimizeResume && (
              <button
                type="button"
                onClick={onOptimizeResume}
                className="px-5 py-2.5 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center gap-1.5 shadow-lg hover:scale-105 transition-all cursor-pointer"
              >
                <span>{nextAction.button_text}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {nextAction.action_type === 'FOLLOW_UP' && onOpenOutreach && (
              <button
                type="button"
                onClick={onOpenOutreach}
                className="px-5 py-2.5 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center gap-1.5 shadow-lg hover:scale-105 transition-all cursor-pointer"
              >
                <span>{nextAction.button_text}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 6. OUTREACH READINESS CHECKLIST */}
        <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase font-bold text-brand-muted">
              OUTREACH READINESS
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-brand-secondary font-mono">
              <span className={outreachReadiness.candidate_profile_ready ? "text-emerald-400 font-bold" : "text-brand-muted"}>
                {outreachReadiness.candidate_profile_ready ? '✓' : '○'} Profile Available
              </span>
              <span className={outreachReadiness.resume_analyzed ? "text-emerald-400 font-bold" : "text-brand-muted"}>
                {outreachReadiness.resume_analyzed ? '✓' : '○'} Resume Analyzed
              </span>
              <span className={outreachReadiness.job_identified ? "text-emerald-400 font-bold" : "text-brand-muted"}>
                {outreachReadiness.job_identified ? '✓' : '○'} Job Identified
              </span>
              <span className={outreachReadiness.recruiter_identified ? "text-emerald-400 font-bold" : "text-brand-muted"}>
                {outreachReadiness.recruiter_identified ? '✓' : '○'} Company Identified
              </span>
              <span className={outreachReadiness.jd_analyzed ? "text-emerald-400 font-bold" : "text-brand-muted"}>
                {outreachReadiness.jd_analyzed ? '✓' : '○'} JD Analyzed
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenOutreach && (
              <button
                type="button"
                onClick={onOpenOutreach}
                className="px-4 py-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-750 text-coral-accent border border-coral-accent/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Ready to Generate</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
