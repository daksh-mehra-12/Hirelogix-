import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Wand2,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Briefcase,
  Loader2,
  Check,
  Copy,
  ArrowDownRight,
  ShieldAlert,
  AlertCircle,
  History,
  Cpu
} from 'lucide-react';
import confetti from 'canvas-confetti';
import CircularScore from '../ui/CircularScore';
import { tailorResumeToJD, parseResumePDF } from '../../services/api';
import { getStoredResumes } from '../../services/resumeAnalysis';
import {
  ResumeVersionHistoryTab,
  AtsCompatibilityMlModule
} from '../ui/VersionHistoryAndAtsMlPanel';
import { playClickSound, playSuccessSound } from '../../services/sound';

export default function ResumeTailorView({
  profile,
  selectedJob = null,
  aiTone = 'Executive & Impact-driven',
  analysisDepth = 'Balanced',
  showToast
}) {
  const [activeResumeRecord, setActiveResumeRecord] = useState(() => getStoredResumes()[0] || null);
  const [resumeText, setResumeText] = useState(() => {
    const initial = getStoredResumes()[0];
    return profile?.raw_text || initial?.rawText || '';
  });
  const [jdText, setJdText] = useState(selectedJob?.description || '');
  const [activeEditorTab, setActiveEditorTab] = useState('tailor');

  const [isTailoring, setIsTailoring] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [tailorError, setTailorError] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const tailorFileInputRef = React.useRef(null);
  const resumeTextareaRef = React.useRef(null);
  const jdTextareaRef = React.useRef(null);

  useEffect(() => {
    if (selectedJob) {
      setJdText(selectedJob.description || `${selectedJob.title} at ${selectedJob.company}\nRequirements: ${(selectedJob.skills || []).join(', ')}`);
    }
  }, [selectedJob]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setTailorError(null);
    setResult(null);
    if (showToast) showToast(`Extracting resume content from ${file.name}...`, 'info');

    try {
      const parsed = await parseResumePDF(file);
      const textToUse = (parsed?.text || parsed?.raw_text || '').trim() ||
        `${parsed.name || 'Candidate'}\n${parsed.email || ''} | ${parsed.phone || ''}\n\nSummary:\n${parsed.summary || ''}\n\nSkills:\n${(parsed.skills || []).join(', ')}\n\nEducation:\n${(parsed.education || []).join('\n')}`;
      setResumeText(textToUse);
      playSuccessSound();
      if (showToast) showToast('Resume text loaded successfully!', 'success');
    } catch (err) {
      const msg = err.message || 'Failed to read resume document.';
      setTailorError(msg);
      if (showToast) showToast(msg, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRunTailor = async (e) => {
    if (e) e.preventDefault();
    if (!resumeText.trim() || resumeText.length < 15) {
      setTailorError("Upload your resume to start targeted tailoring.");
      if (showToast) showToast('Please provide your resume content.', 'warning');
      return;
    }
    if (!jdText.trim() || jdText.length < 15) {
      setTailorError("Add a Target Job Description to generate role-specific replacements.");
      if (showToast) showToast('Please provide the target Job Description.', 'warning');
      return;
    }

    setIsTailoring(true);
    setTailorError(null);
    setResult(null);
    if (showToast) showToast('Analyzing Resume vs JD alignment & generating exact replacements...', 'info');

    try {
      const data = await tailorResumeToJD(resumeText, jdText, profile, aiTone, analysisDepth);
      setResult(data);
      playSuccessSound();
      confetti({
        particleCount: 70,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF6B4A', '#FFE1D8', '#171717', '#FFFFFF']
      });
      if (showToast) showToast(`Job Match Score: ${data.overall_match}%! Exact replacements generated.`, 'success');
    } catch (err) {
      const msg = err.message || 'Tailoring analysis failed. Please verify inputs.';
      setTailorError(msg);
      if (showToast) showToast(msg, 'error');
    } finally {
      setIsTailoring(false);
    }
  };

  const handleCopyText = (text, id) => {
    playClickSound();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    if (showToast) showToast('Copied exact replacement to clipboard!', 'success');
    setTimeout(() => setCopiedId(''), 3000);
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold mb-2">
            <Wand2 className="w-3.5 h-3.5" />
            <span>AI RESUME + JD TAILORING ENGINE</span>
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-brand-primary tracking-tight">
            Targeted Resume Tailoring & Exact Replacements
          </h1>
          <p className="text-sm text-brand-secondary mt-1">
            Compare your resume with any JD to get <strong>exact, copy-pasteable bullet points and summaries</strong> based strictly on your genuine skills
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-charcoal-850 border border-brand-warning/30 text-[11px] font-mono text-brand-warning">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Anti-Keyword Stuffing Protected</span>
        </div>
      </div>

      {/* Resume Editor Workspace Tabs */}
      <div
        className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-charcoal-900/90 border border-brand-border w-fit"
        data-testid="resume-editor-workspace-tabs"
      >
        <button
          type="button"
          data-testid="resume-editor-tab-tailor"
          onClick={() => {
            playClickSound();
            setActiveEditorTab('tailor');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all cursor-pointer ${
            activeEditorTab === 'tailor'
              ? 'btn-coral text-charcoal-950 shadow-md font-black'
              : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>Resume Editor & JD Tailor</span>
        </button>

        <button
          type="button"
          data-testid="resume-editor-tab-ats-compatibility"
          onClick={() => {
            playClickSound();
            setActiveEditorTab('ats-compatibility');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all cursor-pointer ${
            activeEditorTab === 'ats-compatibility'
              ? 'btn-coral text-charcoal-950 shadow-md font-black'
              : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>ATS Keyword Alignment</span>
        </button>

        <button
          type="button"
          data-testid="resume-editor-tab-version-history"
          onClick={() => {
            playClickSound();
            setActiveEditorTab('version-history');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all cursor-pointer ${
            activeEditorTab === 'version-history'
              ? 'btn-coral text-charcoal-950 shadow-md font-black'
              : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Version History</span>
        </button>
      </div>

      {activeEditorTab === 'ats-compatibility' && (
        <AtsCompatibilityMlModule
          activeResume={
            activeResumeRecord
              ? { ...activeResumeRecord, rawText: resumeText || activeResumeRecord.rawText }
              : resumeText.trim()
              ? {
                  id: 'editor-current',
                  fileName: 'Pasted_Resume.txt',
                  candidateName: profile?.name || 'Candidate',
                  targetRole: selectedJob?.title || profile?.target_role || '',
                  rawText: resumeText
                }
              : null
          }
          externalResumeText={resumeText}
          externalJdText={jdText}
          onResumeVersionUpdated={(savedVer, updatedText) => {
            setActiveResumeRecord(savedVer);
            if (updatedText || savedVer?.rawText) setResumeText(updatedText || savedVer.rawText);
          }}
          showToast={showToast}
        />
      )}

      {activeEditorTab === 'version-history' && (
        <ResumeVersionHistoryTab
          activeResume={
            activeResumeRecord
              ? { ...activeResumeRecord, rawText: resumeText || activeResumeRecord.rawText }
              : null
          }
          externalResumeText={resumeText}
          onExternalTextChange={(val) => setResumeText(val)}
          onSelectOrRestoreResume={(restored) => {
            setActiveResumeRecord(restored);
            if (restored?.rawText) setResumeText(restored.rawText);
          }}
          showToast={showToast}
        />
      )}

      {/* Input Form Grid */}
      {activeEditorTab === 'tailor' && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Dual Inputs */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-4 shadow-xl">
            {/* Resume Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-brand-primary flex items-center gap-2">
                  <FileText className="w-4 h-4 text-coral-accent" />
                  <span>1. Your Current Resume</span>
                </label>
                <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-[11px] text-coral-accent cursor-pointer font-mono">
                  <UploadCloud className="w-3 h-3" />
                  <span>{isUploading ? 'Loading...' : 'Upload PDF / DOCX'}</span>
                  <input
                    ref={tailorFileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileUpload}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                ref={resumeTextareaRef}
                rows={6}
                value={resumeText}
                onChange={(e) => {
                  setResumeText(e.target.value);
                  setTailorError(null);
                }}
                placeholder="Paste your current resume markdown or plain text..."
                className="w-full p-3 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted font-mono resize-none"
              />
            </div>

            {/* JD Input */}
            <div className="space-y-2 pt-2 border-t border-brand-border">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-brand-primary flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-coral-accent" />
                  <span>2. Target Job Description</span>
                </label>
              </div>

              <textarea
                ref={jdTextareaRef}
                rows={6}
                value={jdText}
                onChange={(e) => {
                  setJdText(e.target.value);
                  setTailorError(null);
                }}
                placeholder="Paste the target job description here..."
                className="w-full p-3 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted font-mono resize-none text-[11px]"
              />
            </div>

            <button
              onClick={handleRunTailor}
              disabled={isTailoring || !resumeText.trim() || !jdText.trim()}
              className="w-full py-3.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50"
            >
              {isTailoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4 text-charcoal-950" />}
              <span>{isTailoring ? 'Synthesizing Exact Replacements...' : 'Tailor Resume & Get Exact Changes'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Tailoring Results */}
        <div className="lg:col-span-7 space-y-6">
          {tailorError && !isTailoring && (
            <div className="p-8 text-center rounded-3xl glass-panel border border-brand-danger/40 space-y-4 shadow-xl bg-charcoal-900">
              <div className="w-14 h-14 rounded-2xl bg-brand-danger/10 border border-brand-danger/40 text-brand-danger mx-auto flex items-center justify-center">
                <AlertCircle className="w-7 h-7 text-brand-danger" />
              </div>
              {tailorError.includes("resume") || tailorError.includes("Resume") ? (
                <div className="space-y-3">
                  <h3 className="font-display font-black text-xl text-brand-primary">
                    {tailorError.includes("doesn't appear") ? "That document doesn't appear to be a resume." : "Valid Resume Required"}
                  </h3>
                  <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
                    {tailorError}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      onClick={() => {
                        playClickSound();
                        tailorFileInputRef.current?.click();
                      }}
                      className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer transition-all hover:scale-105 flex items-center gap-2"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>Upload Another Resume</span>
                    </button>
                    <button
                      onClick={() => {
                        playClickSound();
                        resumeTextareaRef.current?.focus();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-bold text-brand-primary cursor-pointer transition-all flex items-center gap-2"
                    >
                      <FileText className="w-4 h-4 text-coral-accent" />
                      <span>Paste Resume Text</span>
                    </button>
                  </div>
                </div>
              ) : tailorError.includes("job description") || tailorError.includes("Job description") ? (
                <div className="space-y-3">
                  <h3 className="font-display font-black text-xl text-brand-primary">
                    This doesn't appear to be a valid job description.
                  </h3>
                  <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
                    {tailorError}
                  </p>
                  <div className="pt-2">
                    <button
                      onClick={() => {
                        playClickSound();
                        jdTextareaRef.current?.focus();
                      }}
                      className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer transition-all hover:scale-105 flex items-center gap-2 mx-auto"
                    >
                      <Briefcase className="w-4 h-4" />
                      <span>Update Target JD</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <h3 className="font-display font-black text-xl text-brand-primary">
                    Tailoring Analysis Failed
                  </h3>
                  <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
                    {tailorError}
                  </p>
                  <button
                    onClick={() => setTailorError(null)}
                    className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          )}

          {!result && !isTailoring && !tailorError && (
            <div className="p-8 sm:p-12 text-center rounded-3xl glass-panel border border-brand-border space-y-6 shadow-xl">
              <div className="w-16 h-16 rounded-3xl bg-charcoal-850 border border-coral-accent/30 text-coral-accent mx-auto flex items-center justify-center shadow-lg shadow-coral-accent/10">
                <Wand2 className="w-8 h-8 text-coral-accent" />
              </div>

              {!resumeText.trim() && !jdText.trim() ? (
                /* State A: Neither provided */
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      Targeted Resume Tailoring
                    </h3>
                    <p className="text-xs text-brand-secondary max-w-md mx-auto mt-1 leading-relaxed">
                      Upload your resume and add a target JD to generate evidence-based recommendations.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border max-w-xs mx-auto text-left text-xs font-mono space-y-2">
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Resume:</span>
                      <span className="text-brand-muted">Not provided</span>
                    </div>
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Target JD:</span>
                      <span className="text-brand-muted">Not provided</span>
                    </div>
                    <div className="flex items-center justify-between font-bold pt-1 border-t border-brand-border text-brand-warning">
                      <span>Tailoring:</span>
                      <span>Locked</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      onClick={() => {
                        playClickSound();
                        tailorFileInputRef.current?.click();
                      }}
                      className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer flex items-center gap-2"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>Upload Resume</span>
                    </button>
                    <button
                      onClick={() => {
                        playClickSound();
                        jdTextareaRef.current?.focus();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-bold text-brand-primary cursor-pointer flex items-center gap-2"
                    >
                      <Briefcase className="w-4 h-4 text-coral-accent" />
                      <span>Paste Target JD</span>
                    </button>
                  </div>
                </div>
              ) : resumeText.trim() && !jdText.trim() ? (
                /* State B: Resume provided, JD missing */
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      Target Job Description Required
                    </h3>
                    <p className="text-xs text-brand-secondary max-w-md mx-auto mt-1 leading-relaxed">
                      Add a Target Job Description to generate role-specific replacements.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border max-w-xs mx-auto text-left text-xs font-mono space-y-2">
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Resume:</span>
                      <span className="text-coral-accent font-bold">Provided</span>
                    </div>
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Target JD:</span>
                      <span className="text-brand-muted">Not provided</span>
                    </div>
                    <div className="flex items-center justify-between font-bold pt-1 border-t border-brand-border text-brand-warning">
                      <span>Tailoring:</span>
                      <span>Locked</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      playClickSound();
                      jdTextareaRef.current?.focus();
                    }}
                    className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer flex items-center gap-2 mx-auto"
                  >
                    <Briefcase className="w-4 h-4" />
                    <span>Add Target JD</span>
                  </button>
                </div>
              ) : !resumeText.trim() && jdText.trim() ? (
                /* State C: JD provided, Resume missing */
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      Candidate Resume Required
                    </h3>
                    <p className="text-xs text-brand-secondary max-w-md mx-auto mt-1 leading-relaxed">
                      Upload your resume to compare it against this job description.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border max-w-xs mx-auto text-left text-xs font-mono space-y-2">
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Resume:</span>
                      <span className="text-brand-muted">Not provided</span>
                    </div>
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Target JD:</span>
                      <span className="text-coral-accent font-bold">Provided</span>
                    </div>
                    <div className="flex items-center justify-between font-bold pt-1 border-t border-brand-border text-brand-warning">
                      <span>Tailoring:</span>
                      <span>Locked</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      playClickSound();
                      tailorFileInputRef.current?.click();
                    }}
                    className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer flex items-center gap-2 mx-auto"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>Upload Resume</span>
                  </button>
                </div>
              ) : (
                /* State D: Both inputs ready */
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      Dual Inputs Verified & Ready
                    </h3>
                    <p className="text-xs text-brand-secondary max-w-md mx-auto mt-1 leading-relaxed">
                      Click below to generate grounded, evidence-backed replacements.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-coral-accent/30 max-w-xs mx-auto text-left text-xs font-mono space-y-2">
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Resume:</span>
                      <span className="text-coral-accent font-bold">Ready</span>
                    </div>
                    <div className="flex items-center justify-between text-brand-secondary">
                      <span>Target JD:</span>
                      <span className="text-coral-accent font-bold">Ready</span>
                    </div>
                    <div className="flex items-center justify-between font-bold pt-1 border-t border-brand-border text-coral-accent">
                      <span>Tailoring:</span>
                      <span>Unlocked</span>
                    </div>
                  </div>
                  <button
                    onClick={handleRunTailor}
                    className="px-6 py-3 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-xl cursor-pointer flex items-center gap-2 mx-auto hover:scale-105 transition-all"
                  >
                    <Wand2 className="w-4 h-4 text-charcoal-950" />
                    <span>Tailor Resume & Get Exact Changes</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {isTailoring && (
            <div className="p-16 text-center rounded-3xl glass-panel border border-brand-border space-y-4 shadow-xl">
              <Loader2 className="w-8 h-8 text-coral-accent mx-auto animate-spin" />
              <h3 className="font-display font-bold text-lg text-brand-primary">Generating Exact Copy-Pasteable Replacements...</h3>
              <p className="text-xs text-brand-secondary max-w-md mx-auto">
                Cross-referencing your actual skills with JD requirements and formatting ready-to-paste sections with action verbs.
              </p>
            </div>
          )}

          {result && !isTailoring && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Overall Match Card */}
              <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <CircularScore score={result.overall_match} size={72} strokeWidth={6} />
                    <div>
                      <span className="text-xs font-mono text-coral-accent uppercase tracking-wider font-bold">
                        Role Compatibility
                      </span>
                      <h2 className="font-display font-black text-2xl text-brand-primary">
                        {result.overall_match}% Match for {result.role_title}
                      </h2>
                    </div>
                  </div>
                </div>

                {/* Match Breakdown Progress Bars */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-brand-border">
                  {Object.entries(result.match_breakdown || {}).map(([k, v]) => (
                    <div key={k} className="p-2.5 rounded-xl bg-charcoal-850 border border-brand-border space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-brand-secondary capitalize">{k.replace('_', ' ')}</span>
                        <strong className="text-brand-primary font-mono">{v}%</strong>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-charcoal-800 overflow-hidden">
                        <div className="h-full bg-coral-accent rounded-full" style={{ width: `${v}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Keywords Comparison: Already Present vs Missing */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Already Present */}
                <div className="p-5 rounded-3xl glass-panel border border-coral-accent/30 space-y-3 shadow-lg">
                  <div className="flex items-center gap-2 text-coral-accent font-display font-bold text-xs">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Already in Resume ({result.already_present_keywords?.length || 0})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(result.already_present_keywords || []).map((kw) => (
                      <span key={kw} className="px-2.5 py-1 rounded-lg bg-charcoal-850 border border-coral-accent/30 text-coral-accent font-mono text-xs font-bold">
                        ✓ {kw}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Missing Keywords */}
                <div className="p-5 rounded-3xl glass-panel border border-brand-warning/30 space-y-3 shadow-lg">
                  <div className="flex items-center gap-2 text-brand-warning font-display font-bold text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Missing from Resume ({result.missing_jd_keywords?.length || 0})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(result.missing_jd_keywords || []).map((kw) => (
                      <span key={kw} className="px-2.5 py-1 rounded-lg bg-charcoal-850 border border-brand-warning/30 text-brand-warning font-mono text-xs font-bold">
                        ⚠ {kw}
                      </span>
                    ))}
                  </div>
                  <div className="text-[10px] text-brand-muted italic pt-1 border-t border-brand-warning/20">
                    ⚠ Do not add these keywords unless you genuinely have this experience.
                  </div>
                </div>
              </div>

              {/* EXACT SECTION-BY-SECTION REPLACEMENTS */}
              <div className="space-y-6">
                
                {/* 1. Tailored Professional Summary Replacement */}
                {result.section_recommendations?.summary && (
                  <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-3">
                    <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-coral-accent" />
                        <h4 className="font-display font-bold text-sm text-brand-primary">
                          1. Tailored Professional Summary Replacement
                        </h4>
                      </div>
                      {result.section_recommendations.summary.exact_replacement && (
                        <button
                          onClick={() => handleCopyText(result.section_recommendations.summary.exact_replacement, 'summary')}
                          className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-coral-accent border border-coral-accent/30 text-xs font-bold transition-all cursor-pointer"
                        >
                          {copiedId === 'summary' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === 'summary' ? 'Copied!' : 'Copy Summary'}</span>
                        </button>
                      )}
                    </div>

                    <div className="text-xs text-brand-secondary">
                      <strong>Why Change:</strong> {result.section_recommendations.summary.recommended_change}
                    </div>

                    {/* Exact Text to Paste Box */}
                    <div className="space-y-1 pt-1">
                      <label className="text-[11px] font-mono font-bold text-coral-accent uppercase flex items-center gap-1.5">
                        <ArrowDownRight className="w-3.5 h-3.5 text-coral-accent" />
                        <span>Exact Text to Put in Your Resume:</span>
                      </label>
                      <div className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border text-xs text-brand-primary font-sans leading-relaxed">
                        {result.section_recommendations.summary.exact_replacement}
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. Skills Block Replacement */}
                {result.section_recommendations?.skills?.exact_replacement && (
                  <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-3">
                    <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-coral-accent" />
                        <h4 className="font-display font-bold text-sm text-brand-primary">
                          2. Formatted Skills Hierarchy Replacement
                        </h4>
                      </div>
                      <button
                        onClick={() => handleCopyText(result.section_recommendations.skills.exact_replacement, 'skills')}
                        className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-coral-accent border border-coral-accent/30 text-xs font-bold transition-all cursor-pointer"
                      >
                        {copiedId === 'skills' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === 'skills' ? 'Copied!' : 'Copy Skills Block'}</span>
                      </button>
                    </div>

                    <div className="space-y-1 pt-1">
                      <label className="text-[11px] font-mono font-bold text-coral-accent uppercase flex items-center gap-1.5">
                        <ArrowDownRight className="w-3.5 h-3.5 text-coral-accent" />
                        <span>Exact Skills Section to Paste:</span>
                      </label>
                      <pre className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border text-xs text-brand-primary font-mono leading-relaxed whitespace-pre-wrap">
                        {result.section_recommendations.skills.exact_replacement}
                      </pre>
                    </div>
                  </div>
                )}

                {/* 3. Experience Bullet Transformations */}
                {result.section_recommendations?.experience?.line_by_line_improvements && (
                  <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-4">
                    <div className="border-b border-brand-border pb-2.5">
                      <h4 className="font-display font-bold text-sm text-brand-primary flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-coral-accent" />
                        <span>3. Line-by-Line Experience Bullet Upgrades</span>
                      </h4>
                      <p className="text-xs text-brand-secondary mt-0.5">
                        Replace routine duty descriptions with action-driven engineering achievements:
                      </p>
                    </div>

                    <div className="space-y-3.5">
                      {result.section_recommendations.experience.line_by_line_improvements.map((item, idx) => (
                        <div key={idx} className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2.5">
                          <div className="space-y-1">
                            <span className="text-[10px] font-mono font-bold text-brand-danger uppercase">
                              Original / Current Bullet:
                            </span>
                            <div className="text-xs text-brand-muted line-through pl-2">
                              {item.original_bullet}
                            </div>
                          </div>

                          <div className="space-y-1 pt-1 border-t border-brand-border">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono font-bold text-coral-accent uppercase flex items-center gap-1">
                                <span>✓ Exact Replacement to Paste:</span>
                              </span>
                              <button
                                onClick={() => handleCopyText(item.recommended_replacement, `bullet_${idx}`)}
                                className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-coral-accent border border-coral-accent/30 text-[11px] font-bold cursor-pointer"
                              >
                                {copiedId === `bullet_${idx}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                <span>{copiedId === `bullet_${idx}` ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <div className="p-2.5 rounded-xl bg-charcoal-800 border border-coral-accent/20 text-xs text-brand-primary font-sans font-medium">
                              • {item.recommended_replacement}
                            </div>
                            <div className="text-[10px] text-brand-muted italic pl-1">
                              <em>Reason:</em> {item.reason}
                            </div>
                            {item.evidence && (
                              <div className="text-[10px] text-coral-accent/90 font-mono pl-1 flex items-center gap-1">
                                <span className="font-bold">Evidence:</span>
                                <span>{item.evidence}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Projects Recommendation */}
                {result.section_recommendations?.projects?.exact_replacement && (
                  <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-3">
                    <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                      <h4 className="font-display font-bold text-sm text-brand-primary flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-coral-accent" />
                        <span>4. Highlighted Project Architecture Replacement</span>
                      </h4>
                      <button
                        onClick={() => handleCopyText(result.section_recommendations.projects.exact_replacement, 'projects')}
                        className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-coral-accent border border-coral-accent/30 text-xs font-bold transition-all cursor-pointer"
                      >
                        {copiedId === 'projects' ? <Check className="w-3.5 h-3.5 text-coral-accent" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === 'projects' ? 'Copied!' : 'Copy Project'}</span>
                      </button>
                    </div>

                    <pre className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border text-xs text-brand-primary font-mono leading-relaxed whitespace-pre-wrap">
                      {result.section_recommendations.projects.exact_replacement}
                    </pre>
                  </div>
                )}

              </div>
            </motion.div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
