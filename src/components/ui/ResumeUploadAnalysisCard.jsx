import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  FileText,
  FileCheck,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Award,
  Zap,
  Code,
  Layers,
  Server,
  Database,
  Sliders,
  Download,
  History,
  X,
  Tag,
  Cpu,
  Wand2
} from 'lucide-react';
import {
  analyzeResumeMock,
  analyzeResumeWithAI,
  smartFixResumeWithAI,
  saveAnalyzedResume,
  toggleResumeTag
} from '../../services/resumeAnalysis';
import { extractResumeTextFromBackend } from '../../services/api';
import { exportAnalysisToPdf } from '../../utils/resumeAnalytics';
import { computeScanningTelemetry } from '../../utils/skillHeatmapData';
import {
  RESUME_TAG_PRESETS,
  normalizeResumeTags,
  getResumeTagMeta,
  toggleTagOnList
} from '../../utils/resumeTagsAndTheme';
import MetricExplainerTooltip from './MetricExplainerTooltip';
import {
  SkillGapTabPanel,
  CoverLetterGeneratorPanel
} from './SkillGapAndCoverLetterPanel';
import {
  ResumeVersionHistoryTab,
  AtsCompatibilityMlModule
} from './VersionHistoryAndAtsMlPanel';
import { playClickSound, playSuccessSound } from '../../services/sound';
import { extractResumeTextFromFile } from '../../utils/documentTextExtractor';
import ResumeScanDashboardPanel from './ResumeScanDashboardPanel';

