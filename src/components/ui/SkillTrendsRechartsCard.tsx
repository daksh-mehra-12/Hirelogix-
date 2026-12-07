import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from 'recharts';
import { TrendingUp, BarChart3, Search, ArrowRight, Target } from 'lucide-react';
import {
  computeSkillDemandTrends,
  type JobSearchHistoryEntry
} from '../../utils/skillDemandTrends';
import { playClickSound } from '../../services/sound';

interface SkillTrendsRechartsCardProps {
  searchHistory?: JobSearchHistoryEntry[];
  liveJobs?: any[];
  resumes?: any[];
  activeResume?: any;
  profileSkills?: string[];
  onNavigate?: (tab: string) => void;
}

function DemandCustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl bg-charcoal-900 border border-brand-border p-3 shadow-2xl text-xs space-y-1.5 min-w-[200px]">
      <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-brand-border/70">
        <span className="font-display font-bold text-brand-primary">{label}</span>
        <span
          className={`font-mono text-[10px] font-bold ${
            row.isVerified ? 'text-emerald-400' : 'text-amber-400'
          }`}
        >
          {row.isVerified ? 'Verified in Resume' : 'Gap to Close'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-brand-secondary">Industry Demand</span>
        <span className="font-bold text-coral-accent">{row.marketDemand}%</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-brand-secondary">Your Readiness</span>
        <span className="font-bold text-emerald-400">{row.yourReadiness}%</span>
      </div>
      {row.skillGap > 0 && (
        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
          <span className="text-brand-secondary">Gap Delta</span>
          <span className="font-bold text-amber-400">-{row.skillGap} pts</span>
        </div>
      )}
      {row.postingsCount > 0 && (
        <div className="pt-1 border-t border-brand-border/60 text-[10px] font-mono text-brand-muted">
          Requested in {row.postingsCount} searched posting{row.postingsCount === 1 ? '' : 's'}
        </div>
      )}
    </div>
  );
}

function ProgressionCustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl bg-charcoal-900 border border-brand-border p-3 shadow-2xl text-xs space-y-1.5 min-w-[220px]">
      <div className="pb-1.5 border-b border-brand-border/70">
        <p className="font-display font-bold text-brand-primary">{label}</p>
        {row.context && (
          <p className="text-[11px] text-brand-muted truncate max-w-[230px]">{row.context}</p>
        )}
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-brand-secondary">Readiness Score</span>
        <span className="font-bold text-emerald-400">{row.readinessScore}%</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-brand-secondary">Market Coverage</span>
        <span className="font-bold text-coral-accent">{row.marketCoverage}%</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-brand-secondary">Skill Gap Index</span>
        <span className="font-bold text-amber-400">{row.skillGapIndex}%</span>
      </div>
    </div>
  );
}

