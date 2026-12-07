import React from 'react';
import { motion } from 'framer-motion';
import { Activity } from 'lucide-react';

export default function CareerDNARadar({
  dimensions = [],
  strongest = [],
  developing = [],
  className = ""
}) {
  const hasScores = Array.isArray(dimensions) && dimensions.length >= 3 && dimensions.some(d => typeof d.score === 'number' && d.score > 0);

  if (!hasScores) {
    return (
      <div className={`p-8 rounded-2xl bg-charcoal-850/40 border border-brand-border text-center space-y-3 ${className}`}>
        <div className="w-12 h-12 rounded-2xl bg-charcoal-800 border border-brand-border flex items-center justify-center mx-auto text-brand-muted">
          <Activity className="w-6 h-6 text-coral-accent" />
        </div>
        <div className="space-y-1">
          <h4 className="font-display font-bold text-sm text-brand-primary">Career DNA Not Analyzed</h4>
          <p className="text-xs text-brand-secondary max-w-xs mx-auto">
            Scan your resume or analyze target job postings to map your multidimensional competency radar.
          </p>
        </div>
      </div>
    );
  }

  const dims = dimensions;
  const numAxes = dims.length;
  const centerX = 160;
  const centerY = 160;
  const maxRadius = 110;

  // Calculate polygon points for the scores
  const scorePoints = dims.map((dim, i) => {
    const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
    const val = Math.min(100, Math.max(0, dim.score || 0)) / 100;
    const r = maxRadius * val;
    const x = centerX + r * Math.cos(angle);
    const y = centerY + r * Math.sin(angle);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="relative flex items-center justify-center p-2">
        <svg viewBox="0 0 320 320" className="w-full max-w-[290px] h-auto overflow-visible select-none">
          {/* Concentric grid webs */}
          {[0.25, 0.5, 0.75, 1.0].map((scale, sIdx) => {
            const r = maxRadius * scale;
            const pts = dims.map((_, i) => {
              const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
              return `${centerX + r * Math.cos(angle)},${centerY + r * Math.sin(angle)}`;
            }).join(' ');
            return (
              <polygon
                key={sIdx}
                points={pts}
                fill={sIdx === 3 ? "var(--accent-soft)" : "none"}
                stroke="var(--border)"
                strokeWidth={sIdx === 3 ? "1.5" : "1"}
                strokeDasharray={sIdx === 3 ? "none" : "3,3"}
              />
            );
          })}

          {/* Axes lines */}
          {dims.map((_, i) => {
            const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
            const x2 = centerX + maxRadius * Math.cos(angle);
            const y2 = centerY + maxRadius * Math.sin(angle);
            return (
              <line
                key={i}
                x1={centerX}
                y1={centerY}
                x2={x2}
                y2={y2}
                stroke="var(--border)"
                strokeWidth="1"
              />
            );
          })}

          {/* Animated Filled Score Polygon */}
          <motion.polygon
            initial={{ opacity: 0, scale: 0.7, originX: '160px', originY: '160px' }}
            animate={{ opacity: 0.9, scale: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            points={scorePoints}
            fill="var(--accent-glow)"
            stroke="var(--accent)"
            strokeWidth="2.5"
            style={{ filter: "drop-shadow(0 0 10px var(--accent-glow))" }}
          />

          {/* Points on polygon */}
          {dims.map((dim, i) => {
            const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
            const val = Math.min(100, Math.max(0, dim.score || 0)) / 100;
            const r = maxRadius * val;
            const px = centerX + r * Math.cos(angle);
            const py = centerY + r * Math.sin(angle);
            return (
              <circle
                key={i}
                cx={px}
                cy={py}
                r="4"
                fill="var(--surface)"
                stroke="var(--accent)"
                strokeWidth="2"
              />
            );
          })}

          {/* Axis Labels */}
          {dims.map((dim, i) => {
            const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
            const labelDist = maxRadius + 22;
            const lx = centerX + labelDist * Math.cos(angle);
            const ly = centerY + labelDist * Math.sin(angle);

            const textAnchor = Math.abs(Math.cos(angle)) < 0.2 ? 'middle' : Math.cos(angle) > 0 ? 'start' : 'end';

            return (
              <g key={i}>
                <text
                  x={lx}
                  y={ly}
                  fill="var(--text-primary)"
                  fontSize="9.5"
                  fontWeight="700"
                  textAnchor={textAnchor}
                  className="font-mono tracking-tight"
                >
                  {dim.name}
                </text>
                <text
                  x={lx}
                  y={ly + 10}
                  fill="var(--accent)"
                  fontSize="8.5"
                  fontWeight="800"
                  textAnchor={textAnchor}
                  className="font-mono"
                >
                  {dim.score || 0}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Domain Summary: Strongest vs Developing */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
        <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1">
          <div className="flex items-center gap-1.5 text-coral-accent font-bold font-mono text-[11px] uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-coral-accent" />
            <span>Strongest Dimensions</span>
          </div>
          <p className="text-brand-primary font-medium">
            {strongest && strongest.length > 0 ? strongest.join(', ') : 'Pending profile audit'}
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1">
          <div className="flex items-center gap-1.5 text-brand-muted font-bold font-mono text-[11px] uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-brand-muted" />
            <span>Developing Dimensions</span>
          </div>
          <p className="text-brand-secondary">
            {developing && developing.length > 0 ? developing.join(', ') : 'Pending profile audit'}
          </p>
        </div>
      </div>
    </div>
  );
}
