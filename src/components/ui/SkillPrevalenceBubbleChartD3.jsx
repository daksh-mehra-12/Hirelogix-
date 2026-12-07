import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import {
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sparkles,
  Filter,
  Sliders,
  RefreshCw
} from 'lucide-react';
import {
  buildSkillBubbleChartData,
  PROFICIENCY_TIERS,
  DEFAULT_ROLE_JOB_DESCRIPTIONS
} from '../../utils/skillBubbleChartData';
import { fetchSkillBubblesFromBackend } from '../../services/resumeAnalysis';
import { playClickSound } from '../../services/sound';

export default function SkillPrevalenceBubbleChartD3({
  activeResume = null,
  allResumes = [],
  initialJdText = ''
}) {
  const primaryResume =
    activeResume || (Array.isArray(allResumes) && allResumes[0]) || null;

  const [jdText, setJdText] = useState(() => {
    if (initialJdText) return initialJdText;
    const role = primaryResume?.targetRole || 'Full Stack AI Engineer';
    return (
      DEFAULT_ROLE_JOB_DESCRIPTIONS[role] ||
      DEFAULT_ROLE_JOB_DESCRIPTIONS['Full Stack AI Engineer']
    );
  });
  const [isJdEditorOpen, setIsJdEditorOpen] = useState(false);
  const [filterMode, setFilterMode] = useState('extracted'); // 'extracted' | 'jd_matched' | 'expert' | 'all'
  const [selectedSkillName, setSelectedSkillName] = useState(null);
  const [backendChartPayload, setBackendChartPayload] = useState(null);

  const svgRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    if (!primaryResume?.id) return () => {};
    fetchSkillBubblesFromBackend(primaryResume.id, jdText, filterMode).then((data) => {
      if (!cancelled && data && Array.isArray(data.bubbles)) {
        setBackendChartPayload({
          resumeId: primaryResume.id,
          jdText,
          filterMode,
          data
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [primaryResume?.id, jdText, filterMode]);

  const localChartData = useMemo(
    () => buildSkillBubbleChartData(primaryResume, jdText, filterMode),
    [primaryResume, jdText, filterMode]
  );

  const chartData =
    backendChartPayload &&
    backendChartPayload.resumeId === primaryResume?.id &&
    backendChartPayload.jdText === jdText &&
    backendChartPayload.filterMode === filterMode &&
    backendChartPayload.data?.bubbles?.length > 0
      ? backendChartPayload.data
      : localChartData;

  const { candidateName, targetRole, bubbles, summary } = chartData;

  const selectedBubble = useMemo(() => {
    if (!bubbles || bubbles.length === 0) return null;
    if (selectedSkillName) {
      const found = bubbles.find((b) => b.skill === selectedSkillName);
      if (found) return found;
    }
    return bubbles[0];
  }, [bubbles, selectedSkillName]);

  // Render D3 Pack Bubble Chart
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = 760;
    const height = 430;
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    if (!bubbles || bubbles.length === 0) {
      svg
        .append('text')
        .attr('x', width / 2)
        .attr('y', height / 2)
        .attr('text-anchor', 'middle')
        .attr('fill', '#9CA3AF')
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('font-size', '12px')
        .text('No skills match the selected filter.');
      return;
    }

    // Build D3 hierarchy & pack layout sized by radiusWeight (which derives from JD prevalence)
    const root = d3
      .hierarchy({ children: bubbles })
      .sum((d) => Math.max(10, Number(d.radiusWeight) || 14))
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    const packLayout = d3
      .pack()
      .size([width - 24, height - 24])
      .padding(10);

    const packedRoot = packLayout(root);
    const leaves = packedRoot.leaves();

    const defs = svg.append('defs');
    // Subtle radial gradients for each proficiency tier
    Object.values(PROFICIENCY_TIERS).forEach((tier) => {
      const grad = defs
        .append('radialGradient')
        .attr('id', `bubble-grad-${tier.id}`)
        .attr('cx', '35%')
        .attr('cy', '30%')
        .attr('r', '70%');
      grad
        .append('stop')
        .attr('offset', '0%')
        .attr('stop-color', tier.stroke)
        .attr('stop-opacity', 0.42);
      grad
        .append('stop')
        .attr('offset', '100%')
        .attr('stop-color', tier.fill)
        .attr('stop-opacity', 0.22);
    });

    const container = svg.append('g').attr('transform', 'translate(12, 12)');

    const nodeGroups = container
      .selectAll('.d3-skill-bubble-node')
      .data(leaves, (d) => d.data.id)
      .join('g')
      .attr('class', 'd3-skill-bubble-node')
      .attr('data-testid', (d) => `d3-bubble-node-${d.data.skill}`)
      .attr('transform', (d) => `translate(${d.x},${d.y})`)
      .style('cursor', 'pointer')
      .on('mouseenter', function (_event, d) {
        d3.select(this)
          .select('circle.bubble-main-circle')
          .attr('stroke-width', 3)
          .attr('fill-opacity', 1);
        setSelectedSkillName(d.data.skill);
      })
      .on('mouseleave', function (_event, d) {
        const isSel = selectedBubble && selectedBubble.skill === d.data.skill;
        d3.select(this)
          .select('circle.bubble-main-circle')
          .attr('stroke-width', isSel ? 2.8 : 1.6);
      })
      .on('click', function (_event, d) {
        playClickSound();
        setSelectedSkillName(d.data.skill);
      });

    // Outer glow ring for selected bubble or high-JD-prevalence bubbles
    nodeGroups
      .append('circle')
      .attr('class', 'bubble-outer-ring')
      .attr('r', (d) => Math.max(14, d.r + 3))
      .attr('fill', 'none')
      .attr('stroke', (d) => d.data.proficiencyMeta?.stroke || '#34D399')
      .attr('stroke-width', (d) =>
        selectedBubble && selectedBubble.skill === d.data.skill ? 1.5 : 0
      )
      .attr('stroke-dasharray', '3,3')
      .attr('opacity', 0.85);

    // Main Bubble Circle — Sized by JD Prevalence (d.r) and Colored by Resume Proficiency
    nodeGroups
      .append('circle')
      .attr('class', 'bubble-main-circle')
      .attr('r', (d) => Math.max(14, d.r))
      .attr(
        'fill',
        (d) => `url(#bubble-grad-${d.data.proficiencyLevel || 'familiar'})`
      )
      .attr('stroke', (d) => {
        if (selectedBubble && selectedBubble.skill === d.data.skill) {
          return '#FFFFFF';
        }
        return d.data.proficiencyMeta?.stroke || '#38BDF8';
      })
      .attr('stroke-width', (d) =>
        selectedBubble && selectedBubble.skill === d.data.skill ? 2.8 : 1.6
      );

    // Skill Name Label inside Bubble
    nodeGroups
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => (d.r >= 32 ? '-0.25em' : '0.3em'))
      .attr('fill', '#FFFFFF')
      .attr('font-family', 'Outfit, sans-serif')
      .attr('font-weight', '800')
      .attr('font-size', (d) => {
        if (d.r >= 48) return '14px';
        if (d.r >= 34) return '12px';
        if (d.r >= 24) return '10.5px';
        return '9px';
      })
      .text((d) => {
        const name = d.data.skill;
        if (d.r < 22 && name.length > 8) return name.slice(0, 7) + '…';
        return name;
      });

    // JD Prevalence Sub-label inside Bubble (for bubbles with radius >= 30)
    nodeGroups
      .filter((d) => d.r >= 30)
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.05em')
      .attr('fill', (d) => d.data.proficiencyMeta?.stroke || '#E5E7EB')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-weight', '700')
      .attr('font-size', (d) => (d.r >= 44 ? '10px' : '8.5px'))
      .text((d) =>
        d.data.jdMentions > 0
          ? `${d.data.jdMentions}× in JD`
          : '0× in JD'
      );

    // Proficiency Score Badge inside Bubble (for larger bubbles >= 42px)
    nodeGroups
      .filter((d) => d.r >= 42)
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '2.25em')
      .attr('fill', '#D1D5DB')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '8.5px')
      .text((d) =>
        d.data.inResume
          ? `${d.data.proficiencyMeta?.shortLabel} (${d.data.proficiencyScore}%)`
          : 'Missing in Resume'
      );
  }, [bubbles, selectedBubble]);

  if (!primaryResume) {
    return null;
  }

  return (
    <div
      data-testid="d3-skill-bubble-chart"
      className="p-6 sm:p-7 rounded-3xl bg-charcoal-900/90 border border-brand-border space-y-5 shadow-xl relative overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-coral-accent font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>D3 INTERACTIVE SKILL BUBBLE CHART • JD PREVALENCE × RESUME PROFICIENCY</span>
            <span className="text-brand-muted">·</span>
            <span className="text-brand-secondary">
              Candidate: <strong className="text-brand-primary">{candidateName}</strong> ({targetRole})
            </span>
          </div>
          <h3 className="font-display font-black text-xl sm:text-2xl text-brand-primary">
            Extracted Skills Bubble Map: JD Prevalence vs. Resume Proficiency
          </h3>
          <p className="text-xs text-brand-secondary max-w-3xl leading-relaxed">
            Each bubble represents an extracted skill from <strong className="text-brand-primary">{candidateName}</strong>’s resume.{' '}
            <strong>Bubble Size</strong> is scaled by exact keyword frequency in the Target Job Description below, and{' '}
            <strong>Bubble Color</strong> reflects authentic proficiency indicators derived from the resume text (quantified STAR metrics, experience bullets, or skills list).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
          <button
            type="button"
            data-testid="toggle-bubble-jd-editor-btn"
            onClick={() => {
              playClickSound();
              setIsJdEditorOpen((prev) => !prev);
            }}
            className="px-3.5 py-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-coral-accent/40 text-coral-accent text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isJdEditorOpen ? 'Hide Job Description ▲' : 'Edit Target Job Description ▼'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Target Job Description Input (drives Bubble Sizes in real time) */}
      {isJdEditorOpen && (
        <div
          data-testid="bubble-chart-jd-panel"
          className="p-4 rounded-2xl bg-charcoal-950/90 border border-brand-border space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase text-coral-accent font-bold block">
                LIVE PREVALENCE DRIVER • TARGET JOB DESCRIPTION TEXT
              </span>
              <p className="text-xs text-brand-secondary">
                Paste any real job description below. Bubble radii recalculate immediately from exact skill mention counts in this text.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {Object.keys(DEFAULT_ROLE_JOB_DESCRIPTIONS).map((roleKey) => (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setJdText(DEFAULT_ROLE_JOB_DESCRIPTIONS[roleKey]);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-[11px] font-mono text-brand-secondary hover:text-brand-primary cursor-pointer"
                >
                  Load {roleKey} JD
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={5}
            data-testid="bubble-chart-jd-input"
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste target Job Description text here to size skill bubbles by their prevalence in the JD..."
            className="w-full p-3.5 rounded-xl glass-input text-xs font-mono text-brand-primary leading-relaxed resize-y focus:border-coral-accent/60"
          />
        </div>
      )}

      {/* 4 Authentic Telemetry Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-brand-border">
          <span className="text-[10px] font-mono uppercase text-brand-muted block">
            Extracted Resume Skills
          </span>
          <span
            data-testid="bubble-stat-extracted-count"
            className="font-display font-black text-2xl text-brand-primary tabular-nums"
          >
            {summary.totalExtractedSkills}
          </span>
          <span className="text-[11px] font-mono text-emerald-400 block">
            {summary.matchedInJdCount} matched in Target JD
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-emerald-500/30">
          <span className="text-[10px] font-mono uppercase text-emerald-400 block font-bold">
            Expert Proficiency
          </span>
          <span
            data-testid="bubble-stat-expert-count"
            className="font-display font-black text-2xl text-emerald-400 tabular-nums"
          >
            {summary.expertCount} Skills
          </span>
          <span className="text-[11px] font-mono text-brand-secondary block">
            Quantified / Multi-bullet proof
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-sky-500/30">
          <span className="text-[10px] font-mono uppercase text-sky-400 block font-bold">
            Applied & Listed
          </span>
          <span className="font-display font-black text-2xl text-sky-400 tabular-nums">
            {summary.proficientCount + summary.familiarCount} Skills
          </span>
          <span className="text-[11px] font-mono text-brand-secondary block">
            {summary.proficientCount} Applied · {summary.familiarCount} Listed
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-charcoal-850/90 border border-brand-border">
          <span className="text-[10px] font-mono uppercase text-brand-muted block">
            Top JD Prevalence Skill
          </span>
          <span className="font-display font-black text-xl text-coral-accent truncate block">
            {summary.topPrevalentSkill ? summary.topPrevalentSkill.skill : 'None'}
          </span>
          <span className="text-[11px] font-mono text-brand-secondary block tabular-nums">
            {summary.topPrevalentSkill
              ? `${summary.topPrevalentSkill.jdMentions}× mentions in JD`
              : '0× in JD'}
          </span>
        </div>
      </div>

      {/* Filter Bar & Proficiency Color Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 rounded-2xl bg-charcoal-950/70 border border-brand-border">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono uppercase text-brand-muted font-bold flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3 text-coral-accent" />
            <span>Filter Bubbles:</span>
          </span>

          {[
            {
              id: 'extracted',
              label: `Extracted Skills (${summary.totalExtractedSkills})`
            },
            {
              id: 'jd_matched',
              label: `In Target JD (${summary.matchedInJdCount})`
            },
            {
              id: 'expert',
              label: `Expert Only (${summary.expertCount})`
            },
            {
              id: 'all',
              label: `Include Missing JD Gaps (+${summary.missingFromResumeCount})`
            }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`bubble-filter-${tab.id}`}
              onClick={() => {
                playClickSound();
                setFilterMode(tab.id);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer border whitespace-nowrap ${
                filterMode === tab.id
                  ? 'btn-coral text-charcoal-950 border-coral-accent shadow-sm font-black'
                  : 'bg-charcoal-850 hover:bg-charcoal-800 text-brand-secondary hover:text-brand-primary border-brand-border'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Proficiency Color Key */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
            <span>Expert (Quantified)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-sky-300">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
            <span>Proficient (Applied)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
            <span>Listed Only</span>
          </span>
          {filterMode === 'all' && (
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              <span>Missing in Resume</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Grid: D3 SVG Bubble Canvas + Authentic Resume/JD Evidence Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: D3 Bubble Chart Canvas */}
        <div className="xl:col-span-7 p-4 rounded-2xl bg-charcoal-950/90 border border-brand-border overflow-hidden">
          <svg
            ref={svgRef}
            data-testid="d3-skill-bubble-svg"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-auto max-h-[440px] select-none mx-auto block"
            role="img"
            aria-label="Interactive D3 Bubble Chart of Extracted Resume Skills Sized by Job Description Prevalence and Colored by Resume Proficiency"
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] font-mono text-brand-muted pt-2 border-t border-brand-border/50">
            <span>Circle Area ∝ Exact Mentions in Job Description</span>
            <span>Click or hover any bubble to inspect verbatim resume evidence →</span>
          </div>
        </div>

        {/* Right: Authentic Evidence & Proficiency Inspector */}
        <div
          data-testid="bubble-chart-selected-inspector"
          className="xl:col-span-5 space-y-4"
        >
          {selectedBubble ? (
            <div className="p-5 rounded-2xl bg-charcoal-850/90 border border-brand-border space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-brand-border pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase text-brand-muted block">
                    {selectedBubble.category} • Skill Telemetry
                  </span>
                  <h4
                    data-testid="bubble-inspector-skill-name"
                    className="font-display font-black text-2xl text-brand-primary"
                  >
                    {selectedBubble.skill}
                  </h4>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold border ${
                    selectedBubble.proficiencyMeta?.badgeClass || ''
                  }`}
                >
                  {selectedBubble.proficiencyMeta?.label}
                </span>
              </div>

              {/* 3 Authentic Metric Counters */}
              <div className="grid grid-cols-3 gap-2.5 text-center font-mono">
                <div className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border">
                  <span className="text-[9px] text-brand-muted uppercase block">
                    JD Mentions
                  </span>
                  <span
                    data-testid="bubble-inspector-jd-mentions"
                    className="font-display font-black text-lg text-coral-accent tabular-nums"
                  >
                    {selectedBubble.jdMentions}×
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border">
                  <span className="text-[9px] text-brand-muted uppercase block">
                    Resume Mentions
                  </span>
                  <span
                    data-testid="bubble-inspector-resume-mentions"
                    className="font-display font-black text-lg text-emerald-400 tabular-nums"
                  >
                    {selectedBubble.resumeMentions}×
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-charcoal-900 border border-brand-border">
                  <span className="text-[9px] text-brand-muted uppercase block">
                    Proficiency
                  </span>
                  <span
                    data-testid="bubble-inspector-proficiency-score"
                    className="font-display font-black text-lg text-brand-primary tabular-nums"
                  >
                    {selectedBubble.proficiencyScore}%
                  </span>
                </div>
              </div>

              {/* Proficiency Derivation Proof */}
              <div className="p-3 rounded-xl bg-charcoal-900/90 border border-brand-border space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-coral-accent font-bold block">
                  How Proficiency Color Was Derived (Authentic Resume Signal)
                </span>
                <p className="text-xs text-brand-primary leading-relaxed">
                  {selectedBubble.proficiencyReason}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-brand-secondary">
                  <span>Experience Bullets: {selectedBubble.bulletMentions}</span>
                  <span>·</span>
                  <span>Quantified STAR Lines: {selectedBubble.quantifiedMentions}</span>
                </div>
              </div>

              {/* Verbatim Lines from Resume */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold block">
                  Verbatim Resume Evidence ({selectedBubble.evidenceLines?.length || 0} matching lines)
                </span>
                {selectedBubble.evidenceLines && selectedBubble.evidenceLines.length > 0 ? (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {selectedBubble.evidenceLines.map((line, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-charcoal-900 border border-emerald-500/20 text-xs font-mono text-brand-primary leading-relaxed"
                      >
                        "{line}"
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-mono text-brand-muted italic">
                    0 matching lines in resume text. Add a quantified bullet demonstrating{' '}
                    {selectedBubble.skill} to turn this bubble green.
                  </p>
                )}
              </div>

              {/* Verbatim Lines from JD */}
              {selectedBubble.jdEvidenceLines && selectedBubble.jdEvidenceLines.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-brand-border/50">
                  <span className="text-[10px] font-mono uppercase text-sky-400 font-bold block">
                    Target Job Description Context
                  </span>
                  {selectedBubble.jdEvidenceLines.map((line, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-charcoal-900 border border-sky-500/20 text-[11px] font-mono text-brand-secondary leading-relaxed"
                    >
                      "{line}"
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
