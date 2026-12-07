import React, { useState } from 'react';
import {
  FileText,
  Copy,
  Check,
  Download,
  Edit3,
  GitCompare,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import { playClickSound } from '../../services/sound';

export default function ResumeDiffViewer({
  originalText = "",
  optimizedText = "",
  showToast = null
}) {
  const [activeVersion, setActiveVersion] = useState('v2'); // 'v1' | 'v2' | 'v3'
  const [customDraft, setCustomDraft] = useState(optimizedText || originalText);
  const [diffMode, setDiffMode] = useState('split'); // 'split' | 'unified'
  const [copied, setCopied] = useState(false);

  // Sync draft if optimizedText changes
  React.useEffect(() => {
    if (optimizedText) {
      setCustomDraft(optimizedText);
    }
  }, [optimizedText]);

  const handleCopy = (text) => {
    playClickSound();
    navigator.clipboard.writeText(text);
    setCopied(true);
    if (showToast) showToast('Resume content copied to clipboard!', 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = (text, filename = "hirelogix_optimized_resume.txt") => {

    playClickSound();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (showToast) showToast('Resume downloaded as text file.', 'success');
  };

  const originalLines = (originalText || "").split("\n");
  const optimizedLines = (optimizedText || "").split("\n");

  return (
    <div className="p-6 rounded-3xl glass-panel border border-brand-border space-y-6 shadow-2xl">
      
      {/* Header & Versioning Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
        <div>
          <div className="flex items-center gap-2 text-coral-accent text-xs font-mono font-bold uppercase tracking-wider mb-1">
            <GitCompare className="w-4 h-4" />
            <span>Interactive Resume Diff & Versioning</span>
          </div>
          <h3 className="font-display font-black text-xl text-brand-primary">
            Original Resume vs Optimized Draft
          </h3>
          <p className="text-xs text-brand-secondary">
            Original resume is safely preserved. Switch versions, review line-by-line diffs, or customize directly.
          </p>
        </div>

        {/* Version Switcher Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-charcoal-850 border border-brand-border">
          <button
            onClick={() => {
              playClickSound();
              setActiveVersion('v1');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer ${
              activeVersion === 'v1'
                ? 'bg-charcoal-800 text-brand-primary shadow-sm'
                : 'text-brand-muted hover:text-brand-primary'
            }`}
          >
            v1 — Original
          </button>

          <button
            onClick={() => {
              playClickSound();
              setActiveVersion('v2');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer ${
              activeVersion === 'v2'
                ? 'btn-coral shadow-md font-black'
                : 'text-brand-muted hover:text-brand-primary'
            }`}
          >
            ✨ v2 — JD Optimized
          </button>

          <button
            onClick={() => {
              playClickSound();
              setActiveVersion('v3');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer ${
              activeVersion === 'v3'
                ? 'bg-charcoal-800 text-brand-primary shadow-sm'
                : 'text-brand-muted hover:text-brand-primary'
            }`}
          >
            ✏️ v3 — Custom Edit
          </button>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-brand-muted">View Mode:</span>
          <button
            onClick={() => setDiffMode('split')}
            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold cursor-pointer transition-all ${
              diffMode === 'split'
                ? 'bg-charcoal-800 text-coral-accent border border-coral-accent/40'
                : 'bg-charcoal-850 text-brand-muted hover:text-brand-primary'
            }`}
          >
            Side-by-Side
          </button>
          <button
            onClick={() => setDiffMode('unified')}
            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold cursor-pointer transition-all ${
              diffMode === 'unified'
                ? 'bg-charcoal-800 text-coral-accent border border-coral-accent/40'
                : 'bg-charcoal-850 text-brand-muted hover:text-brand-primary'
            }`}
          >
            Unified View
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleCopy(activeVersion === 'v1' ? originalText : (activeVersion === 'v2' ? optimizedText : customDraft))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 text-brand-primary border border-brand-border font-bold cursor-pointer transition-all"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-coral-accent" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Active Version'}</span>
          </button>

          <button
            onClick={() => handleDownload(
              activeVersion === 'v1' ? originalText : (activeVersion === 'v2' ? optimizedText : customDraft),
              activeVersion === 'v1' ? 'original_resume.txt' : (activeVersion === 'v2' ? 'optimized_resume_v2.txt' : 'edited_resume_v3.txt')
            )}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl btn-coral font-bold cursor-pointer transition-all shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .TXT</span>
          </button>
        </div>
      </div>

      {/* DIFF DISPLAY VIEWPORT */}
      {activeVersion === 'v3' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-brand-secondary">
            <span className="font-mono font-bold text-coral-accent flex items-center gap-1.5">
              <Edit3 className="w-3.5 h-3.5" />
              <span>v3 Custom Draft Editor (Edits stay local to this session)</span>
            </span>
            <span className="text-[11px] font-mono text-brand-muted">{customDraft.length} characters</span>
          </div>
          <textarea
            rows={14}
            value={customDraft}
            onChange={(e) => setCustomDraft(e.target.value)}
            className="w-full p-4 rounded-2xl glass-input text-xs text-brand-primary font-mono leading-relaxed resize-none border border-brand-border focus:border-coral-accent"
          />
        </div>
      ) : diffMode === 'split' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Original */}
          <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <span className="font-mono text-xs font-bold text-brand-muted uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Original Resume (v1)</span>
              </span>
              <span className="text-[10px] font-mono text-brand-muted">Read-Only</span>
            </div>
            <pre className="text-[11px] font-mono text-brand-secondary whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto pr-2">
              {originalText || "No original resume text available."}
            </pre>
          </div>

          {/* Right: Optimized Draft */}
          <div className="p-4 rounded-2xl bg-charcoal-850 border border-coral-accent/30 space-y-2 shadow-lg shadow-coral-accent/5">
            <div className="flex items-center justify-between pb-2 border-b border-coral-accent/20">
              <span className="font-mono text-xs font-bold text-coral-accent uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>AI Optimized Draft (v2)</span>
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-coral-accent/15 text-coral-accent font-bold">
                Tailored
              </span>
            </div>
            <pre className="text-[11px] font-mono text-brand-primary whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto pr-2">
              {optimizedText || originalText}
            </pre>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-brand-border">
            <span className="font-mono text-xs font-bold text-brand-primary uppercase tracking-wider">
              Unified Highlights View
            </span>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-brand-muted">
                <span className="w-2 h-2 rounded bg-charcoal-600" /> Original
              </span>
              <span className="flex items-center gap-1 text-coral-accent">
                <span className="w-2 h-2 rounded bg-coral-accent" /> Recommended Enhancement
              </span>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto space-y-1 text-[11px] font-mono pr-2">
            {optimizedLines.map((line, idx) => {
              const origLine = originalLines[idx] || "";
              const isChanged = line !== origLine && line.trim().length > 0;
              return (
                <div
                  key={idx}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isChanged
                      ? 'bg-coral-accent/10 text-coral-accent border border-coral-accent/20 font-semibold'
                      : 'text-brand-secondary'
                  }`}
                >
                  <span className="select-none text-brand-muted mr-2 font-mono text-[10px]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {line}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Truthfulness Notice Bar */}
      <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border flex items-center gap-2 text-xs text-brand-secondary">
        <ShieldCheck className="w-4 h-4 text-coral-accent shrink-0" />
        <span>
          <strong>Evidence-Based Suggestions:</strong> The draft refactors phrasing and structure based strictly on verified resume statements. No unverified metrics or phantom tools are introduced.
        </span>
      </div>
    </div>
  );
}
