/**
 * Pure client-side validation and formatting helpers for PDF / DOCX resume uploads.
 */

export const MAX_RESUME_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.docx'] as const;
export const ALLOWED_RESUME_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
] as const;

export interface ResumeFileValidationResult {
  valid: boolean;
  format: 'pdf' | 'docx' | null;
  sizeLabel: string;
  error: string | null;
}

/**
 * Formats byte sizes cleanly for tabular UI display.
 */
export function formatFileSizeBytes(bytes: number): string {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Validates a user-selected File object before initiating backend PDF/DOCX extraction.
 */
export function validateResumeFileSelection(file: {
  name?: string;
  size?: number;
  type?: string;
} | null | undefined): ResumeFileValidationResult {
  if (!file || !file.name) {
    return {
      valid: false,
      format: null,
      sizeLabel: '0 B',
      error: 'Please select a PDF or DOCX resume file.'
    };
  }

  const lowerName = String(file.name).trim().toLowerCase();
  const size = Number(file.size ?? 0);
  const sizeLabel = formatFileSizeBytes(size);

  let format: 'pdf' | 'docx' | null = null;
  if (lowerName.endsWith('.pdf')) {
    format = 'pdf';
  } else if (lowerName.endsWith('.docx')) {
    format = 'docx';
  }

  if (!format) {
    return {
      valid: false,
      format: null,
      sizeLabel,
      error: 'Unsupported file format. Please upload a PDF (.pdf) or Word (.docx) resume.'
    };
  }

  if (size <= 0) {
    return {
      valid: false,
      format,
      sizeLabel,
      error: 'The selected file is empty. Please choose a valid resume document.'
    };
  }

  if (size > MAX_RESUME_FILE_SIZE_BYTES) {
    return {
      valid: false,
      format,
      sizeLabel,
      error: `File is too large (${sizeLabel}). Maximum allowed size is 10 MB.`
    };
  }

  return {
    valid: true,
    format,
    sizeLabel,
    error: null
  };
}
