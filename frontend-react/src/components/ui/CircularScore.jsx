import React from 'react';
import { motion } from 'framer-motion';

export default function CircularScore({ score = null, size = 68, strokeWidth = 6, showLabel = true }) {
  const isAvailable = typeof score === 'number' && !isNaN(score) && score >= 0;
  const numericScore = isAvailable ? Math.min(100, Math.max(0, Math.round(score))) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = isAvailable ? circumference - (numericScore / 100) * circumference : circumference;

  const getColor = (val) => {
    if (!isAvailable) return { stroke: 'var(--border)', glow: 'transparent', text: 'text-brand-muted' };
    if (val >= 75) return { stroke: 'var(--accent)', glow: 'var(--accent-glow)', text: 'text-coral-accent' };
    if (val >= 55) return { stroke: 'var(--warning, #D89B32)', glow: 'rgba(216, 155, 50, 0.35)', text: 'text-brand-warning' };
    return { stroke: 'var(--danger, #D95555)', glow: 'rgba(217, 85, 85, 0.35)', text: 'text-brand-danger' };
  };

  const theme = getColor(numericScore);

  return (
    <div
      className="relative flex flex-col items-center justify-center inline-flex"
      style={{ width: size, height: size }}
      title={isAvailable ? `${numericScore}% Match` : 'Match not analyzed yet'}
    >
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--border)"
          strokeWidth={strokeWidth}
          strokeDasharray={isAvailable ? "none" : "3,3"}
          fill="transparent"
        />
        {isAvailable && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={theme.stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            strokeLinecap="round"
            fill="transparent"
            style={{ filter: `drop-shadow(0 0 6px ${theme.glow})` }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-display font-black text-sm tracking-tighter ${theme.text}`}>
          {isAvailable ? `${numericScore}%` : '—'}
        </span>
        {showLabel && (
          <span className="text-[9px] uppercase tracking-wider text-brand-muted -mt-1 font-semibold">
            {isAvailable ? 'Match' : 'N/A'}
          </span>
        )}
      </div>
    </div>
  );
}
