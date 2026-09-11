import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  KanbanSquare,
  Building2,
  ChevronRight,
  ChevronLeft,
  Trash2,
  Calendar,
  Sparkles,
  ArrowUpRight,
  Users,
  AlertTriangle,
  Mail,
  MapPin,
  Briefcase,
  ArrowRight
} from 'lucide-react';
import CircularScore from '../ui/CircularScore';
import CompanyLogo from '../ui/CompanyLogo';
import JobDetailsModal from '../ui/JobDetailsModal';
import RecruiterOutreachModal from '../ui/RecruiterOutreachModal';
import { getValidApplyUrl, logFollowUp } from '../../services/api';
import { playClickSound, playSuccessSound } from '../../services/sound';

const COLUMNS = [
  {
    id: 'Saved',
    title: 'Shortlisted & Saved',
    subtitle: 'Bookmarked opportunities',
    color: 'border-coral-accent/40 text-coral-accent',
    badge: 'bg-coral-accent/15 text-coral-accent border border-coral-accent/30',
    emptyMsg: 'Bookmark or save jobs to track them here.'
  },
  {
    id: 'Resume Optimized',
    title: 'Resume Tailored',
    subtitle: 'ATS-tailored for role',
    color: 'border-brand-warning/40 text-brand-warning',
    badge: 'bg-brand-warning/15 text-brand-warning border border-brand-warning/30',
    emptyMsg: 'Jobs tailored via Holographic Scanner appear here.'
  },
  {
    id: 'Applied',
    title: 'Application Sent',
    subtitle: 'Direct applications submitted',
    color: 'border-slate-500/40 text-brand-secondary',
    badge: 'bg-charcoal-850 text-brand-secondary border border-brand-border',
    emptyMsg: 'Click "Apply" on any job card to log your submission.'
  },
  {
    id: 'Recruiter Contacted',
    title: 'Recruiter Contacted',
    subtitle: 'Cold outreach sent',
    color: 'border-[#0A66C2]/40 text-[#0A66C2]',
    badge: 'bg-[#0A66C2]/15 text-[#0A66C2] border border-[#0A66C2]/30',
    emptyMsg: 'Mark recruiter contacted to track follow-ups.'
  },
  {
    id: 'Follow-up Due',
    title: 'Follow-Up Due',
    subtitle: 'Follow-up reminder due',
    color: 'border-rose-500/40 text-rose-400',
    badge: 'bg-rose-500/15 text-rose-400 border border-rose-500/30 font-bold',
    emptyMsg: 'Scheduled follow-up reminders will surface here.'
  },
  {
    id: 'Interview',
    title: 'Interviewing',
    subtitle: 'Technical & HR rounds',
    color: 'border-brand-warning/40 text-brand-warning',
    badge: 'bg-brand-warning/15 text-brand-warning border border-brand-warning/30',
    emptyMsg: 'Advance applications here for interview milestones.'
  },
  {
    id: 'Offer',
    title: 'Offer Extended',
    subtitle: 'Received formal offers',
    color: 'border-coral-accent/40 text-coral-accent',
    badge: 'btn-coral text-charcoal-950 font-black',
    emptyMsg: 'Celebrate milestones by advancing finalized offers here!'
  }
];

