import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  FileCheck2,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  UploadCloud,
  Check,
  Copy,
  Loader2,
  Info,
  Download
} from 'lucide-react';
import confetti from 'canvas-confetti';
import CircularScore from '../ui/CircularScore';
import PdfExportModal from '../ui/PdfExportModal';
import {
  SkillGapTabPanel,
  CoverLetterGeneratorPanel
} from '../ui/SkillGapAndCoverLetterPanel';
import { analyzeResumeATS, parseResumePDF } from '../../services/api';
import { playClickSound, playSuccessSound } from '../../services/sound';

export default function ATSAnalyzerView({ profile, showToast }) {
  const [resumeText, setResumeText] = useState('');
  const [jdText, setJdText] = useState('');
  const [report, setReport] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [activeReportTab, setActiveReportTab] = useState('audit'); // 'audit' | 'skill-gap' | 'cover-letter'

  const processFile = async (file) => {
    if (!file) return;

    const lowerName = (file.name || '').toLowerCase();
    if (!lowerName.endsWith('.pdf') && !lowerName.endsWith('.docx') && !lowerName.endsWith('.txt')) {
      if (showToast) showToast('Unsupported format. Please upload a .PDF, .DOCX, or .TXT resume.', 'warning');
      return;
    }

    setIsUploading(true);
    if (showToast) showToast(`Extracting text from ${file.name}...`, 'info');

    try {
      const data = await parseResumePDF(file);
      const extracted = data?.text || data?.raw_text;

      if (extracted && extracted.trim().length >= 15) {
        setResumeText(extracted.trim());
        setUploadedFileName(file.name);
        playSuccessSound();
        if (showToast) showToast(`Extracted resume text from ${file.name}!`, 'success');
      } else if (data) {
        // Fallback: Reconstruct formatted resume text from structured profile fields
        const sections = [
          data.name,
          [data.email, data.phone].filter(Boolean).join(' | '),
          data.summary ? `\nProfessional Summary:\n${data.summary}` : '',
          data.skills && data.skills.length > 0 ? `\nTechnical Skills:\n${Array.isArray(data.skills) ? data.skills.join(', ') : data.skills}` : '',
          data.education && data.education.length > 0 ? `\nEducation:\n${Array.isArray(data.education) ? data.education.join('\n') : data.education}` : '',
          data.projects && data.projects.length > 0 ? `\nKey Projects:\n${Array.isArray(data.projects) ? data.projects.join('\n') : data.projects}` : '',
          data.certifications && data.certifications.length > 0 ? `\nCertifications:\n${Array.isArray(data.certifications) ? data.certifications.join('\n') : data.certifications}` : '',
          data.achievements && data.achievements.length > 0 ? `\nAchievements:\n${Array.isArray(data.achievements) ? data.achievements.join('\n') : data.achievements}` : ''
        ].filter(Boolean);

        const reconstructed = sections.join('\n').trim();
        if (reconstructed.length >= 15) {
          setResumeText(reconstructed);
          setUploadedFileName(file.name);
          playSuccessSound();
          if (showToast) showToast(`Parsed and reconstructed resume from ${file.name}!`, 'success');
        } else {
          throw new Error('This resume document appears empty or could not be read. Please ensure it contains selectable text.');
        }
      } else {
        throw new Error('No data received from resume parser service.');
      }
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to extract text from resume.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleRunAudit = async (e) => {
    if (e) e.preventDefault();
    if (!resumeText.trim() || resumeText.length < 15) {
      if (showToast) showToast('Please enter or upload a valid resume.', 'warning');
      return;
    }

    setIsAnalyzing(true);
    setReport(null);
    if (showToast) showToast('Running deep algorithmic ATS audit...', 'info');

    try {
      const res = await analyzeResumeATS(resumeText, jdText);
      setReport(res);
      playSuccessSound();
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF6B4A', '#FFE1D8', '#171717', '#FFFFFF']
      });
      if (showToast) showToast(`ATS Compatibility Score: ${res.overall_score}/100`, 'success');
    } catch (err) {
      if (showToast) showToast(err.message || 'ATS Analysis failed.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyText = (text, id) => {
    playClickSound();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    if (showToast) showToast('Copied replacement text to clipboard!', 'success');
    setTimeout(() => setCopiedId(''), 3000);
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-coral-accent';
    if (score >= 60) return 'text-brand-warning';
    return 'text-brand-danger';
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold mb-2">
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>ATS COMPATIBILITY ENGINE</span>
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-brand-primary tracking-tight">
            ATS Content Intelligence & Structure Audit
          </h1>
          <p className="text-sm text-brand-secondary mt-1">
            Real line-by-line phrasing upgrades, exact summary rewrites, and high-impact experience bullet improvements
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-charcoal-850 border border-brand-border text-[11px] font-mono text-brand-muted">
          <Info className="w-3.5 h-3.5 text-coral-accent" />
          <span>Independent ATS Algorithmic Engine</span>
        </div>
      </div>

      {/* Input Dropzone & Text Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Resume Input */}
        <div className="lg:col-span-5 space-y-6">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`p-6 rounded-3xl glass-panel border transition-all duration-200 space-y-4 shadow-xl ${
              isDragging
                ? 'border-coral-accent bg-coral-accent/10 scale-[1.01]'
                : 'border-brand-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-brand-primary">Resume Source Content</h3>
                {uploadedFileName && (
                  <span className="text-[10px] text-coral-accent font-mono">
                    Loaded: {uploadedFileName}
                  </span>
                )}
              </div>
              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs text-coral-accent font-semibold transition-all cursor-pointer font-mono shadow-sm">
                <UploadCloud className={`w-3.5 h-3.5 ${isUploading ? 'animate-bounce' : ''}`} />
                <span>{isUploading ? 'Extracting...' : 'Upload PDF / DOCX'}</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={handleFileUpload}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
            </div>

            <div className="relative">
              <textarea
                rows={10}
                value={resumeText}
                onChange={(e) => {
                  setResumeText(e.target.value);
                  if (uploadedFileName) setUploadedFileName('');
                }}
                placeholder="Paste your full resume text or drag & drop / upload a PDF, DOCX, or TXT resume..."
                className="w-full p-3.5 rounded-2xl glass-input text-xs text-brand-primary placeholder-brand-muted font-mono resize-none focus:border-coral-accent/60"
              />
              {isDragging && (
                <div className="absolute inset-0 bg-charcoal-900/80 backdrop-blur-xs rounded-2xl border-2 border-dashed border-coral-accent flex flex-col items-center justify-center pointer-events-none text-coral-accent text-xs font-mono font-bold animate-pulse">
                  <UploadCloud className="w-8 h-8 mb-2" />
                  <span>Drop your Resume file here</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-brand-muted font-mono px-1">
              <span>{resumeText ? `${resumeText.length} characters` : 'Drag & drop file or paste text'}</span>
              {resumeText && (
                <button
                  type="button"
                  onClick={() => {
                    setResumeText('');
                    setUploadedFileName('');
                  }}
                  className="text-brand-muted hover:text-coral-accent transition-colors underline cursor-pointer"
                >
                  Clear Resume
                </button>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-brand-secondary block mb-1">
                Target Job Description (Optional — for keyword cross-check)
              </label>
              <textarea
                rows={3}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Optional: Paste target JD to measure keyword coverage..."
                className="w-full p-3 rounded-xl glass-input text-xs text-brand-primary placeholder-brand-muted resize-none font-mono text-[11px]"
              />
            </div>

            <button
              onClick={handleRunAudit}
              disabled={isAnalyzing || isUploading || !resumeText.trim()}
              className="w-full py-3.5 rounded-xl btn-coral text-xs font-black shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50"
            >
              {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{isAnalyzing ? 'Analyzing ATS Telemetry...' : 'Run Comprehensive ATS Audit'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: ATS Report Visuals */}
        <div className="lg:col-span-7 space-y-6">
          {!report && !isAnalyzing && (
            <div className="p-16 text-center rounded-3xl glass-panel border border-brand-border space-y-4 shadow-xl">
              <div className="w-16 h-16 rounded-2xl bg-charcoal-850 border border-coral-accent/30 text-coral-accent mx-auto flex items-center justify-center">
                <FileCheck2 className="w-8 h-8" />
              </div>
              <h3 className="font-display font-black text-xl text-brand-primary">
                ATS Audit Ready
              </h3>
              <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
                Click <strong>"Run Comprehensive ATS Audit"</strong> to generate your 7-dimension parseability rating, concrete bullet point upgrades, and tailored professional summary suggestions.
              </p>
            </div>
          )}

          {(isAnalyzing || isUploading) && (
            <div className="p-12 text-center rounded-3xl glass-panel border border-coral-accent/40 space-y-5 shadow-xl relative overflow-hidden">
              <div className="w-16 h-20 rounded-2xl bg-charcoal-850 border-2 border-coral-accent mx-auto flex flex-col items-center justify-center relative overflow-hidden shadow-2xl">
                <motion.div
                  animate={{ top: ['0%', '88%', '0%'] }}
                  transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute left-0 right-0 h-1 bg-coral-accent shadow-lg z-20"
                />
                <Loader2 className="w-8 h-8 text-coral-accent animate-spin relative z-10" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display font-bold text-lg text-brand-primary">
                  {isUploading ? 'Scanning & Extracting Resume Document...' : 'Auditing Resume Content & ATS Compatibility...'}
                </h3>
                <p className="text-xs font-mono text-coral-accent">
                  Evaluating action verbs, quantifying impact metrics, checking keyword densities...
                </p>
              </div>
              <div
                role="progressbar"
                aria-label="ATS Audit Scanning Progress"
                className="w-full max-w-md mx-auto h-2.5 bg-charcoal-800 rounded-full overflow-hidden border border-coral-accent/40 p-0.5"
              >
                <motion.div
                  initial={{ width: '12%' }}
                  animate={{ width: '92%' }}
                  transition={{ duration: 1.2, ease: 'easeOut' }}
                  className="h-full rounded-full bg-coral-accent"
                />
              </div>
            </div>
          )}

          {report && !isAnalyzing && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Score HUD Card */}
              <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-2xl space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <CircularScore score={report.overall_score} size={80} strokeWidth={8} />
                    <div>
                      <span className="text-xs font-mono text-coral-accent uppercase tracking-wider font-bold">
                        {report.score_title}
                      </span>
                      <h2 className="font-display font-black text-2xl text-brand-primary">
                        {report.overall_score >= 80 ? 'ATS Optimized & Ready' : report.overall_score >= 65 ? 'Competitive with Improvements' : 'Actionable Fixes Required'}
                      </h2>
                      <p className="text-xs text-brand-secondary">
                        {report.action_verb_count} Strong Action Verbs • {report.extracted_skills?.length || 0} Core Skills Detected
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="ats-analyzer-export-pdf-btn"
                    onClick={() => {
                      playClickSound();
                      setIsPdfModalOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-2xl btn-coral text-charcoal-950 text-xs font-black flex items-center gap-2 shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-charcoal-950" />
                    <span>Export to PDF</span>
                  </button>
                </div>

                  {/* 7 Breakdown Progress Bars */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-brand-border">
                  {Object.entries(report.breakdown || {}).map(([dim, val]) => (
                    <div key={dim} className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-brand-secondary capitalize">{dim.replace('_', ' ')}</span>
                        <strong className={getScoreColor(val)}>{val}%</strong>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-charcoal-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            val >= 80 ? 'bg-coral-accent' : val >= 65 ? 'bg-coral-soft' : 'bg-brand-warning'
                          }`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tab Bar: Audit Breakdown | Skill Gap | Cover Letter Generator */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-brand-border">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setActiveReportTab('audit');
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                      activeReportTab === 'audit'
                        ? 'btn-coral text-charcoal-950 font-black'
                        : 'bg-charcoal-850 text-brand-secondary hover:text-brand-primary'
                    }`}
                  >
                    ATS Content Audit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setActiveReportTab('skill-gap');
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                      activeReportTab === 'skill-gap'
                        ? 'btn-coral text-charcoal-950 font-black'
                        : 'bg-charcoal-850 text-brand-secondary hover:text-brand-primary'
                    }`}
                  >
                    Skill Gap
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setActiveReportTab('cover-letter');
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                      activeReportTab === 'cover-letter'
                        ? 'btn-coral text-charcoal-950 font-black'
                        : 'bg-charcoal-850 text-brand-secondary hover:text-brand-primary'
                    }`}
                  >
                    Cover Letter Generator
                  </button>
                </div>
              </div>

              {activeReportTab === 'skill-gap' && (
                <SkillGapTabPanel
                  resumeAnalysis={{
                    ...report,
                    candidateName: report?.candidateName || profile?.name || '',
                    email: report?.email || profile?.email || '',
                    phone: report?.phone || profile?.phone || '',
                    experienceYears: report?.experienceYears ?? profile?.total_experience_years ?? 0,
                    targetRole: report?.targetRole || profile?.target_role || '',
                    rawText: resumeText,
                    filename: uploadedFileName || 'Uploaded_Resume'
                  }}
                  externalJdText={jdText}
                  showToast={showToast}
                />
              )}

              {activeReportTab === 'cover-letter' && (
                <CoverLetterGeneratorPanel
                  resumeAnalysis={{
                    ...report,
                    candidateName: report?.candidateName || profile?.name || '',
                    email: report?.email || profile?.email || '',
                    phone: report?.phone || profile?.phone || '',
                    experienceYears: report?.experienceYears ?? profile?.total_experience_years ?? 0,
                    targetRole: report?.targetRole || profile?.target_role || '',
                    rawText: resumeText,
                    filename: uploadedFileName || 'Uploaded_Resume'
                  }}
                  initialJdText={jdText}
                  showToast={showToast}
                />
              )}

              {activeReportTab === 'audit' && (
                <>
                  {/* 1. Tailored Professional Summary */}
                  {report.summary_replacement && (
                    <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-3">
                      <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-coral-accent" />
                          <h4 className="font-display font-bold text-sm text-brand-primary">
                            1. Tailored Professional Summary (Suggested Replacement)
                          </h4>
                        </div>
                        <button
                          onClick={() => handleCopyText(report.summary_replacement, 'ats_summary')}
                          className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-coral-accent border border-coral-accent/30 text-xs font-bold cursor-pointer transition-all"
                        >
                          {copiedId === 'ats_summary' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === 'ats_summary' ? 'Copied' : 'Copy Summary'}</span>
                        </button>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border text-xs text-brand-primary font-sans leading-relaxed">
                        {report.summary_replacement}
                      </div>
                    </div>
                  )}

                  {/* 2. Formatted Skills Hierarchy */}
                  {report.skills_replacement && (
                    <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-3">
                      <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                        <div className="flex items-center gap-2">
                          <FileCheck2 className="w-4 h-4 text-coral-accent" />
                          <h4 className="font-display font-bold text-sm text-brand-primary">
                            2. Formatted ATS Skills Matrix (Suggested Structure)
                          </h4>
                        </div>
                        <button
                          onClick={() => handleCopyText(report.skills_replacement, 'ats_skills')}
                          className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-coral-accent border border-coral-accent/30 text-xs font-bold cursor-pointer transition-all"
                        >
                          {copiedId === 'ats_skills' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === 'ats_skills' ? 'Copied' : 'Copy Skills'}</span>
                        </button>
                      </div>
                      <pre className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border text-xs text-brand-primary font-mono leading-relaxed whitespace-pre-wrap">
                        {report.skills_replacement}
                      </pre>
                    </div>
                  )}

                  {/* 3. Actionable Phrasing & Experience Bullet Upgrades */}
                  {report.actionable_replacements && report.actionable_replacements.length > 0 && (
                    <div className="p-6 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-3">
                      <div className="flex items-center gap-2 border-b border-brand-border pb-2.5">
                        <Sparkles className="w-4 h-4 text-coral-accent" />
                        <h4 className="font-display font-bold text-sm text-brand-primary">
                          3. Concrete Experience Bullet Upgrades (Original ➔ High-Impact)
                        </h4>
                      </div>

                      <div className="space-y-3">
                        {report.actionable_replacements.map((rep, idx) => (
                          <div key={idx} className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2">
                            <div className="text-xs text-brand-muted pl-1 line-through">
                              {rep.original_phrase}
                            </div>
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-charcoal-800 border border-coral-accent/30 text-xs text-brand-primary">
                              <span>• {rep.exact_example}</span>
                              <button
                                onClick={() => handleCopyText(rep.exact_example, `ats_rep_${idx}`)}
                                className="ml-3 px-2.5 py-1 rounded-lg bg-charcoal-850 hover:bg-charcoal-800 text-coral-accent border border-coral-accent/30 text-[11px] font-bold cursor-pointer shrink-0"
                              >
                                {copiedId === `ats_rep_${idx}` ? 'Copied' : 'Copy'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Categorized Issues & Strengths */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Content Impact Priorities */}
                    <div className="p-5 rounded-3xl glass-panel border border-brand-danger/30 space-y-3 shadow-lg">
                      <div className="flex items-center gap-2 text-brand-danger font-display font-bold text-xs">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Content Impact Priorities ({report.high_priority_issues?.length || 0})</span>
                      </div>
                      <ul className="space-y-2 text-xs text-brand-secondary">
                        {(report.high_priority_issues || []).map((issue, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-brand-danger font-bold shrink-0">•</span>
                            <span>{issue}</span>
                          </li>
                        ))}
                        {(!report.high_priority_issues || report.high_priority_issues.length === 0) && (
                          <li className="text-brand-muted text-[11px]">Strong technical and impact phrasing detected.</li>
                        )}
                      </ul>
                    </div>

                    {/* Positive Points */}
                    <div className="p-5 rounded-3xl glass-panel border border-coral-accent/30 space-y-3 shadow-lg">
                      <div className="flex items-center gap-2 text-coral-accent font-display font-bold text-xs">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>ATS Content Strengths ({report.positive_points?.length || 0})</span>
                      </div>
                      <ul className="space-y-2 text-xs text-brand-secondary">
                        {(report.positive_points || []).map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-coral-accent font-bold shrink-0">✓</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Recommendations Box */}
                  <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-3 shadow-xl">
                    <h4 className="font-display font-bold text-sm text-brand-primary flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-coral-accent" />
                      <span>Actionable ATS Content Improvements</span>
                    </h4>
                    <div className="space-y-2">
                      {(report.recommendations || []).map((rec, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-charcoal-850 border border-brand-border text-xs text-brand-primary flex items-start gap-3">
                          <span className="w-5 h-5 rounded-full bg-charcoal-800 text-coral-accent font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 border border-coral-accent/30">
                            {idx + 1}
                          </span>
                          <span>{rec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Custom PDF Export Modal */}
      <PdfExportModal
        isOpen={isPdfModalOpen && Boolean(report)}
        onClose={() => setIsPdfModalOpen(false)}
        targetResume={
          report
            ? {
                ...report,
                filename: uploadedFileName || 'ats_audit_resume.pdf'
              }
            : null
        }
        showToast={showToast}
      />
    </div>
  );
}
