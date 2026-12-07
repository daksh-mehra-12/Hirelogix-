import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Globe,
  Link2,
  RefreshCw,
  ShieldCheck,
  Briefcase,
  Search
} from 'lucide-react';
import {
  syncLinkedInProfileMock,
  getStoredLinkedInProfile
} from '../../services/linkedinSync';
import { playClickSound, playSuccessSound } from '../../services/sound';

export default function LinkedInMarketSyncCard({
  activeResume,
  fallbackResume,
  liveJobs = [],
  onNavigate,
  showToast
}) {
  const targetResume = activeResume || fallbackResume || null;

  const [linkedInProfile, setLinkedInProfile] = useState(() => getStoredLinkedInProfile());
  const [isSyncing, setIsSyncing] = useState(false);
  const [customHandle, setCustomHandle] = useState('');

  useEffect(() => {
    if (linkedInProfile?.handle && !customHandle) {
      setCustomHandle(linkedInProfile.handle);
    }
  }, [linkedInProfile]);

  const handleSyncProfile = async () => {
    if (!targetResume) return;
    playClickSound();
    setIsSyncing(true);
    try {
      const synced = await syncLinkedInProfileMock(
        {
          candidateName: targetResume.candidateName,
          targetRole: targetResume.targetRole,
          skills: targetResume.skills,
          linkedin: targetResume.linkedin,
          experienceYears: targetResume.experienceYears,
          educationLines: targetResume.educationLines,
          handle: customHandle.trim() || undefined
        },
        150
      );
      setLinkedInProfile(synced);
      setCustomHandle(synced.handle);
      playSuccessSound();
      if (showToast) {
        showToast(
          `Saved LinkedIn handle reference for ${targetResume.candidateName}.`,
          'success'
        );
      }
    } catch {
      if (showToast) showToast('Could not save LinkedIn reference.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Compute 100% authentic skill frequency from actual liveJobs postings (zero invented market numbers)
  const liveMarketAudit = useMemo(() => {
    if (!targetResume) return null;
    const resumeSkills = Array.isArray(targetResume.skills?.all) ? targetResume.skills.all : [];
    const resumeSkillSet = new Set(resumeSkills.map((s) => String(s).toLowerCase()));
    const safeJobs = Array.isArray(liveJobs) ? liveJobs : [];

    const counts = new Map();
    for (const job of safeJobs) {
      const reqs = Array.isArray(job?.required_skills)
        ? job.required_skills
        : Array.isArray(job?.skills)
        ? job.skills
        : [
            ...(Array.isArray(job?.matching_skills) ? job.matching_skills : []),
            ...(Array.isArray(job?.missing_skills) ? job.missing_skills : [])
          ];
      const uniqueJobSkills = new Set(reqs.map((s) => String(s || '').trim()).filter(Boolean));
      for (const sk of uniqueJobSkills) {
        counts.set(sk, (counts.get(sk) || 0) + 1);
      }
    }

    const totalJobs = safeJobs.length;
    const rankedSkills = Array.from(counts.entries())
      .map(([skill, count]) => ({
        skill,
        count,
        pct: totalJobs > 0 ? Math.round((count / totalJobs) * 100) : 0,
        verified: resumeSkillSet.has(skill.toLowerCase())
      }))
      .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
      .slice(0, 12);

    const matchedLiveSkills = rankedSkills.filter((s) => s.verified);
    const missingLiveSkills = rankedSkills.filter((s) => !s.verified);
    const liveCoveragePct =
      rankedSkills.length > 0
        ? Math.round((matchedLiveSkills.length / rankedSkills.length) * 100)
        : null;

    const scores = targetResume.scores || {};
    const dimensions = [
      { key: 'skills', label: 'Technical Skills Depth', value: Number(scores.skills) || 0 },
      { key: 'impact', label: 'Quantified STAR Impact', value: Number(scores.impact) || 0 },
      { key: 'devops', label: 'Cloud & Infrastructure', value: Number(scores.devops) || 0 },
      { key: 'layout', label: 'ATS Parseability', value: Number(scores.layout) || 0 },
      { key: 'keywords', label: 'Role Keyword Alignment', value: Number(scores.keywords) || 0 }
    ];

    return {
      totalJobs,
      resumeSkillsCount: resumeSkills.length,
      overallScore: Number(targetResume.overallScore) || 0,
      rankedSkills,
      matchedLiveSkills,
      missingLiveSkills,
      liveCoveragePct,
      dimensions
    };
  }, [targetResume, liveJobs]);

  if (!targetResume || !liveMarketAudit) {
    return null;
  }

  const hasLinkedInInResume =
    Boolean(targetResume.linkedin) && targetResume.linkedin !== 'Not listed in document';

  return (
    <div
      data-testid="linkedin-market-sync-card"
      className="p-6 sm:p-8 rounded-3xl glass-panel border border-brand-border space-y-6 shadow-2xl relative overflow-hidden"
    >
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-5 relative z-10">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A66C2]/15 border border-[#0A66C2]/40 text-[#3897f0] text-xs font-mono font-bold tracking-wider">
              <Globe className="w-3.5 h-3.5" />
              <span>LIVE ROLE ALIGNMENT &amp; PROFILE AUDIT</span>
            </span>
          </div>

          <h3 className="font-display font-black text-2xl text-brand-primary">
            Resume Audit vs. Live Searched Postings
          </h3>
          <p className="text-xs text-brand-secondary max-w-2xl">
            Compares <strong className="text-brand-primary">{targetResume.candidateName}</strong>’s extracted resume skills strictly against your actual searched live job postings — zero estimated salary bands or invented market totals.
          </p>
        </div>

        {/* LinkedIn Handle Verification Input */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 self-start lg:self-auto w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Link2 className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={customHandle}
              onChange={(e) => setCustomHandle(e.target.value)}
              placeholder={
                hasLinkedInInResume
                  ? targetResume.linkedin
                  : 'linkedin.com/in/your-handle'
              }
              aria-label="LinkedIn Profile Handle"
              className="w-full pl-8 pr-3 py-2.5 rounded-xl glass-input text-xs font-mono text-brand-primary placeholder:text-brand-muted focus:border-[#0A66C2]"
            />
          </div>

          <button
            type="button"
            onClick={handleSyncProfile}
            disabled={isSyncing}
            className="px-5 py-2.5 rounded-2xl btn-coral text-charcoal-950 text-xs font-black flex items-center justify-center gap-2 shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-charcoal-950 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Saving...' : 'Save Handle'}</span>
          </button>
        </div>
      </div>

      {/* 4 Authentic KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
        <div className="p-4 rounded-2xl bg-charcoal-850/80 border border-brand-border space-y-1">
          <span className="text-[10px] font-mono uppercase text-brand-muted font-bold block">
            Active Resume ATS Score
          </span>
          <div className="font-display font-black text-2xl text-coral-accent tabular-nums">
            {liveMarketAudit.overallScore}%
          </div>
          <p className="text-[11px] text-brand-secondary">
            {targetResume.scoreRating || 'Analyzed'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-charcoal-850/80 border border-brand-border space-y-1">
          <span className="text-[10px] font-mono uppercase text-brand-muted font-bold block">
            Verified Resume Skills
          </span>
          <div className="font-display font-black text-2xl text-emerald-400 tabular-nums">
            {liveMarketAudit.resumeSkillsCount}
          </div>
          <p className="text-[11px] text-brand-secondary">
            Extracted from {targetResume.filename}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-charcoal-850/80 border border-brand-border space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-brand-muted font-bold">
              Live Posting Overlap
            </span>
            <Briefcase className="w-3.5 h-3.5 text-[#3897f0]" />
          </div>
          <div className="font-display font-black text-2xl text-brand-primary tabular-nums">
            {liveMarketAudit.liveCoveragePct !== null
              ? `${liveMarketAudit.liveCoveragePct}%`
              : '--'}
          </div>
          <p className="text-[11px] text-brand-secondary">
            {liveMarketAudit.totalJobs > 0
              ? `Across ${liveMarketAudit.totalJobs} live searched roles`
              : 'Run a job search to compare'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-charcoal-850/80 border border-brand-border space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-brand-muted font-bold">
              LinkedIn Profile URL
            </span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="font-display font-bold text-sm text-brand-primary truncate pt-1">
            {hasLinkedInInResume
              ? targetResume.linkedin
              : linkedInProfile?.handle || 'Not Listed'}
          </div>
          <p className="text-[11px] text-brand-secondary">
            {hasLinkedInInResume
              ? 'Detected directly in resume'
              : linkedInProfile?.handle
              ? 'Saved manually for reference'
              : 'Add your handle above'}
          </p>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
        {/* Left: Dimensional ATS Scores */}
        <div className="lg:col-span-6 p-5 rounded-2xl bg-charcoal-850/70 border border-brand-border space-y-4">
          <div className="border-b border-brand-border pb-3">
            <h4 className="font-display font-bold text-base text-brand-primary">
              Verified Resume Dimensional Scores
            </h4>
            <p className="text-[11px] text-brand-secondary">
              Direct breakdown computed from your active uploaded resume
            </p>
          </div>

          <div className="space-y-3.5">
            {liveMarketAudit.dimensions.map((dim) => (
              <div key={dim.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-brand-primary">{dim.label}</span>
                  <span className="font-mono font-bold text-coral-accent tabular-nums">
                    {dim.value}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-charcoal-900 overflow-hidden border border-brand-border">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      dim.value >= 75 ? 'bg-emerald-400' : 'bg-coral-accent'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, dim.value))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Live Job Postings Skill Demand Comparison */}
        <div className="lg:col-span-6 p-5 rounded-2xl bg-charcoal-850/70 border border-brand-border space-y-4">
          <div className="border-b border-brand-border pb-3">
            <h4 className="font-display font-bold text-base text-brand-primary">
              Skills Requested in Your Live Job Results
            </h4>
            <p className="text-[11px] text-brand-secondary">
              Exact skill frequencies counted across your real fetched postings
            </p>
          </div>

          {liveMarketAudit.totalJobs === 0 ? (
            <div className="p-6 rounded-2xl bg-charcoal-900/70 border border-dashed border-brand-border text-center space-y-3">
              <Search className="w-6 h-6 text-coral-accent/70 mx-auto" />
              <p className="text-xs text-brand-secondary leading-relaxed">
                No live job search results loaded yet. Search live roles in <strong>Find Jobs</strong> to compare your resume against real employer requirements.
              </p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onNavigate('search');
                  }}
                  className="px-4 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-black cursor-pointer"
                >
                  Open Find Jobs
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {liveMarketAudit.matchedLiveSkills.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Matched in Your Resume ({liveMarketAudit.matchedLiveSkills.length})</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {liveMarketAudit.matchedLiveSkills.map((item) => (
                      <span
                        key={item.skill}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono"
                      >
                        <span className="font-bold">{item.skill}</span>
                        <span className="text-[10px] text-emerald-400/90">
                          {item.count}/{liveMarketAudit.totalJobs}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {liveMarketAudit.missingLiveSkills.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-brand-border/50">
                  <span className="text-[10px] font-mono uppercase text-amber-400 font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Requested in Live Roles, Missing from Resume ({liveMarketAudit.missingLiveSkills.length})</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {liveMarketAudit.missingLiveSkills.map((item) => (
                      <span
                        key={item.skill}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono"
                      >
                        <span className="font-bold">{item.skill}</span>
                        <span className="text-[10px] text-amber-400">
                          {item.count}/{liveMarketAudit.totalJobs}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
