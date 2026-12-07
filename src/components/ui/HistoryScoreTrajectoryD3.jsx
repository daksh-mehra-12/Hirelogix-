import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { TrendingUp, Award, Layers, Sparkles, ArrowUpRight } from 'lucide-react';
import { buildHistoryD3TrajectoryData } from '../../utils/metricExplainersAndVersions';
import { playClickSound } from '../../services/sound';

export default function HistoryScoreTrajectoryD3({
  sessions = [],
  activeSessionId = null,
  onSelectSession
}) {
  const [chartMode, setChartMode] = useState('overlay'); // 'overlay' | 'overall'
  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const trajectory = useMemo(
    () => buildHistoryD3TrajectoryData(sessions, activeSessionId),
    [sessions, activeSessionId]
  );

  const {
    points,
    baselineScore,
    latestScore,
    peakScore,
    netGrowth,
    avgVelocityPerVersion,
    shortlistThreshold,
    yDomain
  } = trajectory;

  const svgWidth = 520;
  const svgHeight = 235;
  const margin = { top: 24, right: 26, bottom: 42, left: 38 };
  const innerWidth = svgWidth - margin.left - margin.right;
  const innerHeight = svgHeight - margin.top - margin.bottom;

  const d3Geometry = useMemo(() => {
    if (!points || points.length === 0) return null;

    const xDomain = points.map((p) => p.id);
    const xScale = d3
      .scalePoint()
      .domain(xDomain)
      .range([0, innerWidth])
      .padding(points.length === 1 ? 0.5 : 0.18);

    const yScale = d3
      .scaleLinear()
      .domain(yDomain)
      .range([innerHeight, 0])
      .clamp(true);

    const overallAreaGenerator = d3
      .area()
      .x((d) => xScale(d.id))
      .y0(innerHeight)
      .y1((d) => yScale(d.overallScore))
      .curve(d3.curveMonotoneX);

    const overallLineGenerator = d3
      .line()
      .x((d) => xScale(d.id))
      .y((d) => yScale(d.overallScore))
      .curve(d3.curveMonotoneX);

    const skillsLineGenerator = d3
      .line()
      .x((d) => xScale(d.id))
      .y((d) => yScale(d.skillsScore))
      .curve(d3.curveMonotoneX);

    const impactLineGenerator = d3
      .line()
      .x((d) => xScale(d.id))
      .y((d) => yScale(d.impactScore))
      .curve(d3.curveMonotoneX);

    const yTicks = yScale.ticks(4);

    const plottedNodes = points.map((pt) => ({
      ...pt,
      cx: xScale(pt.id) ?? innerWidth / 2,
      cyOverall: yScale(pt.overallScore),
      cySkills: yScale(pt.skillsScore),
      cyImpact: yScale(pt.impactScore)
    }));

    return {
      yScale,
      yTicks,
      shortlistY: yScale(shortlistThreshold),
      baselineY: yScale(baselineScore),
      overallAreaPath: overallAreaGenerator(points) || '',
      overallLinePath: overallLineGenerator(points) || '',
      skillsLinePath: skillsLineGenerator(points) || '',
      impactLinePath: impactLineGenerator(points) || '',
      plottedNodes
    };
  }, [points, innerWidth, innerHeight, yDomain, shortlistThreshold, baselineScore]);

  const inspectedNode = useMemo(() => {
    if (!d3Geometry || d3Geometry.plottedNodes.length === 0) return null;
    if (hoveredNodeId) {
      const found = d3Geometry.plottedNodes.find((n) => n.id === hoveredNodeId);
      if (found) return found;
    }
    const activeNode = d3Geometry.plottedNodes.find((n) => n.isActive);
    return activeNode || d3Geometry.plottedNodes[d3Geometry.plottedNodes.length - 1];
  }, [d3Geometry, hoveredNodeId]);

  if (!points || points.length === 0 || !d3Geometry) {
    return null;
  }

  return (
    <div
      data-testid="history-d3-growth-chart"
      className="p-5 rounded-3xl bg-charcoal-850/95 border border-brand-border space-y-4 shadow-xl"
    >
      {/* Header & Mode Selector */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-border/70 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-coral-accent/15 border border-coral-accent/30 text-coral-accent">
              <TrendingUp className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-display font-black text-sm text-brand-primary tracking-tight">
                D3 Resume Score Growth Trajectory
              </h3>
              <p className="text-[11px] text-brand-secondary">
                Visual comparison of ATS & dimensional scores across {points.length} chronological resume versions
              </p>
            </div>
          </div>
        </div>

        {/* Comparison Mode Toggle */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-charcoal-900 border border-brand-border">
          <button
            type="button"
            data-testid="d3-trajectory-mode-overlay"
            onClick={() => {
              playClickSound();
              setChartMode('overlay');
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
              chartMode === 'overlay'
                ? 'bg-coral-accent text-charcoal-950 shadow-sm'
                : 'text-brand-secondary hover:text-brand-primary'
            }`}
          >
            Multi-Metric Compare
          </button>
          <button
            type="button"
            data-testid="d3-trajectory-mode-overall"
            onClick={() => {
              playClickSound();
              setChartMode('overall');
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
              chartMode === 'overall'
                ? 'bg-coral-accent text-charcoal-950 shadow-sm'
                : 'text-brand-secondary hover:text-brand-primary'
            }`}
          >
            Overall Trajectory
          </button>
        </div>
      </div>

      {/* Trajectory Growth KPI Strip */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="p-2.5 rounded-2xl bg-charcoal-900/90 border border-brand-border">
          <span className="text-[9px] font-mono uppercase text-brand-muted block">
            Baseline (#1)
          </span>
          <span className="font-display font-black text-sm text-brand-primary">
            {baselineScore}%
          </span>
        </div>

        <div className="p-2.5 rounded-2xl bg-charcoal-900/90 border border-brand-border">
          <span className="text-[9px] font-mono uppercase text-brand-muted block">
            Latest (#{points.length})
          </span>
          <span className="font-display font-black text-sm text-coral-accent">
            {latestScore}%
          </span>
        </div>

        <div className="p-2.5 rounded-2xl bg-charcoal-900/90 border border-brand-border">
          <span className="text-[9px] font-mono uppercase text-brand-muted block">
            Net Trajectory
          </span>
          <span
            data-testid="history-d3-net-growth"
            className={`font-display font-black text-sm ${
              netGrowth >= 0 ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {netGrowth >= 0 ? `+${netGrowth} pts` : `${netGrowth} pts`}
          </span>
        </div>

        <div className="p-2.5 rounded-2xl bg-charcoal-900/90 border border-brand-border">
          <span className="text-[9px] font-mono uppercase text-brand-muted block">
            Avg Velocity
          </span>
          <span className="font-display font-black text-sm text-indigo-400">
            {avgVelocityPerVersion >= 0
              ? `+${avgVelocityPerVersion}/ver`
              : `${avgVelocityPerVersion}/ver`}
          </span>
        </div>
      </div>

      {/* D3 SVG Visual Comparison Chart */}
      <div className="relative rounded-2xl bg-charcoal-950/90 border border-brand-border p-3 overflow-hidden">
        <svg
          data-testid="history-d3-svg"
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="D3 Resume Score Growth Trajectory Comparison Chart"
        >
          <defs>
            <linearGradient id="historyD3AreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff6b4a" stopOpacity="0.36" />
              <stop offset="65%" stopColor="#10b981" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#0f1115" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="historyD3LineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="50%" stopColor="#ff6b4a" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>

          <g transform={`translate(${margin.left}, ${margin.top})`}>
            {/* Horizontal Y-Axis Gridlines & Labels */}
            {d3Geometry.yTicks.map((tickVal) => {
              const yPos = d3Geometry.yScale(tickVal);
              return (
                <g key={tickVal} transform={`translate(0, ${yPos})`}>
                  <line
                    x1={0}
                    x2={innerWidth}
                    y1={0}
                    y2={0}
                    stroke="#262936"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <text
                    x={-8}
                    y={3}
                    textAnchor="end"
                    className="fill-brand-muted font-mono text-[9px]"
                  >
                    {tickVal}%
                  </text>
                </g>
              );
            })}

            {/* 80% Recruiter Priority Shortlist Threshold Line */}
            <g transform={`translate(0, ${d3Geometry.shortlistY})`}>
              <line
                x1={0}
                x2={innerWidth}
                y1={0}
                y2={0}
                stroke="#10b981"
                strokeDasharray="5 4"
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
              <text
                x={innerWidth - 2}
                y={-5}
                textAnchor="end"
                className="fill-emerald-400/90 font-mono text-[8px] font-bold"
              >
                80% SHORTLIST BENCHMARK
              </text>
            </g>

            {/* Primary Area Fill under Overall ATS Score */}
            {points.length > 1 && (
              <path
                d={d3Geometry.overallAreaPath}
                fill="url(#historyD3AreaGrad)"
              />
            )}

            {/* Multi-Metric Overlay Comparison Curves (Skills Depth & STAR Impact) */}
            {chartMode === 'overlay' && points.length > 1 && (
              <>
                <path
                  data-testid="d3-skills-trajectory-line"
                  d={d3Geometry.skillsLinePath}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.75"
                  strokeDasharray="4 3"
                  strokeOpacity="0.85"
                />
                <path
                  data-testid="d3-impact-trajectory-line"
                  d={d3Geometry.impactLinePath}
                  fill="none"
                  stroke="#818cf8"
                  strokeWidth="1.75"
                  strokeDasharray="2 3"
                  strokeOpacity="0.85"
                />
              </>
            )}

            {/* Primary Overall ATS Score Growth Line */}
            {points.length > 1 && (
              <path
                data-testid="d3-overall-trajectory-line"
                d={d3Geometry.overallLinePath}
                fill="none"
                stroke="url(#historyD3LineGrad)"
                strokeWidth="3"
                strokeLinecap="round"
              />
            )}

            {/* Interactive Chronological Nodes */}
            {d3Geometry.plottedNodes.map((node, idx) => {
              const isSelectedOrHovered =
                inspectedNode?.id === node.id || node.isActive;
              const nodeColor =
                node.overallScore >= 85
                  ? '#10b981'
                  : node.overallScore >= 75
                  ? '#ff6b4a'
                  : '#f59e0b';

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.cx}, 0)`}
                  data-testid={`history-d3-node-${idx}`}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onClick={() => {
                    playClickSound();
                    setHoveredNodeId(node.id);
                    if (onSelectSession && node.rawSession) {
                      onSelectSession(node.rawSession);
                    }
                  }}
                  className="cursor-pointer group"
                >
                  {/* Vertical Guide Line on Active/Hovered Node */}
                  <line
                    x1={0}
                    x2={0}
                    y1={0}
                    y2={innerHeight}
                    stroke={isSelectedOrHovered ? '#ff6b4a' : '#262936'}
                    strokeWidth={isSelectedOrHovered ? '1.5' : '0.75'}
                    strokeDasharray={isSelectedOrHovered ? 'none' : '2 2'}
                    opacity={isSelectedOrHovered ? 0.65 : 0.3}
                  />

                  {/* Sub-metric dots when in Overlay Mode */}
                  {chartMode === 'overlay' && (
                    <>
                      <circle
                        cx={0}
                        cy={node.cySkills}
                        r={3}
                        fill="#34d399"
                        stroke="#0f1115"
                        strokeWidth="1"
                      />
                      <circle
                        cx={0}
                        cy={node.cyImpact}
                        r={3}
                        fill="#818cf8"
                        stroke="#0f1115"
                        strokeWidth="1"
                      />
                    </>
                  )}

                  {/* Outer Pulse Ring on Selected/Active Node */}
                  {isSelectedOrHovered && (
                    <circle
                      cx={0}
                      cy={node.cyOverall}
                      r={9}
                      fill={nodeColor}
                      fillOpacity="0.22"
                      stroke={nodeColor}
                      strokeWidth="1"
                    />
                  )}

                  {/* Primary Score Node Circle */}
                  <circle
                    cx={0}
                    cy={node.cyOverall}
                    r={isSelectedOrHovered ? 5.5 : 4.5}
                    fill={nodeColor}
                    stroke="#0f1115"
                    strokeWidth="2"
                  />

                  {/* Score Callout Pill above Node */}
                  <g transform={`translate(0, ${Math.max(10, node.cyOverall - 11)})`}>
                    <text
                      x={0}
                      y={0}
                      textAnchor="middle"
                      className="fill-brand-primary font-mono text-[9px] font-bold"
                    >
                      {node.overallScore}%
                    </text>
                  </g>

                  {/* X-Axis Version & Step Label */}
                  <text
                    x={0}
                    y={innerHeight + 15}
                    textAnchor="middle"
                    className={`font-mono text-[9px] font-bold ${
                      isSelectedOrHovered ? 'fill-coral-accent' : 'fill-brand-secondary'
                    }`}
                  >
                    #{node.stepNumber}·{node.versionTag}
                  </text>
                  <text
                    x={0}
                    y={innerHeight + 27}
                    textAnchor="middle"
                    className="fill-brand-muted font-mono text-[8px]"
                  >
                    {node.dateLabel}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Legend Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-brand-border/60 text-[10px] font-mono text-brand-secondary">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-coral-accent inline-block" />
              <span className="font-bold text-brand-primary">Overall ATS</span>
            </span>
            {chartMode === 'overlay' && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" />
                  <span>Skills Depth</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-indigo-400 inline-block" />
                  <span>STAR Impact</span>
                </span>
              </>
            )}
          </div>
          <span className="text-brand-muted">
            Click any version node to switch session
          </span>
        </div>
      </div>

      {/* Interactive Inspected Node Trajectory Details Card */}
      {inspectedNode && (
        <div
          data-testid="history-d3-node-inspector"
          className="p-3.5 rounded-2xl bg-charcoal-900/95 border border-coral-accent/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-coral-accent/15 border border-coral-accent/30 text-coral-accent font-mono font-bold text-[10px]">
                Step #{inspectedNode.stepNumber} · {inspectedNode.versionTag}
              </span>
              <span className="font-display font-bold text-xs text-brand-primary truncate">
                {inspectedNode.candidateName}
              </span>
              <span
                className={`text-[10px] font-mono font-bold ${
                  inspectedNode.deltaFromBaseline >= 0
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              >
                ({inspectedNode.deltaFromBaseline >= 0
                  ? `+${inspectedNode.deltaFromBaseline}`
                  : inspectedNode.deltaFromBaseline}{' '}
                pts vs Baseline)
              </span>
            </div>
            <p className="text-[11px] text-brand-secondary truncate">
              {inspectedNode.rewriteNote}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-brand-muted pt-0.5">
              <span>
                Overall: <strong className="text-coral-accent">{inspectedNode.overallScore}%</strong>
              </span>
              <span>
                Skills: <strong className="text-emerald-400">{inspectedNode.skillsScore}%</strong>
              </span>
              <span>
                STAR Impact: <strong className="text-indigo-400">{inspectedNode.impactScore}%</strong>
              </span>
              <span>
                Cloud/DevOps: <strong className="text-brand-primary">{inspectedNode.devopsScore}%</strong>
              </span>
            </div>
          </div>

          {onSelectSession && inspectedNode.rawSession && (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onSelectSession(inspectedNode.rawSession);
              }}
              className="px-3 py-1.5 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-coral-accent/40 text-coral-accent text-[11px] font-mono font-bold flex items-center gap-1 shrink-0 self-start sm:self-center cursor-pointer"
            >
              <span>Inspect</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
