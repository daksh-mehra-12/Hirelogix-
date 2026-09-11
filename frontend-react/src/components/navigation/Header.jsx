import React, { useState } from 'react';
import { Download, Volume2, VolumeX, Box, Sun, Moon, Settings } from 'lucide-react';
import { toggleSound, playClickSound } from '../../services/sound';

export default function Header({
  jobsCount = 0,
  savedCount = 0,
  appliedCount = 0,
  onExportCSV,
  theme = 'dark',
  onThemeToggle,
  onOpenSettings,
  soundOn = true,
  onSoundToggle,
  enable3D = true,
  on3DToggle
}) {
  const [engineStatus, setEngineStatus] = useState('Active');

  React.useEffect(() => {
    let mounted = true;
    async function checkStatus() {
      try {
        const res = await fetch('/health');
        if (res.ok && mounted) {
          setEngineStatus('Active');
        } else if (mounted) {
          setEngineStatus('Offline');
        }
      } catch {
        if (mounted) setEngineStatus('Offline');
      }
    }
    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleSoundClick = () => {
    if (onSoundToggle) {
      onSoundToggle();
    } else {
      const next = toggleSound();
      if (next) playClickSound();
    }
  };

  return (
    <header className="h-16 border-b border-brand-border bg-charcoal-900/80 backdrop-blur-xl px-6 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold shadow-sm">
          <span className={`w-2 h-2 rounded-full ${engineStatus === 'Active' ? 'bg-brand-success animate-pulse' : 'bg-brand-danger'}`} />
          <span>Intelligence Engine: {engineStatus}</span>
        </div>

        <div
          onClick={() => {
            playClickSound();
            if (on3DToggle) on3DToggle();
          }}
          className={`hidden md:flex items-center gap-2 text-xs transition-all ${on3DToggle ? 'cursor-pointer hover:opacity-80' : ''} ${
            enable3D ? 'text-brand-secondary' : 'text-brand-muted opacity-60'
          }`}
          title={enable3D ? "3D Particle Telemetry: Active (Click to pause)" : "3D Particle Telemetry: Paused (Click to activate)"}
        >
          <Box className={`w-3.5 h-3.5 ${enable3D ? 'text-coral-accent animate-spin-slow' : 'text-brand-muted'}`} />
          <span>3D Career Telemetry {enable3D ? 'Active' : 'Paused'}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Quick Theme Switcher */}
        {onThemeToggle && (
          <button
            onClick={() => {
              playClickSound();
              onThemeToggle(theme === 'dark' ? 'light' : 'dark');
            }}
            className="p-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-coral-accent transition-all cursor-pointer shadow-sm"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode (Current: ${theme})`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-coral-accent" /> : <Moon className="w-4 h-4 text-coral-accent" />}
          </button>
        )}

        {/* Audio FX Toggle */}
        <button
          onClick={handleSoundClick}
          className={`p-2 rounded-xl border transition-all cursor-pointer ${
            soundOn
              ? 'bg-charcoal-800 text-coral-accent border-coral-accent/40 shadow-sm'
              : 'bg-charcoal-850 text-brand-muted border-brand-border hover:text-brand-secondary'
          }`}
          title={soundOn ? 'Sound Effects Active' : 'Sound Effects Muted'}
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Telemetry Summary Counters */}
        <div className="hidden lg:flex items-center gap-3 bg-charcoal-850 border border-brand-border px-3 py-1.5 rounded-xl text-xs shadow-inner">
          <div className="flex items-center gap-1.5">
            <span className="text-brand-muted">Aggregated:</span>
            <span className="font-bold text-brand-primary">{jobsCount}</span>
          </div>
          <div className="w-px h-3 bg-brand-border" />
          <div className="flex items-center gap-1.5">
            <span className="text-brand-muted">Saved:</span>
            <span className="font-bold text-coral-accent">{savedCount}</span>
          </div>
          <div className="w-px h-3 bg-brand-border" />
          <div className="flex items-center gap-1.5">
            <span className="text-brand-muted">Applied:</span>
            <span className="font-bold text-brand-primary">{appliedCount}</span>
          </div>
        </div>

        {/* Export CSV Button */}
        <button
          onClick={onExportCSV}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-brand-border text-xs font-semibold text-brand-primary transition-all hover:border-coral-accent/40 shadow-sm cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-coral-accent" />
          <span>Export CSV</span>
        </button>

        {/* Settings Quick Access */}
        {onOpenSettings && (
          <button
            onClick={() => {
              playClickSound();
              onOpenSettings();
            }}
            className="p-2 rounded-xl bg-charcoal-850 hover:bg-charcoal-800 border border-brand-border text-brand-secondary hover:text-brand-primary transition-all cursor-pointer"
            title="Open Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
}
