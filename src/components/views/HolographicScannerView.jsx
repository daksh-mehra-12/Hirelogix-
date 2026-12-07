import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Cpu,
  Sparkles,
  UploadCloud,
  FileText,
  Briefcase,
  AlertCircle,
  ShieldCheck,
  Loader2,
  Copy,
  Check,
  Terminal,
  Activity,
  Layers,
  ArrowRight,
  Target,
  Wand2,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Send,
  RefreshCw,
  Sliders,
  Download
} from 'lucide-react';
import confetti from 'canvas-confetti';
import CircularScore from '../ui/CircularScore';
import CareerDNARadar from '../ui/CareerDNARadar';
import ResumeDiffViewer from '../ui/ResumeDiffViewer';
import {
  scanHolographicResumeText,
  scanHolographicResumeFile,
  generateHROutreach
} from '../../services/api';
import { exportAnalysisToPdf } from '../../utils/resumeAnalytics';
import { playClickSound, playSuccessSound } from '../../services/sound';

export default function HolographicScannerView({ profile, setProfile, selectedJob = null, showToast }) {
  const [resumeText, setResumeText] = useState('');
  const [jdText, setJdText] = useState(selectedJob?.description || '');

  const [activeMode, setActiveMode] = useState(selectedJob ? 'full' : 'quick'); // 'full' (Resume + JD) or 'quick' (Resume Only)
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStepIndex, setScanStepIndex] = useState(0);
  const [detectedChips, setDetectedChips] = useState([]);
  const [scanError, setScanError] = useState(null);
  const [report, setReport] = useState(null);
  const [isInputCollapsed, setIsInputCollapsed] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [expandedScoreCategory, setExpandedScoreCategory] = useState(null);
  const [showOutreachModal, setShowOutreachModal] = useState(false);
  const [outreachGenerating, setOutreachGenerating] = useState(false);
  const [outreachResult, setOutreachResult] = useState(null);
  const [outreachPlatform, setOutreachPlatform] = useState('LinkedIn'); // 'LinkedIn' | 'Email'
  const [outreachHrName, setOutreachHrName] = useState('Hiring Manager');

  const fixSectionRef = useRef(null);
  const fileInputRef = useRef(null);
  const resumeTextareaRef = useRef(null);

  const scanStages = [
    { title: "EXTRACTING RESUME STREAM...", progress: 15 },
    { title: "PARSING ENTITIES & STRUCTURE...", progress: 32 },
    { title: "DETECTING TECHNICAL & DOMAIN SKILLS...", progress: 50 },
    { title: "SYNTHESIZING 7-AXIS CAREER DNA...", progress: 68 },
    { title: "AUDITING 7-DIMENSION ATS HEALTH...", progress: 82 },
    { title: "SIMULATING RECRUITER 10-SEC SCAN...", progress: 92 },
    { title: "COMPARING TARGET JD ALIGNMENT...", progress: 98 },
    { title: "SCAN COMPLETE — INTELLIGENCE READY", progress: 100 }
  ];

  useEffect(() => {
    if (selectedJob) {
      setJdText(
        selectedJob.description ||
        `${selectedJob.title} at ${selectedJob.company}\nRequirements: ${(selectedJob.skills || []).join(', ')}`
      );
      setActiveMode('full');
    }
  }, [selectedJob]);

  // Handle Scanning Animation & Real-Time Extraction Status
  useEffect(() => {
    let interval = null;
    if (isScanning) {
      setScanProgress(5);
      setScanStepIndex(0);
      setDetectedChips([]);

      const extractionSteps = [
        "PARSING RESUME TOKENS", "CHECKING ATS FORMATTING", "DETECTING SKILLS",
        "AUDITING BULLETS", "SIMULATING RECRUITER", "CALCULATING SCORES"
      ];

      let step = 0;
      interval = setInterval(() => {
        step += 1;
        if (step < scanStages.length) {
          setScanStepIndex(step);
          setScanProgress(scanStages[step].progress);
          if (step < extractionSteps.length) {
            setDetectedChips((prev) => [...prev, extractionSteps[step]]);
          }
        }
      }, 400);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isScanning]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsScanning(true);
    setScanError(null);
    setReport(null);
    if (showToast) showToast(`Initiating Holographic Laser Scan for ${file.name}...`, 'info');

    try {
      const data = await scanHolographicResumeFile(file, activeMode === 'full' ? jdText : null);
      if (data?.raw_text) {
        setResumeText(data.raw_text);
      }
      setReport(data);
      setIsInputCollapsed(true);
      if (data.detected_entities && data.detected_entities.length > 0) {
        setDetectedChips(data.detected_entities);
      }
      if (setProfile && data.candidate_profile) {
        setProfile((prev) => ({
          ...prev,
          skills:
            Array.isArray(data.candidate_profile.skills) && data.candidate_profile.skills.length > 0
              ? data.candidate_profile.skills
              : prev?.skills || [],
          target_role: data.candidate_profile.target_role || prev?.target_role || '',
          primary_domain: data.primary_domain || prev?.primary_domain,
          total_experience_years:
            data.candidate_profile.total_experience_years ?? prev?.total_experience_years ?? 0
        }));
      }
      playSuccessSound();
      confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#FF6B4A', '#FFE1D8', '#171717', '#FFFFFF']
      });
      if (showToast) showToast(`Scan Complete! Resume Health: ${data.resume_health?.overall_score || data.ats_audit?.overall_score}/100`, 'success');
    } catch (err) {
      const errMsg = err.message || 'Resume could not be parsed. Please make sure the uploaded file is a valid PDF or DOCX containing readable text.';
      setScanError(errMsg);
      if (showToast) showToast(errMsg, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleScanText = async (e) => {
    if (e) e.preventDefault();
    if (!resumeText.trim() || resumeText.length < 15) {
      if (showToast) showToast('Please enter or upload a valid resume document.', 'warning');
      return;
    }

    setIsScanning(true);
    setScanError(null);
    setReport(null);
    if (showToast) showToast('Initiating Holographic AI Resume Intelligence Scan...', 'info');

    try {
      const data = await scanHolographicResumeText(resumeText, activeMode === 'full' ? jdText : null);
      setReport(data);
      setIsInputCollapsed(true);
      if (data.detected_entities && data.detected_entities.length > 0) {
        setDetectedChips(data.detected_entities);
      }
      if (setProfile && data.candidate_profile) {
        setProfile((prev) => ({
          ...prev,
          skills:
            Array.isArray(data.candidate_profile.skills) && data.candidate_profile.skills.length > 0
              ? data.candidate_profile.skills
              : prev?.skills || [],
          target_role: data.candidate_profile.target_role || prev?.target_role || '',
          primary_domain: data.primary_domain || prev?.primary_domain,
          total_experience_years:
            data.candidate_profile.total_experience_years ?? prev?.total_experience_years ?? 0
        }));
      }
      playSuccessSound();
      confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#FF6B4A', '#FFE1D8', '#171717', '#FFFFFF']
      });
      if (showToast) showToast(`Scan Complete! Resume Health: ${data.resume_health?.overall_score || data.ats_audit?.overall_score}/100`, 'success');
    } catch (err) {
      const errMsg = err.message || 'Resume scan failed. Please make sure the resume text contains valid experience, skills, or education information.';
      setScanError(errMsg);
      if (showToast) showToast(errMsg, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleCopyText = (text, id) => {
    playClickSound();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    if (showToast) showToast('Copied to clipboard!', 'success');
    setTimeout(() => setCopiedId(''), 3000);
  };

  const scrollToFixes = () => {
    playClickSound();
    if (fixSectionRef.current) {
      fixSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleGenerateOutreachFromReport = async () => {
    playClickSound();
    setShowOutreachModal(true);
    setOutreachGenerating(true);
    setOutreachResult(null);

    const compName = selectedJob?.company || report?.jd_match?.company_name || 'Hiring Team';
    const roleName = selectedJob?.title || report?.jd_match?.role_title || report?.candidate_profile?.target_role || 'Software Engineer';

    try {
      const data = await generateHROutreach({
        hr_name: outreachHrName,
        company_name: compName,
        job_role: roleName,
        job_description: jdText,
        purpose: 'Direct Job Application & Introduction',
        platform: outreachPlatform,
        profile: report?.candidate_profile || profile
      });
      setOutreachResult(data);
      playSuccessSound();
    } catch {
      if (showToast) showToast('Could not generate recruiter message. Please try again.', 'error');
    } finally {
      setOutreachGenerating(false);
    }
  };

  return (
    <div className="space-y-10 pb-24 selection:bg-coral-accent selection:text-charcoal-950">
      
      {/* 1. Header Bar with Brand Direction */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/40 text-coral-accent text-xs font-mono font-bold mb-2 shadow-md">
            <span className="w-2 h-2 rounded-full bg-coral-accent animate-pulse" />
            <span>AI RESUME INTELLIGENCE ENGINE</span>
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-brand-primary tracking-tight">
            Holographic Resume AI Scanner
          </h1>
          <p className="text-sm text-brand-secondary mt-1 max-w-2xl">
            Laser scan telemetry, 7-dimension ATS health audit, 10-second recruiter simulation, career DNA, and verified copy-pasteable improvements.
          </p>
        </div>

        {/* Mode Selector */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-charcoal-900 border border-brand-border-dark shadow-inner">
          <button
            onClick={() => {
              playClickSound();
              setActiveMode('full');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'full'
                ? 'btn-coral text-charcoal-950 font-black shadow-md'
                : 'text-brand-muted hover:text-brand-primary'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Resume + Target JD</span>
          </button>

          <button
            onClick={() => {
              playClickSound();
              setActiveMode('quick');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'quick'
                ? 'bg-charcoal-800 text-brand-primary shadow-md'
                : 'text-brand-muted hover:text-brand-primary'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Resume Scan Only</span>
          </button>
        </div>
      </div>

      {/* 2. Source Ingestion Node: Telemetry Header (when report active) OR Interactive Input Console */}
      {report && !isScanning && isInputCollapsed ? (
        <div className="p-4 sm:p-5 rounded-3xl glass-panel border border-brand-border flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-coral-accent/15 border border-coral-accent/40 flex items-center justify-center text-coral-accent shadow-sm shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-brand-primary flex items-center gap-2.5">
                <span>{report.candidate_profile?.name || profile?.name || 'Candidate Resume'}</span>
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-charcoal-850 text-coral-accent border border-coral-accent/30 font-bold">
                  Health: {report.resume_health?.overall_score ?? report.ats_audit?.overall_score ?? '—'}/100
                </span>
                {report.primary_domain && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-charcoal-800 text-brand-secondary border border-white/10 hidden sm:inline-block">
                    {report.primary_domain}
                  </span>
                )}
              </div>
              <div className="text-xs text-brand-secondary truncate max-w-md sm:max-w-lg mt-0.5">
                {report.jd_match ? `Targeting: ${report.jd_match.role_title} at ${report.jd_match.company_name}` : 'General Tech Architecture Scan'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                try {
                  const exported = exportAnalysisToPdf(report);
                  playSuccessSound();
                  if (showToast) {
                    showToast(`Saved PDF report: ${exported.safeFilename}`, 'success');
                  }
                } catch {
                  if (showToast) showToast('Failed to export PDF report.', 'error');
                }
              }}
              className="px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-400 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>

            <button
              onClick={() => {
                playClickSound();
                setIsInputCollapsed(false);
              }}
              className="px-4 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-bold text-brand-secondary hover:text-brand-primary transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Sliders className="w-3.5 h-3.5 text-coral-accent" />
              <span>Modify Resume / JD</span>
            </button>

            <button
              onClick={() => {
                playClickSound();
                setReport(null);
                setIsInputCollapsed(false);
              }}
              className="px-4 py-2 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>New Scan</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Input Form Console */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-4 shadow-2xl relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-brand-border pb-3">
                <span className="text-xs font-mono font-bold text-coral-accent uppercase tracking-wider flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-coral-accent" />
                  <span>Source Ingestion Node</span>
                </span>

                <div className="flex items-center gap-2">
                  {report && (
                    <button
                      onClick={() => setIsInputCollapsed(true)}
                      className="px-2.5 py-1 rounded-lg bg-charcoal-850 hover:bg-charcoal-800 text-[11px] font-bold text-brand-secondary hover:text-brand-primary border border-brand-border transition-all cursor-pointer"
                    >
                      Hide Editor
                    </button>
                  )}
                  {/* Upload Document Button */}
                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs text-coral-accent font-mono font-bold transition-all cursor-pointer shadow-sm">
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload PDF / DOCX</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.txt"
                      onChange={handleFileUpload}
                      disabled={isScanning}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Resume Text Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-brand-primary flex items-center justify-between">
                  <span>Resume Document Content</span>
                  <span className="text-[10px] font-mono text-brand-muted">PDF / DOCX / Text</span>
                </label>
                <textarea
                  ref={resumeTextareaRef}
                  rows={activeMode === 'full' ? 5 : 9}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your plain text resume or upload a document..."
                  className="w-full p-3 rounded-2xl glass-input text-xs text-brand-primary placeholder-brand-muted font-mono resize-none leading-relaxed"
                />
              </div>

              {/* Target JD Input (If Full Mode) */}
              {activeMode === 'full' && (
                <div className="space-y-1.5 pt-2 border-t border-brand-border">
                  <label className="text-xs font-bold text-brand-primary flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-coral-accent" />
                      <span>Target Job Description (JD)</span>
                    </span>
                    <span className="text-[10px] font-mono text-coral-accent">Alignment Mode</span>
                  </label>
                  <textarea
                    rows={4}
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    placeholder="Paste target job description to run deep match & gap analysis..."
                    className="w-full p-3 rounded-2xl glass-input text-xs text-brand-primary placeholder-brand-muted font-mono resize-none leading-relaxed text-[11px]"
                  />
                </div>
              )}

              <button
                onClick={handleScanText}
                disabled={isScanning || !resumeText.trim()}
                className="w-full py-3.5 rounded-2xl btn-coral text-xs font-black text-charcoal-950 tracking-wider uppercase shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-98 transition-all disabled:opacity-50"
              >
                {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-charcoal-950" />}
                <span>{isScanning ? 'Holographic Scanner Active...' : 'Engage Holographic AI Scanner'}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Scanning HUD / Initial State */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. HOLOGRAPHIC LASER SCANNING EXPERIENCE */}
            {isScanning && (
              <div className="p-8 rounded-3xl glass-panel border border-coral-accent/40 space-y-6 shadow-2xl relative overflow-hidden bg-charcoal-950">
                {/* Laser Scan Beam Viewport */}
                <div className="relative h-48 rounded-2xl bg-charcoal-900 border border-coral-accent/30 overflow-hidden flex flex-col items-center justify-center p-6">
                  <div className="absolute inset-0 bg-[radial-gradient(#ff6b4a_1px,transparent_1px)] [background-size:16px_16px] opacity-15" />
                  <motion.div
                    animate={{ y: [-80, 80, -80] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-coral-accent to-transparent shadow-[0_0_24px_#ff6b4a]"
                  />
                  <div className="z-10 text-center space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-charcoal-800 border border-coral-accent/50 text-coral-accent mx-auto flex items-center justify-center shadow-lg shadow-coral-accent/10">
                      <Cpu className="w-6 h-6 animate-pulse text-coral-accent" />
                    </div>
                    <h3 className="font-display font-black text-sm text-brand-primary tracking-widest uppercase">
                      RESUME INTELLIGENCE ENGINE
                    </h3>
                    <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-coral-accent/10 border border-coral-accent/30 text-coral-accent font-mono text-xs font-bold">
                      <span className="w-2 h-2 rounded-full bg-coral-accent animate-ping" />
                      <span>◉ SCANNING CANDIDATE STREAM: {scanProgress}%</span>
                    </div>
                    <p className="font-mono text-xs text-brand-secondary">
                      {scanStages[scanStepIndex]?.title}
                    </p>
                  </div>
                </div>

                {/* Real-time Popping Detected Entities Chips */}
                <div className="space-y-2 p-4 rounded-2xl bg-charcoal-900 border border-brand-border font-mono text-xs">
                  <div className="text-[10px] text-brand-muted uppercase tracking-wider font-bold">
                    Telemetry Stream (Detected Entities)
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {detectedChips.map((chip, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ scale: 0.7, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="px-2.5 py-1 rounded-lg bg-charcoal-800 border border-coral-accent/40 text-coral-accent font-mono text-[11px] font-bold shadow-sm"
                      >
                        {chip}
                      </motion.span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* State 4: Parsing / Document Failure State */}
            {scanError && !isScanning && (
              <div className="p-8 text-center rounded-3xl glass-panel border border-brand-danger/40 space-y-5 shadow-xl bg-charcoal-900">
                <div className="w-14 h-14 rounded-2xl bg-brand-danger/10 border border-brand-danger/40 text-brand-danger mx-auto flex items-center justify-center">
                  <AlertCircle className="w-7 h-7 text-brand-danger" />
                </div>

                {String(scanError || '').includes("doesn't appear to be a resume") || String(scanError || '').includes("non-resume") ? (
                  /* Non-Resume Document Detected */
                  <div className="space-y-3">
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      That document doesn't appear to be a resume.
                    </h3>
                    <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
                      Upload a resume in PDF or DOCX format, or paste your resume text.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        onClick={() => {
                          playClickSound();
                          fileInputRef.current?.click();
                        }}
                        className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer transition-all hover:scale-105 flex items-center gap-2"
                      >
                        <UploadCloud className="w-4 h-4" />
                        <span>Upload Another Resume</span>
                      </button>
                      <button
                        onClick={() => {
                          playClickSound();
                          setScanError(null);
                          setIsInputCollapsed(false);
                          setTimeout(() => resumeTextareaRef.current?.focus(), 100);
                        }}
                        className="px-5 py-2.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-bold text-brand-primary cursor-pointer transition-all flex items-center gap-2"
                      >
                        <FileText className="w-4 h-4 text-coral-accent" />
                        <span>Paste Resume Text</span>
                      </button>
                    </div>
                  </div>
                ) : String(scanError || '').includes("PDF doesn't contain readable") || String(scanError || '').includes("image-only") ? (
                  /* Image-Only or Scanned PDF */
                  <div className="space-y-3">
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      This PDF doesn't contain readable resume text.
                    </h3>
                    <p className="text-xs text-brand-secondary max-w-md mx-auto leading-relaxed">
                      Please ensure the file contains selectable text and is not an image-only or scanned document.
                    </p>
                    <div className="pt-2">
                      <button
                        onClick={() => {
                          playClickSound();
                          fileInputRef.current?.click();
                        }}
                        className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer transition-all hover:scale-105 flex items-center gap-2 mx-auto"
                      >
                        <UploadCloud className="w-4 h-4" />
                        <span>Try Another File</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* General Parsing Failure */
                  <div className="space-y-3">
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      Unable to read this resume.
                    </h3>
                    <div className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-border text-left max-w-sm mx-auto space-y-1 text-xs">
                      <span className="text-[10px] font-mono text-brand-muted uppercase font-bold block">Possible reasons:</span>
                      <ul className="text-brand-secondary space-y-0.5 text-[11px] list-disc list-inside">
                        <li>scanned/image-only document</li>
                        <li>corrupted file</li>
                        <li>unsupported structure</li>
                        <li>extraction failure</li>
                      </ul>
                    </div>
                    <div className="pt-2">
                      <button
                        onClick={() => {
                          playClickSound();
                          fileInputRef.current?.click();
                        }}
                        className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer transition-all hover:scale-105 flex items-center gap-2 mx-auto"
                      >
                        <UploadCloud className="w-4 h-4" />
                        <span>Try Another File</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* State 1: Initial Idle Ready State (No Resume Uploaded Yet) */}
            {!report && !isScanning && !scanError && (
              <div className="p-8 sm:p-12 text-center rounded-3xl glass-panel border border-brand-border space-y-6 shadow-xl">
                <div className="w-16 h-16 rounded-3xl bg-charcoal-850 border border-coral-accent/40 text-coral-accent mx-auto flex items-center justify-center shadow-lg shadow-coral-accent/10">
                  <Cpu className="w-8 h-8 text-coral-accent" />
                </div>
                <div>
                  <h3 className="font-display font-black text-2xl text-brand-primary">
                    Holographic Resume AI Scanner
                  </h3>
                  <p className="text-xs text-coral-accent font-mono font-bold mt-1 uppercase tracking-wider">
                    Upload your resume to begin your analysis.
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2 text-xs font-mono">
                  <span className="text-brand-muted">Supported formats:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-charcoal-850 border border-brand-border font-bold text-brand-primary">PDF</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-charcoal-850 border border-brand-border font-bold text-brand-primary">DOCX</span>
                </div>

                {/* Locked Modules Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left pt-2">
                  <div className="p-3.5 rounded-2xl bg-charcoal-850/60 border border-brand-border/60 space-y-1 opacity-75">
                    <span className="text-[10px] font-mono text-brand-muted uppercase block flex items-center gap-1.5">
                      <span>🔒</span> <span>Resume Health & ATS Score</span>
                    </span>
                    <p className="text-[11px] text-brand-secondary">
                      Unlocked upon scan. Grounded strictly in your provided document.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-charcoal-850/60 border border-brand-border/60 space-y-1 opacity-75">
                    <span className="text-[10px] font-mono text-brand-muted uppercase block flex items-center gap-1.5">
                      <span>🔒</span> <span>10-Second Recruiter Screen</span>
                    </span>
                    <p className="text-[11px] text-brand-secondary">
                      Evaluates glance readability, verb assertiveness, and skim friction.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-charcoal-850/60 border border-brand-border/60 space-y-1 opacity-75">
                    <span className="text-[10px] font-mono text-brand-muted uppercase block flex items-center gap-1.5">
                      <span>🔒</span> <span>7-Axis Career DNA Radar</span>
                    </span>
                    <p className="text-[11px] text-brand-secondary">
                      Maps verified engineering domains without phantom competencies.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-charcoal-850/60 border border-brand-border/60 space-y-1 opacity-75">
                    <span className="text-[10px] font-mono text-brand-muted uppercase block flex items-center gap-1.5">
                      <span>🔒</span> <span>Evidence-Based Transformations</span>
                    </span>
                    <p className="text-[11px] text-brand-secondary">
                      Restructures verified bullet statements without inventing unverified tools.
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-brand-muted max-w-md mx-auto leading-relaxed border-t border-brand-border pt-4">
                  The analysis section remains locked until actual resume content is provided.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. FULL RESUME INTELLIGENCE RESULTS EXPERIENCE (Guided Progressive Disclosure) */}
      {report && !isScanning && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-12"
        >
          
          {/* SECTION A: RESUME INTELLIGENCE HERO */}
          <div className="p-8 rounded-3xl glass-panel border border-coral-accent/30 shadow-2xl relative overflow-hidden space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <CircularScore
                  score={report.resume_health?.overall_score ?? report.ats_audit?.overall_score ?? null}
                  size={88}
                  strokeWidth={8}
                />
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-charcoal-850 text-coral-accent text-[10px] font-mono font-bold uppercase mb-1.5 border border-coral-accent/30">
                    <span className="text-[9px] text-brand-muted font-normal">[Resume-derived]</span>
                    <span>{report.primary_domain || 'Engineering'}</span>
                  </div>
                  <h2 className="font-display font-black text-2xl sm:text-3xl text-brand-primary">
                    {report.candidate_profile?.name || 'Candidate name not detected'}
                  </h2>
                  <div className="text-xs text-brand-secondary mt-0.5 flex flex-wrap items-center gap-2">
                    <span>{report.candidate_profile?.target_role || 'Target Role: Open'}</span>
                    <span>•</span>
                    <span>
                      {typeof report.candidate_profile?.total_experience_years === 'number' && report.candidate_profile.total_experience_years > 0
                        ? `${report.candidate_profile.total_experience_years}+ Years Experience`
                        : 'Experience: Not detected'}
                    </span>
                    {report.jd_match && (
                      <>
                        <span>•</span>
                        <span className="text-coral-accent">
                          {report.jd_match.company_name && report.jd_match.company_name !== 'Company not specified'
                            ? report.jd_match.company_name
                            : (selectedJob?.company || 'Company not specified')}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Health Score Badges */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border text-center min-w-[105px]">
                  <span className="text-[10px] font-mono text-brand-muted block uppercase flex items-center justify-center gap-1">
                    <span>ATS Ready</span>
                    <span className="text-[8px] text-coral-accent">[Calculated]</span>
                  </span>
                  <span className="font-display font-black text-lg text-coral-accent">
                    {report.resume_health?.ats_ready ?? report.ats_audit?.overall_score ?? 'Not analyzed'} / 100
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border text-center min-w-[105px]">
                  <span className="text-[10px] font-mono text-brand-muted block uppercase flex items-center justify-center gap-1">
                    <span>Recruiter Ready</span>
                    <span className="text-[8px] text-coral-accent">[Calculated]</span>
                  </span>
                  <span className="font-display font-black text-lg text-brand-primary">
                    {report.resume_health?.recruiter_ready ?? report.recruiter_view?.recruiter_score ?? 'Not analyzed'} / 100
                  </span>
                </div>

                {report.jd_match ? (
                  <div className="p-3 rounded-2xl bg-charcoal-850 border border-coral-accent/30 text-center min-w-[105px]">
                    <span className="text-[10px] font-mono text-coral-accent block uppercase flex items-center justify-center gap-1">
                      <span>JD Match</span>
                      <span className="text-[8px] text-coral-accent">[JD-derived]</span>
                    </span>
                    <span className="font-display font-black text-lg text-coral-accent">
                      {report.jd_match.overall_match}%
                    </span>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border text-center min-w-[115px]">
                    <span className="text-[10px] font-mono text-brand-muted block uppercase">JD Match</span>
                    <span className="text-[11px] font-mono text-brand-muted">
                      Add target JD
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Hero Impact Statement & Primary CTA */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-brand-border">
              <div className="flex items-center gap-2.5 text-xs text-brand-primary">
                <Sparkles className="w-4 h-4 text-coral-accent shrink-0" />
                <span>
                  {(report.biggest_problems?.length ?? 0) > 0 ? (
                    <>
                      <strong>
                        {report.biggest_problems.length} improvement{report.biggest_problems.length === 1 ? '' : 's'}
                      </strong>{' '}
                      could strengthen your resume {report.jd_match ? 'for this target role' : 'for competitive tech roles'}.
                    </>
                  ) : (
                    'No major structural gaps detected in your scanned resume.'
                  )}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={scrollToFixes}
                  className="px-5 py-2.5 rounded-2xl btn-coral text-xs font-black shadow-lg cursor-pointer hover:scale-[1.02] active:scale-98 transition-all flex items-center gap-2"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Fix My Resume First</span>
                </button>
              </div>
            </div>
          </div>

          {/* SECTION B: "WHY YOUR SCORE?" INTERACTIVE SCORE EXPLAINER */}
          <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-4">
            <div className="flex items-center justify-between border-b border-brand-border pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold text-coral-accent uppercase tracking-wider">
                  Audit Telemetry
                </span>
                <h3 className="font-display font-black text-xl text-brand-primary">
                  Why Your Score?
                </h3>
              </div>
              <span className="text-xs text-brand-muted font-mono">
                Click any metric to expand audit checks
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
              {Object.entries(report.score_breakdown || {}).map(([key, item]) => {
                const isExpanded = expandedScoreCategory === key;
                return (
                  <div
                    key={key}
                    onClick={() => setExpandedScoreCategory(isExpanded ? null : key)}
                    className={`p-4 rounded-2xl transition-all cursor-pointer border ${
                      isExpanded
                        ? 'bg-charcoal-800 border-coral-accent/50 shadow-md shadow-coral-accent/5'
                        : 'bg-charcoal-850 border-brand-border hover:border-coral-accent/30'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-brand-primary">{item.label}</span>
                      <strong className={item.score >= 80 ? 'text-coral-accent' : (item.score >= 60 ? 'text-brand-warning' : 'text-brand-danger')}>
                        {item.score} / 100
                      </strong>
                    </div>

                    {/* Score Bar */}
                    <div className="h-1.5 w-full rounded-full bg-charcoal-800 overflow-hidden mb-2">
                      <div
                        className={`h-full rounded-full ${
                          item.score >= 80 ? 'bg-coral-accent' : (item.score >= 60 ? 'bg-brand-warning' : 'bg-brand-danger')
                        }`}
                        style={{ width: `${item.score}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-brand-muted">
                      <span>Status: <strong className="text-brand-primary">{item.status}</strong></span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-coral-accent" /> : <ChevronDown className="w-3.5 h-3.5 text-brand-muted" />}
                    </div>

                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="mt-3 pt-3 border-t border-brand-border text-xs space-y-1.5 text-brand-secondary"
                      >
                        <p>{item.explanation}</p>
                        <div className="text-[11px] font-mono text-coral-accent font-bold">
                          ✓ {item.evidence}
                        </div>
                      </motion.div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION C: 🚨 BIGGEST PROBLEMS (PRIORITIZED) */}
          <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-4">
            <div className="flex items-center justify-between border-b border-brand-border pb-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-brand-danger" />
                <h3 className="font-display font-black text-xl text-brand-primary">
                  🚨 Biggest Problems
                </h3>
              </div>
              <span className="text-xs font-mono text-brand-muted">
                Ranked by Hiring Impact
              </span>
            </div>

            <div className="space-y-3.5 pt-2">
              {(report.biggest_problems || []).map((prob, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-charcoal-850 border border-brand-border hover:border-coral-accent/30 transition-all space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                        prob.severity_level === 'high'
                          ? 'bg-brand-danger/15 text-brand-danger border border-brand-danger/30'
                          : (prob.severity_level === 'medium' ? 'bg-brand-warning/15 text-brand-warning border border-brand-warning/30' : 'bg-charcoal-800 text-brand-secondary')
                      }`}>
                        0{idx + 1} • {prob.severity}
                      </span>
                      <h4 className="font-display font-bold text-sm text-brand-primary">
                        {prob.title}
                      </h4>
                    </div>

                    <button
                      onClick={scrollToFixes}
                      className="px-3 py-1 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 text-coral-accent border border-coral-accent/30 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5"
                    >
                      <span>{prob.action_label || 'View Fix'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <p className="text-xs text-brand-secondary leading-relaxed">
                    {prob.explanation}
                  </p>

                  <div className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border text-[11px] font-mono text-brand-muted">
                    <strong className="text-brand-primary">Evidence:</strong> {prob.evidence}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION D: CAREER DNA & TECHNICAL STACK MATRIX */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* 7-Axis Career DNA Radar */}
            <div className="lg:col-span-6 p-6 rounded-3xl glass-panel border border-brand-border space-y-4">
              <div className="flex items-center justify-between border-b border-brand-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-base">🧬</span>
                  <h3 className="font-display font-black text-lg text-brand-primary">
                    Career DNA Visualizer
                  </h3>
                </div>
                <span className="text-xs font-mono text-coral-accent">7-Axis Capability</span>
              </div>

              <CareerDNARadar
                dimensions={report.career_dna_radar?.dimensions}
                strongest={report.career_dna_radar?.strongest}
                developing={report.career_dna_radar?.developing}
              />
            </div>

            {/* Categorized Technical Stack Matrix */}
            <div className="lg:col-span-6 p-6 rounded-3xl glass-panel border border-brand-border space-y-4">
              <div className="flex items-center justify-between border-b border-brand-border pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-coral-accent" />
                  <h3 className="font-display font-black text-lg text-brand-primary">
                    Technical Stack Matrix
                  </h3>
                </div>
                <span className="text-xs font-mono text-brand-muted">Resume-Derived Profile</span>
              </div>

              <div className="space-y-3.5 text-xs">
                {/* Languages */}
                <div>
                  <span className="text-[10px] font-mono text-brand-muted uppercase font-bold">Languages</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(report.technical_stack?.languages || []).map((l, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-xl bg-charcoal-850 border border-brand-border text-brand-primary font-mono text-xs font-bold flex items-center gap-1.5">
                        <span>{l.name}</span>
                        {l.is_jd_match && <span className="text-coral-accent text-[10px]">✓ Match</span>}
                      </span>
                    ))}
                    {(!report.technical_stack?.languages || report.technical_stack.languages.length === 0) && (
                      <span className="text-brand-muted text-xs italic">No verified technologies detected</span>
                    )}
                  </div>
                </div>

                {/* Frameworks */}
                <div>
                  <span className="text-[10px] font-mono text-brand-muted uppercase font-bold">Frameworks & Libraries</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(report.technical_stack?.frameworks || []).map((f, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-xl bg-charcoal-850 border border-brand-border text-brand-primary font-mono text-xs font-bold flex items-center gap-1.5">
                        <span>{f.name}</span>
                        {f.is_jd_match && <span className="text-coral-accent text-[10px]">✓ Match</span>}
                      </span>
                    ))}
                    {(!report.technical_stack?.frameworks || report.technical_stack.frameworks.length === 0) && (
                      <span className="text-brand-muted text-xs italic">No verified technologies detected</span>
                    )}
                  </div>
                </div>

                {/* Databases */}
                <div>
                  <span className="text-[10px] font-mono text-brand-muted uppercase font-bold">Databases & Storage</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(report.technical_stack?.databases || []).map((d, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-xl bg-charcoal-850 border border-brand-border text-brand-primary font-mono text-xs font-bold flex items-center gap-1.5">
                        <span>{d.name}</span>
                        {d.is_jd_match && <span className="text-coral-accent text-[10px]">✓ Match</span>}
                      </span>
                    ))}
                    {(!report.technical_stack?.databases || report.technical_stack.databases.length === 0) && (
                      <span className="text-brand-muted text-xs italic">No verified technologies detected</span>
                    )}
                  </div>
                </div>

                {/* Cloud & DevOps */}
                <div>
                  <span className="text-[10px] font-mono text-brand-muted uppercase font-bold">Cloud & DevOps</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(report.technical_stack?.cloud_devops || []).map((c, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-xl bg-charcoal-850 border border-brand-border text-brand-primary font-mono text-xs font-bold flex items-center gap-1.5">
                        <span>{c.name}</span>
                        {c.is_jd_match && <span className="text-coral-accent text-[10px]">✓ Match</span>}
                      </span>
                    ))}
                    {(!report.technical_stack?.cloud_devops || report.technical_stack.cloud_devops.length === 0) && (
                      <span className="text-brand-muted text-xs italic">No verified technologies detected</span>
                    )}
                  </div>
                </div>

                {/* Missing Skills Warning */}
                {report.technical_stack?.missing_from_jd && report.technical_stack.missing_from_jd.length > 0 && (
                  <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-warning/30 space-y-1 mt-2">
                    <span className="text-[10px] font-mono font-bold text-brand-warning uppercase block">
                      ⚠ Target JD Keywords Missing in Resume
                    </span>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {report.technical_stack.missing_from_jd.map((m, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-lg bg-charcoal-800 text-brand-warning font-mono text-[11px]">
                          ⚠ {m.name} — not explicitly mentioned
                        </span>
                      ))}
                    </div>
                    <p className="text-[10px] text-brand-muted italic pt-1">
                      Only add these skills if you genuinely have experience with them.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION E: ATS HEALTH & RECRUITER SIMULATION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* ATS Health Audit */}
            <div className="lg:col-span-6 p-6 rounded-3xl glass-panel border border-brand-border space-y-4">
              <div className="flex items-center justify-between border-b border-brand-border pb-3">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-coral-accent" />
                  <h3 className="font-display font-black text-lg text-brand-primary">
                    🎯 ATS Health Compatibility
                  </h3>
                </div>
                <span className="text-xs font-mono text-brand-muted">Independent Rules Engine</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {Object.entries(report.ats_audit?.breakdown || {}).slice(0, 6).map(([k, v]) => (
                  <div key={k} className="p-3 rounded-xl bg-charcoal-850 border border-brand-border space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-brand-secondary capitalize">{k.replace('_', ' ')}</span>
                      <strong className={v >= 80 ? 'text-coral-accent' : 'text-brand-warning'}>{v}%</strong>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-charcoal-800 overflow-hidden">
                      <div className={`h-full rounded-full ${v >= 80 ? 'bg-coral-accent' : 'bg-brand-warning'}`} style={{ width: `${v}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border text-xs text-brand-secondary">
                <strong>ATS Analysis Note:</strong> Evaluated using standard single-column ATS parsing algorithms. Not affiliated with any proprietary recruiter portal.
              </div>
            </div>

            {/* Recruiter 10-Second Simulation */}
            <div className="lg:col-span-6 p-6 rounded-3xl glass-panel border border-brand-border space-y-4">
              <div className="flex items-center justify-between border-b border-brand-border pb-3">
                <div>
                  <span className="text-[10px] font-mono font-bold text-brand-muted uppercase">Hiring Manager Simulation</span>
                  <h3 className="font-display font-black text-lg text-brand-primary">
                    🧑‍💼 Recruiter Simulation
                  </h3>
                </div>
                <span className={`px-3 py-1 rounded-xl text-xs font-mono font-bold border ${
                  report.recruiter_view?.shortlist_signal === 'STRONG'
                    ? 'bg-coral-accent/15 border-coral-accent/40 text-coral-accent'
                    : 'bg-brand-warning/15 border-brand-warning/40 text-brand-warning'
                }`}>
                  {report.recruiter_view?.shortlist_signal} SIGNAL
                </span>
              </div>

              <div className="space-y-3 text-xs">
                {/* Positive signals */}
                <div className="p-3.5 rounded-2xl bg-charcoal-850 border border-coral-accent/20 space-y-1.5">
                  <span className="text-[11px] font-bold font-mono text-coral-accent uppercase">
                    What a Recruiter Notices First
                  </span>
                  <ul className="space-y-1 text-brand-primary">
                    {(report.recruiter_view?.strong_signals || []).map((sig, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-coral-accent font-bold">✓</span>
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Skim risks */}
                <div className="p-3.5 rounded-2xl bg-charcoal-850 border border-brand-warning/20 space-y-1.5">
                  <span className="text-[11px] font-bold font-mono text-brand-warning uppercase">
                    Recruiter Skim Risks
                  </span>
                  <ul className="space-y-1 text-brand-primary">
                    {(report.recruiter_view?.weak_signals || []).map((sig, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-brand-warning font-bold">⚠</span>
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION F: TARGET JD MATCH & GAP ANALYSIS (FLAGSHIP) */}
          {report.jd_match ? (
            <div className="p-6 rounded-3xl glass-panel border border-coral-accent/30 space-y-6 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
                <div className="flex items-center gap-4">
                  <CircularScore score={report.jd_match.overall_match} size={76} strokeWidth={7} />
                  <div>
                    <span className="text-xs font-mono text-coral-accent uppercase font-bold">Target JD Alignment</span>
                    <h3 className="font-display font-black text-2xl text-brand-primary">
                      {report.jd_match.overall_match}% Match for {report.jd_match.role_title}
                    </h3>
                  </div>
                </div>

                {/* Match sub-scores */}
                {report.jd_match.match_breakdown && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {Object.entries(report.jd_match.match_breakdown).map(([k, v]) => (
                      <div key={k} className="px-3 py-1.5 rounded-xl bg-charcoal-850 border border-brand-border text-center">
                        <span className="text-[10px] text-brand-muted block capitalize">{k.replace('_match', '')}</span>
                        <strong className="text-brand-primary font-mono">{v}%</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Matched vs Missing Keywords */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-4 rounded-2xl bg-charcoal-850 border border-coral-accent/20 space-y-2">
                  <span className="text-xs font-mono font-bold text-coral-accent uppercase">
                    Already Demonstrated ({report.jd_match.already_present_keywords?.length || 0})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(report.jd_match.already_present_keywords || []).map((kw, i) => (
                      <span key={i} className="px-2.5 py-0.5 rounded-lg bg-charcoal-800 text-coral-accent border border-coral-accent/30 font-mono text-xs font-bold">
                        ✓ {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-warning/20 space-y-2">
                  <span className="text-xs font-mono font-bold text-brand-warning uppercase">
                    Missing in Resume ({report.jd_match.missing_jd_keywords?.length || 0})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(report.jd_match.missing_jd_keywords || []).map((kw, i) => (
                      <span key={i} className="px-2.5 py-0.5 rounded-lg bg-charcoal-800 text-brand-warning border border-brand-warning/30 font-mono text-xs font-bold">
                        ⚠ {kw} — not explicitly mentioned
                      </span>
                    ))}
                  </div>
                  <div className="text-[10px] text-brand-muted italic">
                    Only add these skills if you genuinely have experience with them.
                  </div>
                </div>
              </div>

              {/* TOP 5 GAPS */}
              {report.gap_analysis && (
                <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2">
                  <span className="text-xs font-mono font-bold text-brand-secondary uppercase">
                    Top 5 Resume vs JD Gaps
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-brand-primary">
                    {(report.gap_analysis.top_gaps || []).map((gap, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border flex items-start gap-2">
                        <span className="font-mono text-coral-accent font-bold">0{i + 1}</span>
                        <span>{gap}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Empty State for JD Match */
            <div className="p-8 rounded-3xl glass-panel border border-brand-border text-center space-y-3">
              <Target className="w-8 h-8 text-coral-accent mx-auto" />
              <h3 className="font-display font-bold text-lg text-brand-primary">Target JD Match</h3>
              <p className="text-xs text-coral-accent font-mono font-bold max-w-sm mx-auto">
                Add a target JD to see role alignment.
              </p>
              <p className="text-xs text-brand-muted max-w-md mx-auto">
                Role alignment and keyword gap percentages are only calculated when an authentic job description is provided.
              </p>
              <button
                onClick={() => {
                  playClickSound();
                  setActiveMode('full');
                  setIsInputCollapsed(false);
                }}
                className="px-4 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-coral-accent/30 text-xs font-bold text-coral-accent transition-all cursor-pointer"
              >
                + Add Target Job Description
              </button>
            </div>
          )}

          {/* SECTION G: 🚀 FIX THESE FIRST (CORE ACTIONABLE PROBLEM SOLVER) */}
          <div ref={fixSectionRef} className="p-6 rounded-3xl glass-panel border border-coral-accent/30 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-brand-border pb-4">
              <div>
                <span className="text-[10px] font-mono font-bold text-coral-accent uppercase tracking-wider">Action Plan</span>
                <h3 className="font-display font-black text-2xl text-brand-primary">
                  🚀 Fix These First
                </h3>
              </div>
              <span className="text-xs text-brand-muted font-mono">Ranked by hiring impact</span>
            </div>

            <div className="space-y-4">
              {(report.fix_these_first || []).map((fix, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-charcoal-850 border border-brand-border hover:border-coral-accent/40 transition-all space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-coral-accent/15 text-coral-accent border border-coral-accent/30 font-mono text-[10px] font-bold">
                      0{idx + 1} • {fix.priority || 'HIGH'} IMPACT • {fix.section}
                    </span>

                    {fix.exact_text_to_paste && (
                      <button
                        onClick={() => handleCopyText(fix.exact_text_to_paste, `fix_${idx}`)}
                        className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 text-coral-accent border border-coral-accent/30 text-xs font-bold cursor-pointer transition-all"
                      >
                        {copiedId === `fix_${idx}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === `fix_${idx}` ? 'Copied' : 'Copy Suggestion'}</span>
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-brand-primary">
                    <strong>Recommendation:</strong> {fix.recommendation}
                  </p>

                  {fix.exact_text_to_paste && (
                    <div className="p-3 rounded-xl bg-charcoal-900 border border-brand-border text-xs text-brand-secondary font-mono whitespace-pre-wrap leading-relaxed">
                      {fix.exact_text_to_paste}
                    </div>
                  )}

                  {fix.reason && (
                    <p className="text-[11px] text-brand-muted italic">
                      Why: {fix.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* SECTION H: ✨ BEFORE → AFTER RESUME IMPROVEMENTS */}
          <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-brand-border pb-4">
              <div>
                <span className="text-[10px] font-mono font-bold text-coral-accent uppercase tracking-wider">Evidence-Based</span>
                <h3 className="font-display font-black text-2xl text-brand-primary">
                  ✨ Evidence-Based Transformations
                </h3>
              </div>
              <span className="text-xs text-brand-muted font-mono">Evidence-Based Transformations</span>
            </div>

            <div className="space-y-4">
              {(report.before_after_improvements || []).map((imp, idx) => (
                <div key={idx} className="p-5 rounded-2xl bg-charcoal-850 border border-brand-border space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Before */}
                    <div className="p-3.5 rounded-xl bg-charcoal-900 border border-brand-danger/20 space-y-1">
                      <span className="text-[10px] font-mono font-bold text-brand-danger uppercase block">
                        Current Resume Statement
                      </span>
                      <p className="text-xs text-brand-muted line-through">
                        {imp.original_text}
                      </p>
                    </div>

                    {/* After */}
                    <div className="p-3.5 rounded-xl bg-charcoal-900 border border-coral-accent/30 space-y-1 shadow-sm">
                      <span className="text-[10px] font-mono font-bold text-coral-accent uppercase block">
                        AI Recommended Upgrade ({imp.action_verb})
                      </span>
                      <p className="text-xs text-brand-primary font-medium">
                        • {imp.improved_text}
                      </p>
                    </div>
                  </div>

                  {/* Why this wins */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(imp.why_points || []).map((w, i) => (
                      <span key={i} className="px-2.5 py-0.5 rounded-md bg-charcoal-800 text-brand-secondary border border-brand-border text-[11px]">
                        {w}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION I: 📝 INLINE RESUME DIFF & VERSIONING */}
          <ResumeDiffViewer
            originalText={resumeText}
            optimizedText={report.optimized_draft}
            showToast={showToast}
          />

          {/* SECTION J: 🏁 FINAL JOB-READINESS & HR OUTREACH INTEGRATION */}
          <div className="p-8 rounded-3xl glass-panel border border-coral-accent/40 shadow-2xl space-y-6 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-coral-accent/15 border border-coral-accent/30 text-coral-accent font-mono text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-coral-accent" />
              <span>✓ READY TO APPLY</span>
            </div>

            <div className="max-w-xl mx-auto space-y-2">
              <h3 className="font-display font-black text-3xl text-brand-primary">
                Job Readiness: {report.resume_health?.job_readiness ? `${report.resume_health.job_readiness} / 100` : '—'}
              </h3>
              <p className="text-xs text-brand-secondary">
                Your resume now demonstrates strong alignment with high ATS compatibility and clear recruiter readability.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={scrollToFixes}
                className="px-5 py-2.5 rounded-2xl bg-charcoal-850 hover:bg-charcoal-800 text-brand-primary border border-brand-border text-xs font-bold cursor-pointer transition-all"
              >
                Review Recommendations
              </button>

              <button
                onClick={handleGenerateOutreachFromReport}
                className="px-6 py-2.5 rounded-2xl btn-coral text-xs font-black shadow-xl cursor-pointer hover:scale-[1.02] active:scale-98 transition-all flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Contact Recruiter / Generate Outreach</span>
              </button>
            </div>
          </div>

        </motion.div>
      )}

      {/* RECRUITER OUTREACH MODAL */}
      {showOutreachModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl p-6 rounded-3xl glass-panel border border-coral-accent/40 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-brand-border pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-coral-accent" />
                <h3 className="font-display font-bold text-lg text-brand-primary">
                  Executive Recruiter Outreach Generator
                </h3>
              </div>
              <button
                onClick={() => setShowOutreachModal(false)}
                className="text-brand-muted hover:text-brand-primary text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Controls Row: Platform + HR Name */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-7 flex items-center gap-2">
                <button
                  onClick={() => setOutreachPlatform('LinkedIn')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    outreachPlatform === 'LinkedIn' ? 'bg-[#0A66C2] text-white font-bold' : 'bg-charcoal-850 text-brand-muted'
                  }`}
                >
                  LinkedIn Note
                </button>
                <button
                  onClick={() => setOutreachPlatform('Email')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    outreachPlatform === 'Email' ? 'btn-coral font-bold' : 'bg-charcoal-850 text-brand-muted'
                  }`}
                >
                  Formal Email
                </button>
              </div>

              <div className="sm:col-span-5 flex items-center gap-2">
                <input
                  type="text"
                  value={outreachHrName}
                  onChange={(e) => setOutreachHrName(e.target.value)}
                  placeholder="Recruiter Name"
                  className="w-full px-3 py-1.5 rounded-xl glass-input text-xs text-brand-primary"
                />
                <button
                  onClick={handleGenerateOutreachFromReport}
                  disabled={outreachGenerating}
                  className="px-3 py-1.5 rounded-xl btn-coral text-xs font-bold cursor-pointer shrink-0"
                >
                  Generate
                </button>
              </div>
            </div>

            {outreachGenerating && (
              <div className="p-12 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-coral-accent mx-auto animate-spin" />
                <p className="text-xs text-brand-secondary">Drafting authentic message from your verified skills...</p>
              </div>
            )}

            {outreachResult && !outreachGenerating && (
              <div className="space-y-4">
                {outreachPlatform === 'LinkedIn' ? (
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2 text-xs">
                    <div className="flex justify-between text-brand-muted text-[11px]">
                      <span>LinkedIn Note ({outreachResult.linkedin_connection_note?.length || 0}/300 chars)</span>
                      <button
                        onClick={() => handleCopyText(outreachResult.linkedin_connection_note, 'modal_li')}
                        className="text-coral-accent font-bold cursor-pointer"
                      >
                        {copiedId === 'modal_li' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="text-brand-primary font-sans leading-relaxed">
                      {outreachResult.linkedin_connection_note}
                    </p>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-3 text-xs">
                    <div className="flex justify-between items-center text-brand-muted text-[11px]">
                      <span>Subject: {outreachResult.email_subject}</span>
                      <button
                        onClick={() => handleCopyText(`Subject: ${outreachResult.email_subject}\n\n${outreachResult.email_body}`, 'modal_em')}
                        className="text-coral-accent font-bold cursor-pointer"
                      >
                        {copiedId === 'modal_em' ? 'Copied' : 'Copy Email'}
                      </button>
                    </div>
                    <pre className="text-brand-primary font-sans whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                      {outreachResult.email_body}
                    </pre>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-brand-border">
              <button
                onClick={() => setShowOutreachModal(false)}
                className="px-4 py-2 rounded-xl bg-charcoal-850 text-brand-secondary text-xs font-bold cursor-pointer hover:text-brand-primary"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
}
