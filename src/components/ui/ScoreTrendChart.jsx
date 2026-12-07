import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from 'recharts';
import { TrendingUp, TrendingDown, Minus, Sparkles, Award, Activity } from 'lucide-react';
import { buildScoreTrendData } from '../../utils/resumeAnalytics';
import { playClickSound } from '../../services/sound';

function CustomTrendTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const dataPoint = payload[0]?.payload;
  if (!dataPoint) return null;

  return (
    <div className="p-3.5 rounded-2xl bg-charcoal-900/95 border border-coral-accent/40 shadow-2xl backdrop-blur-md space-y-2 min-w-[210px]">
      <div className="flex items-center justify-between gap-3 border-b border-brand-border/60 pb-1.5">
        <span className="text-[10px] font-mono uppercase font-bold text-coral-accent">
          Scan #{dataPoint.scanIndex} • {label}
        </span>
        <span
          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
            dataPoint.overallScore >= 80
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
          }`}
        >
          {dataPoint.overallScore >= 80 ? 'ATS Ready' : 'Competitive'}
        </span>
      </div>

      <div>
        <div className="font-display font-bold text-xs text-brand-primary truncate">
          {dataPoint.candidateName}
        </div>
        <div className="text-[10px] font-mono text-brand-secondary truncate">
          {dataPoint.targetRole}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-brand-border/40 text-center">
        <div className="p-1.5 rounded-xl bg-charcoal-850 border border-brand-border">
          <span className="text-[9px] font-mono text-brand-muted block uppercase">Overall</span>
          <span className="font-display font-black text-xs text-coral-accent">
            {dataPoint.overallScore}%
          </span>
        </div>
        <div className="p-1.5 rounded-xl bg-charcoal-850 border border-brand-border">
          <span className="text-[9px] font-mono text-brand-muted block uppercase">Skills</span>
          <span className="font-display font-black text-xs text-emerald-400">
            {dataPoint.skillsScore}%
          </span>
        </div>
        <div className="p-1.5 rounded-xl bg-charcoal-850 border border-brand-border">
          <span className="text-[9px] font-mono text-brand-muted block uppercase">Impact</span>
          <span className="font-display font-black text-xs text-amber-400">
            {dataPoint.impactScore}%
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ScoreTrendChart({ scanHistory = [], onSelectScan }) {
  const [showSubMetrics, setShowSubMetrics] = useState(true);
  const chartBoxRef = useRef(null);
  const [chartSize, setChartSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      setChartSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [scanHistory.length]);

  const trend = useMemo(() => buildScoreTrendData(scanHistory), [scanHistory]);
  const { points, latestScore, scoreDelta, averageScore, peakScore, trendDirection } = trend;

  return (
    <div
      data-testid="score-trend-chart-card"
      className="p-6 rounded-3xl bg-charcoal-900/80 border border-brand-border space-y-5 shadow-xl relative overflow-hidden"
    >
      {/* Subtle Top Glow */}
      <div className="absolute -top-20 right-1/4 w-72 h-40 bg-coral-accent/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-4 relative z-10">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-coral-accent/15 border border-coral-accent/30 text-coral-accent text-[10px] font-mono font-bold uppercase tracking-wider">
              <Activity className="w-3 h-3" />
              <span>TEMPORAL SCORE TELEMETRY</span>
            </div>

            {points.length > 1 && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                  trendDirection === 'up'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : trendDirection === 'down'
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-charcoal-800 text-brand-secondary border-brand-border'
                }`}
              >
                {trendDirection === 'up' && <TrendingUp className="w-3 h-3" />}
                {trendDirection === 'down' && <TrendingDown className="w-3 h-3" />}
                {trendDirection === 'flat' && <Minus className="w-3 h-3" />}
                <span>
                  {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta} pts vs oldest scan
                </span>
              </span>
            )}
          </div>

          <h3 className="font-display font-bold text-lg text-brand-primary">
            Resume Analysis Score Trend Over Time
          </h3>
          <p className="text-xs text-brand-secondary">
            Historical trajectory of overall ATS readiness, technical skill depth, and quantified STAR impact across uploaded resumes.
          </p>
        </div>

        {/* Right Telemetry Summary & Series Toggle */}
        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-charcoal-850 border border-brand-border text-xs font-mono">
            <div>
              <span className="text-[10px] text-brand-muted block uppercase">Latest</span>
              <span className="font-bold text-coral-accent">{latestScore}%</span>
            </div>
            <div className="h-6 w-px bg-brand-border" />
            <div>
              <span className="text-[10px] text-brand-muted block uppercase">Average</span>
              <span className="font-bold text-brand-primary">{averageScore}%</span>
            </div>
            <div className="h-6 w-px bg-brand-border" />
            <div>
              <span className="text-[10px] text-brand-muted block uppercase">Peak</span>
              <span className="font-bold text-emerald-400">{peakScore}%</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              setShowSubMetrics((prev) => !prev);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
              showSubMetrics
                ? 'bg-coral-accent/15 border-coral-accent/40 text-coral-accent'
                : 'bg-charcoal-850 border-brand-border text-brand-secondary hover:text-brand-primary'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{showSubMetrics ? 'Multi-Dimension Overlay' : 'Overall Score Only'}</span>
          </button>
        </div>
      </div>

      {/* Chart Canvas */}
      {points.length === 0 ? (
        <div className="h-64 rounded-2xl bg-charcoal-850/60 border border-brand-border flex flex-col items-center justify-center text-center p-6 space-y-2">
          <Award className="w-8 h-8 text-coral-accent" />
          <p className="font-display font-bold text-sm text-brand-primary">
            No Resume Scan History Yet
          </p>
          <p className="text-xs text-brand-secondary max-w-sm">
            Upload or analyze a resume below to begin tracking your ATS compatibility trend over time.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div ref={chartBoxRef} className="w-full min-w-0 h-72 sm:h-80">
            {chartSize.width > 40 && chartSize.height > 40 && (
              <AreaChart
                width={chartSize.width}
                height={chartSize.height}
                data={points}
                margin={{ top: 14, right: 18, left: -12, bottom: 6 }}
                onClick={(state) => {
                  if (onSelectScan && state?.activePayload?.[0]?.payload) {
                    const clickedPoint = state.activePayload[0].payload;
                    const matched = scanHistory.find((s) => s.id === clickedPoint.id);
                    if (matched) onSelectScan(matched);
                  }
                }}
              >
                <defs>
                  <linearGradient id="overallScoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF6B4A" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#FF6B4A" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="skillsScoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255, 255, 255, 0.07)"
                  vertical={false}
                />

                <XAxis
                  dataKey="label"
                  tick={{ fill: '#9CA3AF', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={{ stroke: 'rgba(255, 255, 255, 0.12)' }}
                  tickLine={false}
                />

                <YAxis
                  domain={[40, 100]}
                  ticks={[40, 55, 70, 80, 90, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#9CA3AF', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip content={<CustomTrendTooltip />} />

                <ReferenceLine
                  y={80}
                  stroke="#10B981"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                  label={{
                    value: 'ATS Target (80%)',
                    position: 'insideTopRight',
                    fill: '#10B981',
                    fontSize: 10,
                    fontFamily: 'JetBrains Mono, monospace'
                  }}
                />

                {showSubMetrics && (
                  <Area
                    type="monotone"
                    dataKey="skillsScore"
                    name="Skills Depth"
                    stroke="#10B981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#skillsScoreGrad)"
                    activeDot={{ r: 5, strokeWidth: 0, fill: '#10B981' }}
                  />
                )}

                {showSubMetrics && (
                  <Area
                    type="monotone"
                    dataKey="impactScore"
                    name="STAR Impact"
                    stroke="#F59E0B"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                    fillOpacity={0}
                    fill="transparent"
                    activeDot={{ r: 4, strokeWidth: 0, fill: '#F59E0B' }}
                  />
                )}

                <Area
                  type="monotone"
                  dataKey="overallScore"
                  name="Overall ATS Score"
                  stroke="#FF6B4A"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#overallScoreGrad)"
                  dot={{ r: 4.5, fill: '#121316', stroke: '#FF6B4A', strokeWidth: 2.5 }}
                  activeDot={{ r: 6.5, fill: '#FF6B4A', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            )}
          </div>

          {/* Legend & Interactive Hint */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-brand-border/50 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 rounded-full bg-coral-accent inline-block" />
                <span className="text-brand-primary font-bold">Overall ATS Score</span>
              </div>
              {showSubMetrics && (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded-full bg-emerald-400 inline-block" />
                    <span className="text-brand-secondary">Technical Skills Depth</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 border-b-2 border-dashed border-amber-400 inline-block" />
                    <span className="text-brand-secondary">Quantified STAR Impact</span>
                  </div>
                </>
              )}
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-b border-dashed border-emerald-400/80 inline-block" />
                <span className="text-emerald-400/90">80% ATS Ready Benchmark</span>
              </div>
            </div>

            <span className="text-brand-muted text-[10px]">
              Tip: Hover points to inspect telemetry • Run a new analysis below to append to trend
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
