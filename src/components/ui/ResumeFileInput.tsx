import React, { useId, useRef, useState } from 'react';
import {
  UploadCloud,
  FileCheck2,
  FileText,
  AlertCircle,
  X,
  RefreshCw
} from 'lucide-react';
import {
  validateResumeFileSelection,
  formatFileSizeBytes
} from '../../utils/resumeUploadValidation';

export interface ResumeFileInputProps {
  selectedFile: File | null;
  onFileValidated: (file: File, format: 'pdf' | 'docx') => void;
  onClearFile?: () => void;
  isProcessing?: boolean;
  externalError?: string | null;
  inputTestId?: string;
}

export default function ResumeFileInput({
  selectedFile,
  onFileValidated,
  onClearFile,
  isProcessing = false,
  externalError = null,
  inputTestId = 'resume-file-upload-input'
}: ResumeFileInputProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const activeError = validationError || externalError;
  const selectedFormat = selectedFile?.name?.toLowerCase().endsWith('.docx')
    ? 'DOCX'
    : selectedFile?.name?.toLowerCase().endsWith('.pdf')
    ? 'PDF'
    : null;

  const handleCandidateFile = (file: File | null | undefined) => {
    if (!file) return;
    const check = validateResumeFileSelection(file);
    if (!check.valid || !check.format) {
      setValidationError(check.error || 'Please upload a valid PDF or DOCX resume.');
      return;
    }
    setValidationError(null);
    onFileValidated(file, check.format);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    handleCandidateFile(file);
    // Reset native input value so selecting the same filename again still triggers onChange
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isProcessing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isProcessing) return;
    const file = e.dataTransfer.files?.[0];
    handleCandidateFile(file);
  };

  const handleOpenPicker = () => {
    if (isProcessing) return;
    fileInputRef.current?.click();
  };

  const handleClear = () => {
    setValidationError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (onClearFile) {
      onClearFile();
    }
  };

  return (
    <div className="space-y-3" data-testid="resume-file-input-component">
      <input
        ref={fileInputRef}
        id={inputId}
        data-testid={inputTestId}
        aria-label="Upload resume file (PDF or DOCX)"
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        disabled={isProcessing}
        onChange={handleInputChange}
        className="sr-only"
      />

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        data-dragging={isDragging ? 'true' : 'false'}
        className={`relative rounded-2xl border border-dashed p-5 sm:p-6 transition-all duration-200 ${
          isDragging
            ? 'border-coral-accent bg-coral-accent/10'
            : activeError
            ? 'border-brand-danger/60 bg-brand-danger/5'
            : selectedFile
            ? 'border-emerald-500/45 bg-charcoal-850/75'
            : 'border-brand-border bg-charcoal-850/55 hover:border-coral-accent/45 hover:bg-charcoal-850/85'
        }`}
      >
        {selectedFile ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0 text-emerald-400">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p
                    data-testid="selected-resume-filename"
                    className="font-display font-bold text-sm text-brand-primary truncate"
                  >
                    {selectedFile.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-brand-secondary mt-0.5">
                    <span className="font-mono font-semibold text-coral-accent">
                      {selectedFormat || 'DOC'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatFileSizeBytes(selectedFile.size)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-400 font-medium">
                      {isProcessing ? 'Extracting on server' : 'Validated for extraction'}
                    </span>
                  </div>
                </div>
              </div>

              {onClearFile && !isProcessing && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Remove selected resume file"
                  className="p-1.5 rounded-lg border border-brand-border text-brand-muted hover:text-brand-primary hover:border-brand-border-dark transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-accent"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-brand-border/70">
              <span className="text-xs text-brand-muted">
                Drop a new PDF or DOCX here to replace
              </span>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleOpenPicker}
                data-testid="replace-resume-file-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-brand-border text-xs font-semibold text-brand-primary transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-accent"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-coral-accent" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5 text-coral-accent" />
                    <span>Choose Another File</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center gap-3 py-2">
            <div className="w-11 h-11 rounded-xl bg-charcoal-900 border border-coral-accent/35 flex items-center justify-center text-coral-accent">
              <UploadCloud className="w-5 h-5" />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={inputId}
                className="block font-display font-bold text-sm sm:text-base text-brand-primary cursor-pointer"
              >
                Drop your resume here or browse files
              </label>
              <p className="text-xs text-brand-secondary">
                Supports <span className="font-mono font-semibold text-brand-primary">PDF</span> and{' '}
                <span className="font-mono font-semibold text-brand-primary">DOCX</span> up to{' '}
                <span className="font-mono tabular-nums">10 MB</span> · Extracted securely on the server
              </p>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleOpenPicker}
              data-testid="browse-resume-file-btn"
              className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-brand-border hover:border-coral-accent/50 text-xs font-semibold text-brand-primary transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-accent"
            >
              <UploadCloud className="w-3.5 h-3.5 text-coral-accent" />
              <span>Select PDF or DOCX</span>
            </button>
          </div>
        )}
      </div>

      {activeError && (
        <div
          role="alert"
          data-testid="resume-file-validation-error"
          className="flex items-start gap-2.5 p-3 rounded-xl bg-brand-danger/10 border border-brand-danger/35 text-xs text-brand-danger"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{activeError}</span>
        </div>
      )}
    </div>
  );
}
