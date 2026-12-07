import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Mail,
  FileText,
  Download,
  Copy,
  Check,
  Loader2,
  ExternalLink,
  Sparkles,
  ShieldAlert,
  Send,
  X
} from 'lucide-react';
import { generateHROutreach } from '../../services/api';
import { playClickSound, playSuccessSound } from '../../services/sound';

function LinkedInIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.25c-.9 0-1.63.73-1.63 1.63 0 .9.73 1.63 1.63 1.63.9 0 1.63-.73 1.63-1.63 0-.9-.73-1.63-1.63-1.63Z" />
    </svg>
  );
}


export default function RecruiterOutreachModal({
  isOpen,
  onClose,
  recruiter = null,
  job = null,
  profile = null,
  initialPlatform = 'LinkedIn',
  showToast
}) {
  const [platform, setPlatform] = useState(initialPlatform);
  const [hrName, setHrName] = useState('');
  const [hrRole, setHrRole] = useState('');
  const [hrEmail, setHrEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    if (isOpen) {
      const companyVal = recruiter?.company || job?.company || '';
      const hrRoleVal = recruiter?.is_channel ? 'Company Recruitment Channel' : (recruiter?.role || 'Talent Acquisition');
      setPlatform(initialPlatform || 'LinkedIn');
      setHrName(recruiter?.name || 'Hiring Team');
      setHrRole(hrRoleVal);
      setHrEmail(recruiter?.email || '');
      setCompanyName(companyVal);
      setJobRole(job?.title || 'Software Engineer');
      setJobDescription(job?.description || '');
      setResult(null);

      // Auto-generate initial pitch
      handleGenerate(
        recruiter?.name || 'Hiring Team',
        hrRoleVal,
        recruiter?.email || '',
        companyVal,
        job?.title || 'Software Engineer',
        job?.description || '',
        initialPlatform || 'LinkedIn'
      );
    }
  }, [isOpen, recruiter, job]);

  const handleGenerate = async (
    targetHr = hrName,
    targetRole = hrRole,
    targetEmail = hrEmail,
    targetComp = companyName,
    targetJob = jobRole,
    targetJD = jobDescription,
    targetPlat = platform
  ) => {
    setIsGenerating(true);
    setResult(null);

    const userProfilePayload = profile ? {
      name: profile.name || 'Candidate',
      email: profile.email || '',
      phone: profile.phone || '',
      skills: profile.skills || [],
      target_roles: profile.target_roles || [],
      total_experience_years: Number(profile.total_experience_years) || 0
    } : null;

    try {
      const data = await generateHROutreach({
        hr_name: targetHr,
        hr_role: targetRole,
        hr_email: targetEmail,
        company_name: targetComp,
        job_role: targetJob,
        job_description: targetJD,
        platform: targetPlat,
        profile: userProfilePayload,
        purpose: `Job Application for ${targetJob} at ${targetComp}`
      });
      setResult(data);
      playSuccessSound();
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to synthesize outreach message.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = (text, key, label) => {
    playClickSound();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    if (showToast) showToast(`Copied ${label} to clipboard!`, 'success');
    setTimeout(() => setCopiedKey(''), 3000);
  };

  const getLinkedInTargetUrl = () => {
    const raw = recruiter?.linkedin_url || recruiter?.source_url || '';
    if (raw && (raw.startsWith('http://') || raw.startsWith('https://'))) {
      return raw;
    }
    if (raw && raw.includes('linkedin.com/')) {
      return `https://${raw.replace(/^\/+/, '')}`;
    }
    const query = `${hrName || 'Recruiter'} ${companyName || ''} recruiter`;
    return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query.trim())}`;
  };

  const handleOpenLinkedInAndCopy = () => {
    playClickSound();
    if (result?.linkedin_connection_note) {
      navigator.clipboard.writeText(result.linkedin_connection_note);
      setCopiedKey('conn_note');
      if (showToast) showToast('Copied note! Opening recruiter on LinkedIn...', 'success');
      setTimeout(() => setCopiedKey(''), 3000);
    }
    const targetUrl = getLinkedInTargetUrl();
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-2xl p-6 rounded-3xl glass-panel border border-coral-accent/40 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-brand-border pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-charcoal-850 border border-coral-accent/30 flex items-center justify-center text-coral-accent">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-brand-primary">
                Executive Recruiter Outreach Generator
              </h3>
              <p className="text-xs text-brand-secondary">
                Personalized communication addressed to <strong>{hrName}</strong> at <strong>{companyName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-muted hover:text-brand-primary flex items-center justify-center transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Recruiter Context Summary Bar */}
        <div className="p-3.5 rounded-2xl bg-charcoal-850/80 border border-brand-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <div className="font-bold text-brand-primary flex items-center gap-1.5">
              <span>{hrName}</span>
              <span className="text-brand-muted font-normal">• {hrRole}</span>
            </div>
            <div className="text-[11px] text-brand-muted flex items-center gap-2">
              <span>Target Role: <strong className="text-brand-secondary">{jobRole}</strong></span>
              {hrEmail && (
                <span className="text-coral-accent">✉ {hrEmail}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPlatform('LinkedIn');
                handleGenerate(hrName, hrRole, hrEmail, companyName, jobRole, jobDescription, 'LinkedIn');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                platform === 'LinkedIn'
                  ? 'bg-[#0A66C2] text-white shadow-md'
                  : 'bg-charcoal-800 text-brand-muted hover:text-brand-primary'
              }`}
            >
              <LinkedInIcon className="w-3.5 h-3.5" />
              <span>LinkedIn Note</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlatform('Email');
                handleGenerate(hrName, hrRole, hrEmail, companyName, jobRole, jobDescription, 'Email');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                platform === 'Email'
                  ? 'btn-coral font-bold shadow-md'
                  : 'bg-charcoal-800 text-brand-muted hover:text-brand-primary'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Cold Email</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlatform('CoverLetter');
                handleGenerate(hrName, hrRole, hrEmail, companyName, jobRole, jobDescription, 'CoverLetter');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                platform === 'CoverLetter'
                  ? 'bg-coral-accent text-charcoal-950 font-black shadow-md'
                  : 'bg-charcoal-800 text-brand-muted hover:text-brand-primary'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Cover Letter</span>
            </button>
          </div>
        </div>

        {/* Loading Spinner */}
        {isGenerating && (
          <div className="p-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-coral-accent mx-auto animate-spin" />
            <div className="space-y-1">
              <h4 className="font-display font-bold text-sm text-brand-primary">
                Synthesizing Authentic Pitch...
              </h4>
              <p className="text-xs text-brand-secondary max-w-sm mx-auto">
                Grounding message strictly in your verified resume skills and real recruiter role without fabricating accomplishments.
              </p>
            </div>
          </div>
        )}

        {/* Results Section */}
        {!isGenerating && result && (
          <div className="space-y-4">
            {platform === 'LinkedIn' ? (
              <div className="space-y-3">
                {/* 1. Connection Request Note */}
                <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2 text-xs shadow-inner">
                  <div className="flex items-center justify-between text-brand-muted text-[11px]">
                    <div className="flex items-center gap-1.5 font-mono">
                      <span>Connection Note</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        (result.linkedin_connection_note?.length || 0) <= 295
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-brand-warning/20 text-brand-warning'
                      }`}>
                        {result.linkedin_connection_note?.length || 0}/300 chars
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(result.linkedin_connection_note, 'conn_note', 'LinkedIn Connection Note')}
                      className="flex items-center gap-1 text-coral-accent font-bold cursor-pointer hover:underline"
                    >
                      {copiedKey === 'conn_note' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'conn_note' ? 'Copied!' : 'Copy Note'}</span>
                    </button>
                  </div>
                  <p className="text-brand-primary font-sans leading-relaxed text-xs">
                    {result.linkedin_connection_note}
                  </p>
                </div>

                {/* 2. Follow-Up InMail Message */}
                {result.linkedin_follow_up && (
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2 text-xs shadow-inner">
                    <div className="flex items-center justify-between text-brand-muted text-[11px]">
                      <span className="font-mono">InMail / Post-Connection Follow-Up</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(result.linkedin_follow_up, 'follow_up', 'LinkedIn Follow-Up')}
                        className="flex items-center gap-1 text-coral-accent font-bold cursor-pointer hover:underline"
                      >
                        {copiedKey === 'follow_up' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'follow_up' ? 'Copied!' : 'Copy Follow-Up'}</span>
                      </button>
                    </div>
                    <pre className="text-brand-primary font-sans whitespace-pre-wrap leading-relaxed text-xs max-h-48 overflow-y-auto">
                      {result.linkedin_follow_up}
                    </pre>
                  </div>
                )}

                {/* LinkedIn Direct Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleOpenLinkedInAndCopy}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-md hover:scale-[1.02] cursor-pointer transition-all"
                    title="Copies connection note and opens recruiter's LinkedIn"
                  >
                    <LinkedInIcon className="w-3.5 h-3.5" />
                    <span>Copy Note & Open on LinkedIn</span>
                    <ExternalLink className="w-3 h-3 ml-0.5" />
                  </button>

                  <a
                    href={getLinkedInTargetUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <span>View LinkedIn</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ) : platform === 'CoverLetter' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-brand-muted text-[11px]">
                  <span className="font-mono">Tailored Cover Letter for {companyName}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([result.cover_letter || ''], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `Cover_Letter_${companyName}_${jobRole}.txt`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        if (showToast) showToast('Cover letter downloaded as .txt!', 'success');
                      }}
                      className="flex items-center gap-1 text-brand-secondary hover:text-brand-primary cursor-pointer font-mono"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(result.cover_letter, 'cov_let', 'Cover Letter')}
                      className="flex items-center gap-1 text-coral-accent font-bold cursor-pointer hover:underline"
                    >
                      {copiedKey === 'cov_let' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'cov_let' ? 'Copied!' : 'Copy Cover Letter'}</span>
                    </button>
                  </div>
                </div>
                <div className="p-5 rounded-2xl bg-charcoal-900/90 border border-brand-border text-xs text-brand-primary font-sans leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto select-text">
                  {result.cover_letter}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Cold Email Subject */}
                <div className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border flex items-center justify-between gap-2 text-xs shadow-inner">
                  <div className="truncate">
                    <span className="text-brand-muted text-[11px] font-mono mr-2">Subject:</span>
                    <strong className="text-brand-primary font-medium">{result.email_subject}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(result.email_subject, 'subj', 'Subject Line')}
                    className="flex items-center gap-1 text-coral-accent font-bold cursor-pointer hover:underline shrink-0 text-[11px]"
                  >
                    {copiedKey === 'subj' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'subj' ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>

                {/* Cold Email Body */}
                <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2 text-xs shadow-inner">
                  <div className="flex items-center justify-between text-brand-muted text-[11px]">
                    <span className="font-mono">Email Body</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`Subject: ${result.email_subject}\n\n${result.email_body}`, 'full_email', 'Full Email Pitch')}
                      className="flex items-center gap-1 text-coral-accent font-bold cursor-pointer hover:underline"
                    >
                      {copiedKey === 'full_email' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'full_email' ? 'Copied!' : 'Copy Full Email'}</span>
                    </button>
                  </div>
                  <pre className="text-brand-primary font-sans whitespace-pre-wrap leading-relaxed text-xs max-h-56 overflow-y-auto">
                    {result.email_body}
                  </pre>
                </div>

                {/* Action Buttons: Open Gmail / Mailto */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {result.gmail_url && (
                    <a
                      href={result.gmail_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2 px-3 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center justify-center gap-1.5 shadow-md hover:scale-[1.02] cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Open in Gmail</span>
                      <ExternalLink className="w-3 h-3 ml-0.5" />
                    </a>
                  )}

                  {result.mailto_url && (
                    <a
                      href={result.mailto_url}
                      className="py-2 px-3 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Open Default Mail Client</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Strict Verification Safeguard Notice */}
        <div className="p-3 rounded-xl bg-charcoal-900/60 border border-brand-border text-[11px] text-brand-muted flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-coral-accent shrink-0 mt-0.5" />
          <span>
            HireLogix generates professional drafts for candidate review. No messages or emails are ever dispatched automatically without your manual action.
          </span>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-brand-border">
          <button
            type="button"
            onClick={() => handleGenerate()}
            disabled={isGenerating}
            className="text-xs font-bold text-coral-accent hover:underline cursor-pointer disabled:opacity-50"
          >
            Regenerate Pitch
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-brand-secondary hover:text-brand-primary text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}