export default function KanbanTrackerView({
  jobs = [],
  savedJobs = [],
  applications = [],
  onUpdateStatus,
  onDeleteApplication,
  onToggleSave,
  onAnalyzeJob,
  onNavigate,
  profile = null,
  showToast
}) {
  const [inspectingJob, setInspectingJob] = useState(null);
  const [followUpModalApp, setFollowUpModalApp] = useState(null);
  const [mobileStageFilter, setMobileStageFilter] = useState('all');

  const trackedMap = new Map();

  // 1. User's saved jobs
  savedJobs.forEach((sj) => {
    trackedMap.set(sj.id, {
      id: `saved_${sj.id}`,
      job_id: sj.id,
      status: 'Saved',
      notes: '',
      applied_at: null,
      is_saved_only: true,
      recruiter_name: '',
      recruiter_email: '',
      follow_up_date: null,
      is_follow_up_due: false,
      job: sj
    });
  });

  // 2. Jobs marked as saved in search
  jobs.filter((j) => j.saved).forEach((sj) => {
    if (!trackedMap.has(sj.id)) {
      trackedMap.set(sj.id, {
        id: `saved_${sj.id}`,
        job_id: sj.id,
        status: 'Saved',
        notes: '',
        applied_at: null,
        is_saved_only: true,
        recruiter_name: '',
        recruiter_email: '',
        follow_up_date: null,
        is_follow_up_due: false,
        job: sj
      });
    }
  });

  // 3. User's real applications from backend
  applications.forEach((app) => {
    const associatedJob =
      app.job ||
      jobs.find((j) => j.id === app.job_id) ||
      savedJobs.find((j) => j.id === app.job_id) || {
        id: app.job_id,
        title: 'Job Reference #' + app.job_id,
        company: 'Direct Employer',
        location: '',
        salary: '',
        match_score: null
      };

    trackedMap.set(app.job_id, {
      id: app.id,
      job_id: app.job_id,
      status: app.status || 'Applied',
      notes: app.notes || '',
      applied_at: app.applied_at,
      is_saved_only: false,
      recruiter_name: app.recruiter_name || '',
      recruiter_email: app.recruiter_email || '',
      follow_up_date: app.follow_up_date,
      is_follow_up_due: app.is_follow_up_due || false,
      job: associatedJob
    });
  });

  const trackedItems = Array.from(trackedMap.values());

  const handleMove = (item, newStatus) => {
    playClickSound();
    if (onUpdateStatus) {
      onUpdateStatus(item.id, newStatus, item.job_id);
    }
  };

  const handleDelete = (item) => {
    playClickSound();
    if (onDeleteApplication) {
      onDeleteApplication(item.id, item.job_id, item.is_saved_only);
    }
  };

  const handleLogFollowUpComplete = async (item) => {
    playSuccessSound();
    try {
      if (!item.is_saved_only) {
        await logFollowUp(item.id, {
          notes: 'Followed up on application.',
          mark_status: 'Applied',
          next_follow_up_in_days: null
        });
      }
      if (onUpdateStatus) {
        onUpdateStatus(item.id, 'Applied', item.job_id);
      }
      if (showToast) showToast('Follow-up logged successfully!', 'success');
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to update follow-up', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-16 w-full max-w-full overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold mb-2 shadow-sm">
            <KanbanSquare className="w-3.5 h-3.5 text-coral-accent" />
            <span>REAL-TIME PIPELINE TRACKING</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-brand-primary tracking-tight">
            Application Pipeline Tracker
          </h1>
          <p className="text-xs sm:text-sm text-brand-secondary mt-1">
            Track shortlisted opportunities, tailored resumes, recruiter outreach, follow-ups, and interview milestones.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-bold text-brand-secondary bg-charcoal-850 border border-brand-border px-3.5 py-1.5 rounded-2xl shadow-inner flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-coral-accent animate-pulse" />
            <span>
              Total Tracked:{' '}
              <strong className="text-brand-primary ml-1">
                {trackedItems.length} {trackedItems.length === 1 ? 'Opportunity' : 'Opportunities'}
              </strong>
            </span>
          </span>
        </div>
      </div>

      {/* Empty State when no applications or saved jobs exist */}
      {trackedItems.length === 0 ? (
        <div className="p-12 text-center rounded-3xl glass-panel border border-brand-border space-y-4 max-w-lg mx-auto my-12 shadow-2xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-charcoal-800 border border-coral-accent/30 flex items-center justify-center text-coral-accent shadow-inner">
            <Briefcase className="w-8 h-8 text-coral-accent" />
          </div>
          <h3 className="font-display font-black text-2xl text-brand-primary">
            No applications yet
          </h3>
          <p className="text-sm text-brand-secondary max-w-sm mx-auto leading-relaxed">
            Jobs you save or apply to will appear here.
          </p>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              if (onNavigate) onNavigate('search');
            }}
            className="mt-4 px-6 py-3 rounded-2xl bg-coral-accent hover:bg-coral-accent-hover text-charcoal-950 font-display font-black text-sm shadow-xl shadow-coral-accent/20 transition-all hover:scale-105 active:scale-95 cursor-pointer inline-flex items-center gap-2"
          >
            <span>Find Jobs</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Stage Selector Filter Pills */}
          <div className="flex sm:hidden items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            <button
              type="button"
              onClick={() => setMobileStageFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold whitespace-nowrap transition-all cursor-pointer ${
                mobileStageFilter === 'all'
                  ? 'bg-coral-accent text-charcoal-950 shadow-md'
                  : 'bg-charcoal-850 text-brand-secondary border border-brand-border'
              }`}
            >
              All Stages ({trackedItems.length})
            </button>
            {COLUMNS.map((col) => {
              const count = trackedItems.filter((it) => (it.status || 'Saved') === col.id).length;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setMobileStageFilter(col.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold whitespace-nowrap transition-all cursor-pointer ${
                    mobileStageFilter === col.id
                      ? 'bg-coral-accent text-charcoal-950 shadow-md'
                      : 'bg-charcoal-850 text-brand-secondary border border-brand-border'
                  }`}
                >
                  {col.title} ({count})
                </button>
              );
            })}
          </div>

          {/* Dedicated Horizontally Scrollable Board (Zero page overflow, consistent column width) */}
          <div className="w-full overflow-x-auto pb-6 scrollbar-thin scrollbar-thumb-charcoal-700 scrollbar-track-transparent">
            <div className="flex items-start gap-4 min-w-max px-1">
              {COLUMNS.filter((col) => mobileStageFilter === 'all' || col.id === mobileStageFilter).map(
                (col, colIdx) => {
                  const colItems = trackedItems.filter((it) => (it.status || 'Saved') === col.id);

                  return (
                    <div
                      key={col.id}
                      className="w-[290px] sm:w-[310px] lg:w-[320px] flex-shrink-0 flex flex-col space-y-3"
                    >
                      {/* Column Header Card */}
                      <div className="p-3.5 rounded-2xl glass-panel border border-brand-border flex items-center justify-between shadow-md">
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                col.id === 'Saved'
                                  ? 'bg-coral-accent'
                                  : col.id === 'Applied'
                                  ? 'bg-brand-muted'
                                  : col.id === 'Recruiter Contacted'
                                  ? 'bg-[#0A66C2]'
                                  : col.id === 'Follow-up Due'
                                  ? 'bg-rose-400 animate-pulse'
                                  : col.id === 'Interview'
                                  ? 'bg-brand-warning'
                                  : 'bg-coral-accent'
                              }`}
                            />
                            <span className="font-display font-black text-xs sm:text-sm text-brand-primary truncate">
                              {col.title}
                            </span>
                          </div>
                          <div className="text-[10px] text-brand-muted font-medium pl-4.5 mt-0.5 truncate">
                            {col.subtitle}
                          </div>
                        </div>

                        <span className={`text-xs font-mono font-black px-2.5 py-0.5 rounded-xl shrink-0 ${col.badge}`}>
                          {colItems.length}
                        </span>
                      </div>

                      {/* Column Cards Stack */}
                      <div className="space-y-3 min-h-[380px] p-2.5 rounded-2xl bg-charcoal-850/70 border border-brand-border flex flex-col">
                        <AnimatePresence>
                          {colItems.map((item) => {
                            const job = item.job;
                            const isDue = item.is_follow_up_due || item.status === 'Follow-up Due';
                            const hasRealScore = typeof job.match_score === 'number' && job.match_score > 0;

                            return (
                              <motion.div
                                key={item.id}
                                layout
                                initial={{ opacity: 0, scale: 0.96 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.96 }}
                                transition={{ duration: 0.2 }}
                                className={`p-4 rounded-xl glass-card border space-y-3 shadow-md transition-all group relative cursor-pointer ${
                                  isDue
                                    ? 'border-rose-500/60 shadow-rose-500/10'
                                    : 'border-brand-border hover:border-coral-accent/40'
                                }`}
                                onClick={() => {
                                  playClickSound();
                                  setInspectingJob(job);
                                }}
                              >
                                {/* Follow-up Due Warning Banner */}
                                {isDue && (
                                  <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-between text-[11px] text-rose-300 font-mono">
                                    <span className="flex items-center gap-1 font-bold">
                                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                                      <span>Follow-up due</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleLogFollowUpComplete(item);
                                      }}
                                      className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold cursor-pointer"
                                    >
                                      Done
                                    </button>
                                  </div>
                                )}

                                {/* Job Header: Logo + Title (natural wrap) + Score */}
                                <div className="flex items-start justify-between gap-2.5">
                                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                    <CompanyLogo
                                      company={job.company}
                                      logoUrl={job.company_logo || job.logo_url}
                                      className="w-9 h-9 rounded-xl shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <h4 className="font-display font-bold text-sm text-brand-primary leading-snug group-hover:text-coral-accent transition-colors break-words">
                                        {job.title}
                                      </h4>
                                      <div className="flex items-center gap-1.5 text-xs text-brand-secondary font-medium mt-1">
                                        <Building2 className="w-3.5 h-3.5 text-brand-muted shrink-0" />
                                        <span className="break-words font-semibold">{job.company}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {hasRealScore ? (
                                    <CircularScore score={job.match_score} size={40} strokeWidth={4} showLabel={false} />
                                  ) : (
                                    <span
                                      className="px-2 py-0.5 rounded-md bg-charcoal-800 border border-brand-border text-[10px] font-mono text-brand-muted shrink-0"
                                      title="Match not analyzed yet"
                                    >
                                      Not analyzed
                                    </span>
                                  )}
                                </div>

                                {/* Metadata: Location & Salary & Dates */}
                                <div className="text-xs text-brand-secondary space-y-1 pt-1 border-t border-brand-border/40">
                                  <div className="flex items-center gap-1.5 text-brand-muted text-[11px]">
                                    <MapPin className="w-3 h-3 text-brand-muted shrink-0" />
                                    <span className="truncate">{job.location || 'Location not specified'}</span>
                                  </div>
                                  {job.salary && (
                                    <div className="font-mono text-coral-accent font-semibold text-xs flex items-center gap-1.5">
                                      <span>💰</span>
                                      <span className="truncate">{job.salary}</span>
                                    </div>
                                  )}
                                  {item.applied_at && (
                                    <div className="text-[10px] text-brand-muted flex items-center gap-1 font-mono pt-0.5">
                                      <Calendar className="w-3 h-3 text-brand-muted shrink-0" />
                                      <span>Applied: {new Date(item.applied_at).toLocaleDateString()}</span>
                                    </div>
                                  )}
                                  {item.recruiter_name && (
                                    <div className="text-[10px] text-[#0A66C2] flex items-center gap-1 font-mono pt-0.5">
                                      <Users className="w-3 h-3 text-[#0A66C2] shrink-0" />
                                      <span className="truncate">Contact: {item.recruiter_name}</span>
                                    </div>
                                  )}
                                </div>

                                {/* Prepare Follow-up button if due */}
                                {isDue && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      playClickSound();
                                      setFollowUpModalApp(item);
                                    }}
                                    className="w-full py-2 px-3 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center justify-center gap-1.5 shadow-md hover:scale-[1.02] cursor-pointer"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                    <span>Prepare Follow-up</span>
                                  </button>
                                )}

                                {/* Bottom Actions Toolbar */}
                                <div className="pt-2.5 border-t border-brand-border/60 flex items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDelete(item);
                                      }}
                                      className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-brand-danger/20 text-brand-muted hover:text-brand-danger border border-brand-border transition-all cursor-pointer"
                                      title="Remove from pipeline"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playClickSound();
                                        setInspectingJob(job);
                                      }}
                                      className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-coral-accent/30 text-coral-accent transition-all cursor-pointer"
                                      title="View HR & Recruiter Contacts"
                                    >
                                      <Users className="w-3.5 h-3.5" />
                                    </button>

                                    {onAnalyzeJob && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          playClickSound();
                                          onAnalyzeJob(job);
                                        }}
                                        className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-coral-accent border border-brand-border hover:border-coral-accent/30 transition-all cursor-pointer"
                                        title="Run Holographic Scanner"
                                      >
                                        <Sparkles className="w-3.5 h-3.5" />
                                      </button>
                                    )}

                                    <a
                                      href={getValidApplyUrl(job)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-brand-secondary border border-brand-border transition-all cursor-pointer flex items-center"
                                      title={`Direct apply link for ${job.company}`}
                                    >
                                      <ArrowUpRight className="w-3.5 h-3.5 text-coral-accent" />
                                    </a>
                                  </div>

                                  {/* Advance / Back Controls */}
                                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                    {colIdx > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => handleMove(item, COLUMNS[colIdx - 1].id)}
                                        className="p-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-brand-secondary hover:text-brand-primary border border-brand-border transition-all cursor-pointer"
                                        title={`Move back to ${COLUMNS[colIdx - 1].title}`}
                                      >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                      </button>
                                    )}

                                    {colIdx < COLUMNS.length - 1 && (
                                      <button
                                        type="button"
                                        onClick={() => handleMove(item, COLUMNS[colIdx + 1].id)}
                                        className="px-2.5 py-1 rounded-lg btn-coral text-charcoal-950 font-bold text-xs flex items-center gap-1 shadow-sm cursor-pointer hover:scale-105 active:scale-95 transition-all"
                                        title={`Advance to ${COLUMNS[colIdx + 1].title}`}
                                      >
                                        <span>Advance</span>
                                        <ChevronRight className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>

                        {colItems.length === 0 && (
                          <div className="p-6 text-center rounded-xl border border-dashed border-brand-border/60 text-xs text-brand-muted space-y-1 my-auto">
                            <p className="leading-relaxed">{col.emptyMsg}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </>
      )}

      {/* Full Job & Recruiter Details Modal */}
      <JobDetailsModal
        isOpen={Boolean(inspectingJob)}
        onClose={() => setInspectingJob(null)}
        job={inspectingJob}
        profile={profile}
        onToggleSave={onToggleSave}
        onAnalyzeJob={onAnalyzeJob}
        showToast={showToast}
      />

      {/* Follow-up Outreach Modal */}
      {followUpModalApp && (
        <RecruiterOutreachModal
          isOpen={Boolean(followUpModalApp)}
          onClose={() => setFollowUpModalApp(null)}
          recruiter={{
            name: followUpModalApp.recruiter_name || 'Hiring Manager',
            role: 'Recruiter',
            email: followUpModalApp.recruiter_email || ''
          }}
          job={followUpModalApp.job}
          profile={profile}
          initialPlatform="Email"
          showToast={showToast}
        />
      )}
    </div>
  );
}
