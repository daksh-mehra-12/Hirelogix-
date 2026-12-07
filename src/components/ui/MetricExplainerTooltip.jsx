import React, { useState } from 'react';
import { Info, Calculator, Target, Sparkles } from 'lucide-react';
import {
  getScoreMetricExplainer,
  getHeatmapClusterExplainer
} from '../../utils/metricExplainersAndVersions';

/**
 * Custom Tooltip Component that appears when hovering or focusing over specific
 * resume scores, dimensional breakdowns, or heatmap clusters to explain what each metric means.
 */
export default function MetricExplainerTooltip({
  metricKey,
  scoreValue = null,
  heatmapTarget = null,
  customExplainer = null,
  position = 'top', // 'top' | 'bottom' | 'left' | 'right'
  showIcon = true,
  className = '',
  children
}) {
  const [isVisible, setIsVisible] = useState(false);

  const explainer = React.useMemo(() => {
    if (customExplainer) return customExplainer;
    if (heatmapTarget) {
      const hm = getHeatmapClusterExplainer(heatmapTarget);
      return {
        title: hm.title,
        weightLabel: hm.subtitle,
        summary: hm.summary,
        formula: hm.formula,
        benchmark: hm.clusterContext || '82%+ market demand defines core industry requirements.',
        improvementTip: hm.actionableAdvice
      };
    }
    return getScoreMetricExplainer(metricKey || 'overall', scoreValue);
  }, [customExplainer, heatmapTarget, metricKey, scoreValue]);

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2.5',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2.5',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2.5',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2.5'
  };

  return (
    <div
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
      data-testid={`metric-tooltip-trigger-${metricKey || (typeof heatmapTarget === 'string' ? heatmapTarget : 'custom')}`}
    >
      <div className="inline-flex items-center gap-1.5 w-full cursor-help">
        <div className="flex-1 min-w-0">{children}</div>
        {showIcon && (
          <Info
            className="w-3.5 h-3.5 text-brand-muted hover:text-coral-accent transition-colors shrink-0"
            aria-label={`Explain ${explainer.title}`}
          />
        )}
      </div>

      {isVisible && (
        <div
          role="tooltip"
          data-testid="metric-explainer-tooltip"
          className={`absolute z-50 w-72 sm:w-80 p-4 rounded-2xl bg-charcoal-950/95 backdrop-blur-xl border border-coral-accent/40 shadow-2xl text-left pointer-events-none transition-all duration-150 ${
            positionClasses[position] || positionClasses.top
          }`}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 pb-2 mb-2 border-b border-brand-border">
            <div>
              <h5 className="font-display font-bold text-xs text-white leading-snug">
                {explainer.title}
              </h5>
              <span className="text-[10px] font-mono text-coral-accent block mt-0.5">
                {explainer.weightLabel}
                {explainer.statusBand && explainer.statusBand !== 'Informational Metric'
                  ? ` · ${explainer.statusBand}`
                  : ''}
              </span>
            </div>
          </div>

          {/* Meaning / Definition */}
          <p className="text-[11px] text-gray-300 leading-relaxed mb-2.5 font-sans">
            {explainer.summary}
          </p>

          {/* Formula / Calculation */}
          {explainer.formula && (
            <div className="p-2 rounded-xl bg-charcoal-900 border border-white/10 mb-2">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-gray-400 mb-0.5">
                <Calculator className="w-3 h-3 text-indigo-400 shrink-0" />
                <span className="uppercase tracking-wider">Metric Calculation</span>
              </div>
              <p className="text-[10px] font-mono text-indigo-300 leading-snug">
                {explainer.formula}
              </p>
            </div>
          )}

          {/* Benchmark */}
          {explainer.benchmark && (
            <div className="flex items-start gap-1.5 text-[10px] text-emerald-300 mb-1.5">
              <Target className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
              <span>{explainer.benchmark}</span>
            </div>
          )}

          {/* Improvement Tip */}
          {explainer.improvementTip && (
            <div className="flex items-start gap-1.5 text-[10px] text-amber-300 pt-1.5 border-t border-white/10">
              <Sparkles className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
              <span>{explainer.improvementTip}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
