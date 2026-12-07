import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Sparkles,
  ExternalLink,
  Bookmark,
  SlidersHorizontal,
  Loader2,
  Building2,
  DollarSign,
  AlertCircle,
  RefreshCw,
  Users
} from 'lucide-react';
import TiltCard from '../ui/TiltCard';
import CircularScore from '../ui/CircularScore';
import CompanyLogo from '../ui/CompanyLogo';
import JobDetailsModal from '../ui/JobDetailsModal';
import { getValidApplyUrl } from '../../services/api';
import { playClickSound } from '../../services/sound';

const QUICK_ROLES = [
  "Python Developer",
  "Full Stack Developer",
  "Frontend React Engineer",
  "Backend Node.js Engineer",
  "Machine Learning Engineer",
  "DevOps Cloud Engineer"
];

export default function JobSearchView({
  jobs = [],
  onSearch,
  isLoading,
  onAnalyzeJob,
  onToggleSave,
  onApplyJob,
  profile = null,
  minMatchScore = 0,
  defaultBatchCount = 20,
  workModes = { remote: true, hybrid: true, onsite: true },
  showToast = null
}) {
  const initialRole =
    profile?.target_role && profile.target_role !== 'Awaiting Resume Upload'
      ? profile.target_role
      : 'Software Engineer';
  const [role, setRole] = useState(initialRole);
  const [location, setLocation] = useState(profile?.location || 'India');
  const [count, setCount] = useState(Math.max(20, Number(defaultBatchCount) || 20));
  const [filterText, setFilterText] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [minScore] = useState(0);
  const [page, setPage] = useState(0);
  const [inspectingJob, setInspectingJob] = useState(null);
  const hasAutoLoadedRef = React.useRef(false);

  React.useEffect(() => {
    if (defaultBatchCount !== undefined && Number(defaultBatchCount) >= 10) {
      setCount(Math.max(20, Number(defaultBatchCount)));
    }
  }, [defaultBatchCount]);

  React.useEffect(() => {
    if (profile?.target_role && profile.target_role !== 'Awaiting Resume Upload') {
      setRole(profile.target_role);
    }
    if (profile?.location) {
      setLocation(profile.location);
    }
  }, [profile]);

  // Auto-scrape live LinkedIn & tech jobs on first visit when no jobs are loaded yet
  React.useEffect(() => {
    if (!hasAutoLoadedRef.current && jobs.length === 0 && !isLoading && typeof onSearch === 'function') {
      hasAutoLoadedRef.current = true;
      setPage(0);
      onSearch(initialRole, profile?.location || 'India', Math.max(20, Number(defaultBatchCount) || 20), 0);
    }
  }, [jobs.length, isLoading]);

  const handleSubmit = (e) => {
    e.preventDefault();
    playClickSound();
    setPage(0);
    onSearch(role, location, count, 0);
  };

  const handleLoadMore = () => {
    playClickSound();
    const nextPage = page + 1;
    setPage(nextPage);
    onSearch(role, location, count, nextPage);
  };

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

  const sourceCounts = jobs.reduce((acc, j) => {
    const src = j.site || 'LinkedIn';
    acc[src] = (acc[src] || 0) + 1;
    return acc;
  }, {});
  const availableSources = ['All', ...Object.keys(sourceCounts)];

  const filteredJobs = jobs.filter((j) => {
    const textMatch =
      (j.title || '').toLowerCase().includes(filterText.toLowerCase()) ||
      (j.company || '').toLowerCase().includes(filterText.toLowerCase()) ||
      (j.location || '').toLowerCase().includes(filterText.toLowerCase()) ||
      (j.site || '').toLowerCase().includes(filterText.toLowerCase());

    // Never hide 0% un-resumed jobs when user hasn't uploaded a resume yet
    const hasAnyNonZeroScore = jobs.some((item) => (item.match_score || 0) > 0);
    const scoreMatch = !hasAnyNonZeroScore || (j.match_score || 0) >= minScore;

    const sourceMatch = sourceFilter === 'All' || (j.site || 'LinkedIn') === sourceFilter;

    let modeMatch = true;
    const loc = (j.location || '').toLowerCase();
    const tit = (j.title || '').toLowerCase();
    const isRemote = loc.includes('remote') || tit.includes('remote');
    const isHybrid = loc.includes('hybrid') || tit.includes('hybrid');
    const isOnsite = !isRemote && !isHybrid;

    if (workModeFilter === 'Remote') modeMatch = isRemote;
    else if (workModeFilter === 'Hybrid') modeMatch = isHybrid;
    else if (workModeFilter === 'On-site') modeMatch = isOnsite;

    return textMatch && scoreMatch && sourceMatch && modeMatch;
  });

  return (
    <div className="space-y-8 pb-16 w-full">
      {/* Search Header */}
      <div className="p-8 rounded-3xl glass-panel border border-brand-border shadow-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold mb-2">
              <Search className="w-3.5 h-3.5 text-coral-accent" />
              <span>LIVE OPPORTUNITY AGGREGATION</span>
            </div>
            <h1 className="font-display font-black text-3xl sm:text-4xl text-brand-primary tracking-tight">
              Live Multi-Portal Job Stream
            </h1>
            <p className="text-sm text-brand-secondary mt-1">
              Active scrapers connected to LinkedIn, Indeed, Glassdoor & Company Career Portals
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold text-coral-accent bg-charcoal-850 border border-coral-accent/30 px-3.5 py-1.5 rounded-full shadow-sm">
              ● Live Scrapers Connected
            </span>
          </div>
        </div>

        {/* Large Search Bar */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-brand-muted absolute left-4 top-4" />
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Job Title, Skills, or Tech Stack (e.g. Python Developer)"
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl glass-input text-sm text-brand-primary placeholder-brand-muted focus:outline-none"
            />
          </div>

          <div className="md:col-span-4 relative">
            <MapPin className="w-4 h-4 text-brand-muted absolute left-4 top-4" />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country, or Remote (e.g. India)"
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl glass-input text-sm text-brand-primary placeholder-brand-muted focus:outline-none"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <select
              data-testid="job-search-count-select"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="py-3.5 px-3 rounded-2xl glass-input text-xs text-brand-primary bg-charcoal-900 focus:outline-none font-mono shrink-0"
              title="Number of live jobs to scrape"
            >
              <option value={10}>10 Jobs</option>
              <option value={20}>20 Jobs</option>
              <option value={30}>30 Jobs</option>
              <option value={40}>40 Jobs</option>
            </select>

            <button
              type="submit"
              data-testid="job-search-submit-btn"
              disabled={isLoading}
              className="flex-1 py-3.5 px-5 rounded-2xl btn-coral text-sm font-black text-charcoal-950 shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Scraping...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 shrink-0" />
                  <span>Search Jobs</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Quick Role Suggestions */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-brand-border">
          <span className="text-xs text-brand-muted font-semibold mr-1 font-mono">Trending:</span>
          {QUICK_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                playClickSound();
                setRole(r);
                setPage(0);
                onSearch(r, location, count, 0);
              }}
              className="text-xs px-3 py-1 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary transition-all cursor-pointer font-mono"
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl glass-panel border border-brand-border">
        <div className="flex items-center gap-3 flex-1 min-w-[220px] max-w-md">
          <SlidersHorizontal className="w-4 h-4 text-coral-accent shrink-0" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter scraped results by company, title, or location..."
            className="w-full px-3.5 py-1.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Source Filter Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-charcoal-850 border border-brand-border">
            {availableSources.map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => {
                  playClickSound();
                  setSourceFilter(src);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  sourceFilter === src
                    ? 'bg-coral-accent text-charcoal-950 font-bold'
                    : 'text-brand-secondary hover:text-brand-primary'
                }`}
              >
                {src === 'All' ? `All (${jobs.length})` : `${src} (${sourceCounts[src] || 0})`}
              </button>
            ))}
          </div>

          {/* Work Mode Filter Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-charcoal-850 border border-brand-border">
            {['All', 'Remote', 'Hybrid', 'On-site'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  playClickSound();
                  setWorkModeFilter(mode);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  workModeFilter === mode
                    ? 'bg-charcoal-700 text-brand-primary'
                    : 'text-brand-muted hover:text-brand-primary'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <span
            data-testid="job-search-results-count"
            className="text-xs font-mono text-brand-muted tabular-nums whitespace-nowrap"
          >
            Showing <strong className="text-brand-primary">{filteredJobs.length}</strong> of {jobs.length} postings
          </span>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="p-16 text-center rounded-3xl glass-panel border border-brand-border space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-charcoal-850 border border-coral-accent/30 mx-auto flex items-center justify-center text-coral-accent animate-spin">
            <RefreshCw className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-lg text-brand-primary">
            Aggregating Live Postings...
          </h3>
          <p className="text-xs text-brand-secondary max-w-md mx-auto">
            JobSpy workers and direct career scrapers are scanning LinkedIn, Indeed, and verified enterprise portals for "{role}" in "{location}".
          </p>
        </div>
      )}

      {/* Empty State / Not Found */}
      {!isLoading && filteredJobs.length === 0 && (
        <div className="p-16 text-center rounded-3xl glass-panel border border-brand-border space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-charcoal-850 border border-brand-border mx-auto flex items-center justify-center text-brand-muted">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-lg text-brand-primary">
            No Active Postings Found
          </h3>
          <p className="text-xs text-brand-secondary max-w-md mx-auto">
            Unable to locate active postings matching your search criteria. Try a broader search term like "Software Engineer" or location "India", or click retry.
          </p>
          <button
            onClick={() => onSearch(role, location, count)}
            className="px-6 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-lg cursor-pointer"
          >
            Retry Search
          </button>
        </div>
      )}

      {/* Job Cards Grid */}
      {!isLoading && filteredJobs.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredJobs.map((job) => (
            <TiltCard
              key={job.id}
              className="p-6 rounded-3xl glass-card border border-brand-border flex flex-col justify-between space-y-5 group hover:border-coral-accent/40 shadow-xl cursor-pointer"
              onClick={() => {
                playClickSound();
                setInspectingJob(job);
              }}
            >
              <div>
                {/* Card Top Row: Company Icon, Title, Match Score */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CompanyLogo
                      company={job.company}
                      logoUrl={job.company_logo || job.logo_url}
                      className="w-11 h-11 rounded-2xl"
                    />
                    <div>
                      <h3 className="font-display font-bold text-base text-brand-primary group-hover:text-coral-accent transition-colors line-clamp-1">
                        {job.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-brand-secondary mt-0.5">
                        <Building2 className="w-3.5 h-3.5 text-brand-muted" />
                        <span>{job.company}</span>
                      </div>
                    </div>
                  </div>

                  <CircularScore score={job.match_score} size={48} strokeWidth={4} />
                </div>

                {/* Location, Source & Salary */}
                <div className="mt-4 space-y-1.5 text-xs text-brand-secondary">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-brand-muted shrink-0" />
                      <span className="truncate">{job.location}</span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                      {job.site || 'LinkedIn'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-coral-accent font-semibold">
                    <DollarSign className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{job.salary || 'Salary not disclosed'}</span>
                  </div>
                </div>

                {/* Snippet Description */}
                <p className="mt-3 text-xs text-brand-secondary line-clamp-2 leading-relaxed">
                  {job.description}
                </p>

                {/* Matching Skills Badges */}
                <div className="mt-3 flex flex-wrap gap-1">
                  {(job.matching_skills || []).slice(0, 3).map((sk) => (
                    <span key={sk} className="text-[10px] px-2 py-0.5 rounded bg-charcoal-850 border border-coral-accent/30 text-coral-accent font-mono font-medium">
                      ✓ {sk}
                    </span>
                  ))}
                  {(job.missing_skills || []).slice(0, 1).map((sk) => (
                    <span key={sk} className="text-[10px] px-2 py-0.5 rounded bg-charcoal-850 border border-brand-warning/30 text-brand-warning font-mono font-medium">
                      • {sk}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="pt-4 border-t border-brand-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playClickSound();
                      onToggleSave(job);
                    }}
                    className={`p-2 rounded-xl border transition-all cursor-pointer ${
                      job.saved
                        ? 'bg-coral-accent/20 text-coral-accent border-coral-accent/40'
                        : 'bg-charcoal-850 text-brand-muted hover:text-brand-primary border-brand-border'
                    }`}
                    title={job.saved ? 'Saved' : 'Save Job'}
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playClickSound();
                      onAnalyzeJob(job);
                    }}
                    className="p-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-muted hover:text-brand-primary transition-all cursor-pointer"
                    title="Tailor Resume & AI Match"
                  >
                    <Sparkles className="w-4 h-4 text-coral-accent" />
                  </button>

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
                    <Users className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleApplyClick(e, job)}
                  className="px-4 py-2 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center gap-1.5 hover:scale-105 transition-all cursor-pointer shadow-md"
                >
                  <span>Apply Link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </TiltCard>
          ))}
        </div>
      )}

      {/* Paginated Load More Live Jobs CTA */}
      {filteredJobs.length > 0 && (
        <div className="flex flex-col items-center justify-center gap-2 pt-2">
          <button
            type="button"
            data-testid="job-search-load-more-btn"
            disabled={isLoading}
            onClick={handleLoadMore}
            className="px-6 py-3 rounded-2xl bg-charcoal-850 hover:bg-charcoal-800 border border-coral-accent/40 text-coral-accent text-xs font-mono font-bold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Fetching Next Page of Live Postings...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Load More Live Jobs (Page {page + 2})</span>
              </>
            )}
          </button>
          <span className="text-[11px] font-mono text-brand-muted">
            Paginating live LinkedIn & tech board results for "{role}" in "{location}"
          </span>
        </div>
      )}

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

