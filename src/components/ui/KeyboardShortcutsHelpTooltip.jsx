import React, { useState, useRef, useEffect } from 'react';
import { Keyboard, HelpCircle, Sparkles } from 'lucide-react';
import { RESUME_WORKFLOW_SHORTCUTS } from '../../utils/metricExplainersAndVersions';
import { playClickSound } from '../../services/sound';

export default function KeyboardShortcutsHelpTooltip({
  onTriggerShortcut,
  lastTriggeredShortcut = null,
  align = 'right'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsPinned(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const handleMouseEnter = () => {
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    if (!isPinned) {
      setIsOpen(false);
    }
  };

  const handleTogglePin = (e) => {
    e.stopPropagation();
    playClickSound();
    if (isOpen && isPinned) {
      setIsPinned(false);
      setIsOpen(false);
    } else {
      setIsOpen(true);
      setIsPinned(true);
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative inline-flex items-center"
    >
      <button
        type="button"
        onClick={handleTogglePin}
        data-testid="keyboard-shortcuts-help-trigger"
        aria-label="Keyboard Shortcuts Help"
        aria-expanded={isOpen}
        className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${
          isOpen
            ? 'bg-coral-accent/20 border-coral-accent text-coral-accent'
            : 'bg-charcoal-850 hover:bg-charcoal-800 border-brand-border text-brand-secondary hover:text-brand-primary'
        }`}
      >
        <Keyboard className="w-3.5 h-3.5 text-coral-accent" />
        <span>Shortcuts</span>
        <HelpCircle className="w-3.5 h-3.5 text-brand-muted" />
      </button>

      {isOpen && (
        <div
          role="tooltip"
          data-testid="keyboard-shortcuts-help-tooltip"
          className={`absolute top-full mt-2 z-50 w-80 sm:w-96 p-4 rounded-2xl bg-charcoal-950/98 border border-coral-accent/40 shadow-2xl backdrop-blur-md space-y-3 text-left ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="flex items-center justify-between border-b border-brand-border pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-coral-accent/15 border border-coral-accent/30 text-coral-accent">
                <Keyboard className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="font-display font-black text-xs text-brand-primary uppercase tracking-wider">
                  Workflow Keyboard Shortcuts
                </h4>
                <p className="text-[10px] font-mono text-brand-muted">
                  Global hotkeys active across Resume Analytics
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-400 flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              <span>Active</span>
            </span>
          </div>

          <div className="space-y-2">
            {RESUME_WORKFLOW_SHORTCUTS.map((shortcut) => {
              const isRecentlyUsed = lastTriggeredShortcut === shortcut.id;
              return (
                <div
                  key={shortcut.id}
                  data-testid={`shortcut-help-item-${shortcut.id}`}
                  onClick={() => {
                    if (onTriggerShortcut) {
                      playClickSound();
                      onTriggerShortcut(shortcut.id);
                    }
                  }}
                  className={`p-2.5 rounded-xl border transition-all flex items-start justify-between gap-3 cursor-pointer ${
                    isRecentlyUsed
                      ? 'bg-coral-accent/15 border-coral-accent'
                      : 'bg-charcoal-900/90 hover:bg-charcoal-850 border-brand-border/80 hover:border-coral-accent/40'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display font-bold text-xs text-brand-primary flex items-center gap-1.5">
                      <span>{shortcut.label}</span>
                      {isRecentlyUsed && (
                        <span className="text-[9px] font-mono text-emerald-400 uppercase">
                          · Triggered
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-brand-secondary leading-snug">
                      {shortcut.description}
                    </p>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <kbd className="px-2 py-1 rounded-lg bg-charcoal-950 border border-coral-accent/40 text-coral-accent font-mono font-black text-[11px] shadow-inner whitespace-nowrap">
                      {shortcut.combo}
                    </kbd>
                    <span className="text-[9px] font-mono text-brand-muted">
                      or {shortcut.macCombo}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-brand-border/60 flex items-center justify-between text-[10px] font-mono text-brand-muted">
            <span>Tip: Click any shortcut row to run it immediately</span>
            <span>ESC to close modals</span>
          </div>
        </div>
      )}
    </div>
  );
}