export default function ResumeUploadAnalysisCard({
  onAnalysisComplete,
  onAnalyzingChange,
  showToast,
  selectedResume,
  defaultResume = null,
  onOpenHistory,
  sessionsCount = 0,
  onRequestExportPdf,
  forceExpandAdvanced = false
}) {
  const [inputMode, ReactUseState] = React.useState('upload'); // 'upload' | 'text'
  const setInputMode = ReactUseState;
  const [pastedText, setPastedText] = React.useState('');
  const [selectedFile, setSelectedFile] = React.useState(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [analysisStep, setAnalysisStep] = React.useState(0);
  const [scanProgress, setScanProgress] = React.useState(0);
  const [currentAnalysis, setCurrentAnalysis] = React.useState(null);
  const [activeSkillCategory, setActiveSkillCategory] = React.useState('all');
  const [activeResultsTab, setActiveResultsTab] = React.useState('overview');
  const [isAdvancedDrawerOpen, setIsAdvancedDrawerOpen] = React.useState(false);
  const [uploadTags, setUploadTags] = React.useState(['Targeted', 'Draft']);
  const [isSmartFixing, setIsSmartFixing] = React.useState(false);
  const [editableExtractedText, setEditableExtractedText] = React.useState('');
  const [extractionMeta, setExtractionMeta] = React.useState(null);
  const [scanError, setScanError] = React.useState(null);

  useEffect(() => {
    setIsAdvancedDrawerOpen(Boolean(forceExpandAdvanced));
  }, [forceExpandAdvanced]);

  // Sync external selected resume inspection
  useEffect(() => {
    if (selectedResume) {
      setCurrentAnalysis(selectedResume);
      setActiveSkillCategory('all');
    }
  }, [selectedResume]);

  const activeAnalysis = currentAnalysis || defaultResume;

  useEffect(() => {
    if (activeAnalysis?.rawText !== undefined) {
      setEditableExtractedText(activeAnalysis.rawText || '');
    }
  }, [activeAnalysis?.id, activeAnalysis?.rawText]);

  useEffect(() => {
    if (typeof onAnalyzingChange === 'function') {
      const activeScanFilename =
        inputMode === 'text' && !isSmartFixing
          ? 'pasted_resume.txt'
          : selectedFile?.name || activeAnalysis?.filename || 'pasted_resume.txt';
      onAnalyzingChange({
        isAnalyzing: isAnalyzing || isSmartFixing,
        progress: isSmartFixing ? 68 : scanProgress,
        filename: activeScanFilename,
        mode: isSmartFixing ? 'smart-fix' : 'analysis'
      });
    }
  }, [isAnalyzing, isSmartFixing, scanProgress, inputMode, selectedFile?.name, activeAnalysis?.filename]);

  const handleToggleActiveResumeTag = (tagLabel) => {
    if (!activeAnalysis?.id) return;
    playClickSound();
    const updated = toggleResumeTag(activeAnalysis.id, tagLabel);
    if (updated) {
      setCurrentAnalysis(updated);
      if (onAnalysisComplete) {
        onAnalysisComplete(updated);
      }
      if (showToast) {
        const hasTag = (updated.tags || []).includes(tagLabel);
        showToast(
          `${hasTag ? 'Tagged' : 'Untagged'} ${updated.candidateName} as "${tagLabel}"`,
          'info'
        );
      }
    }
  };

  const handleValidatedFile = (file) => {
    if (!file) return;
    playClickSound();
    setScanError(null);
    setSelectedFile(file);
    if (showToast) showToast(`Uploading & extracting text from "${file.name}"...`, 'info');
    runAnalysisWithFileOrText(file, null);
  };

  const handleClearSelectedFile = () => {
    setSelectedFile(null);
    setScanError(null);
    setExtractionMeta(null);
  };

  const runAnalysisWithFileOrText = async (fileOverride = null, textOverride = null) => {
    const activeFile = fileOverride || selectedFile;
    const activeText = textOverride !== null ? textOverride : pastedText;

    playClickSound();
    setScanError(null);
    setIsAnalyzing(true);
    setAnalysisStep(1);
    setScanProgress(10);

    const scanStartedAt = Date.now();
    const MIN_SCAN_VISUAL_MS = 1850;

    let contentToAnalyze = activeText;
    let fileName =
      textOverride !== null || inputMode === 'text'
        ? 'pasted_resume.txt'
        : activeFile?.name || activeAnalysis?.filename || 'pasted_resume.txt';

    const progressTimers = [
      setTimeout(() => {
        setScanProgress((prev) => Math.max(prev, 32));
        setAnalysisStep(2);
      }, 360),
      setTimeout(() => {
        setScanProgress((prev) => Math.max(prev, 64));
        setAnalysisStep(3);
      }, 860),
      setTimeout(() => {
        setScanProgress((prev) => Math.max(prev, 88));
        setAnalysisStep(4);
      }, 1380)
    ];

    try {
      let result = null;
      const lowerFileName = String(fileName || '').toLowerCase();
      const isBinaryDoc =
        textOverride === null &&
        (inputMode === 'upload' || fileOverride) &&
        activeFile &&
        (lowerFileName.endsWith('.pdf') || lowerFileName.endsWith('.docx'));

      if (isBinaryDoc) {
        // Step 1: Extract clean text & document metadata via dedicated backend processing service
        const extraction = await extractResumeTextFromBackend(activeFile);
        contentToAnalyze = extraction.text;
        fileName = extraction.filename || fileName;
        setExtractionMeta({
          filename: extraction.filename,
          format: extraction.format,
          byteLength: extraction.byteLength,
          charCount: extraction.charCount,
          wordCount: extraction.wordCount,
          lineCount: extraction.lineCount,
          sectionsDetected: extraction.sectionsDetected,
          previewLines: extraction.previewLines,
          extractionMethod: extraction.extractionMethod,
          processingMs: extraction.processingMs
        });
        setPastedText(extraction.text);
        setEditableExtractedText(extraction.text);
        setScanProgress((prev) => Math.max(prev, 52));
        setAnalysisStep(3);

        // Step 2: Run full ATS analysis & persist to user database
        result = await analyzeResumeWithAI(contentToAnalyze, fileName, uploadTags);
        if (!result?.userId) {
          saveAnalyzedResume(result);
        }
      } else {
        if (
          textOverride === null &&
          (inputMode === 'upload' || fileOverride) &&
          activeFile &&
          (typeof activeFile.arrayBuffer === 'function' || typeof activeFile.text === 'function')
        ) {
          try {
            const extracted = await extractResumeTextFromFile(activeFile);
            if (extracted && extracted.trim()) {
              contentToAnalyze = extracted;
              setPastedText(extracted);
            }
          } catch {
            contentToAnalyze = activeText || '';
          }
        }
        result = await analyzeResumeWithAI(contentToAnalyze, fileName, uploadTags);
        if (!result?.userId) {
          saveAnalyzedResume(result);
        }
      }

      const elapsedMs = Date.now() - scanStartedAt;
      if (elapsedMs < MIN_SCAN_VISUAL_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_SCAN_VISUAL_MS - elapsedMs));
      }

      progressTimers.forEach(clearTimeout);
      setScanProgress(100);
      await new Promise((resolve) => setTimeout(resolve, 220));
      setCurrentAnalysis(result);
      setEditableExtractedText(result.rawText || contentToAnalyze || '');
      setIsAnalyzing(false);
      setScanProgress(0);
      playSuccessSound();

      if (showToast) {
        showToast(
          `Extracted ${result.skills?.count || 0} skills for ${result.candidateName} • ATS Score: ${result.overallScore}/100`,
          'success'
        );
      }

      if (onAnalysisComplete) {
        onAnalysisComplete(result);
      }
    } catch (err) {
      progressTimers.forEach(clearTimeout);
      setIsAnalyzing(false);
      setScanProgress(0);
      const errMsg =
        err?.message ||
        'Could not extract text from the uploaded resume. Please try another PDF or DOCX file.';
      setScanError(errMsg);
      if (showToast) {
        showToast(errMsg, 'error');
      }
    }
  };

  const handleReplayScan = () => {
    if (isAnalyzing) return;
    if (selectedFile) {
      runAnalysisWithFileOrText(selectedFile, null);
      return;
    }
    const existingText = editableExtractedText || pastedText || activeAnalysis?.rawText || '';
    if (existingText.trim().length >= 15) {
      runAnalysisWithFileOrText(
        { name: activeAnalysis?.filename || 'resume.pdf' },
        existingText
      );
    }
  };

  const handleAiSmartFix = async () => {
    if (!activeAnalysis || isSmartFixing) return;
    playClickSound();
    setIsSmartFixing(true);
    try {
      const upgraded = await smartFixResumeWithAI(activeAnalysis);
      if (upgraded) {
        setCurrentAnalysis(upgraded);
        playSuccessSound();
        if (onAnalysisComplete) {
          onAnalysisComplete(upgraded);
        }
        if (showToast) {
          const delta = upgraded.overallScore - (activeAnalysis.overallScore || 0);
          showToast(
            `AI Smart Fix complete! Upgraded resume to ${upgraded.overallScore}% (${delta >= 0 ? `+${delta}` : delta} pts) & saved new version.`,
            'success'
          );
        }
      }
    } catch {
      if (showToast) {
        showToast('Could not complete AI Smart Fix.', 'error');
      }
    } finally {
      setIsSmartFixing(false);
    }
  };

  const handleAnalyze = async () => {
    if (inputMode === 'upload' && !selectedFile) {
      if (showToast) showToast('Please select or drop a resume file first.', 'warning');
      return;
    }
    if (inputMode === 'text' && !pastedText.trim()) {
      if (showToast) showToast('Please paste your resume text first.', 'warning');
      return;
    }
    await runAnalysisWithFileOrText(
      selectedFile,
      inputMode === 'text' ? pastedText : null
    );
  };

  const handleReset = () => {
    playClickSound();
    setCurrentAnalysis(null);
    setSelectedFile(null);
    setPastedText('');
    setAnalysisStep(0);
  };

  const selectTabAndOpenDrawer = (tabId) => {
    playClickSound();
    if (activeResultsTab === tabId && isAdvancedDrawerOpen) {
      setIsAdvancedDrawerOpen(false);
    } else {
      setActiveResultsTab(tabId);
      setIsAdvancedDrawerOpen(true);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* 1. Dedicated PDF/DOCX File Input & Holographic Scan Progress Dashboard Layout */}
      <ResumeScanDashboardPanel
        inputMode={inputMode}
        onChangeInputMode={setInputMode}
        selectedFile={selectedFile}
        onSelectFile={handleValidatedFile}
        onClearFile={handleClearSelectedFile}
        pastedText={pastedText}
        onChangePastedText={setPastedText}
        uploadTags={uploadTags}
        onChangeUploadTags={setUploadTags}
        isScanning={isAnalyzing || isSmartFixing}
        scanProgress={isSmartFixing ? 68 : scanProgress || analysisStep * 25}
        scanMode={isSmartFixing ? 'smart-fix' : 'analysis'}
        scanError={scanError}
        activeFilename={
          inputMode === 'text' && !isSmartFixing
            ? 'pasted_resume.txt'
            : selectedFile?.name || activeAnalysis?.filename || 'resume.pdf'
        }
        extractedText={editableExtractedText || pastedText || activeAnalysis?.rawText || ''}
        extractionMeta={extractionMeta}
        hasCompletedResult={Boolean(activeAnalysis && !isAnalyzing && !isSmartFixing)}
        sessionsCount={sessionsCount}
        onOpenHistory={onOpenHistory}
        onAnalyzeSubmit={handleAnalyze}
        onReplayScan={handleReplayScan}
      />

      {/* 2. Modular High-Level Executive Summary + Collapsible Deep Diagnostics */}
      {activeAnalysis && (
        <motion.div
          key="results-view"
          initial={{ opacity: 0, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          data-testid="resume-analysis-results-workspace"
          className="p-6 sm:p-7 rounded-3xl glass-panel border border-brand-border space-y-5 shadow-2xl relative overflow-hidden backdrop-blur-xl"
        >
          {/* High-Level Header: Candidate Summary, Score Badge & Primary Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-5">
            <div className="flex items-start sm:items-center gap-4">
              {/* Compact High-Level Score Ring */}
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-charcoal-900 border-2 border-coral-accent/50 flex flex-col items-center justify-center shrink-0 shadow-lg">
                <span className="font-display font-black text-2xl sm:text-3xl text-coral-accent leading-none tabular-nums">
                  {activeAnalysis.overallScore}
                </span>
                <span className="text-[9px] font-mono uppercase text-brand-muted mt-0.5">
                  / 100 ATS
                </span>
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider ${
                      activeAnalysis.overallScore >= 80
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {activeAnalysis.scoreRating}
                  </span>
                  <span className="text-[10px] font-mono text-coral-accent truncate">
                    {activeAnalysis.filename}
                  </span>
                </div>

                <h3 className="font-display font-black text-xl sm:text-2xl text-brand-primary truncate">
                  {activeAnalysis.candidateName}
                </h3>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-brand-secondary">
                  <span className="font-semibold text-coral-accent">
                    {activeAnalysis.targetRole}
                  </span>
                  <span>•</span>
                  <span>{activeAnalysis.experienceYears}+ Yrs Exp</span>
                  <span>•</span>
                  <span className="text-emerald-400 font-mono font-bold">
                    {activeAnalysis.skills?.count || 0} Skills
                  </span>
                  <span>•</span>
                  <span className="text-amber-400 font-mono font-bold">
                    {activeAnalysis.gapsCount || 0} Gaps
                  </span>
                  {activeAnalysis.email && activeAnalysis.email !== 'Not listed in document' && (
                    <>
                      <span>•</span>
                      <span
                        data-testid="extracted-candidate-email"
                        className="font-mono text-[11px] text-brand-primary"
                      >
                        {activeAnalysis.email}
                      </span>
                    </>
                  )}
                  {activeAnalysis.phone && activeAnalysis.phone !== 'Not listed in document' && (
                    <>
                      <span>•</span>
                      <span
                        data-testid="extracted-candidate-phone"
                        className="font-mono text-[11px] text-brand-secondary"
                      >
                        {activeAnalysis.phone}
                      </span>
                    </>
                  )}
                </div>

                {/* Compact Document Tags */}
                <div
                  data-testid="active-resume-tag-selector"
                  className="flex flex-wrap items-center gap-1 pt-0.5"
                >
                  {RESUME_TAG_PRESETS.map((preset) => {
                    const activeTags = normalizeResumeTags(activeAnalysis.tags);
                    const isTagged = activeTags.some(
                      (t) => t.toLowerCase() === preset.label.toLowerCase()
                    );
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`active-resume-tag-btn-${preset.label}`}
                        onClick={() => handleToggleActiveResumeTag(preset.label)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                          isTagged
                            ? preset.badgeClass
                            : 'bg-charcoal-850 hover:bg-charcoal-800 text-brand-muted hover:text-brand-primary border-brand-border'
                        }`}
                      >
                        {isTagged ? `✓ ${preset.label}` : `+ ${preset.label}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Primary High-Level Action Bar */}
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center shrink-0">
              <button
                type="button"
                data-testid="ai-smart-fix-resume-btn"
                disabled={isSmartFixing}
                onClick={handleAiSmartFix}
                className="px-4 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm disabled:opacity-50"
              >
                {isSmartFixing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    <span>AI Optimizing...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>AI Smart Fix & Upgrade</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="upload-card-export-pdf-btn"
                onClick={() => {
                  playClickSound();
                  if (onRequestExportPdf) {
                    onRequestExportPdf(activeAnalysis);
                    return;
                  }
                  try {
                    const exported = exportAnalysisToPdf(activeAnalysis);
                    playSuccessSound();
                    if (showToast) {
                      showToast(`Saved PDF report: ${exported.safeFilename}`, 'success');
                    }
                  } catch {
                    if (showToast) {
                      showToast('Failed to export PDF report.', 'error');
                    }
                  }
                }}
                className="px-4 py-2.5 rounded-2xl btn-coral text-charcoal-950 text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-charcoal-950" />
                <span>Export to PDF</span>
              </button>

              {currentAnalysis && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3.5 py-2.5 rounded-2xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-primary text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-coral-accent" />
                  <span>New Scan</span>
                </button>
              )}
            </div>
          </div>

          {/* High-Level 4-Pillar Score Strip (Compact & Always Visible) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-charcoal-850/90 border border-brand-border flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-brand-muted block">
                  Skills Depth
                </span>
                <span className="text-[11px] text-brand-secondary font-mono">
                  {activeAnalysis.skills?.count} verified
                </span>
              </div>
              <span className="font-display font-black text-lg text-emerald-400 tabular-nums">
                {activeAnalysis.scores?.skills}%
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-charcoal-850/90 border border-brand-border flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-brand-muted block">
                  STAR Impact
                </span>
                <span className="text-[11px] text-brand-secondary font-mono">
                  Quantified
                </span>
              </div>
              <span className="font-display font-black text-lg text-coral-accent tabular-nums">
                {activeAnalysis.scores?.impact}%
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-charcoal-850/90 border border-brand-border flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-brand-muted block">
                  Cloud & DevOps
                </span>
                <span className="text-[11px] text-brand-secondary font-mono">
                  Infrastructure
                </span>
              </div>
              <span className="font-display font-black text-lg text-brand-warning tabular-nums">
                {activeAnalysis.scores?.devops}%
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-charcoal-850/90 border border-brand-border flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-brand-muted block">
                  ATS Parseability
                </span>
                <span className="text-[11px] text-brand-secondary font-mono">
                  Structure
                </span>
              </div>
              <span className="font-display font-black text-lg text-brand-primary tabular-nums">
                {activeAnalysis.scores?.layout}%
              </span>
            </div>
          </div>

          {/* High-Level AI Executive Intelligence Diagnostic Callout */}
          {(activeAnalysis.aiExecutiveDiagnostic || activeAnalysis.aiImprovementSummary) && (
            <div
              data-testid="ai-executive-diagnostic-banner"
              className="p-4 rounded-2xl bg-charcoal-850/90 border border-coral-accent/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-coral-accent font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {activeAnalysis.aiFixed
                      ? 'HIGH-LEVEL INSIGHT • AI SMART FIX APPLIED'
                      : 'HIGH-LEVEL AI EXECUTIVE DIAGNOSTIC'}
                  </span>
                </div>
                <p className="text-xs text-brand-primary leading-relaxed">
                  {activeAnalysis.aiImprovementSummary || activeAnalysis.aiExecutiveDiagnostic}
                </p>
              </div>
              {!activeAnalysis.aiFixed && (
                <button
                  type="button"
                  onClick={handleAiSmartFix}
                  disabled={isSmartFixing}
                  className="px-4 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-mono font-black shrink-0 flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{isSmartFixing ? 'Fixing...' : 'Auto-Fix Weaknesses with AI'}</span>
                </button>
              )}
            </div>
          )}

          {/* Collapsible Deep-Dive Tools & Advanced Metrics Tab Bar */}
          <div className="space-y-4 pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-2xl bg-charcoal-900/95 border border-brand-border">
              <div
                data-testid="analysis-results-tabs"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  data-testid="analysis-tab-overview"
                  onClick={() => selectTabAndOpenDrawer('overview')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isAdvancedDrawerOpen && activeResultsTab === 'overview'
                      ? 'btn-coral text-charcoal-950 shadow-sm font-black'
                      : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  <span>Skills & Gaps Breakdown</span>
                </button>

                <button
                  type="button"
                  data-testid="analysis-tab-extracted-content"
                  onClick={() => selectTabAndOpenDrawer('extracted-content')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isAdvancedDrawerOpen && activeResultsTab === 'extracted-content'
                      ? 'btn-coral text-charcoal-950 shadow-sm font-black'
                      : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                  }`}
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Extracted Content & Entities</span>
                </button>

                <button
                  type="button"
                  data-testid="analysis-tab-skill-gap"
                  onClick={() => selectTabAndOpenDrawer('skill-gap')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isAdvancedDrawerOpen && activeResultsTab === 'skill-gap'
                      ? 'btn-coral text-charcoal-950 shadow-sm font-black'
                      : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Skill Gap vs. Role</span>
                </button>

                <button
                  type="button"
                  data-testid="analysis-tab-cover-letter"
                  onClick={() => selectTabAndOpenDrawer('cover-letter')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isAdvancedDrawerOpen && activeResultsTab === 'cover-letter'
                      ? 'btn-coral text-charcoal-950 shadow-sm font-black'
                      : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Cover Letter Studio</span>
                </button>

                <button
                  type="button"
                  data-testid="analysis-tab-ats-compatibility"
                  onClick={() => selectTabAndOpenDrawer('ats-compatibility')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isAdvancedDrawerOpen && activeResultsTab === 'ats-compatibility'
                      ? 'btn-coral text-charcoal-950 shadow-sm font-black'
                      : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>ATS Compatibility (ML)</span>
                </button>

                <button
                  type="button"
                  data-testid="analysis-tab-version-history"
                  onClick={() => selectTabAndOpenDrawer('version-history')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isAdvancedDrawerOpen && activeResultsTab === 'version-history'
                      ? 'btn-coral text-charcoal-950 shadow-sm font-black'
                      : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Version History</span>
                </button>
              </div>

              <button
                type="button"
                data-testid="toggle-scanner-advanced-details-btn"
                onClick={() => {
                  playClickSound();
                  setIsAdvancedDrawerOpen((prev) => !prev);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-mono font-bold text-coral-accent shrink-0 cursor-pointer self-end sm:self-center"
              >
                {isAdvancedDrawerOpen ? 'Hide Deep Diagnostics ▲' : 'Inspect Deep Diagnostics ▼'}
              </button>
            </div>

            {/* Collapsible Advanced Tab Content */}
            {isAdvancedDrawerOpen && (
              <div
                data-testid="scanner-advanced-drawer-body"
                className="pt-2 space-y-6 border-t border-brand-border/50"
              >
                {activeResultsTab === 'extracted-content' && (
                  <div
                    data-testid="extracted-content-panel"
                    className="space-y-4 p-4 rounded-2xl bg-charcoal-850/80 border border-brand-border"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-border pb-3">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-coral-accent font-bold">
                          UNIVERSAL DOCUMENT PARSER • AUTHENTIC EXTRACTED ENTITIES
                        </span>
                        <h4 className="font-display font-bold text-base text-brand-primary">
                          Extracted Resume Content & Structured Fields
                        </h4>
                      </div>
                      <button
                        type="button"
                        data-testid="reanalyze-extracted-text-btn"
                        disabled={isAnalyzing || !editableExtractedText.trim()}
                        onClick={() => {
                          runAnalysisWithFileOrText(
                            { name: activeAnalysis.filename || 'edited_resume.txt' },
                            editableExtractedText
                          );
                        }}
                        className="px-4 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-mono font-black flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Re-Analyze Edited Text</span>
                      </button>
                    </div>

                    {/* Extracted Metadata Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-charcoal-900 border border-brand-border">
                        <span className="text-[10px] font-mono uppercase text-brand-muted block">
                          Candidate Name
                        </span>
                        <span className="font-display font-bold text-brand-primary">
                          {activeAnalysis.candidateName}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-charcoal-900 border border-brand-border">
                        <span className="text-[10px] font-mono uppercase text-brand-muted block">
                          Email Address
                        </span>
                        <span className="font-mono text-coral-accent break-all">
                          {activeAnalysis.email || 'Not listed in document'}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-charcoal-900 border border-brand-border">
                        <span className="text-[10px] font-mono uppercase text-brand-muted block">
                          Phone Number
                        </span>
                        <span className="font-mono text-brand-primary">
                          {activeAnalysis.phone || 'Not listed in document'}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-charcoal-900 border border-brand-border">
                        <span className="text-[10px] font-mono uppercase text-brand-muted block">
                          Detected Education & Bullets
                        </span>
                        <span className="font-mono text-emerald-400 font-bold">
                          {(activeAnalysis.educationLines || []).length} Edu •{' '}
                          {(activeAnalysis.extractedBullets || []).length} Bullets
                        </span>
                      </div>
                    </div>

                    {/* Education Lines if present */}
                    {Array.isArray(activeAnalysis.educationLines) &&
                      activeAnalysis.educationLines.length > 0 && (
                        <div className="p-3 rounded-xl bg-charcoal-900/90 border border-brand-border space-y-1">
                          <span className="text-[10px] font-mono uppercase text-coral-accent font-bold block">
                            Extracted Academic Credentials
                          </span>
                          {activeAnalysis.educationLines.map((edu, idx) => (
                            <p key={idx} className="text-xs font-mono text-brand-primary">
                              • {edu}
                            </p>
                          ))}
                        </div>
                      )}

                    {/* Editable Raw Text Box */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label className="font-mono font-bold text-brand-secondary">
                          Extracted Plain Text (Editable — refine and click Re-Analyze above)
                        </label>
                        <span className="font-mono text-[11px] text-brand-muted">
                          {editableExtractedText.length} chars
                        </span>
                      </div>
                      <textarea
                        rows={10}
                        data-testid="extracted-resume-text-editor"
                        value={editableExtractedText}
                        onChange={(e) => setEditableExtractedText(e.target.value)}
                        className="w-full p-3.5 rounded-xl glass-input text-xs font-mono text-brand-primary leading-relaxed resize-y focus:border-coral-accent/60"
                      />
                    </div>
                  </div>
                )}

                {activeResultsTab === 'overview' && (
                  <div className="space-y-6" data-testid="analysis-overview-content">
                    {/* Two Column Layout: Key Skills vs Identified Gaps */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Left Column: Key Skills Highlighted */}
                      <div className="lg:col-span-6 space-y-3">
                        <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                          <div className="flex items-center gap-2">
                            <Code className="w-4 h-4 text-emerald-400" />
                            <h4 className="font-display font-bold text-base text-brand-primary">
                              Key Skills Highlighted
                            </h4>
                          </div>
                          <span className="text-xs font-mono font-bold text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                            {activeAnalysis.skills?.count} Verified
                          </span>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {['all', 'languages', 'frameworks', 'cloud_devops', 'databases'].map(
                            (cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setActiveSkillCategory(cat)}
                                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] capitalize transition-all cursor-pointer ${
                                  activeSkillCategory === cat
                                    ? 'btn-coral text-white dark:text-charcoal-950 font-bold shadow'
                                    : 'bg-charcoal-850 text-brand-secondary hover:text-brand-primary border border-brand-border'
                                }`}
                              >
                                {cat.replace('_', ' ')}
                              </button>
                            )
                          )}
                        </div>

                        {/* Skills Badges Grid */}
                        <div className="flex flex-wrap gap-2 p-4 rounded-2xl bg-charcoal-850/60 border border-brand-border min-h-[120px]">
                          {(activeSkillCategory === 'all'
                            ? activeAnalysis.skills?.all || []
                            : activeAnalysis.skills?.categorized?.[activeSkillCategory] || []
                          ).map((skill, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-charcoal-800 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-semibold shadow-sm"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span>{skill}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Right Column: Potential Gaps & Areas to Strengthen */}
                      <div className="lg:col-span-6 space-y-3">
                        <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-400" />
                            <h4 className="font-display font-bold text-base text-brand-primary">
                              Potential Gaps & Areas to Strengthen
                            </h4>
                          </div>
                          <span className="text-xs font-mono font-bold text-amber-400 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20">
                            {activeAnalysis.gapsCount} Found
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {(activeAnalysis.gaps || []).map((gap, idx) => (
                            <div
                              key={gap.id || idx}
                              className="p-3.5 rounded-2xl bg-charcoal-850/80 border border-brand-border hover:border-amber-500/30 transition-all space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display font-bold text-xs sm:text-sm text-brand-primary">
                                  {gap.title}
                                </span>
                                <span
                                  className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded ${
                                    gap.severity === 'High'
                                      ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  }`}
                                >
                                  {gap.severity} Priority
                                </span>
                              </div>

                              <p className="text-xs text-brand-secondary leading-relaxed">
                                {gap.description}
                              </p>

                              <div className="pt-1.5 border-t border-brand-border/40 text-[11px] text-coral-accent font-medium flex items-start gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-coral-accent shrink-0 mt-0.5" />
                                <span>
                                  <strong>Fix:</strong> {gap.recommendation}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* High Impact STAR Method Rewrite Sample */}
                    {activeAnalysis.sampleRewrite && (
                      <div className="p-4 rounded-2xl bg-charcoal-850/90 border border-coral-accent/30 space-y-2.5">
                        <div className="flex items-center gap-2 text-coral-accent font-mono text-xs font-bold uppercase tracking-wider">
                          <Sparkles className="w-4 h-4 text-coral-accent" />
                          <span>STAR Method Impact Rewrite Example</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                          <div className="p-3 rounded-xl bg-charcoal-900 border border-rose-500/20 space-y-1">
                            <span className="text-[10px] text-rose-400 uppercase font-bold block">
                              Before (Passive / Unquantified):
                            </span>
                            <p className="text-brand-muted leading-relaxed">
                              "{activeAnalysis.sampleRewrite.before}"
                            </p>
                          </div>

                          <div className="p-3 rounded-xl bg-charcoal-900 border border-emerald-500/20 space-y-1">
                            <span className="text-[10px] text-emerald-400 uppercase font-bold block">
                              After (Quantified STAR Result):
                            </span>
                            <p className="text-emerald-300 leading-relaxed font-semibold">
                              "{activeAnalysis.sampleRewrite.after}"
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeResultsTab === 'skill-gap' && (
                  <SkillGapTabPanel
                    resumeAnalysis={activeAnalysis}
                    showToast={showToast}
                  />
                )}

                {activeResultsTab === 'cover-letter' && (
                  <CoverLetterGeneratorPanel
                    resumeAnalysis={activeAnalysis}
                    showToast={showToast}
                  />
                )}

                {activeResultsTab === 'ats-compatibility' && (
                  <AtsCompatibilityMlModule
                    activeResume={activeAnalysis}
                    onResumeVersionUpdated={(savedVer) => {
                      setCurrentAnalysis(savedVer);
                      if (onAnalysisComplete) onAnalysisComplete(savedVer);
                    }}
                    showToast={showToast}
                  />
                )}

                {activeResultsTab === 'version-history' && (
                  <ResumeVersionHistoryTab
                    activeResume={activeAnalysis}
                    onSelectOrRestoreResume={(restored) => {
                      setCurrentAnalysis(restored);
                      if (onAnalysisComplete) onAnalysisComplete(restored);
                    }}
                    showToast={showToast}
                  />
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}

