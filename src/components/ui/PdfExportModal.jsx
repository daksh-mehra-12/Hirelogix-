import React, { useState, useEffect, useMemo } from 'react';
import {
  FileDown,
  Image as ImageIcon,
  X,
  CheckSquare,
  Square,
  Sparkles,
  Grid,
  TrendingUp,
  AlertTriangle,
  BarChart3,
  Wand2,
  FileText,
  SlidersHorizontal,
  LayoutTemplate,
  Briefcase,
  Minimize2,
  Layers,
  Eye,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import {
  DEFAULT_PDF_EXPORT_OPTIONS,
  PDF_REPORT_TEMPLATES,
  EXPORT_FILE_FORMATS,
  formatAnalysisForPdf,
  exportAnalysisReport
} from '../../utils/resumeAnalytics';

const TEMPLATE_CARDS = [
  {
    id: 'minimalist',
    label: 'Minimalist',
    tagline: 'Clean Monochrome · 1-Page Skim',
    description: 'Light slate header, hairline dividers, and compact essentials for rapid recruiter review.',
    icon: Minimize2,
    swatchBg: 'bg-slate-100 border-slate-300 text-slate-900',
    accentBar: 'bg-slate-800'
  },
  {
    id: 'detailed',
    label: 'Detailed',
    tagline: 'Full Technical Audit · D3 Matrix',
    description: 'High-contrast charcoal header with coral accents, D3 heatmap coverage, trends, and STAR rewrites.',
    icon: Layers,
    swatchBg: 'bg-[#121316] border-orange-500/40 text-white',
    accentBar: 'bg-[#FF6B4A]'
  },
  {
    id: 'executive',
    label: 'Executive',
    tagline: 'Boardroom Navy & Gold Brief',
    description: 'Formal navy & gold presentation with serif headings and an Executive Leadership Readiness Brief.',
    icon: Briefcase,
    swatchBg: 'bg-slate-900 border-amber-500/50 text-white',
    accentBar: 'bg-amber-500'
  }
];

const FORMAT_OPTIONS = [
  {
    id: 'pdf',
    label: 'PDF Document (.pdf)',
    shortLabel: 'PDF',
    badge: 'Vector A4',
    icon: FileText
  },
  {
    id: 'png',
    label: 'High-Res PNG (.png)',
    shortLabel: 'PNG Image',
    badge: '2x Lossless',
    icon: ImageIcon
  },
  {
    id: 'jpeg',
    label: 'High-Res JPEG (.jpg)',
    shortLabel: 'JPEG Image',
    badge: '95% HQ',
    icon: ImageIcon
  }
];

const SECTION_CONFIGS = [
  {
    key: 'includeSkillHighlights',
    label: 'Key Skill Highlights & Verified Stack',
    description: 'Extracted technical competencies, frameworks, and tools verified during ATS parsing.',
    icon: Sparkles
  },
  {
    key: 'includeIndustryHeatmap',
    label: 'Industry Requirements Heatmap Matrix',
    description: 'Domain-level D3 skill coverage matrix across Frontend, Backend, Cloud, AI/Data, and Architecture.',
    icon: Grid
  },
  {
    key: 'includeScoreTrends',
    label: 'Score Trends Over Time',
    description: 'Chronological ATS score trajectory, baseline vs. latest delta, and session history table.',
    icon: TrendingUp
  },
  {
    key: 'includeExecutiveSummary',
    label: 'Multidimensional Score Breakdown',
    description: 'Horizontal bar visualization for Technical Depth, Quantified Impact, Cloud, Layout, and Keywords.',
    icon: BarChart3
  },
  {
    key: 'includeGapAssessment',
    label: 'Gap Assessments & Fix Recommendations',
    description: 'Prioritized High/Medium severity skill gaps and actionable recruiter recommendations.',
    icon: AlertTriangle
  },
  {
    key: 'includeStarRewrites',
    label: 'High-Impact STAR Bullet Rewrites',
    description: 'Before-and-after bullet point upgrades with quantified metrics and action verbs.',
    icon: Wand2
  }
];

export default function PdfExportModal({
  isOpen,
  onClose,
  targetResume,
  scanHistory = [],
  showToast
}) {
  const [options, setOptions] = useState({ ...DEFAULT_PDF_EXPORT_OPTIONS });
  const [exportFormat, setExportFormat] = useState('pdf'); // 'pdf' | 'png' | 'jpeg'
  const [customTitle, setCustomTitle] = useState('HireLogix — Resume & ATS Intelligence Report');
  const [previewZoom, setPreviewZoom] = useState('fit'); // 'fit' | 'actual'
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setOptions({ ...DEFAULT_PDF_EXPORT_OPTIONS });
      setExportFormat('pdf');
    }
  }, [isOpen, targetResume]);

  const previewMeta = useMemo(() => {
    if (!targetResume) return null;
    return formatAnalysisForPdf(targetResume, {
      ...options,
      exportFormat,
      scanHistory,
      customReportTitle: customTitle
    });
  }, [targetResume, options, exportFormat, scanHistory, customTitle]);

  if (!isOpen || !targetResume || !previewMeta) return null;

  const selectedCount = SECTION_CONFIGS.filter((s) => Boolean(options[s.key])).length;
  const activeTemplateId = options.template || 'detailed';
  const activeTemplateConfig =
    PDF_REPORT_TEMPLATES[activeTemplateId] || PDF_REPORT_TEMPLATES.detailed;
  const activeFormatConfig =
    EXPORT_FILE_FORMATS[exportFormat] || EXPORT_FILE_FORMATS.pdf;
  const liveModel = previewMeta.livePreviewModel;

  const handleSelectTemplate = (templateId) => {
    const tpl = PDF_REPORT_TEMPLATES[templateId] || PDF_REPORT_TEMPLATES.detailed;
    setOptions((prev) => ({
      ...prev,
      template: tpl.id,
      ...(tpl.recommendedSections || {})
    }));
  };

  const handleToggleSection = (key) => {
    setOptions((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSelectAll = () => {
    setOptions((prev) => ({
      ...prev,
      includeExecutiveSummary: true,
      includeSkillHighlights: true,
      includeIndustryHeatmap: true,
      includeScoreTrends: true,
      includeGapAssessment: true,
      includeStarRewrites: true
    }));
  };

  const handleSelectEssentialOnly = () => {
    setOptions((prev) => ({
      ...prev,
      includeExecutiveSummary: true,
      includeSkillHighlights: true,
      includeIndustryHeatmap: true,
      includeScoreTrends: false,
      includeGapAssessment: true,
      includeStarRewrites: false
    }));
  };

  const handleExecuteExport = (formatOverride = null) => {
    if (selectedCount === 0) {
      if (showToast) {
        showToast('Please enable at least one report section before exporting.', 'error');
      }
      return;
    }

    const chosenFormat = formatOverride || exportFormat;
    if (formatOverride && formatOverride !== exportFormat) {
      setExportFormat(formatOverride);
    }

    try {
      setIsGenerating(true);
      const report = exportAnalysisReport(targetResume, {
        ...options,
        exportFormat: chosenFormat,
        scanHistory,
        customReportTitle: customTitle
      });
      if (showToast) {
        showToast(
          `Exported ${report.templateConfig.label} ${report.formatConfig.shortLabel}: ${report.safeFilename} (${selectedCount} sections)`,
          'success'
        );
      }
      onClose();
    } catch {
      if (showToast) {
        showToast('Unable to generate export document. Please try again.', 'error');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // Determine section numbers for real-time live document sheet
  const getSectionNumber = (secId) => {
    const found = liveModel.orderedSections.find((s) => s.id === secId);
    return found ? found.number : 1;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Configure PDF & High-Res Image Export Report"
      data-testid="pdf-export-modal"
    >
      <div className="glass-panel w-full max-w-6xl rounded-2xl border border-gray-300 dark:border-white/15 bg-white dark:bg-[#0B0F19] shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between bg-gray-50/80 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Export Studio — PDF & High-Resolution Image Report
                </h2>
                <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  · {activeTemplateConfig.label} Template · {activeFormatConfig.shortLabel} · {selectedCount}/{SECTION_CONFIGS.length} Sections
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Configure template style, toggle sections, and preview the live document in real-time for{' '}
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {previewMeta.candidateName}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF Export Modal"
            data-testid="close-pdf-modal-btn"
            className="p-2 rounded-lg text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-200/60 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split-Pane Studio Body: Left Controls + Right Real-Time Live Document Preview Window */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-gray-200 dark:divide-white/10">
          {/* LEFT PANE: Template, Format, Title & Section Toggles */}
          <div className="lg:col-span-7 p-6 space-y-5 overflow-y-auto">
            {/* 1. Visual Template Selector (Minimalist, Detailed, Executive) */}
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label
                  htmlFor="pdf-template-select"
                  className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 flex items-center gap-1.5"
                >
                  <LayoutTemplate className="w-4 h-4 text-indigo-500" />
                  <span>1. Choose Report Visual Template</span>
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400">Quick Select:</span>
                  <select
                    id="pdf-template-select"
                    aria-label="Report Visual Template"
                    data-testid="pdf-template-select"
                    value={activeTemplateId}
                    onChange={(e) => handleSelectTemplate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-white/5 border border-gray-300 dark:border-white/15 text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="minimalist">Minimalist (Clean Monochrome)</option>
                    <option value="detailed">Detailed (Full Technical Audit)</option>
                    <option value="executive">Executive (Boardroom Navy & Gold)</option>
                  </select>
                </div>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                role="radiogroup"
                aria-label="PDF Visual Style Templates"
              >
                {TEMPLATE_CARDS.map((tpl) => {
                  const IconComp = tpl.icon;
                  const isSelected = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-testid={`pdf-template-card-${tpl.id}`}
                      onClick={() => handleSelectTemplate(tpl.id)}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50/80 dark:bg-indigo-500/15 border-indigo-500 dark:border-indigo-400 shadow-md ring-1 ring-indigo-500/40'
                          : 'bg-gray-50/70 dark:bg-white/[0.02] border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="space-y-1.5 w-full">
                        <div
                          className={`w-full h-6 rounded-md border overflow-hidden flex flex-col justify-between p-1 ${tpl.swatchBg}`}
                        >
                          <div className={`w-1/2 h-1 rounded-full ${tpl.accentBar}`} />
                          <div className="flex items-center justify-between">
                            <span className="text-[8px] font-mono uppercase tracking-wider opacity-85">
                              {tpl.label}
                            </span>
                            <span className="text-[8px] font-bold">
                              {previewMeta.overallScore}/100
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1">
                            <IconComp className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            {tpl.label}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                              Active
                            </span>
                          )}
                        </div>

                        <p className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                          {tpl.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Export File Format Selector (PDF, High-Res PNG, High-Res JPEG) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-indigo-500" />
                  <span>2. Export File Format (PDF, PNG, or JPEG)</span>
                </span>
                <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                  {activeFormatConfig.resolutionLabel}
                </span>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                role="radiogroup"
                aria-label="Export File Format"
                data-testid="export-format-selector"
              >
                {FORMAT_OPTIONS.map((fmt) => {
                  const FmtIcon = fmt.icon;
                  const isSelected = exportFormat === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-testid={`export-format-btn-${fmt.id}`}
                      onClick={() => setExportFormat(fmt.id)}
                      className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500 text-gray-900 dark:text-white shadow-sm'
                          : 'bg-gray-50/70 dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FmtIcon
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? 'text-emerald-500' : 'text-gray-400'
                          }`}
                        />
                        <div className="truncate">
                          <div className="text-xs font-bold truncate">{fmt.label}</div>
                          <div className="text-[10px] font-mono text-gray-500 dark:text-gray-400">
                            {fmt.badge}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Report Document Title */}
            <div>
              <label
                htmlFor="pdf-custom-title-input"
                className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5"
              >
                3. Report Document Title
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="pdf-custom-title-input"
                  data-testid="pdf-custom-title-input"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  placeholder="HireLogix — Resume & ATS Intelligence Report"
                />
              </div>
            </div>

            {/* 4. Section Toggles Grid */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  4. Included Report Sections
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    data-testid="pdf-preset-all-btn"
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 transition-colors cursor-pointer"
                  >
                    Select All (6)
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectEssentialOnly}
                    data-testid="pdf-preset-essential-btn"
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 transition-colors cursor-pointer"
                  >
                    Skills & Heatmap Preset
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="group" aria-label="PDF Report Sections">
                {SECTION_CONFIGS.map((section) => {
                  const IconComponent = section.icon;
                  const isChecked = Boolean(options[section.key]);
                  return (
                    <label
                      key={section.key}
                      htmlFor={`pdf-toggle-${section.key}`}
                      data-testid={`pdf-toggle-card-${section.key}`}
                      className={`cursor-pointer p-3 rounded-xl border transition-all flex items-start gap-2.5 select-none ${
                        isChecked
                          ? 'bg-indigo-50/60 dark:bg-indigo-500/10 border-indigo-500/50 dark:border-indigo-400/40 shadow-sm'
                          : 'bg-gray-50/60 dark:bg-white/[0.02] border-gray-200 dark:border-white/10 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <input
                        id={`pdf-toggle-${section.key}`}
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleSection(section.key)}
                        className="sr-only"
                      />
                      <div className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                          <IconComponent className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          {section.label}
                        </span>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">
                          {section.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT PANE: Real-Time Live Document Preview Window */}
          <div
            data-testid="pdf-live-preview-window"
            className="lg:col-span-5 bg-gray-100/90 dark:bg-[#070A12] p-5 flex flex-col justify-between space-y-4 overflow-y-auto"
          >
            {/* Preview Window Toolbar */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-200 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-indigo-500" />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                    Live Report Preview Window
                  </h3>
                  <p className="text-[10px] font-mono text-gray-500 dark:text-gray-400">
                    Real-time {activeTemplateConfig.label} · {activeFormatConfig.shortLabel} ({previewMeta.safeFilename})
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="toggle-preview-zoom-btn"
                onClick={() => setPreviewZoom((z) => (z === 'fit' ? 'actual' : 'fit'))}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/10 border border-gray-300 dark:border-white/15 text-[11px] font-mono text-gray-700 dark:text-gray-200 flex items-center gap-1 cursor-pointer"
              >
                {previewZoom === 'fit' ? (
                  <>
                    <ZoomIn className="w-3 h-3" />
                    <span>100% Zoom</span>
                  </>
                ) : (
                  <>
                    <ZoomOut className="w-3 h-3" />
                    <span>Fit Page</span>
                  </>
                )}
              </button>
            </div>

            {/* Simulated A4 Document Sheet (Updates in Real-Time on Template/Section/Title changes) */}
            <div
              data-testid="pdf-live-preview-sheet"
              data-template={activeTemplateId}
              className={`w-full rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-300 overflow-hidden transition-all duration-200 flex flex-col justify-between ${
                liveModel.fontFamilyClass
              } ${previewZoom === 'actual' ? 'scale-[1.02]' : ''}`}
            >
              {/* 1. Live Template Header Banner */}
              <div
                data-testid="pdf-template-live-preview"
                style={{
                  backgroundColor: liveModel.headerBgHex,
                  color: liveModel.headerTextHex,
                  borderTop: `${activeTemplateId === 'minimalist' ? '3px' : '5px'} solid ${liveModel.accentHex}`
                }}
                className={`p-4 ${
                  activeTemplateId === 'minimalist' ? 'border-b border-slate-300' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div
                      style={{ color: liveModel.accentHex }}
                      className="text-[9px] font-mono font-bold uppercase tracking-wider truncate"
                    >
                      LIVE PDF HEADER PREVIEW · {activeTemplateConfig.label.toUpperCase()} EDITION
                    </div>
                    <div className="text-base font-extrabold leading-tight truncate">
                      {previewMeta.candidateName}
                    </div>
                    <div
                      style={{ color: liveModel.headerSubtextHex }}
                      className="text-[11px] font-medium truncate"
                    >
                      Target Role: {previewMeta.targetRole}
                    </div>
                    <div
                      style={{ color: liveModel.headerSubtextHex }}
                      className="text-[9px] font-mono truncate"
                    >
                      Output File: {previewMeta.safeFilename}
                    </div>
                  </div>

                  {/* Live Score Badge */}
                  <div
                    style={{
                      borderColor: liveModel.accentHex,
                      backgroundColor: activeTemplateId === 'minimalist' ? '#FFFFFF' : '#1E2330'
                    }}
                    className="px-3 py-2 rounded-lg border text-center shrink-0"
                  >
                    <span
                      style={{ color: liveModel.headerSubtextHex }}
                      className="block text-[8px] font-mono uppercase"
                    >
                      ATS SCORE
                    </span>
                    <span
                      style={{ color: liveModel.accentHex }}
                      className="block text-sm font-black leading-tight"
                    >
                      {previewMeta.overallScore}/100
                    </span>
                    <span className="block text-[8px] font-bold uppercase text-emerald-500">
                      {previewMeta.scoreRating}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Live Document Body Sections */}
              <div
                className={`p-4 ${
                  liveModel.compactMode ? 'space-y-2.5' : 'space-y-3.5'
                } bg-white text-slate-900 flex-1`}
              >
                {/* Executive Synthesis Callout (Only in Executive Template) */}
                {activeTemplateId === 'executive' && previewMeta.executiveSynthesis && (
                  <div
                    data-testid="pdf-executive-synthesis-preview"
                    className="p-2.5 rounded-lg bg-amber-50 border border-amber-400/80 text-slate-900 text-[10px] font-serif leading-snug"
                  >
                    {previewMeta.executiveSynthesis}
                  </div>
                )}

                {selectedCount === 0 && (
                  <div className="py-12 text-center text-xs text-slate-400 italic">
                    No sections selected. Enable at least one section on the left to preview its content.
                  </div>
                )}

                {/* Section: Multidimensional Score Breakdown */}
                {options.includeExecutiveSummary && previewMeta.dimensions.length > 0 && (
                  <div data-testid="preview-section-executive_summary" className="space-y-1.5">
                    <div
                      style={{ color: liveModel.accentHex }}
                      className="text-[10px] font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5"
                    >
                      {getSectionNumber('executive_summary')}. Multidimensional ATS Audit Breakdown
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {previewMeta.dimensions.slice(0, 4).map((dim) => (
                        <div key={dim.label} className="space-y-0.5">
                          <div className="flex justify-between text-[9.5px] font-semibold text-slate-700">
                            <span>{dim.label}</span>
                            <span style={{ color: liveModel.accentHex }}>{dim.score}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              style={{
                                width: `${dim.score}%`,
                                backgroundColor:
                                  dim.score >= 80 ? '#10B981' : liveModel.accentHex
                              }}
                              className="h-full rounded-full"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Section: Verified Skill Highlights */}
                {options.includeSkillHighlights && (
                  <div data-testid="preview-section-skill_highlights" className="space-y-1">
                    <div
                      style={{ color: liveModel.accentHex }}
                      className="text-[10px] font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5"
                    >
                      {getSectionNumber('skill_highlights')}. Verified Skill Highlights ({previewMeta.skills.length})
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[9.5px] text-slate-700 leading-relaxed">
                      {previewMeta.skills.length > 0
                        ? previewMeta.skills.join('  •  ')
                        : 'No structured skills detected.'}
                    </div>
                  </div>
                )}

                {/* Section: Industry Heatmap Matrix */}
                {options.includeIndustryHeatmap && previewMeta.heatmapSummary && (
                  <div data-testid="preview-section-industry_heatmap" className="space-y-1">
                    <div
                      style={{ color: liveModel.accentHex }}
                      className="text-[10px] font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5"
                    >
                      {getSectionNumber('industry_heatmap')}. Industry Requirements Heatmap ({previewMeta.heatmapSummary.industryAlignmentScore}% Fit)
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-[9.5px] space-y-1">
                      <div className="text-emerald-800 font-semibold truncate">
                        Strengths:{' '}
                        {previewMeta.heatmapSummary.topStrengthSkills
                          .slice(0, 4)
                          .map((c) => `${c.skill} (${c.industryDemand}%)`)
                          .join(', ')}
                      </div>
                      <div className="text-orange-800 font-semibold truncate">
                        Priority Gaps:{' '}
                        {previewMeta.heatmapSummary.topUnderskilledSkills
                          .slice(0, 4)
                          .map((c) => `${c.skill} (${c.industryDemand}%)`)
                          .join(', ')}
                      </div>
                    </div>
                  </div>
                )}

                {/* Section: Historical Score Trends */}
                {options.includeScoreTrends && previewMeta.trendSummary && (
                  <div data-testid="preview-section-score_trends" className="space-y-1">
                    <div
                      style={{ color: liveModel.accentHex }}
                      className="text-[10px] font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5"
                    >
                      {getSectionNumber('score_trends')}. Historical Score Trend & Trajectory
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[9.5px] text-slate-700">
                      <div className="font-bold">
                        Sessions: {previewMeta.trendSummary.points.length} · Latest:{' '}
                        {previewMeta.trendSummary.latestScore}% · Peak:{' '}
                        {previewMeta.trendSummary.peakScore}%
                      </div>
                      <div className="text-slate-500 truncate mt-0.5">
                        {previewMeta.trendSummary.points
                          .map((p) => `${p.label} (${p.overallScore}%)`)
                          .join(' → ')}
                      </div>
                    </div>
                  </div>
                )}

                {/* Section: Identified Gaps */}
                {options.includeGapAssessment && (
                  <div data-testid="preview-section-gap_assessment" className="space-y-1">
                    <div
                      style={{ color: liveModel.accentHex }}
                      className="text-[10px] font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5"
                    >
                      {getSectionNumber('gap_assessment')}. Identified Skill Gaps ({previewMeta.gaps.length})
                    </div>
                    <div className="space-y-1">
                      {previewMeta.gaps.slice(0, 2).map((g, i) => (
                        <div
                          key={`${g.title}-${i}`}
                          className="p-2 rounded-lg bg-amber-50/70 border border-amber-200 text-[9.5px]"
                        >
                          <div className="font-bold text-slate-800">
                            {i + 1}. {g.title} [{g.severity}]
                          </div>
                          {g.recommendation && (
                            <div className="text-amber-800 truncate">{g.recommendation}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Section: STAR Rewrites */}
                {options.includeStarRewrites && previewMeta.rewrites.length > 0 && (
                  <div data-testid="preview-section-star_rewrites" className="space-y-1">
                    <div
                      style={{ color: liveModel.accentHex }}
                      className="text-[10px] font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5"
                    >
                      {getSectionNumber('star_rewrites')}. STAR Method Impact Rewrites
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[9.5px] space-y-0.5">
                      <div className="italic text-slate-500 truncate">
                        Before: &ldquo;{previewMeta.rewrites[0].before}&rdquo;
                      </div>
                      <div className="font-bold text-emerald-700 truncate">
                        After: &ldquo;{previewMeta.rewrites[0].after}&rdquo;
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Live Document Footer */}
              <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[8.5px] font-mono text-slate-500">
                <span className="truncate">{liveModel.footerText}</span>
                <span className="shrink-0">Page 1 of 1</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-white/[0.02] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {selectedCount === 0 ? (
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                Select at least 1 section to generate the report.
              </span>
            ) : (
              <span>
                Template: <strong>{activeTemplateConfig.label}</strong> · Format:{' '}
                <strong>{activeFormatConfig.label}</strong> ·{' '}
                <strong>{selectedCount}</strong> section{selectedCount === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-200/70 dark:bg-white/10 hover:bg-gray-300/70 dark:hover:bg-white/15 transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => handleExecuteExport('png')}
              disabled={selectedCount === 0 || isGenerating}
              data-testid="quick-export-png-btn"
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </button>

            <button
              type="button"
              onClick={() => handleExecuteExport('jpeg')}
              disabled={selectedCount === 0 || isGenerating}
              data-testid="quick-export-jpeg-btn"
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Download JPEG</span>
            </button>

            <button
              type="button"
              onClick={() => handleExecuteExport()}
              disabled={selectedCount === 0 || isGenerating}
              data-testid="confirm-export-pdf-btn"
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:pointer-events-none transition-all flex items-center gap-2 shadow-md shadow-indigo-500/20 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              {isGenerating
                ? 'Compiling Report...'
                : `Download ${activeTemplateConfig.label} ${activeFormatConfig.shortLabel}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
