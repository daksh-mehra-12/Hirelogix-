import React, { useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  ScanLine,
  RefreshCw,
  AlertCircle,
  Zap,
  ArrowRight,
  History,
  Tag
} from 'lucide-react';
import ResumeFileInput from './ResumeFileInput';
import { computeHolographicScanSnapshot } from '../../utils/holographicScanTelemetry';
import { RESUME_TAG_PRESETS, toggleTagOnList } from '../../utils/resumeTagsAndTheme';
import { playClickSound } from '../../services/sound';

export interface ExtractionMetadata {
  filename?: string;
  format?: string;
  byteLength?: number;
  charCount?: number;
  wordCount?: number;
  lineCount?: number;
  sectionsDetected?: string[];
  previewLines?: string[];
  extractionMethod?: string;
  processingMs?: number;
}

export interface ResumeScanDashboardPanelProps {
  inputMode: 'upload' | 'text';
  onChangeInputMode: (mode: 'upload' | 'text') => void;
  selectedFile: File | null;
  onSelectFile: (file: File, format: 'pdf' | 'docx') => void;
  onClearFile: () => void;
  pastedText: string;
  onChangePastedText: (value: string) => void;
  uploadTags: string[];
  onChangeUploadTags: (updater: (prev: string[]) => string[]) => void;
  isScanning: boolean;
  scanProgress: number;
  scanMode: 'analysis' | 'smart-fix';
  scanError: string | null;
  activeFilename: string;
  extractedText: string;
  extractionMeta: ExtractionMetadata | null;
  hasCompletedResult: boolean;
  sessionsCount?: number;
  onOpenHistory?: () => void;
  onAnalyzeSubmit: () => void;
  onReplayScan?: () => void;
}

