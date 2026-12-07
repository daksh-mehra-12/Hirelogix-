import React from 'react';
import {
  FileText,
  BarChart3,
  Briefcase,
  ExternalLink,
  Bookmark,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Sparkles,
  GraduationCap,
  UploadCloud
} from 'lucide-react';
import { getValidApplyUrl } from '../../services/api';
import { playClickSound } from '../../services/sound';

const SCORE_METRICS = [
  { key: 'skills', label: 'Technical Skills Depth', accent: 'bg-emerald-500' },
  { key: 'impact', label: 'STAR Quantified Impact', accent: 'bg-coral-accent' },
  { key: 'devops', label: 'Cloud & DevOps Readiness', accent: 'bg-sky-500' },
  { key: 'layout', label: 'ATS Structure & Parseability', accent: 'bg-indigo-400' },
  { key: 'keywords', label: 'Role Keyword Alignment', accent: 'bg-amber-400' }
];

function getScoreTone(score) {
  if (score >= 80) return 'text-emerald-400';
  if (score >= 60) return 'text-amber-400';
  return 'text-rose-400';
}

export default function DashboardOverviewGrid({
  activeResume = null,
  recommendedJobs = [],
  isAnalyzing = false,
  scanProgress = 0,
  onApplyJob,
  onToggleSave,
  onNavigate,
  onInspectJob,
  onScrollToUpload
}) {
  const hasResume = Boolean(activeResume && activeResume.id);
  const skillsList = Array.isArray(activeResume?.skills?.all) ? activeResume.skills.all : [];
  const bullets = Array.isArray(activeResume?.extractedBullets) ? activeResume.extractedBullets : [];
  const education = Array.isArray(activeResume?.educationLines) ? activeResume.educationLines : [];
  const scores = activeResume?.scores || {};

  const topRecommendedJobs = (Array.isArray(recommendedJobs) ? recommendedJobs : []).slice(0, 4);

  return (
    <section
      data-testid="dashboard-modern-overview-grid"
      aria-label="Parsed Resume Data, Skill Scores, and Job Match Recommendations"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
    >
      {/* COLUMN 1: PARSED RESUME DATA */}
      <div
        data-testid="grid-panel-parsed-resume"
        className={`lg:col-span-4 p-6 rounded-2xl glass-panel border flex flex-col justify-between gap-5 relative overflow-hidden transition-colors duration-300 ${
          isAnalyzing ? 'border-coral-accent/55' : 'border-brand-border'
        }`}
      >
        {isAnalyzing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 holo-card-scan-sweep z-20"
          >
            <div className="w-full h-12 bg-gradient-to-b from-transparent via-coral-accent/10 to-coral-accent/25" />
            <div className="w-full h-[2px] bg-coral-accent/85 shadow-[0_0_12px_var(--accent)]" />
          </div>
        )}
        <div className="space-y-4 relative z-10">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-border">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-coral-accent shrink-0" />
              <h2 className="font-display font-bold text-base text-brand-primary">
                Parsed Resume Data
              </h2>
            </div>
            <span className="text-xs font-mono text-brand-muted tabular-nums">
              {isAnalyzing
                ? `Scanning ${Math.round(scanProgress)}%`
                : hasResume
                ? `${skillsList.length} skills`
                : 'Pending'}
            </span>
          </div>

          {!hasResume ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm font-medium text-brand-primary">
                No resume parsed yet
              </p>
              <p className="text-xs text-brand-secondary leading-relaxed max-w-xs mx-auto">
                Select a PDF or DOCX file above to send it to the Gemini parser and populate your verified profile, skills, and achievements.
              </p>
              {onScrollToUpload && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onScrollToUpload();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl btn-coral text-xs font-bold text-charcoal-950 cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Upload PDF / DOCX</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="font-display font-bold text-lg text-brand-primary leading-snug">
                  {activeResume.candidateName || 'Candidate'}
                </h3>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-brand-secondary mt-1">
                  <span>{activeResume.targetRole || 'Software Engineer'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeResume.experienceYears || 0}+ yrs exp
                  </span>
                  {activeResume.email &&
                    !String(activeResume.email).toLowerCase().includes('not ') && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[190px]">{activeResume.email}</span>
                      </>
                    )}
                </div>
              </div>

              {/* Verified Extracted Skills */}
              <div className="space-y-2 pt-3 border-t border-brand-border/60">
                <div className="flex items-center justify-between text-xs text-brand-muted">
                  <span className="font-medium text-brand-secondary">Verified Skills</span>
                  <span className="font-mono tabular-nums">{skillsList.length} detected</span>
                </div>
                <p className="text-xs text-brand-primary leading-relaxed">
                  {skillsList.length > 0
                    ? skillsList.slice(0, 14).join(' · ')
                    : 'No technical keywords detected in document'}
                  {skillsList.length > 14 ? ` · +${skillsList.length - 14} more` : ''}
                </p>
              </div>

              {/* Education */}
              {education.length > 0 && (
                <div className="space-y-1.5 pt-3 border-t border-brand-border/60">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-brand-secondary">
                    <GraduationCap className="w-3.5 h-3.5 text-brand-muted" />
                    <span>Education</span>
                  </div>
                  <p className="text-xs text-brand-primary leading-relaxed line-clamp-2">
                    {education[0]}
                  </p>
                </div>
              )}

              {/* Key Extracted Bullets */}
              {bullets.length > 0 && (
                <div className="space-y-1.5 pt-3 border-t border-brand-border/60">
                  <span className="text-xs font-medium text-brand-secondary block">
                    Top Extracted Highlights
                  </span>
                  <ul className="space-y-1.5 text-xs text-brand-secondary leading-relaxed">
                    {bullets.slice(0, 2).map((b, idx) => (
                      <li key={idx} className="line-clamp-2">
                        • {String(b).replace(/^[-•*]\s*/, '')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-brand-border flex items-center justify-between text-xs text-brand-muted">
          <span className="truncate">
            {hasResume ? activeResume.filename || 'Uploaded Document' : 'Supports PDF & DOCX'}
          </span>
          {hasResume && (
            <span className="font-mono text-emerald-400 shrink-0">
              {activeResume.aiPowered ? 'Gemini Parsed' : 'Verified DB'}
            </span>
          )}
        </div>
      </div>

      {/* COLUMN 2: SKILL SCORES & ATS BREAKDOWN */}
      <div
        data-testid="grid-panel-skill-scores"
        className={`lg:col-span-4 p-6 rounded-2xl glass-panel border flex flex-col justify-between gap-5 relative overflow-hidden transition-colors duration-300 ${
          isAnalyzing ? 'border-coral-accent/55' : 'border-brand-border'
        }`}
      >
        {isAnalyzing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 holo-card-scan-sweep z-20"
            style={{ animationDelay: '0.35s' }}
          >
            <div className="w-full h-12 bg-gradient-to-b from-transparent via-coral-accent/10 to-coral-accent/25" />
            <div className="w-full h-[2px] bg-coral-accent/85 shadow-[0_0_12px_var(--accent)]" />
          </div>
        )}
        <div className="space-y-4 relative z-10">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-border">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-coral-accent shrink-0" />
              <h2 className="font-display font-bold text-base text-brand-primary">
                Skill & ATS Scores
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-brand-muted">
              {isAnalyzing
                ? 'Recalculating...'
                : hasResume
                ? `${activeResume.overallScore}/100`
                : '-- / 100'}
            </span>
          </div>

          {!hasResume ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-medium text-brand-primary">
                Awaiting score computation
              </p>
              <p className="text-xs text-brand-secondary leading-relaxed max-w-xs mx-auto">
                Sub-scores across Technical Depth, STAR Impact, Cloud/DevOps, Structure, and Keyword Alignment appear here immediately after parsing.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <span
                    className={`font-display font-black text-3xl tabular-nums ${getScoreTone(
                      activeResume.overallScore || 0
                    )}`}
                  >
                    {activeResume.overallScore || 0}%
                  </span>
                  <span className="ml-2 text-xs font-medium text-brand-secondary">
                    {activeResume.scoreRating || 'Evaluated'}
                  </span>
                </div>
                <span className="text-xs font-mono text-brand-muted tabular-nums">
                  {activeResume.gapsCount || 0} gap{(activeResume.gapsCount || 0) === 1 ? '' : 's'}
                </span>
              </div>

              <div className="space-y-3 pt-1">
                {SCORE_METRICS.map((metric) => {
                  const val = Math.min(100, Math.max(0, Number(scores[metric.key]) || 0));
                  return (
                    <div key={metric.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-brand-secondary">{metric.label}</span>
                        <span className="font-mono font-semibold text-brand-primary tabular-nums">
                          {val}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-charcoal-850 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${metric.accent}`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeResume.aiExecutiveDiagnostic && (
                <p className="text-xs text-brand-secondary leading-relaxed pt-3 border-t border-brand-border/60 line-clamp-3">
                  {activeResume.aiExecutiveDiagnostic}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-brand-border flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              if (onNavigate) onNavigate('ats-analyzer');
            }}
            className="text-xs font-semibold text-coral-accent hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open ATS Analyzer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              if (onNavigate) onNavigate('outreach');
            }}
            className="text-xs font-medium text-brand-secondary hover:text-brand-primary flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Cold Mail & Cover Letter</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* COLUMN 3: LIVE JOB MATCH RECOMMENDATIONS */}
      <div
        data-testid="grid-panel-job-recommendations"
        className={`lg:col-span-4 p-6 rounded-2xl glass-panel border flex flex-col justify-between gap-5 relative overflow-hidden transition-colors duration-300 ${
          isAnalyzing ? 'border-coral-accent/55' : 'border-brand-border'
        }`}
      >
        {isAnalyzing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 holo-card-scan-sweep z-20"
            style={{ animationDelay: '0.7s' }}
          >
            <div className="w-full h-12 bg-gradient-to-b from-transparent via-coral-accent/10 to-coral-accent/25" />
            <div className="w-full h-[2px] scanline-beam" />
          </div>
        )}
        <div className="space-y-4 relative z-10">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-border">
            <div className="flex items-center gap-2 min-w-0">
              <Briefcase className="w-4 h-4 text-coral-accent shrink-0" />
              <h2 className="font-display font-bold text-base text-brand-primary whitespace-nowrap truncate">
                Job Recommendations
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-brand-muted whitespace-nowrap shrink-0">
              {isAnalyzing ? 'Aligning...' : `${topRecommendedJobs.length} matched`}
            </span>
          </div>

          {topRecommendedJobs.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm font-medium text-brand-primary">
                Ready to match live roles
              </p>
              <p className="text-xs text-brand-secondary leading-relaxed max-w-xs mx-auto">
                Upload a resume or search LinkedIn & remote job boards to view roles ranked by your verified technical skills.
              </p>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  if (onNavigate) onNavigate('search');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-semibold text-brand-primary cursor-pointer"
              >
                <span>Search Live LinkedIn Jobs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="divide-y divide-brand-border/60">
              {topRecommendedJobs.map((job) => (
                <div
                  key={job.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 group"
                >
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      if (onInspectJob) onInspectJob(job);
                    }}
                    className="text-left min-w-0 flex-1 space-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-brand-primary group-hover:text-coral-accent transition-colors truncate">
                        {job.title}
                      </h3>
                      <span
                        className={`text-xs font-mono font-bold tabular-nums shrink-0 ${getScoreTone(
                          job.match_score || 0
                        )}`}
                      >
                        {job.match_score || 0}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-brand-secondary truncate">
                      <span className="truncate font-medium">{job.company}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 truncate text-brand-muted">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {job.location}
                      </span>
                    </div>
                    <div className="text-[11px] text-brand-muted truncate">
                      {job.site || 'LinkedIn'}
                      {job.matching_skills?.length > 0
                        ? ` · Matches: ${job.matching_skills.slice(0, 3).join(', ')}`
                        : ''}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    {onToggleSave && (
                      <button
                        type="button"
                        aria-label={`Save ${job.title} at ${job.company}`}
                        onClick={() => {
                          playClickSound();
                          onToggleSave(job);
                        }}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          job.saved
                            ? 'border-coral-accent/40 text-coral-accent bg-coral-accent/10'
                            : 'border-brand-border text-brand-muted hover:text-brand-primary'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Apply to ${job.title} at ${job.company}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        playClickSound();
                        if (onApplyJob) {
                          onApplyJob(job);
                        } else {
                          window.open(getValidApplyUrl(job), '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className="p-1.5 rounded-lg border border-brand-border text-brand-secondary hover:text-coral-accent hover:border-coral-accent/40 transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-brand-border flex items-center justify-between gap-2">
          <span className="text-xs text-brand-muted inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Live LinkedIn & Remote</span>
          </span>
          <button
            type="button"
            data-testid="grid-explore-all-jobs-btn"
            onClick={() => {
              playClickSound();
              if (onNavigate) onNavigate('search');
            }}
            className="text-xs font-semibold text-coral-accent hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Explore 20+ Live Jobs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
