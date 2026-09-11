import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Search,
  ArrowRight,
  Target,
  Briefcase,
  Zap,
  DollarSign,
  MapPin,
  Bookmark,
  Cpu,
  Users,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import CyberOrbCanvas from '../3d/CyberOrbCanvas';
import TiltCard from '../ui/TiltCard';
import CircularScore from '../ui/CircularScore';
import CompanyLogo from '../ui/CompanyLogo';
import JobDetailsModal from '../ui/JobDetailsModal';
import { getValidApplyUrl, fetchCareerIntelligenceSummary } from '../../services/api';
import { playClickSound } from '../../services/sound';

export default function DashboardView({
  jobs = [],
  profile,
  onNavigate,
  onAnalyzeJob,
  onToggleSave,
  onApplyJob,
  showToast
}) {
  const [inspectingJob, setInspectingJob] = useState(null);
  const [summaryData, setSummaryData] = useState(null);
  const [hasError, setHasError] = useState(false);

  const loadSummary = async () => {
    setHasError(false);
    try {
      const data = await fetchCareerIntelligenceSummary();
      setSummaryData(data);
    } catch (err) {
      console.warn('Could not load career summary:', err);
      setHasError(true);
    }
  };

  useEffect(() => {
    loadSummary();
  }, [jobs.length]);

  const topMatches = [...jobs].sort((a, b) => (b.match_score || 0) - (a.match_score || 0)).slice(0, 3);
  const scoredJobs = jobs.filter((j) => typeof j.match_score === 'number' && j.match_score > 0);
  const hasMatchingData = scoredJobs.length > 0;
  const avgMatch = scoredJobs.length > 0
    ? Math.round(scoredJobs.reduce((acc, j) => acc + j.match_score, 0) / scoredJobs.length)
    : (typeof summaryData?.average_jd_match === 'number' ? summaryData.average_jd_match : null);

  const hasResume = Boolean(profile?.raw_text || (profile?.skills?.length > 0 && (profile?.summary || profile?.target_roles?.length > 0)));
  const hasApplications = (summaryData?.total_applications || 0) > 0;

  const domainDisplay = profile?.primary_domain || profile?.target_roles?.[0] || (profile?.skills?.length ? "Technical Specialist" : "Awaiting Scan");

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

  // Dynamic Next Best Actions based on actual user state
  let nextActions = summaryData?.next_best_actions;
  if (!nextActions || nextActions.length === 0) {
    const actions = [];
    if ((summaryData?.follow_ups_due || 0) > 0) {
      actions.push({
        id: 'act_followup',
        number: '01',
        type: 'FOLLOW_UP',
        title: `${summaryData.follow_ups_due} Application${summaryData.follow_ups_due !== 1 ? 's' : ''} need follow-up`,
        description: 'Review opportunities that need your attention.',
        button_text: 'View Applications',
        tab: 'tracker'
      });
    }

    if (!profile?.raw_text) {
      actions.push({
        id: 'act_upload_resume',
        number: actions.length === 0 ? '01' : '02',
        type: 'RESUME_UPLOAD',
        title: 'Upload your resume',
        description: 'Add your resume to unlock ATS analysis and personalized matching.',
        button_text: 'Upload Resume',
        tab: 'ats-analyzer'
      });
    } else if (typeof summaryData?.resume_health !== 'number') {
      actions.push({
        id: 'act_analyze_resume',
        number: actions.length === 0 ? '01' : '02',
        type: 'RESUME_ANALYZE',
        title: 'Analyze your resume',
        description: 'Check resume health and identify improvement areas.',
        button_text: 'Analyze Resume',
        tab: 'ats-analyzer'
      });
    }

    if (jobs.length === 0) {
      actions.push({
        id: 'act_explore_jobs',
        number: actions.length === 0 ? '01' : '02',
        type: 'SEARCH',
        title: 'Discover matching roles',
        description: 'Find opportunities aligned with your current profile.',
        button_text: 'Explore Jobs',
        tab: 'search'
      });
    } else if (!hasApplications) {
      actions.push({
        id: 'act_view_matches',
        number: actions.length === 0 ? '01' : '02',
        type: 'MATCHES',
        title: 'Review your strongest matches',
        description: 'Choose the opportunities where your profile aligns best.',
        button_text: 'View Matches',
        tab: 'search'
      });
    } else {
      actions.push({
        id: 'act_view_apps',
        number: actions.length === 0 ? '01' : '02',
        type: 'APPLICATIONS',
        title: 'Follow up on active applications',
        description: 'Review opportunities that need your attention.',
        button_text: 'View Applications',
        tab: 'tracker'
      });
    }
    nextActions = actions.slice(0, 3);
  }

  return (
    <div className="space-y-8 pb-16 w-full">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl glass-panel border border-brand-border p-8 lg:p-12 shadow-2xl">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-coral-accent/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-coral-soft/5 rounded-full blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold tracking-wider shadow-sm">
              <Sparkles className="w-4 h-4 text-coral-accent" />
              <span>CAREER INTELLIGENCE PLATFORM</span>
            </div>

            <h1 className="font-display font-black text-3xl sm:text-5xl text-brand-primary tracking-tight leading-tight">
              Land High-Paying Roles with <br />
              <span className="text-coral-accent">Precision Career Intelligence</span>
            </h1>

            <p className="text-brand-secondary text-sm sm:text-base leading-relaxed max-w-xl">
              HireLogix connects your resume analysis, multidimensional JD fit, recruiter discovery, and follow-up pipeline into a unified, explainable workflow.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onNavigate('search');
                }}
                className="flex items-center gap-2 px-7 py-3.5 rounded-2xl btn-coral text-sm sm:text-base font-black text-charcoal-950 shadow-xl hover:scale-105 transition-all cursor-pointer"
              >
                <Search className="w-5 h-5 text-charcoal-950" />
                <span>Search Live Opportunities</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onNavigate('holographic');
                }}
                className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-sm sm:text-base font-bold text-brand-primary transition-all hover:border-coral-accent/40 cursor-pointer"
              >
                <Cpu className="w-5 h-5 text-coral-accent" />
                <span>Holographic Scanner</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center justify-center relative min-h-[340px] lg:min-h-[400px] overflow-visible">
            <div className="w-full h-full min-h-[340px] lg:min-h-[400px] relative flex items-center justify-center overflow-visible">
              <CyberOrbCanvas className="w-full h-full min-h-[340px] lg:min-h-[400px]" />
              
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute top-4 left-0 p-3.5 rounded-2xl glass-panel border border-coral-accent/30 shadow-lg text-xs"
              >
                <div className="text-[10px] uppercase font-bold tracking-wider text-brand-muted font-mono">Match Precision</div>
                <div className="font-display font-black text-sm text-coral-accent">Explainable Fit Telemetry</div>
              </motion.div>

              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                className="absolute bottom-4 right-0 p-3.5 rounded-2xl glass-panel border border-brand-border shadow-lg text-xs"
              >
                <div className="text-[10px] uppercase font-bold tracking-wider text-brand-muted font-mono">Primary Domain</div>
                <div className="font-display font-bold text-sm text-brand-primary truncate max-w-[150px]">
                  {domainDisplay}
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* 1. YOUR CAREER SNAPSHOT */}
      <div className="p-6 sm:p-8 rounded-3xl bg-charcoal-900/80 border border-brand-border space-y-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-brand-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-coral-accent/10 border border-coral-accent/20">
              <Target className="w-5 h-5 text-coral-accent" />
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-brand-primary">
                YOUR CAREER SNAPSHOT
              </h3>
              <p className="text-xs text-brand-secondary">
                Live metrics computed directly from your profile, resume, and application pipeline.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono text-brand-muted uppercase hidden sm:block">
            LIVE PROFILE SIGNALS
          </span>
        </div>

        {hasError ? (
          <div className="p-6 rounded-2xl bg-charcoal-850 border border-rose-500/30 text-center space-y-3">
            <div className="text-rose-400 font-mono text-xs flex items-center justify-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Unable to load your career data.</span>
            </div>
            <button
              type="button"
              onClick={loadSummary}
              className="px-4 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-bold shadow-md cursor-pointer hover:scale-105 active:scale-95 transition-all"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* Resume Health */}
            <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-brand-muted block">Resume Health</span>
              <span className={`font-display font-black ${typeof summaryData?.resume_health === 'number' ? 'text-2xl text-coral-accent' : 'text-sm text-brand-muted'}`}>
                {typeof summaryData?.resume_health === 'number' ? summaryData.resume_health : 'Not analyzed'}
              </span>
              <span className="text-[10px] text-brand-secondary block font-mono">
                {typeof summaryData?.resume_health === 'number' ? '/ 100 Quality' : 'ATS Audit Pending'}
              </span>
            </div>

            {/* Average JD Match */}
            <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-brand-muted block">Average JD Match</span>
              <span className="font-display font-black text-2xl text-emerald-400">
                {typeof avgMatch === 'number' ? `${avgMatch}%` : '—'}
              </span>
              <span className="text-[10px] text-brand-secondary block font-mono">
                {typeof avgMatch === 'number' ? 'Real Overlap' : 'No Evaluated Roles'}
              </span>
            </div>

            {/* Applications */}
            <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-brand-muted block">Applications</span>
              <span className="font-display font-black text-2xl text-brand-primary">
                {summaryData?.total_applications ?? 0}
              </span>
              <span className="text-[10px] text-brand-secondary block font-mono">In Pipeline</span>
            </div>

            {/* Interviews */}
            <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-brand-muted block">Interviews</span>
              <span className="font-display font-black text-2xl text-brand-warning">
                {summaryData?.interviews ?? 0}
              </span>
              <span className="text-[10px] text-brand-secondary block font-mono">Rounds Active</span>
            </div>

            {/* Recruiter Contacts */}
            <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-brand-muted block">Recruiter Contacts</span>
              <span className="font-display font-black text-2xl text-[#0A66C2]">
                {summaryData?.recruiter_contacts ?? 0}
              </span>
              <span className="text-[10px] text-brand-secondary block font-mono">Outreach Logs</span>
            </div>

            {/* Follow-ups Due */}
            <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-brand-muted block">Follow-ups Due</span>
              <span className={`font-display font-black text-2xl ${(summaryData?.follow_ups_due || 0) > 0 ? 'text-rose-400 animate-pulse' : 'text-brand-primary'}`}>
                {summaryData?.follow_ups_due ?? 0}
              </span>
              <span className="text-[10px] text-brand-secondary block font-mono">Pending Today</span>
            </div>
          </div>
        )}
      </div>

      {/* 2. NEXT BEST ACTIONS */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-coral-accent" />
            <h3 className="font-display font-black text-xl text-brand-primary">
              🚀 NEXT BEST ACTIONS
            </h3>
          </div>
          <span className="text-xs text-brand-muted font-mono">Actionable Prioritization</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {nextActions.map((action, idx) => (
            <div
              key={action.id || idx}
              className="p-5 rounded-3xl bg-charcoal-900/80 border border-brand-border flex flex-col justify-between space-y-4 hover:border-coral-accent/40 transition-all shadow-lg"
            >
              <div className="space-y-2">
                <span className="font-mono text-xs font-bold text-coral-accent px-2.5 py-0.5 rounded-full bg-coral-accent/15 border border-coral-accent/30 inline-block">
                  {action.number || `0${idx + 1}`}
                </span>
                <h4 className="font-display font-bold text-base text-brand-primary">
                  {action.title}
                </h4>
                <p className="text-xs text-brand-secondary leading-relaxed">
                  {action.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  if (action.tab) onNavigate(action.tab);
                }}
                className="w-full py-2.5 px-4 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center justify-center gap-1.5 shadow-md hover:scale-[1.02] active:scale-98 transition-all cursor-pointer"
              >
                <span>{action.button_text || 'Take Action'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 3. OPPORTUNITIES & RECOMMENDATIONS */}
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-black text-2xl text-brand-primary flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-coral-accent" />
              <span>
                {hasMatchingData ? '🔥 JOBS THAT FIT YOU' : (hasResume ? 'DISCOVER OPPORTUNITIES' : 'JOB RECOMMENDATIONS')}
              </span>
            </h2>
            <p className="text-xs text-brand-secondary mt-0.5">
              {hasMatchingData
                ? 'Explainable job recommendations grounded in your verified technical strengths'
                : (hasResume
                    ? 'Analyze your profile to discover better-fit roles.'
                    : 'Upload your resume to unlock personalized job matching.')}
            </p>
          </div>
          {jobs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onNavigate('search');
              }}
              className="text-xs font-bold text-coral-accent hover:text-coral-accent-hover flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>View All ({jobs.length})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {topMatches.length === 0 ? (
          <div className="p-10 text-center rounded-3xl glass-panel border border-brand-border space-y-4 max-w-md mx-auto my-6 shadow-xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-charcoal-800 border border-coral-accent/30 flex items-center justify-center text-coral-accent shadow-inner">
              <Briefcase className="w-7 h-7 text-coral-accent" />
            </div>
            <h4 className="font-display font-black text-xl text-brand-primary">
              No matched jobs yet.
            </h4>
            <p className="text-xs text-brand-secondary max-w-sm mx-auto leading-relaxed">
              {!hasResume
                ? 'Upload your resume to unlock personalized job matching.'
                : 'Search jobs to build your personalized recommendations.'}
            </p>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onNavigate(!hasResume ? 'ats-analyzer' : 'search');
              }}
              className="mt-2 px-6 py-2.5 rounded-xl btn-coral text-charcoal-950 font-bold text-xs shadow-md cursor-pointer inline-flex items-center gap-2 hover:scale-105 active:scale-95 transition-all"
            >
              <span>{!hasResume ? 'Upload Resume' : 'Find Jobs'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {topMatches.map((job) => {
              const jobScore = typeof job.match_score === 'number' && job.match_score > 0 ? job.match_score : null;
              const matchingSk = job.matching_skills || [];
              const missingSk = job.missing_skills || [];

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
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-charcoal-850 text-brand-secondary border border-brand-border">
                            {job.site || 'Aggregator'}
                          </span>
                          <h3 className="font-display font-bold text-base text-brand-primary mt-1 line-clamp-1 group-hover:text-coral-accent transition-colors break-words">
                            {job.title}
                          </h3>
                          <p className="text-xs text-brand-secondary font-semibold break-words">{job.company}</p>
                        </div>
                      </div>
                      {jobScore ? (
                        <CircularScore score={jobScore} size={50} strokeWidth={4} />
                      ) : (
                        <span className="px-2 py-1 rounded-md bg-charcoal-850 border border-brand-border text-[10px] font-mono text-brand-muted shrink-0">
                          Not analyzed
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 mb-4 text-xs text-brand-secondary border-t border-brand-border/60 pt-3">
                      <div className="flex items-center gap-1.5 text-brand-muted text-[11px]">
                        <MapPin className="w-3.5 h-3.5 text-brand-muted shrink-0" />
                        <span className="truncate">{job.location || 'Location not specified'}</span>
                      </div>
                      {job.salary && (
                        <div className="font-mono text-coral-accent font-semibold flex items-center gap-1.5">
                          <DollarSign className="w-3.5 h-3.5 text-coral-accent shrink-0" />
                          <span className="truncate">{job.salary}</span>
                        </div>
                      )}
                    </div>

                    {matchingSk.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-brand-border/40 mb-4">
                        <div className="text-[10px] font-mono text-emerald-400 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>MATCHING COMPETENCIES</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {matchingSk.slice(0, 3).map((sk, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {missingSk.length > 0 && (
                      <div className="space-y-1.5 pt-1 mb-4">
                        <div className="text-[10px] font-mono text-brand-warning font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-brand-warning shrink-0" />
                          <span>DESIRED UPSKILLING</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {missingSk.slice(0, 2).map((sk, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-brand-border/60">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        if (onToggleSave) onToggleSave(job);
                      }}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        job.saved
                          ? 'bg-coral-accent/15 border-coral-accent text-coral-accent'
                          : 'bg-charcoal-850 hover:bg-charcoal-800 border-brand-border text-brand-muted hover:text-brand-primary'
                      }`}
                      title={job.saved ? 'Saved' : 'Save Job'}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>

                    {onAnalyzeJob && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playClickSound();
                          onAnalyzeJob(job);
                        }}
                        className="p-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-coral-accent hover:border-coral-accent/40 transition-all cursor-pointer"
                        title="Run Holographic Scanner"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        setInspectingJob(job);
                      }}
                      className="p-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-coral-accent/30 text-coral-accent transition-all cursor-pointer"
                      title="View HR & Recruiter Contacts"
                    >
                      <Users className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleApplyClick(e, job)}
                      className="flex-1 py-2 px-3 rounded-xl btn-coral text-xs font-bold text-charcoal-950 shadow-md hover:scale-[1.02] active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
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
    </div>
  );
}
