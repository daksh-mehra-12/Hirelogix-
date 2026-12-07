import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import {
  Grid,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Layers,
  Zap,
  Info
} from 'lucide-react';
import { buildSkillIndustryHeatmapData } from '../../utils/skillHeatmapData';
import { getHeatmapClusterExplainer } from '../../utils/metricExplainersAndVersions';
import MetricExplainerTooltip from './MetricExplainerTooltip';
import { playClickSound } from '../../services/sound';

export default function SkillIndustryHeatmapD3({
  activeResume = null,
  allResumes = []
}) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'underskilled' | 'strengths'
  const [selectedCell, setSelectedCell] = useState(null);
  const [hoveredTooltipTarget, setHoveredTooltipTarget] = useState(null);
  const svgRef = useRef(null);

  const heatmapData = useMemo(
    () => buildSkillIndustryHeatmapData(activeResume, allResumes, filterMode),
    [activeResume, allResumes, filterMode]
  );

  const {
    candidateName,
    targetRole,
    domains,
    tierColumns,
    cells,
    verifiedCount,
    highDemandStrengthsCount,
    underskilledHighDemandCount,
    industryAlignmentScore,
    topUnderskilledSkills,
    topStrengthSkills
  } = heatmapData;

  // Keep default selectedCell synced with top underskilled or first cell
  useEffect(() => {
    if (!selectedCell && cells.length > 0) {
      setSelectedCell(topUnderskilledSkills[0] || cells[0]);
    } else if (selectedCell) {
      const updated = cells.find((c) => c.id === selectedCell.id);
      if (updated) setSelectedCell(updated);
    }
  }, [cells]);

  // Render D3 Heatmap Matrix into SVG
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !cells.length) return;

    const width = 820;
    const height = 340;
    const margin = { top: 36, right: 16, bottom: 14, left: 138 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // D3 Band Scales for Columns (Skill Tiers) and Rows (Industry Domains)
    const xScale = d3
      .scaleBand()
      .domain(tierColumns)
      .range([0, innerWidth])
      .paddingInner(0.08)
      .paddingOuter(0.02);

    const yScale = d3
      .scaleBand()
      .domain(domains)
      .range([0, innerHeight])
      .paddingInner(0.14)
      .paddingOuter(0.02);

    // D3 Color Scales for High-Demand Strengths vs Underskilled Gaps
    const strengthColorScale = d3
      .scaleLinear()
      .domain([70, 98])
      .range(['#065F46', '#10B981'])
      .clamp(true);

    const underskilledColorScale = d3
      .scaleLinear()
      .domain([75, 98])
      .range(['#7C2D12', '#FF6B4A'])
      .clamp(true);

    // Column Header Labels
    g.selectAll('.heatmap-col-label')
      .data(tierColumns)
      .join('text')
      .attr('class', 'heatmap-col-label')
      .attr('x', (d) => (xScale(d) || 0) + xScale.bandwidth() / 2)
      .attr('y', -12)
      .attr('text-anchor', 'middle')
      .attr('fill', '#9CA3AF')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .text((d, idx) => `BENCHMARK SLOT #${idx + 1}`);

    // Row Domain Labels (Interactive Cluster Hover)
    g.selectAll('.heatmap-row-label')
      .data(domains)
      .join('text')
      .attr('class', 'heatmap-row-label')
      .attr('x', -12)
      .attr('y', (d) => (yScale(d) || 0) + yScale.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end')
      .attr('fill', '#F3F4F6')
      .attr('font-family', 'Outfit, sans-serif')
      .attr('font-size', '12px')
      .attr('font-weight', '700')
      .style('cursor', 'help')
      .text((d) => d)
      .on('mouseenter', function (_event, domainName) {
        d3.select(this).attr('fill', '#FF6B4A');
        setHoveredTooltipTarget(domainName);
      })
      .on('mouseleave', function () {
        d3.select(this).attr('fill', '#F3F4F6');
        setHoveredTooltipTarget(null);
      });

    // Bind Cells
    const cellGroups = g
      .selectAll('.heatmap-cell-group')
      .data(cells, (d) => d.id)
      .join('g')
      .attr('class', 'heatmap-cell-group')
      .attr(
        'transform',
        (d) => `translate(${xScale(d.colLabel) || 0},${yScale(d.domain) || 0})`
      )
      .style('cursor', 'pointer')
      .style('opacity', (d) => (d.dimmed ? 0.22 : 1))
      .on('mouseenter', function (_event, d) {
        d3.select(this).select('rect.cell-bg').attr('stroke-width', 2.4);
        setSelectedCell(d);
        setHoveredTooltipTarget(d);
      })
      .on('mouseleave', function (_event, d) {
        const isSel = selectedCell && selectedCell.id === d.id;
        d3.select(this)
          .select('rect.cell-bg')
          .attr('stroke-width', isSel ? 2.2 : 1.2);
        setHoveredTooltipTarget(null);
      })
      .on('click', function (_event, d) {
        playClickSound();
        setSelectedCell(d);
        setHoveredTooltipTarget(d);
      });

    // Cell Background Rectangles
    cellGroups
      .append('rect')
      .attr('class', 'cell-bg')
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('rx', 10)
      .attr('ry', 10)
      .attr('fill', (d) => {
        if (d.status === 'high-demand-strength') {
          return strengthColorScale(d.industryDemand);
        }
        if (d.status === 'underskilled-high-demand') {
          return underskilledColorScale(d.industryDemand);
        }
        if (d.status === 'verified-competency') {
          return '#115E59';
        }
        return '#1F242D';
      })
      .attr('fill-opacity', (d) => {
        if (d.status === 'high-demand-strength') return 0.34;
        if (d.status === 'underskilled-high-demand') return 0.38;
        if (d.status === 'verified-competency') return 0.28;
        return 0.85;
      })
      .attr('stroke', (d) => {
        if (selectedCell && selectedCell.id === d.id) return '#FFFFFF';
        if (d.status === 'high-demand-strength') return '#10B981';
        if (d.status === 'underskilled-high-demand') return '#FF6B4A';
        if (d.status === 'verified-competency') return '#2DD4BF';
        return 'rgba(255,255,255,0.12)';
      })
      .attr('stroke-width', (d) =>
        selectedCell && selectedCell.id === d.id ? 2.2 : 1.2
      );

    // Top-right Demand Badge inside Cell
    cellGroups
      .append('text')
      .attr('x', xScale.bandwidth() - 8)
      .attr('y', 15)
      .attr('text-anchor', 'end')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '9px')
      .attr('font-weight', '700')
      .attr('fill', (d) => {
        if (d.status === 'high-demand-strength') return '#34D399';
        if (d.status === 'underskilled-high-demand') return '#FF8065';
        if (d.status === 'verified-competency') return '#5EEAD4';
        return '#9CA3AF';
      })
      .text((d) => `${d.industryDemand}% req`);

    // Status Indicator Dot / Tag on Top-Left
    cellGroups
      .append('circle')
      .attr('cx', 10)
      .attr('cy', 11)
      .attr('r', 3.5)
      .attr('fill', (d) => {
        if (d.status === 'high-demand-strength') return '#10B981';
        if (d.status === 'underskilled-high-demand') return '#FF6B4A';
        if (d.status === 'verified-competency') return '#2DD4BF';
        return '#6B7280';
      });

    // Skill Name Label inside Cell
    cellGroups
      .append('text')
      .attr('x', 10)
      .attr('y', yScale.bandwidth() / 2 + 5)
      .attr('font-family', 'Outfit, sans-serif')
      .attr('font-size', '12.5px')
      .attr('font-weight', '800')
      .attr('fill', '#FFFFFF')
      .text((d) => d.skill);

    // Bottom Status Sub-label inside Cell
    cellGroups
      .append('text')
      .attr('x', 10)
      .attr('y', yScale.bandwidth() - 7)
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '8.5px')
      .attr('fill', (d) => {
        if (d.isVerified) return '#A7F3D0';
        if (d.status === 'underskilled-high-demand') return '#FDBA74';
        return '#9CA3AF';
      })
      .text((d) =>
        d.isVerified
          ? '✓ VERIFIED IN RESUME'
          : d.status === 'underskilled-high-demand'
          ? '⚡ HIGH-DEMAND GAP'
          : '○ OPTIONAL UPSKILL'
      );
  }, [cells, domains, tierColumns, selectedCell?.id]);

  return (
    <div
      data-testid="d3-skill-industry-heatmap"
      className="p-6 sm:p-8 rounded-3xl bg-charcoal-900/85 border border-brand-border space-y-6 shadow-2xl relative overflow-hidden"
    >
      {/* Background Accent Glow */}
      <div className="absolute -top-24 right-1/3 w-96 h-48 bg-coral-accent/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 left-1/4 w-96 h-48 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header & Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-5 relative z-10">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-coral-accent/15 border border-coral-accent/30 text-coral-accent text-[10px] font-mono font-bold uppercase tracking-wider">
              <Grid className="w-3.5 h-3.5" />
              <span>D3 COMPETENCY VS. INDUSTRY DEMAND HEATMAP</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-charcoal-800 border border-brand-border text-brand-secondary text-[10px] font-mono">
              <span>Inspecting:</span>
              <strong className="text-brand-primary">{candidateName}</strong>
              <span>({targetRole})</span>
            </span>
          </div>

          <h3 className="font-display font-black text-xl sm:text-2xl text-brand-primary">
            Extracted Resume Skills vs. Industry Requirements Matrix
          </h3>
          <p className="text-xs text-brand-secondary max-w-2xl">
            Interactive D3 heatmap plotting your verified resume competencies against 30 high-frequency engineering requirements to isolate <strong className="text-coral-accent">High-Demand Underskilled Gaps</strong> vs. <strong className="text-emerald-400">Verified Strengths</strong>.
          </p>
        </div>

        {/* Filter Mode Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setFilterMode('all');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
              filterMode === 'all'
                ? 'btn-coral text-charcoal-950 border-coral-accent shadow-md'
                : 'bg-charcoal-850 border-brand-border text-brand-secondary hover:text-brand-primary'
            }`}
          >
            All Skills (30)
          </button>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              setFilterMode('underskilled');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
              filterMode === 'underskilled'
                ? 'bg-coral-accent/20 border-coral-accent text-coral-accent shadow-md'
                : 'bg-charcoal-850 border-brand-border text-brand-secondary hover:text-coral-accent'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-coral-accent" />
            <span>Underskilled Gaps ({underskilledHighDemandCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              setFilterMode('strengths');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
              filterMode === 'strengths'
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 shadow-md'
                : 'bg-charcoal-850 border-brand-border text-brand-secondary hover:text-emerald-400'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Verified Strengths ({verifiedCount})</span>
          </button>
        </div>
      </div>

      {/* Top Summary Telemetry Row with Metric Explainer Tooltips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 relative z-20">
        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-brand-border">
          <MetricExplainerTooltip
            metricKey="industry_alignment"
            scoreValue={industryAlignmentScore}
            position="bottom"
            className="w-full"
          >
            <div>
              <span className="text-[10px] font-mono uppercase text-brand-muted block">
                Industry Demand Coverage
              </span>
              <span className="font-display font-black text-2xl text-brand-primary">
                {industryAlignmentScore}%
              </span>
              <span className="text-[10px] font-mono text-brand-secondary block">
                Weighted Market Fit
              </span>
            </div>
          </MetricExplainerTooltip>
        </div>

        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-emerald-500/30">
          <MetricExplainerTooltip
            metricKey="high_demand_strengths"
            position="bottom"
            className="w-full"
          >
            <div>
              <span className="text-[10px] font-mono uppercase text-emerald-400 block font-bold">
                High-Demand Strengths
              </span>
              <span className="font-display font-black text-2xl text-emerald-400">
                {highDemandStrengthsCount} Skills
              </span>
              <span className="text-[10px] font-mono text-brand-secondary block">
                82%+ Market Demand & Verified
              </span>
            </div>
          </MetricExplainerTooltip>
        </div>

        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-coral-accent/40">
          <MetricExplainerTooltip
            metricKey="underskilled_gaps"
            position="bottom"
            className="w-full"
          >
            <div>
              <span className="text-[10px] font-mono uppercase text-coral-accent block font-bold">
                High-Demand Underskilled
              </span>
              <span className="font-display font-black text-2xl text-coral-accent">
                {underskilledHighDemandCount} Gaps
              </span>
              <span className="text-[10px] font-mono text-brand-secondary block">
                Priority Upskilling Targets
              </span>
            </div>
          </MetricExplainerTooltip>
        </div>

        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-brand-border">
          <MetricExplainerTooltip
            metricKey="skills"
            scoreValue={Math.round((verifiedCount / 30) * 100)}
            position="bottom"
            className="w-full"
          >
            <div>
              <span className="text-[10px] font-mono uppercase text-brand-muted block">
                Total Verified in Matrix
              </span>
              <span className="font-display font-black text-2xl text-brand-primary">
                {verifiedCount} / 30
              </span>
              <span className="text-[10px] font-mono text-brand-secondary block">
                Across 5 Tech Domains
              </span>
            </div>
          </MetricExplainerTooltip>
        </div>
      </div>

      {/* Domain Cluster Explainer Bar (Hover any cluster for detailed explanation) */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-charcoal-950/60 border border-brand-border relative z-20">
        <span className="text-[11px] font-mono text-brand-secondary flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-coral-accent" />
          <span>Hover any Heatmap Cluster or Cell for detailed metric explainers:</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {domains.map((domain) => (
            <MetricExplainerTooltip
              key={domain}
              heatmapTarget={domain}
              position="top"
              showIcon={false}
            >
              <button
                type="button"
                data-testid={`heatmap-cluster-pill-${domain}`}
                onMouseEnter={() => setHoveredTooltipTarget(domain)}
                onMouseLeave={() => setHoveredTooltipTarget(null)}
                className="px-3 py-1 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border hover:border-coral-accent/50 text-xs font-mono text-brand-primary transition-all cursor-help flex items-center gap-1.5"
              >
                <span>{domain}</span>
                <Info className="w-3 h-3 text-coral-accent" />
              </button>
            </MetricExplainerTooltip>
          ))}
        </div>
      </div>

      {/* D3 SVG Matrix + Selected Cell Live Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start relative z-10">
        {/* Left/Center: D3 SVG Canvas */}
        <div className="xl:col-span-8 p-4 rounded-2xl bg-charcoal-950/80 border border-brand-border overflow-x-auto relative">
          {hoveredTooltipTarget && (() => {
            const activeExplainer = getHeatmapClusterExplainer(hoveredTooltipTarget);
            return (
              <div
                role="tooltip"
                data-testid="heatmap-floating-tooltip"
                className="mb-3 p-3.5 rounded-2xl bg-charcoal-900/95 border border-coral-accent/50 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-xs text-white">
                      {activeExplainer.title}
                    </span>
                    <span className="text-[10px] font-mono text-coral-accent">
                      {activeExplainer.subtitle}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300 leading-snug">
                    {activeExplainer.summary}
                  </p>
                  <p className="text-[10px] font-mono text-emerald-300">
                    {activeExplainer.actionableAdvice}
                  </p>
                </div>
                <div className="shrink-0 px-3 py-1.5 rounded-xl bg-charcoal-950 border border-white/10 text-[10px] font-mono text-indigo-300">
                  {activeExplainer.formula}
                </div>
              </div>
            );
          })()}

          <svg
            ref={svgRef}
            data-testid="d3-heatmap-svg"
            className="w-full min-w-[640px] h-auto select-none"
            role="img"
            aria-label="D3 Heatmap of Extracted Resume Skills versus Industry Requirements"
          />

          {/* Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-2 border-t border-brand-border/60 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-500/40 border border-emerald-400 inline-block" />
                <span className="text-emerald-300 font-bold">High-Demand Strength (Verified)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-coral-accent/40 border border-coral-accent inline-block" />
                <span className="text-coral-accent font-bold">High-Demand Underskilled Gap</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-teal-500/30 border border-teal-400 inline-block" />
                <span className="text-brand-secondary">Verified Secondary Skill</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-charcoal-800 border border-white/15 inline-block" />
                <span className="text-brand-muted">Optional Upskill</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right: Active Cell Telemetry Inspector & Priority Action List */}
        <div className="xl:col-span-4 space-y-4">
          {selectedCell && (
            <div className="p-5 rounded-2xl bg-charcoal-850 border border-coral-accent/40 space-y-3 shadow-lg">
              <div className="flex items-center justify-between gap-2 border-b border-brand-border pb-2.5">
                <div>
                  <span className="text-[10px] font-mono uppercase text-brand-muted block">
                    {selectedCell.domain} • {selectedCell.colLabel}
                  </span>
                  <h4 className="font-display font-black text-xl text-brand-primary">
                    {selectedCell.skill}
                  </h4>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-mono font-bold border ${
                    selectedCell.isVerified
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-coral-accent/15 text-coral-accent border-coral-accent/40'
                  }`}
                >
                  {selectedCell.statusLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-center font-mono">
                <div className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border">
                  <span className="text-[9px] text-brand-muted uppercase block">
                    Industry Demand
                  </span>
                  <span className="font-display font-black text-base text-coral-accent">
                    {selectedCell.industryDemand}%
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border">
                  <span className="text-[9px] text-brand-muted uppercase block">
                    Resume Signal
                  </span>
                  <span
                    className={`font-display font-black text-base ${
                      selectedCell.isVerified ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {selectedCell.isVerified ? `${selectedCell.candidateStrength}%` : 'Missing (0%)'}
                  </span>
                </div>
              </div>

              <p className="text-xs text-brand-secondary leading-relaxed">
                {selectedCell.isVerified
                  ? `${selectedCell.skill} is verified in ${candidateName}'s resume and aligns with ${selectedCell.industryDemand}% of target ${targetRole} job descriptions.`
                  : `${selectedCell.skill} appears in ${selectedCell.industryDemand}% of industry requirements for ${targetRole} roles, but was not detected in the active resume.`}
              </p>
            </div>
          )}

          {/* Top High-Demand Underskilled Callout List */}
          <div className="p-4 rounded-2xl bg-charcoal-850/80 border border-brand-border space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase font-bold text-coral-accent flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                <span>Top High-Demand Underskilled Areas</span>
              </span>
              <span className="text-[10px] font-mono text-brand-muted">Action Priority</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {topUnderskilledSkills.map((cell) => (
                <button
                  key={cell.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setSelectedCell(cell);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-mono flex items-center gap-1.5 border transition-all cursor-pointer ${
                    selectedCell?.id === cell.id
                      ? 'bg-coral-accent text-charcoal-950 font-bold border-coral-accent'
                      : 'bg-charcoal-900 text-brand-primary border-coral-accent/30 hover:border-coral-accent'
                  }`}
                >
                  <span>{cell.skill}</span>
                  <span
                    className={`text-[10px] ${
                      selectedCell?.id === cell.id ? 'text-charcoal-950' : 'text-coral-accent'
                    }`}
                  >
                    {cell.industryDemand}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
