import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { playClickSound } from '../../services/sound';

export default function CollapsibleDashboardWidget({
  id,
  title,
  subtitle,
  icon: Icon,
  badgeLabel = 'Widget',
  category = 'advanced',
  summaryPill = '',
  isExpanded = false,
  onToggle,
  headerActions = null,
  children
}) {
  const isCore = category === 'core';

  const handleHeaderClick = () => {
    playClickSound();
    if (onToggle) {
      onToggle(id);
    }
  };

  return (
    <section
      id={`dashboard-widget-section-${id}`}
      data-testid={`dashboard-widget-${id}`}
      className={`rounded-3xl border transition-all duration-200 overflow-hidden shadow-lg ${
        isExpanded
          ? 'bg-charcoal-900/90 border-coral-accent/40 shadow-xl'
          : 'bg-charcoal-900/70 hover:bg-charcoal-900/90 border-brand-border'
      }`}
    >
      {/* Modular Widget Header Bar (Always Visible, Shows High-Level Insight Summary Pill) */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        data-testid={`widget-toggle-${id}`}
        onClick={handleHeaderClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleHeaderClick();
          }
        }}
        className="w-full p-5 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none"
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          {Icon && (
            <div
              className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center border transition-colors ${
                isExpanded
                  ? 'bg-coral-accent/15 border-coral-accent/40 text-coral-accent'
                  : 'bg-charcoal-850 border-brand-border text-brand-secondary'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
          )}

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[10px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded-md border ${
                  isCore
                    ? 'bg-coral-accent/10 text-coral-accent border-coral-accent/30'
                    : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                }`}
              >
                {badgeLabel}
              </span>
              {summaryPill && (
                <span
                  data-testid={`widget-summary-pill-${id}`}
                  className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-md"
                >
                  {summaryPill}
                </span>
              )}
            </div>

            <h3 className="font-display font-bold text-base sm:text-lg text-brand-primary truncate">
              {title}
            </h3>

            {!isExpanded && subtitle && (
              <p className="text-xs text-brand-secondary line-clamp-1">{subtitle}</p>
            )}
          </div>
        </div>

        <div
          className="flex items-center gap-2.5 self-end sm:self-center shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {headerActions}

          <button
            type="button"
            data-testid={`widget-expand-btn-${id}`}
            onClick={handleHeaderClick}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
              isExpanded
                ? 'bg-coral-accent/15 text-coral-accent border-coral-accent/40'
                : 'bg-charcoal-850 hover:bg-charcoal-800 text-brand-secondary hover:text-brand-primary border-brand-border'
            }`}
          >
            <span>{isExpanded ? 'Hide Details' : 'Expand Widget'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Widget Content Body */}
      {isExpanded && (
        <div
          data-testid={`widget-body-${id}`}
          className="p-5 sm:p-6 pt-3 border-t border-brand-border/60 bg-charcoal-950/30"
        >
          {children}
        </div>
      )}
    </section>
  );
}
