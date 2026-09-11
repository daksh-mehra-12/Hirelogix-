import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  Mail,
  FileText,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Download,
  Building2,
  User,
  Briefcase,
  Layers,
  Loader2,
  RefreshCw,
  Info,
  CheckCircle2,
  SlidersHorizontal,
  ChevronRight
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { generateHROutreach, generateCoverLetter } from '../../services/api';
import { playClickSound, playSuccessSound } from '../../services/sound';

function LinkedInIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.25c-.9 0-1.63.73-1.63 1.63 0 .9.73 1.63 1.63 1.63.9 0 1.63-.73 1.63-1.63 0-.9-.73-1.63-1.63-1.63Z" />
    </svg>
  );
}

const POPULAR_COMPANIES = [
  'Google', 'Microsoft', 'Amazon', 'Stripe', 'Uber', 'Swiggy', 'Zomato', 'Zepto', 'Razorpay', 'Atlassian'
];

const TONE_OPTIONS = [
  { id: 'Executive & Impact-driven', label: 'Executive & Impact-driven', desc: 'Focuses on architectural leadership, velocity & business ROI' },
  { id: 'Technical & Deep', label: 'Technical & Deep', desc: 'Emphasizes algorithms, distributed systems, clean APIs & protocols' },
  { id: 'Crisp & Concise', label: 'Crisp & Concise', desc: 'Short, punchy, high-signal phrasing respecting recipient time' },
  { id: 'Enthusiastic & Conversational', label: 'Enthusiastic & Conversational', desc: 'Engaging, collaborative, culture & mission-aligned' }
];