export default function SkillTrendsRechartsCard({
  searchHistory = [],
  liveJobs = [],
  resumes = [],
  activeResume = null,
  profileSkills = [],
  onNavigate
}: SkillTrendsRechartsCardProps) {
  const [chartMode, setChartMode] = useState<'demand' | 'progression'>('demand');
  const [selectedRole, setSelectedRole] = useState<string>('All');
  const chartBoxRef = useRef<HTMLDivElement | null>(null);
  const [chartSize, setChartSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0
  });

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
  }, []);

  const trends = useMemo(
    () =>
      computeSkillDemandTrends({
        searchHistory,
        liveJobs,
        resumes,
        activeResume,
        profileSkills,
        selectedRoleFilter: selectedRole
      }),
    [searchHistory, liveJobs, resumes, activeResume, profileSkills, selectedRole]
  );

  return (
    <section
      data-testid="skill-trends-recharts-card"
      aria-label="Skill Gap Progression and Industry Demand Trends"
      className="p-6 sm:p-7 rounded-3xl glass-panel border border-brand-border space-y-5 shadow-xl"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-brand-border">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-brand-muted">
            <span className="font-mono font-semibold text-coral-accent">
              Career Market Insights
            </span>
            <span aria-hidden="true">·</span>
            <span>{trends.dataSourceLabel}</span>
          </div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-brand-primary tracking-tight">
            Skill Gap Progression &amp; Industry Demand Trends
          </h2>
        </div>

        {/* Segmented Chart Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="tablist"
            aria-label="Chart visualization mode"
            className="flex items-center p-1 rounded-xl bg-charcoal-850 border border-brand-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'demand'}
              data-testid="recharts-mode-demand-btn"
              onClick={() => {
                playClickSound();
                setChartMode('demand');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                chartMode === 'demand'
                  ? 'btn-coral text-charcoal-950 font-bold'
                  : 'text-brand-secondary hover:text-brand-primary'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Industry Demand</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'progression'}
              data-testid="recharts-mode-progression-btn"
              onClick={() => {
                playClickSound();
                setChartMode('progression');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                chartMode === 'progression'
                  ? 'btn-coral text-charcoal-950 font-bold'
                  : 'text-brand-secondary hover:text-brand-primary'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Skill Gap Progression</span>
            </button>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onNavigate('search');
              }}
              className="px-3.5 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-xs font-semibold text-brand-primary flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-coral-accent" />
              <span>New Job Search</span>
              <ArrowRight className="w-3 h-3 text-brand-muted" />
            </button>
          )}
        </div>
      </div>

      {/* Clean Unboxed KPI Summary Strip (Hairline Dividers, Zero Nested Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x divide-brand-border/70 pb-4 border-b border-brand-border/60">
        <div className="sm:pr-5 space-y-0.5">
          <span className="text-xs text-brand-muted block">Top Demanded Skill</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-bold text-lg text-brand-primary">
              {trends.topDemandedSkill || '--'}
            </span>
            {trends.demandSeries[0] && (
              <span className="text-xs font-mono text-coral-accent tabular-nums">
                {trends.demandSeries[0].marketDemand}% demand
              </span>
            )}
          </div>
        </div>

        <div className="sm:px-5 space-y-0.5">
          <span className="text-xs text-brand-muted block">Priority Skill Gap</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-bold text-lg text-brand-primary flex items-center gap-1.5">
              <Target className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {trends.demandSeries.length === 0
                  ? 'Awaiting Search'
                  : trends.topGapSkill || 'No Gaps Detected'}
              </span>
            </span>
            {trends.topGapSkill && (
              <span className="text-xs font-mono text-amber-400 tabular-nums">
                {trends.topGapDemandPct}% roles
              </span>
            )}
          </div>
        </div>

        <div className="sm:pl-5 space-y-0.5">
          <span className="text-xs text-brand-muted block">Search History Coverage</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-bold text-lg text-emerald-400 tabular-nums">
              {trends.avgMatchScore > 0 ? `${trends.avgMatchScore}%` : '--'}
            </span>
            <span className="text-xs font-mono text-brand-secondary tabular-nums">
              {trends.totalPostingsAnalyzed > 0
                ? `${trends.totalPostingsAnalyzed} postings · ${trends.searchCount || 1} query`
                : 'Awaiting live search'}
            </span>
          </div>
        </div>
      </div>

      {/* Optional Job Search Role Filter Bar when multiple searches exist */}
      {trends.availableRoleFilters.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-brand-muted font-medium">Search History Scope:</span>
          {['All', ...trends.availableRoleFilters].map((roleOpt) => {
            const active = selectedRole === roleOpt;
            return (
              <button
                key={roleOpt}
                type="button"
                onClick={() => {
                  playClickSound();
                  setSelectedRole(roleOpt);
                }}
                className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer border whitespace-nowrap ${
                  active
                    ? 'bg-coral-accent/15 border-coral-accent/50 text-coral-accent font-semibold'
                    : 'bg-charcoal-850 border-brand-border text-brand-secondary hover:text-brand-primary'
                }`}
              >
                {roleOpt === 'All' ? `All Searches (${trends.searchCount})` : roleOpt}
              </button>
            );
          })}
        </div>
      )}

      {/* Recharts Interactive Canvas */}
      <div
        ref={chartBoxRef}
        data-testid="recharts-visualization-canvas"
        className="w-full min-w-0 h-[310px] sm:h-[340px] pt-1"
      >
        {(chartMode === 'demand' && trends.demandSeries.length === 0) ||
        (chartMode === 'progression' && trends.progressionSeries.length === 0) ? (
          <div
            data-testid="recharts-empty-state"
            className="w-full h-full rounded-2xl bg-charcoal-850/60 border border-dashed border-brand-border flex flex-col items-center justify-center text-center p-6 space-y-3"
          >
            <BarChart3 className="w-8 h-8 text-coral-accent/70" />
            <div className="space-y-1 max-w-md">
              <h3 className="font-display font-bold text-base text-brand-primary">
                {chartMode === 'demand'
                  ? 'No Live Job Market Data Yet'
                  : 'No Progression Checkpoints Recorded Yet'}
              </h3>
              <p className="text-xs text-brand-secondary leading-relaxed">
                {chartMode === 'demand'
                  ? 'Run a search in Find Jobs to extract real skill demand frequencies directly from live job postings — zero placeholder or fabricated charts.'
                  : 'Upload your resume or run multiple job searches to track real readiness and skill-gap progression over time.'}
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onNavigate('search');
                }}
                className="px-4 py-2 rounded-xl btn-coral text-charcoal-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search Live Jobs Now</span>
              </button>
            )}
          </div>
        ) : chartSize.width > 40 && chartSize.height > 40 ? (
          chartMode === 'demand' ? (
            <BarChart
              width={chartSize.width}
              height={chartSize.height}
              data={trends.demandSeries}
              margin={{ top: 12, right: 16, left: -12, bottom: 8 }}
              barGap={6}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="skill"
                tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<DemandCustomTooltip />}
                cursor={{ fill: 'var(--accent-soft)', opacity: 0.35 }}
              />
              <ReferenceLine
                y={75}
                stroke="var(--border-dark)"
                strokeDasharray="4 4"
              />
              <Bar
                dataKey="marketDemand"
                name="Industry Demand"
                fill="var(--accent)"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
                isAnimationActive={false}
              />
              <Bar
                dataKey="yourReadiness"
                name="Your Readiness"
                fill="#10B981"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
                isAnimationActive={false}
              />
            </BarChart>
          ) : (
            <AreaChart
              width={chartSize.width}
              height={chartSize.height}
              data={trends.progressionSeries}
              margin={{ top: 12, right: 28, left: -12, bottom: 8 }}
            >
              <defs>
                <linearGradient id="hlxReadinessGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="hlxCoverageGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ProgressionCustomTooltip />} />
              <Area
                type="monotone"
                dataKey="readinessScore"
                name="Readiness Score"
                stroke="#10B981"
                strokeWidth={2.5}
                fill="url(#hlxReadinessGrad)"
                dot={{ r: 3.5, fill: '#10B981', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="marketCoverage"
                name="Market Coverage"
                stroke="var(--accent)"
                strokeWidth={2.2}
                fill="url(#hlxCoverageGrad)"
                dot={{ r: 3.5, fill: 'var(--accent)', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="skillGapIndex"
                name="Skill Gap Index"
                stroke="#F59E0B"
                strokeWidth={2}
                strokeDasharray="5 4"
                fill="none"
                dot={{ r: 3, fill: '#F59E0B', strokeWidth: 0 }}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            </AreaChart>
          )
        ) : null}
      </div>

      {/* Clean Legend Footer */}
      <div className="pt-3 border-t border-brand-border/60 flex flex-wrap items-center justify-between gap-3 text-xs text-brand-secondary">
        {chartMode === 'demand' ? (
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-coral-accent" />
              <span>Industry Demand (%)</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              <span>Your Verified Readiness (%)</span>
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              <span>Readiness Score (%)</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-coral-accent" />
              <span>Market Skill Coverage (%)</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3.5 border-t-2 border-dashed border-amber-400" />
              <span>Skill Gap Index (lower is better)</span>
            </span>
          </div>
        )}

        <span className="font-mono text-[11px] text-brand-muted">
          Hover any data point to inspect exact job demand metrics
        </span>
      </div>
    </section>
  );
}
