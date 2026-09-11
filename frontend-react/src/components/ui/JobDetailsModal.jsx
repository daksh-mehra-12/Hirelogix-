import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  MapPin,
  DollarSign,
  ExternalLink,
  Bookmark,
  Sparkles,
  X,
  FileText,
  Globe
} from 'lucide-react';
import CompanyLogo from './CompanyLogo';
import CircularScore from './CircularScore';
import JobMatchIntelligence from './JobMatchIntelligence';
import RecruiterContactsSection from './RecruiterContactsSection';
import RecruiterOutreachModal from './RecruiterOutreachModal';
import ErrorBoundary from './ErrorBoundary';
import { getValidApplyUrl } from '../../services/api';
import { playClickSound } from '../../services/sound';

export default function JobDetailsModal({
  isOpen,
  onClose,
  job,
  profile,
  onApplyJob,
  onToggleSave,
  onAnalyzeJob,
  showToast
}) {
  const [selectedRecruiter, setSelectedRecruiter] = useState(null);
  const [outreachPlatform, setOutreachPlatform] = useState('LinkedIn');
  const [isOutreachOpen, setIsOutreachOpen] = useState(false);
  const recruiterSectionRef = useRef(null);

  if (!isOpen || !job) return null;

  const handleApply = (e) => {
    e.stopPropagation();
    playClickSound();
    if (onApplyJob) {
      onApplyJob(job);
    } else {
      const url = getValidApplyUrl(job);
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleOpenOutreach = (recruiter, platform = 'LinkedIn') => {
    setSelectedRecruiter(recruiter);
    setOutreachPlatform(platform);
    setIsOutreachOpen(true);
  };

  const handleScrollToRecruiters = () => {
    playClickSound();
    if (recruiterSectionRef.current) {
      recruiterSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };


  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="w-full max-w-3xl p-6 sm:p-8 rounded-3xl glass-panel border border-brand-border space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        >
          {/* Top Row: Company Logo, Job Title, Match Score, Close Button */}
          <div className="flex items-start justify-between gap-4 border-b border-brand-border pb-5">
            <div className="flex items-start gap-4">
              <CompanyLogo
                company={job.company}
                logoUrl={job.company_logo || job.logo_url}
                className="w-14 h-14 rounded-2xl shrink-0"
              />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-charcoal-850 text-coral-accent border border-coral-accent/30">
                    {job.site || 'Aggregator'}
                  </span>
                  <span className="text-[10px] font-mono text-brand-muted">
                    {job.employment_type || 'Full-Time'}
                  </span>
                </div>
                <h2 className="font-display font-black text-xl sm:text-2xl text-brand-primary">
                  {job.title}
                </h2>
                <div className="flex items-center gap-1.5 text-sm text-brand-secondary font-medium">
                  <Building2 className="w-4 h-4 text-brand-muted" />
                  <span>{job.company}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <CircularScore score={job.match_score} size={60} strokeWidth={5} />
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-muted hover:text-brand-primary flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Metrics Bar: Location, Salary, Experience/Remote */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-charcoal-850/80 border border-brand-border text-xs">
            <div className="flex items-center gap-2 text-brand-secondary">
              <MapPin className="w-4 h-4 text-coral-accent shrink-0" />
              <div className="truncate">
                <div className="text-[10px] font-mono text-brand-muted uppercase">Location</div>
                <div className="font-semibold text-brand-primary truncate">{job.location || 'India'}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-brand-secondary">
              <DollarSign className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="truncate">
                <div className="text-[10px] font-mono text-brand-muted uppercase">Compensation</div>
                <div className="font-semibold text-brand-primary font-mono truncate">{job.salary || 'Competitive'}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-brand-secondary">
              <Globe className="w-4 h-4 text-[#0A66C2] shrink-0" />
              <div className="truncate">
                <div className="text-[10px] font-mono text-brand-muted uppercase">Workplace Type</div>
                <div className="font-semibold text-brand-primary truncate">{job.is_remote ? 'Remote / Hybrid' : 'On-Site'}</div>
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  if (onToggleSave) onToggleSave(job);
                }}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  job.saved
                    ? 'bg-coral-accent/20 text-coral-accent border-coral-accent/40'
                    : 'bg-charcoal-850 hover:bg-charcoal-800 text-brand-muted hover:text-brand-primary border-brand-border'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span>{job.saved ? 'Saved in Pipeline' : 'Save Job'}</span>
              </button>

              {onAnalyzeJob && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onAnalyzeJob(job);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary text-xs font-bold transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-coral-accent" />
                  <span>Tailor Resume</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 flex items-center justify-center gap-2 shadow-xl hover:scale-105 transition-all cursor-pointer"
            >
              <span>Apply on Career Portal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* CAREER INTELLIGENCE LAYER: Deep Match, Strategy, Why You, Readiness & Next Action */}
          <ErrorBoundary title="Career Intelligence Match Error" description="Unable to render career match intelligence for this posting.">
            <JobMatchIntelligence
              job={job}
              profile={profile}
              applicationStatus={job.status || (job.applied ? 'Applied' : job.saved ? 'Saved' : null)}
              onFindRecruiter={handleScrollToRecruiters}
              onOpenOutreach={() => handleOpenOutreach(selectedRecruiter || null)}
              onOptimizeResume={() => {
                if (onAnalyzeJob) {
                  onAnalyzeJob(job);
                  onClose();
                }
              }}
              onDirectApply={handleApply}
            />
          </ErrorBoundary>

          {/* Job Description */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-coral-accent" />
              <h3 className="font-display font-bold text-sm text-brand-primary">
                Job Overview & Requirements
              </h3>
            </div>
            <div className="p-5 rounded-2xl bg-charcoal-850/60 border border-brand-border text-xs text-brand-secondary leading-relaxed whitespace-pre-line max-h-64 overflow-y-auto font-sans">
              {job.description || `Active opening at ${job.company} for ${job.title} in ${job.location}.`}
            </div>
          </div>

          {/* Required / Detected Skills */}
          {((job.skills && job.skills.length > 0) || (job.matching_skills && job.matching_skills.length > 0)) && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-brand-muted uppercase font-mono">
                Key Technical Competencies
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {(job.matching_skills || []).map((sk) => (
                  <span key={sk} className="text-xs px-2.5 py-1 rounded-lg bg-coral-accent/15 border border-coral-accent/30 text-coral-accent font-mono font-semibold">
                    ✓ {sk}
                  </span>
                ))}
                {(job.skills || []).filter(s => !(job.matching_skills || []).includes(s)).map((sk) => (
                  <span key={sk} className="text-xs px-2.5 py-1 rounded-lg bg-charcoal-850 border border-brand-border text-brand-secondary font-mono">
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 👤 HR / RECRUITER CONTACTS SECTION */}
          <div ref={recruiterSectionRef}>
            <ErrorBoundary title="Recruiter Contacts Error" description="Unable to render recruiter contacts at this time.">
              <RecruiterContactsSection
                company={job.company}
                jobTitle={job.title}
                jobDescription={job.description}
                location={job.location}
                onOpenOutreach={handleOpenOutreach}
                autoDiscover={true}
              />
            </ErrorBoundary>
          </div>


          {/* Footer Close */}
          <div className="flex justify-end pt-4 border-t border-brand-border">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-brand-secondary hover:text-brand-primary text-xs font-bold cursor-pointer"
            >
              Close Details
            </button>
          </div>
        </motion.div>
      </div>

      {/* Recruiter Outreach Modal */}
      <RecruiterOutreachModal
        isOpen={isOutreachOpen}
        onClose={() => setIsOutreachOpen(false)}
        recruiter={selectedRecruiter}
        job={job}
        profile={profile}
        initialPlatform={outreachPlatform}
        showToast={showToast}
      />
    </>
  );
}