export default function OutreachStudioView({
  profile = null,
  selectedJob = null,
  savedJobs = [],
  showToast
}) {
  const [companyName, setCompanyName] = useState(selectedJob?.company || '');
  const [jobRole, setJobRole] = useState(selectedJob?.title || profile?.target_role || 'Software Engineer');
  const [hrName, setHrName] = useState('Hiring Team');
  const [hrEmail, setHrEmail] = useState('');
  const [jobDescription, setJobDescription] = useState(selectedJob?.description || '');
  const [tone, setTone] = useState('Executive & Impact-driven');
  const [userSkills, setUserSkills] = useState((profile?.skills || []).join(', '));
  const [userExp, setUserExp] = useState(profile?.total_experience_years || 2);

  const [activeTab, setActiveTab] = useState('email'); // 'email' | 'linkedin-note' | 'linkedin-dm' | 'cover-letter'
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    if (selectedJob) {
      setCompanyName(selectedJob.company || '');
      setJobRole(selectedJob.title || 'Software Engineer');
      setJobDescription(selectedJob.description || '');
    }
  }, [selectedJob]);

  useEffect(() => {
    if (profile) {
      if (profile.skills && profile.skills.length > 0 && !userSkills) {
        setUserSkills(profile.skills.join(', '));
      }
      if (profile.total_experience_years !== undefined && profile.total_experience_years !== null) {
        setUserExp(profile.total_experience_years);
      }
    }
  }, [profile]);

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();

    if (!companyName.trim()) {
      if (showToast) showToast('Please enter a target company name.', 'warning');
      return;
    }

    setIsGenerating(true);
    if (showToast) showToast(`Synthesizing tailored outreach & cover letter for ${companyName.trim()}...`, 'info');

    const skillsArray = userSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const userProfilePayload = {
      name: profile?.name || 'Candidate',
      email: profile?.email || 'candidate@email.com',
      phone: profile?.phone || '',
      skills: skillsArray.length > 0 ? skillsArray : ['Python', 'React', 'Cloud'],
      target_roles: [jobRole.trim() || 'Software Engineer'],
      total_experience_years: Number(userExp) || 2,
      summary: profile?.summary || ''
    };

    try {
      const data = await generateHROutreach({
        company_name: companyName.trim(),
        job_role: jobRole.trim() || 'Software Engineer',
        hr_name: hrName.trim() || 'Hiring Team',
        hr_email: hrEmail.trim(),
        job_description: jobDescription.trim(),
        purpose: `Job Application for ${jobRole.trim()} at ${companyName.trim()}`,
        platform: 'All',
        profile: userProfilePayload,
        tone: tone
      });

      setResult(data);
      playSuccessSound();
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF6B4A', '#FFE1D8', '#171717', '#FFFFFF']
      });

      if (showToast) showToast(`Generated tailored materials for ${companyName.trim()}!`, 'success');
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to synthesize materials.', 'error');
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

  const handleDownloadCoverLetter = () => {
    playClickSound();
    if (!result?.cover_letter) return;
    const blob = new Blob([result.cover_letter], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeCompany = companyName.replace(/[^a-zA-Z0-9]/g, '_');
    link.download = `Cover_Letter_${safeCompany}_${jobRole.replace(/[^a-zA-Z0-9]/g, '_')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    if (showToast) showToast('Cover letter downloaded as .txt document!', 'success');
  };

  const handleOpenLinkedInSearch = () => {
    playClickSound();
    const query = `${hrName && hrName !== 'Hiring Team' ? hrName : 'Recruiter'} ${companyName || ''}`;
    const targetUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query.trim())}`;
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>EXECUTIVE OUTREACH & COVER LETTER STUDIO</span>
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-brand-primary tracking-tight">
            Company Cold Outreach & Cover Letter Hub
          </h1>
          <p className="text-sm text-brand-secondary mt-1">
            Generate high-converting Cold Emails, LinkedIn Connection Notes, InMails, and full ATS-ready Cover Letters specifically tailored to any company.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-charcoal-850 border border-brand-border text-[11px] font-mono text-brand-muted">
          <Building2 className="w-3.5 h-3.5 text-coral-accent" />
          <span>Company-Specific Value Engine</span>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Target Inputs */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-brand-border pb-3">
              <h3 className="font-display font-bold text-base text-brand-primary flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-coral-accent" />
                <span>Target Parameters</span>
              </h3>
              <span className="text-[10px] font-mono text-brand-muted">Step 1: Define Target</span>
            </div>

            {/* Target Company Name */}
            <div>
              <label className="text-xs font-semibold text-brand-secondary block mb-1">
                Target Company Name <span className="text-coral-accent">*</span>
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-brand-muted absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Google, Stripe, Zepto, Microsoft..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted font-medium focus:border-coral-accent/60"
                />
              </div>

              {/* Quick suggestions */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[10px] text-brand-muted font-mono mr-1">Quick:</span>
                {POPULAR_COMPANIES.slice(0, 5).map((comp) => (
                  <button
                    key={comp}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setCompanyName(comp);
                    }}
                    className={`text-[10px] px-2 py-0.5 rounded-lg border font-mono transition-all cursor-pointer ${
                      companyName.toLowerCase() === comp.toLowerCase()
                        ? 'bg-coral-accent/15 border-coral-accent text-coral-accent font-bold'
                        : 'bg-charcoal-850 hover:bg-charcoal-800 border-brand-border text-brand-muted'
                    }`}
                  >
                    {comp}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Role & Recruiter Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-brand-secondary block mb-1">
                  Target Job Role
                </label>
                <div className="relative">
                  <Briefcase className="w-3.5 h-3.5 text-brand-muted absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={jobRole}
                    onChange={(e) => setJobRole(e.target.value)}
                    placeholder="e.g. Backend Engineer"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-brand-secondary block mb-1">
                  Recruiter / HR Name
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-brand-muted absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={hrName}
                    onChange={(e) => setHrName(e.target.value)}
                    placeholder="e.g. Hiring Team, Alex..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Recruiter Email (Optional) */}
            <div>
              <label className="text-xs font-semibold text-brand-secondary block mb-1">
                Recruiter Email (Optional — for 1-click Gmail compose)
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-brand-muted absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={hrEmail}
                  onChange={(e) => setHrEmail(e.target.value)}
                  placeholder="e.g. recruiter@company.com"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted font-mono"
                />
              </div>
            </div>

            {/* Tone Selector */}
            <div>
              <label className="text-xs font-semibold text-brand-secondary block mb-1">
                Outreach & Letter Tone
              </label>
              <div className="grid grid-cols-2 gap-2">
                {TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setTone(t.id);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      tone === t.id
                        ? 'bg-coral-accent/15 border-coral-accent text-coral-accent shadow-sm'
                        : 'bg-charcoal-850 hover:bg-charcoal-800 border-brand-border text-brand-muted hover:text-brand-secondary'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{t.label}</div>
                    <div className="text-[9px] text-brand-muted line-clamp-1 mt-0.5">{t.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Candidate Skills & Experience Context */}
            <div className="space-y-3 pt-1 border-t border-brand-border">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-brand-secondary">
                  Your Technical Skills & Strengths
                </label>
                <span className="text-[10px] font-mono text-brand-muted">Authentic</span>
              </div>
              <input
                type="text"
                value={userSkills}
                onChange={(e) => setUserSkills(e.target.value)}
                placeholder="e.g. Python, React, PostgreSQL, Docker, AWS..."
                className="w-full p-2.5 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted font-mono"
              />

              <div className="flex items-center justify-between gap-4">
                <label className="text-xs font-semibold text-brand-secondary">
                  Years of Experience:
                </label>
                <input
                  type="number"
                  min="0"
                  max="35"
                  value={userExp}
                  onChange={(e) => setUserExp(e.target.value)}
                  className="w-20 p-2 rounded-xl glass-input text-xs text-center text-brand-primary font-mono"
                />
              </div>
            </div>

            {/* Target Job Description (Optional) */}
            <div>
              <label className="text-xs font-semibold text-brand-secondary block mb-1">
                Target Job Description / Key Requirements (Optional)
              </label>
              <textarea
                rows={3}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Optional: Paste JD snippets or requirements to tightly weave company tech keywords..."
                className="w-full p-3 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted resize-none font-mono text-[11px]"
              />
            </div>

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !companyName.trim()}
              className="w-full py-3.5 rounded-xl btn-coral text-xs font-black shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Synthesizing Company Materials...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Outreach & Cover Letter</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Generated Materials Studio */}
        <div className="lg:col-span-7 space-y-6">
          {!result && !isGenerating && (
            <div className="p-16 text-center rounded-3xl glass-panel border border-brand-border space-y-4 shadow-xl">
              <div className="w-16 h-16 rounded-2xl bg-charcoal-850 border border-coral-accent/30 text-coral-accent mx-auto flex items-center justify-center">
                <Send className="w-8 h-8" />
              </div>
              <h3 className="font-display font-black text-xl text-brand-primary">
                Outreach Studio Ready
              </h3>
              <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
                Enter your target company name on the left (e.g. <strong>Google</strong>, <strong>Stripe</strong>, <strong>Swiggy</strong>) and click <strong>"Generate Outreach & Cover Letter"</strong> to create high-converting outreach materials and an ATS-aligned cover letter.
              </p>
            </div>
          )}

          {isGenerating && (
            <div className="p-16 text-center rounded-3xl glass-panel border border-brand-border space-y-4 shadow-xl">
              <div className="w-12 h-12 rounded-full border-2 border-coral-accent/30 border-t-coral-accent animate-spin mx-auto" />
              <h3 className="font-display font-bold text-lg text-brand-primary">
                Crafting Custom Communication for {companyName}...
              </h3>
              <p className="text-xs text-brand-secondary max-w-md mx-auto font-mono">
                Formulating executive cold email, calculating 280-char LinkedIn note, and synthesizing tailored 4-paragraph cover letter.
              </p>
            </div>
          )}

          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Studio Tabs Navigation */}
              <div className="p-1.5 rounded-2xl glass-panel border border-brand-border flex items-center gap-1.5 overflow-x-auto shadow-md">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setActiveTab('email');
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'email'
                      ? 'bg-charcoal-800 text-coral-accent border border-coral-accent/40 shadow-sm'
                      : 'text-brand-muted hover:text-brand-primary'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Cold Email</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setActiveTab('linkedin-note');
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'linkedin-note'
                      ? 'bg-charcoal-800 text-coral-accent border border-coral-accent/40 shadow-sm'
                      : 'text-brand-muted hover:text-brand-primary'
                  }`}
                >
                  <LinkedInIcon className="w-3.5 h-3.5" />
                  <span>LinkedIn Note</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-charcoal-900 border border-brand-border font-mono text-brand-muted">
                    &lt;300
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setActiveTab('linkedin-dm');
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'linkedin-dm'
                      ? 'bg-charcoal-800 text-coral-accent border border-coral-accent/40 shadow-sm'
                      : 'text-brand-muted hover:text-brand-primary'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>LinkedIn InMail / DM</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setActiveTab('cover-letter');
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'cover-letter'
                      ? 'bg-coral-accent text-charcoal-950 font-black shadow-lg shadow-coral-accent/20'
                      : 'text-brand-primary hover:text-coral-accent bg-charcoal-850/60'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Company Cover Letter</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-charcoal-900/60 font-mono font-bold">
                    Full
                  </span>
                </button>
              </div>

              {/* Tab 1: Cold Email */}
              {activeTab === 'email' && (
                <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-5 shadow-xl">
                  <div className="flex items-center justify-between border-b border-brand-border pb-3">
                    <div>
                      <h4 className="font-display font-bold text-base text-brand-primary">
                        Company-Targeted Cold Email
                      </h4>
                      <p className="text-[11px] text-brand-muted font-mono">
                        Structured for busy recruiters and engineering managers at {companyName}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {result.gmail_url && (
                        <a
                          href={result.gmail_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => playClickSound()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-coral-accent/15 hover:bg-coral-accent/25 border border-coral-accent text-coral-accent text-xs font-semibold transition-all font-mono"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Open in Gmail</span>
                        </a>
                      )}
                      {result.mailto_url && (
                        <a
                          href={result.mailto_url}
                          onClick={() => playClickSound()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary text-xs font-semibold transition-all font-mono"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Mail App</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Subject Line */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-brand-secondary">Subject Line:</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(result.email_subject, 'subj', 'Email Subject')}
                        className="text-[11px] text-coral-accent hover:underline flex items-center gap-1 font-mono cursor-pointer"
                      >
                        {copiedKey === 'subj' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'subj' ? 'Copied' : 'Copy Subject'}</span>
                      </button>
                    </div>
                    <div className="p-3 rounded-xl bg-charcoal-850/80 border border-brand-border text-xs font-mono text-brand-primary font-bold">
                      {result.email_subject}
                    </div>
                  </div>

                  {/* Email Body */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-brand-secondary">Email Body:</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(result.email_body, 'body', 'Email Body')}
                        className="text-[11px] text-coral-accent hover:underline flex items-center gap-1 font-mono cursor-pointer"
                      >
                        {copiedKey === 'body' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'body' ? 'Copied Body' : 'Copy Full Email'}</span>
                      </button>
                    </div>
                    <div className="p-4 rounded-2xl bg-charcoal-900/90 border border-brand-border text-xs text-brand-primary font-sans leading-relaxed whitespace-pre-wrap max-h-[400px] overflow-y-auto">
                      {result.email_body}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-brand-muted font-mono pt-2 border-t border-brand-border">
                    <span>Target: {hrName} ({companyName})</span>
                    <span>~40-sec read time</span>
                  </div>
                </div>
              )}

              {/* Tab 2: LinkedIn Note */}
              {activeTab === 'linkedin-note' && (
                <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-5 shadow-xl">
                  <div className="flex items-center justify-between border-b border-brand-border pb-3">
                    <div>
                      <h4 className="font-display font-bold text-base text-brand-primary">
                        LinkedIn Connection Request Note
                      </h4>
                      <p className="text-[11px] text-brand-muted font-mono">
                        Personalized invitation note strictly under LinkedIn's 300-character limit
                      </p>
                    </div>

                    <span
                      className={`text-xs px-2.5 py-1 rounded-xl font-mono font-bold border ${
                        (result.linkedin_connection_note || '').length <= 300
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                      }`}
                    >
                      {(result.linkedin_connection_note || '').length} / 300 characters
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-charcoal-900/90 border border-brand-border text-xs text-brand-primary font-sans leading-relaxed whitespace-pre-wrap">
                    {result.linkedin_connection_note}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(result.linkedin_connection_note, 'conn_note', 'LinkedIn Note')}
                      className="px-4 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs text-brand-primary font-semibold flex items-center gap-2 transition-all cursor-pointer font-mono"
                    >
                      {copiedKey === 'conn_note' ? <Check className="w-3.5 h-3.5 text-coral-accent" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'conn_note' ? 'Copied Note!' : 'Copy Connection Note'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenLinkedInSearch}
                      className="px-4 py-2 rounded-xl btn-coral text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md"
                    >
                      <LinkedInIcon className="w-3.5 h-3.5" />
                      <span>Search Recruiter on LinkedIn</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 3: LinkedIn InMail / DM */}
              {activeTab === 'linkedin-dm' && (
                <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-5 shadow-xl">
                  <div className="flex items-center justify-between border-b border-brand-border pb-3">
                    <div>
                      <h4 className="font-display font-bold text-base text-brand-primary">
                        LinkedIn Direct Message / InMail
                      </h4>
                      <p className="text-[11px] text-brand-muted font-mono">
                        Direct value pitch for 1st-degree connections or LinkedIn InMail
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopy(result.linkedin_follow_up, 'li_dm', 'LinkedIn Message')}
                      className="px-3.5 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs text-coral-accent font-semibold flex items-center gap-1.5 transition-all cursor-pointer font-mono"
                    >
                      {copiedKey === 'li_dm' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'li_dm' ? 'Copied!' : 'Copy Message'}</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-charcoal-900/90 border border-brand-border text-xs text-brand-primary font-sans leading-relaxed whitespace-pre-wrap max-h-[400px] overflow-y-auto">
                    {result.linkedin_follow_up}
                  </div>
                </div>
              )}

              {/* Tab 4: Cover Letter */}
              {activeTab === 'cover-letter' && (
                <div className="p-6 rounded-3xl glass-panel border border-coral-accent/40 space-y-5 shadow-2xl bg-charcoal-900/90">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border pb-3.5">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs text-coral-accent font-bold font-mono">
                        <FileText className="w-4 h-4" />
                        <span>TAILORED COVER LETTER FOR {companyName.toUpperCase()}</span>
                      </div>
                      <p className="text-[11px] text-brand-muted font-mono mt-0.5">
                        Role: {jobRole} • Ready for job portal submission or PDF export
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadCoverLetter}
                        className="px-3.5 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs text-brand-secondary font-semibold flex items-center gap-1.5 transition-all cursor-pointer font-mono"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download .txt</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(result.cover_letter, 'cov_let', 'Cover Letter')}
                        className="px-4 py-2 rounded-xl btn-coral text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md"
                      >
                        {copiedKey === 'cov_let' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'cov_let' ? 'Copied to Clipboard!' : 'Copy Cover Letter'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Document Preview Box */}
                  <div className="p-6 sm:p-8 rounded-2xl bg-charcoal-950/90 border border-brand-border text-xs text-brand-primary font-sans leading-relaxed whitespace-pre-wrap max-h-[500px] overflow-y-auto shadow-inner select-text">
                    {result.cover_letter}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-brand-muted font-mono pt-2 border-t border-brand-border">
                    <span>
                      Word count: ~{(result.cover_letter || '').split(/\s+/).filter(Boolean).length} words
                    </span>
                    <span className="text-coral-accent">✓ Tailored for {companyName} & {jobRole}</span>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