export default function ResumeScanDashboardPanel({
  inputMode,
  onChangeInputMode,
  selectedFile,
  onSelectFile,
  onClearFile,
  pastedText,
  onChangePastedText,
  uploadTags,
  onChangeUploadTags,
  isScanning,
  scanProgress,
  scanMode,
  scanError,
  activeFilename,
  extractedText,
  extractionMeta,
  hasCompletedResult,
  sessionsCount = 0,
  onOpenHistory,
  onAnalyzeSubmit,
  onReplayScan
}: ResumeScanDashboardPanelProps) {
  const [copiedText, setCopiedText] = useState(false);

  const effectiveProgress = isScanning
    ? Math.max(4, Math.min(100, Math.round(scanProgress)))
    : hasCompletedResult
    ? 100
    : 0;

  const snapshot = computeHolographicScanSnapshot(
    effectiveProgress,
    activeFilename || selectedFile?.name || 'resume.pdf',
    extractedText || pastedText
  );

  const wordCount =
    extractionMeta?.wordCount ??
    (extractedText ? extractedText.trim().split(/\s+/).filter(Boolean).length : 0);
  const lineCount =
    extractionMeta?.lineCount ??
    (extractedText ? extractedText.split(/\r?\n/).filter((l) => l.trim()).length : 0);
  const sectionsDetected = Array.isArray(extractionMeta?.sectionsDetected)
    ? extractionMeta.sectionsDetected
    : [];

  const statusText = isScanning
    ? scanMode === 'smart-fix'
      ? 'Optimizing Resume'
      : 'Scanning Document'
    : scanError
    ? 'Extraction Error'
    : hasCompletedResult
    ? 'Extraction Complete'
    : 'Ready to Scan';

  const handleCopyExtractedText = async () => {
    if (!extractedText) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <section
      data-testid="resume-scan-dashboard-layout"
      aria-label="Resume Upload and Holographic Scanning Dashboard"
      className={`p-6 sm:p-7 rounded-3xl glass-panel border shadow-xl relative overflow-hidden transition-colors duration-300 ${
        isScanning ? 'border-coral-accent/60' : 'border-brand-border'
      }`}
    >
      {/* Top Section Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-brand-border">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-brand-muted font-mono">
            <span className="text-coral-accent font-semibold">Resume Ingestion &amp; Scanner</span>
            <span aria-hidden="true">·</span>
            <span>PDF &amp; DOCX Backend Extraction</span>
          </div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-brand-primary tracking-tight">
            Upload Resume &amp; Live Holographic Scan
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenHistory && (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onOpenHistory();
              }}
              className="px-3.5 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-semibold text-brand-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <History className="w-3.5 h-3.5 text-coral-accent" />
              <span className="tabular-nums">History ({sessionsCount})</span>
            </button>
          )}

          <div
            role="tablist"
            aria-label="Resume input method"
            className="flex items-center p-1 rounded-xl bg-charcoal-850 border border-brand-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'upload'}
              data-testid="toggle-upload-mode-btn"
              onClick={() => {
                playClickSound();
                onChangeInputMode('upload');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                inputMode === 'upload'
                  ? 'btn-coral text-charcoal-950'
                  : 'text-brand-secondary hover:text-brand-primary'
              }`}
            >
              Upload PDF / DOCX
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'text'}
              data-testid="toggle-paste-mode-btn"
              onClick={() => {
                playClickSound();
                onChangeInputMode('text');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                inputMode === 'text'
                  ? 'btn-coral text-charcoal-950'
                  : 'text-brand-secondary hover:text-brand-primary'
              }`}
            >
              Paste Text
            </button>
          </div>
        </div>
      </div>

      {/* Balanced 2-Column SaaS Dashboard Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 items-stretch">
        {/* LEFT COLUMN: File Input, Tags, Primary Submit & Extracted Text Preview */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-4">
            {inputMode === 'upload' ? (
              <ResumeFileInput
                selectedFile={selectedFile}
                onFileValidated={onSelectFile}
                onClearFile={onClearFile}
                isProcessing={isScanning}
                externalError={scanError}
              />
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-brand-secondary">
                  <label htmlFor="paste-resume-textarea" className="font-semibold text-brand-primary">
                    Resume Plain Text
                  </label>
                  <span className="font-mono text-[11px] text-brand-muted tabular-nums">
                    {pastedText.length} characters
                  </span>
                </div>
                <textarea
                  id="paste-resume-textarea"
                  data-testid="paste-resume-textarea"
                  rows={6}
                  value={pastedText}
                  onChange={(e) => onChangePastedText(e.target.value)}
                  placeholder="Paste candidate resume text, project summaries, and technical skills here..."
                  className="w-full p-3.5 rounded-2xl glass-input text-xs font-mono text-brand-primary placeholder:text-brand-muted resize-none"
                />
              </div>
            )}

            {/* Document Tag Selector */}
            <div
              data-testid="upload-initial-tags-picker"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="text-xs font-medium text-brand-muted inline-flex items-center gap-1 mr-1">
                <Tag className="w-3.5 h-3.5 text-coral-accent" />
                <span>Tags:</span>
              </span>
              {RESUME_TAG_PRESETS.map((preset) => {
                const isSelected = uploadTags.includes(preset.label);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`upload-tag-option-${preset.label}`}
                    onClick={() => {
                      playClickSound();
                      onChangeUploadTags((prev) => toggleTagOnList(prev, preset.label));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-coral-accent/15 border-coral-accent/50 text-coral-accent'
                        : 'bg-charcoal-850 text-brand-secondary border-brand-border hover:text-brand-primary'
                    }`}
                  >
                    {isSelected ? `✓ ${preset.label}` : preset.label}
                  </button>
                );
              })}
            </div>

            {/* Extracted Text Output Preview */}
            {extractedText && (
              <div
                data-testid="extracted-text-preview-card"
                className="rounded-2xl bg-charcoal-900/90 border border-brand-border p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-brand-primary">
                      Extracted Document Text
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-brand-muted tabular-nums mt-0.5">
                      <span>{wordCount} words</span>
                      <span aria-hidden="true">·</span>
                      <span>{lineCount} lines</span>
                      {extractionMeta?.format && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{extractionMeta.format.toUpperCase()}</span>
                        </>
                      )}
                      {extractionMeta?.processingMs && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{extractionMeta.processingMs} ms</span>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyExtractedText}
                    aria-label="Copy extracted resume text"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-[11px] font-medium text-brand-secondary hover:text-brand-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedText ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Text</span>
                      </>
                    )}
                  </button>
                </div>

                {sectionsDetected.length > 0 && (
                  <p className="text-[11px] text-brand-secondary">
                    <span className="text-brand-muted">Detected sections: </span>
                    {sectionsDetected.join(' · ')}
                  </p>
                )}

                <pre
                  data-testid="extracted-text-preview-body"
                  className="max-h-36 overflow-y-auto rounded-xl bg-charcoal-950/75 border border-brand-border/70 p-3 text-[11px] font-mono text-brand-secondary whitespace-pre-wrap break-words leading-relaxed"
                >
                  {extractedText}
                </pre>
              </div>
            )}
          </div>

          {/* Primary Action Row */}
          <div className="pt-3 border-t border-brand-border/70 flex flex-wrap items-center justify-between gap-3">
            {hasCompletedResult && onReplayScan && !isScanning ? (
              <button
                type="button"
                data-testid="replay-holographic-scan-btn"
                onClick={() => {
                  playClickSound();
                  onReplayScan();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-semibold text-brand-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ScanLine className="w-3.5 h-3.5 text-coral-accent" />
                <span>Re-scan Document</span>
              </button>
            ) : (
              <span className="text-xs text-brand-muted">
                Backend text extraction &amp; ATS analysis
              </span>
            )}

            <button
              type="button"
              data-testid="analyze-resume-submit-btn"
              disabled={
                isScanning ||
                (inputMode === 'upload' && !selectedFile) ||
                (inputMode === 'text' && !pastedText.trim())
              }
              onClick={onAnalyzeSubmit}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl btn-coral text-xs font-bold text-charcoal-950 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:pointer-events-none"
            >
              {isScanning ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-charcoal-950" />
                  <span>Scanning Resume...</span>
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5 text-charcoal-950" />
                  <span>
                    {inputMode === 'upload' ? 'Extract & Scan Resume' : 'Analyze Resume Text'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Holographic Scan Progress Viewport (Uses index.css classes) */}
        <div
          data-testid="holographic-scan-progress-panel"
          data-scan-state={isScanning ? 'scanning' : scanError ? 'error' : hasCompletedResult ? 'complete' : 'idle'}
          role="region"
          aria-label="Holographic Resume Scanning Progress"
          aria-live="polite"
          className={`lg:col-span-7 relative rounded-2xl bg-charcoal-900/95 border p-5 sm:p-6 flex flex-col justify-between gap-5 overflow-hidden transition-colors duration-300 ${
            isScanning
              ? 'border-coral-accent/60'
              : scanError
              ? 'border-brand-danger/50'
              : 'border-brand-border'
          }`}
        >
          {/* Coordinate Grid Backdrop from index.css */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 holo-grid-backdrop transition-opacity duration-300 ${
              isScanning ? 'opacity-70' : 'opacity-30'
            }`}
          />

          {/* Top Status & Optical Reticle Header */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-brand-border/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full border ${
                    isScanning
                      ? 'border-coral-accent border-t-transparent holo-ring-spin'
                      : hasCompletedResult
                      ? 'border-emerald-500/60'
                      : 'border-brand-border-dark'
                  }`}
                />
                <ScanLine
                  className={`w-3.5 h-3.5 ${
                    isScanning
                      ? 'text-coral-accent'
                      : hasCompletedResult
                      ? 'text-emerald-400'
                      : 'text-brand-muted'
                  }`}
                />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-brand-muted font-mono">
                  <span
                    className={`font-semibold ${
                      isScanning
                        ? 'text-coral-accent'
                        : scanError
                        ? 'text-brand-danger'
                        : hasCompletedResult
                        ? 'text-emerald-400'
                        : 'text-brand-secondary'
                    }`}
                  >
                    {statusText}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[200px]">{snapshot.documentLabel}</span>
                </div>
                <h3 className="font-display font-bold text-base text-brand-primary leading-snug">
                  {isScanning
                    ? snapshot.activeStage.title
                    : scanError
                    ? 'Document scan could not complete'
                    : hasCompletedResult
                    ? 'Resume extracted and indexed'
                    : 'Holographic Scan Chamber Standby'}
                </h3>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span
                data-testid="holo-scan-progress-percentage"
                className="font-mono font-bold text-xl text-coral-accent tabular-nums"
              >
                {effectiveProgress}%
              </span>
            </div>
          </div>

          {/* Center: Projected Document Optical Chamber + Sweeping Laser Beam */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
            {/* Optical Document Frame */}
            <div
              data-testid="holographic-document-chamber"
              className="sm:col-span-6 relative rounded-xl bg-charcoal-950/90 border border-coral-accent/35 p-3.5 flex flex-col justify-between min-h-[215px] overflow-hidden"
            >
              {/* Corner Registration Brackets */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-coral-accent/80 rounded-tl-xs"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-coral-accent/80 rounded-tr-xs"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-coral-accent/80 rounded-bl-xs"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-coral-accent/80 rounded-br-xs"
              />

              {/* Holographic Laser Sweep using .holo-laser-sweep & .scanline-beam from index.css */}
              {isScanning && (
                <div
                  data-testid="holo-laser-beam-active"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1.5 top-0 h-16 holo-laser-sweep z-20"
                >
                  <div className="w-full h-12 bg-gradient-to-b from-transparent via-coral-accent/15 to-coral-accent/35" />
                  <div className="w-full h-[2px] scanline-beam" />
                </div>
              )}

              {/* Subtle Standby Beam when idle so chamber looks calibrated */}
              {!isScanning && !hasCompletedResult && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 h-px scanline-beam opacity-35"
                />
              )}

              <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b border-brand-border/60">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-brand-primary truncate">
                  <FileText className="w-3.5 h-3.5 text-coral-accent shrink-0" />
                  <span className="truncate">{snapshot.documentLabel}</span>
                </span>
                <span className="text-[10px] font-mono text-brand-muted tabular-nums shrink-0">
                  {isScanning
                    ? `Stage ${snapshot.activeStage.stepCode}/04`
                    : hasCompletedResult
                    ? 'Verified'
                    : 'Standby'}
                </span>
              </div>

              {/* Projected Document Lines */}
              <div className="relative z-10 py-2.5 space-y-1.5 my-auto">
                {snapshot.previewLines.slice(0, 5).map((line, idx) => {
                  const isScanned =
                    hasCompletedResult || (isScanning && idx < snapshot.highlightedLineIndex);
                  const isCurrent = isScanning && idx === snapshot.highlightedLineIndex;
                  return (
                    <div
                      key={`${idx}-${line.slice(0, 14)}`}
                      className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono flex items-center justify-between gap-2 transition-colors duration-200 ${
                        isCurrent
                          ? 'bg-coral-accent/15 border-coral-accent/55 text-brand-primary'
                          : isScanned
                          ? 'bg-emerald-500/10 border-emerald-500/25 text-brand-secondary'
                          : 'bg-charcoal-900/70 border-brand-border/50 text-brand-muted'
                      }`}
                    >
                      <span className="truncate">{line}</span>
                      {isScanned && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                    </div>
                  );
                })}
              </div>

              <div className="relative z-10 pt-2 border-t border-brand-border/60 flex items-center justify-between text-[10px] font-mono text-brand-muted">
                <span>Optical Text Layer</span>
                <span className="tabular-nums">
                  {wordCount > 0 ? `${wordCount} words` : 'Awaiting file'}
                </span>
              </div>
            </div>

            {/* 4-Stage Pipeline Status Cards (with .holo-card-scan-sweep when active) */}
            <div
              data-testid="holographic-scan-stages"
              className="sm:col-span-6 grid grid-cols-1 gap-2"
            >
              {snapshot.stages.map((stage, idx) => {
                const isDone =
                  !scanError && (hasCompletedResult || (isScanning && stage.status === 'complete'));
                const isActive = isScanning && stage.status === 'scanning';
                return (
                  <div
                    key={stage.id}
                    data-stage-status={isDone ? 'complete' : isActive ? 'scanning' : 'pending'}
                    className={`relative overflow-hidden px-3 py-2.5 rounded-xl border transition-colors duration-200 flex items-center justify-between gap-2.5 ${
                      isActive
                        ? 'bg-coral-accent/12 border-coral-accent/55 text-brand-primary'
                        : isDone
                        ? 'bg-charcoal-950/75 border-emerald-500/35 text-brand-primary'
                        : 'bg-charcoal-950/50 border-brand-border/70 text-brand-muted'
                    }`}
                  >
                    {isActive && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-10 holo-card-scan-sweep"
                        style={{ animationDelay: `${idx * 0.15}s` }}
                      >
                        <div className="w-full h-8 bg-gradient-to-b from-transparent via-coral-accent/10 to-coral-accent/25" />
                        <div className="w-full h-[1.5px] scanline-beam" />
                      </div>
                    )}

                    <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${
                          isDone
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : isActive
                            ? 'bg-coral-accent text-charcoal-950'
                            : 'bg-charcoal-850 text-brand-muted'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : stage.stepCode}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{stage.label}</p>
                        <p className="text-[11px] text-brand-muted truncate">{stage.title}</p>
                      </div>
                    </div>

                    <span className="relative z-10 text-[10px] font-mono shrink-0">
                      {isDone ? (
                        <span className="text-emerald-400">Done</span>
                      ) : isActive ? (
                        <span className="text-coral-accent">Active</span>
                      ) : (
                        <span>Queued</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom: Accessible Progress Bar with .holo-shimmer-sweep */}
          <div className="relative z-10 space-y-2 pt-2 border-t border-brand-border/70">
            <div className="flex items-center justify-between text-xs">
              <span className="text-brand-secondary font-medium">
                {isScanning
                  ? snapshot.activeStage.detail
                  : scanError
                  ? 'Upload a valid PDF or DOCX resume to retry extraction'
                  : hasCompletedResult
                  ? 'Backend text extraction and ATS scoring synced to workspace'
                  : 'Upload a PDF or DOCX resume to start holographic text extraction'}
              </span>
              <span className="font-mono font-semibold text-brand-primary tabular-nums shrink-0 ml-2">
                {effectiveProgress}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Resume Scanning Progress"
              aria-valuenow={effectiveProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              data-testid="resume-scanning-progress-bar"
              className="w-full h-2.5 rounded-full bg-charcoal-850 border border-brand-border overflow-hidden p-0.5"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ease-out relative overflow-hidden ${
                  scanError
                    ? 'bg-brand-danger'
                    : hasCompletedResult && !isScanning
                    ? 'bg-emerald-500'
                    : 'bg-coral-accent'
                }`}
                style={{ width: `${effectiveProgress > 0 ? Math.max(6, effectiveProgress) : 0}%` }}
              >
                {isScanning && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 holo-shimmer-sweep bg-gradient-to-r from-transparent via-white/45 to-transparent"
                  />
                )}
              </div>
            </div>

            {scanError && (
              <div className="flex items-center gap-1.5 text-xs text-brand-danger pt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{scanError}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
