import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Moon,
  Laptop,
  Check,
  User,
  Briefcase,
  Sliders,
  Shield,
  Download,
  LogOut,
  Volume2,
  VolumeX,
  Cpu,
  Save,
  RotateCcw,
  CheckCircle2,
  Zap,
  Info,
  Palette,
  AlertTriangle
} from 'lucide-react';
import { playClickSound, playSuccessSound } from '../../services/sound';
import { ACCENT_PALETTES, getEffectiveTheme } from '../../services/theme';
import { resolveThemeState } from '../../utils/resumeTagsAndTheme';

export default function SettingsView({
  theme = 'dark',
  onThemeChange,
  accentColor = 'coral',
  onAccentChange,
  soundActive = true,
  onSoundToggle,
  enable3D = true,
  on3DToggle,
  minMatchScore = 60,
  defaultBatchCount = 10,
  workModes = { remote: true, hybrid: true, onsite: false },
  onSaveJobPreferences,
  aiTone = 'Executive & Impact-driven',
  analysisDepth = 'Balanced',
  onSaveAiSettings,
  profile,
  onUpdateProfile,
  onResetSettings,
  onExportCSV,
  onSwitchProfile,
  showToast
}) {
  const [activeSection, setActiveSection] = useState('appearance');
  const [pendingSection, setPendingSection] = useState(null);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSignoutModal, setShowSignoutModal] = useState(false);

  // Profile Form States
  const [formName, setFormName] = useState(profile?.name || '');
  const [formEmail, setFormEmail] = useState(profile?.email || '');
  const [formPhone, setFormPhone] = useState(profile?.phone || '');
  const [formRole, setFormRole] = useState(profile?.target_roles?.[0] || profile?.target_role || '');
  const [formLocation, setFormLocation] = useState(profile?.location || '');
  const [formExp, setFormExp] = useState(profile?.total_experience_years || 0);
  const [formSalary, setFormSalary] = useState(profile?.target_salary || '');
  const [formSummary, setFormSummary] = useState(profile?.summary || '');

  // Local Job Preferences States
  const [localScore, setLocalScore] = useState(minMatchScore);
  const [localBatch, setLocalBatch] = useState(defaultBatchCount);
  const [localModes, setLocalModes] = useState(workModes);

  // Local AI Settings States
  const [localTone, setLocalTone] = useState(aiTone);
  const [localDepth, setLocalDepth] = useState(analysisDepth);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync profile when updated externally
  useEffect(() => {
    if (profile) {
      setFormName(profile.name || '');
      setFormEmail(profile.email || '');
      setFormPhone(profile.phone || '');
      setFormRole(profile.target_roles?.[0] || profile.target_role || '');
      setFormLocation(profile.location || '');
      setFormExp(profile.total_experience_years || 0);
      setFormSalary(profile.target_salary || '');
      setFormSummary(profile.summary || '');
      setHasUnsavedChanges(false);
    }
  }, [profile]);

  useEffect(() => {
    setLocalScore(minMatchScore);
  }, [minMatchScore]);

  useEffect(() => {
    setLocalBatch(defaultBatchCount);
  }, [defaultBatchCount]);

  useEffect(() => {
    setLocalModes(workModes);
  }, [workModes]);

  useEffect(() => {
    setLocalTone(aiTone);
  }, [aiTone]);

  useEffect(() => {
    setLocalDepth(analysisDepth);
  }, [analysisDepth]);

  const handleProfileFieldChange = (setter, val) => {
    setter(val);
    setHasUnsavedChanges(true);
  };

  // Section navigation with unsaved changes guard
  const handleSectionSelect = (sectionId) => {
    playClickSound();
    if (activeSection === 'account' && hasUnsavedChanges && sectionId !== 'account') {
      setPendingSection(sectionId);
      setShowUnsavedModal(true);
      return;
    }
    setActiveSection(sectionId);
  };

  const handleConfirmDiscard = () => {
    setShowUnsavedModal(false);
    // Reset form to profile
    if (profile) {
      setFormName(profile.name || '');
      setFormEmail(profile.email || '');
      setFormPhone(profile.phone || '');
      setFormRole(profile.target_roles?.[0] || profile.target_role || '');
      setFormLocation(profile.location || '');
      setFormExp(profile.total_experience_years || 0);
      setFormSalary(profile.target_salary || '');
      setFormSummary(profile.summary || '');
    }
    setHasUnsavedChanges(false);
    if (pendingSection) {
      setActiveSection(pendingSection);
      setPendingSection(null);
    }
  };

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    playClickSound();

    const updatedProfile = {
      ...profile,
      name: formName.trim(),
      email: formEmail.trim(),
      phone: formPhone.trim(),
      target_roles: formRole.trim() ? [formRole.trim()] : [],
      target_role: formRole.trim(),
      location: formLocation.trim(),
      total_experience_years: Number(formExp) || 0,
      target_salary: formSalary.trim(),
      summary: formSummary.trim()
    };

    try {
      if (onUpdateProfile) {
        await onUpdateProfile(updatedProfile);
      }
      setHasUnsavedChanges(false);
      playSuccessSound();
      if (showToast) showToast('Candidate profile persisted successfully!', 'success');
      if (showUnsavedModal && pendingSection) {
        setShowUnsavedModal(false);
        setActiveSection(pendingSection);
        setPendingSection(null);
      }
    } catch {
      if (showToast) showToast('Unable to save changes. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelProfileChanges = () => {
    playClickSound();
    if (profile) {
      setFormName(profile.name || '');
      setFormEmail(profile.email || '');
      setFormPhone(profile.phone || '');
      setFormRole(profile.target_roles?.[0] || profile.target_role || '');
      setFormLocation(profile.location || '');
      setFormExp(profile.total_experience_years || 0);
      setFormSalary(profile.target_salary || '');
      setFormSummary(profile.summary || '');
    }
    setHasUnsavedChanges(false);
    if (showToast) showToast('Profile changes reverted.', 'info');
  };

  const handleSavePreferencesClick = () => {
    playClickSound();
    if (onSaveJobPreferences) {
      onSaveJobPreferences({
        minMatchScore: localScore,
        defaultBatchCount: localBatch,
        workModes: localModes
      });
    }
  };

  const handleSaveAiClick = () => {
    playClickSound();
    if (onSaveAiSettings) {
      onSaveAiSettings({
        aiTone: localTone,
        analysisDepth: localDepth
      });
    }
  };

  const handleConfirmReset = () => {
    setShowResetModal(false);
    if (onResetSettings) {
      onResetSettings();
    }
  };

  const SECTIONS = [
    { id: 'appearance', label: 'Appearance', icon: Sun, desc: 'Themes, accent color & display' },
    { id: 'account', label: 'Account & Profile', icon: User, desc: 'Candidate credentials & resume bio' },
    { id: 'preferences', label: 'Job Preferences', icon: Briefcase, desc: 'Match thresholds & work modes' },
    { id: 'ai', label: 'AI Intelligence', icon: Zap, desc: 'Analysis depth & tailoring tone' },
    { id: 'data', label: 'Data & Privacy', icon: Shield, desc: 'Exports, cache & account session' },
    { id: 'about', label: 'About Workspace', icon: Info, desc: 'Account summary & workspace info' }
  ];

  const effectiveResolvedTheme = getEffectiveTheme(theme);
  const themeStateInfo = resolveThemeState(
    theme,
    effectiveResolvedTheme === 'dark'
  );

  const THEME_OPTIONS = [
    { id: 'light', shortLabel: 'Light', label: 'Light Mode', icon: Sun, desc: 'High-contrast editorial' },
    { id: 'dark', shortLabel: 'Dark', label: 'Dark Mode', icon: Moon, desc: 'Deep charcoal luminescence' },
    { id: 'system', shortLabel: 'System', label: 'System Default', icon: Laptop, desc: 'Auto-syncs with OS' }
  ];

  return (
    <div className="space-y-8 pb-20 w-full max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-8 rounded-3xl glass-panel border border-brand-border shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal-850 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold mb-2">
            <Sliders className="w-3.5 h-3.5" />
            <span>WORKSPACE CONFIGURATION</span>
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-brand-primary tracking-tight">
            Preferences & Settings
          </h1>
          <p className="text-sm text-brand-secondary mt-1">
            Configure visual styling, candidate credentials, job filters, and workspace preferences.
          </p>
        </div>

        {/* Global Persistent Theme Toggle & Accent Pill */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            data-testid="settings-persistent-theme-toggle"
            className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 rounded-2xl bg-charcoal-850 border border-brand-border shadow-inner"
          >
            <div className="flex items-center gap-1.5 px-2 text-[10px] font-mono uppercase tracking-wider text-brand-muted font-bold">
              <span className="w-2 h-2 rounded-full bg-brand-success animate-pulse" />
              <span>Theme Mode:</span>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-charcoal-900 border border-brand-border/70">
              {THEME_OPTIONS.map((opt) => {
                const OptIcon = opt.icon;
                const isActive = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`settings-theme-toggle-${opt.id}`}
                    aria-pressed={isActive}
                    onClick={() => {
                      playClickSound();
                      if (onThemeChange) onThemeChange(opt.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      isActive
                        ? 'btn-coral text-charcoal-950 shadow-sm'
                        : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-800'
                    }`}
                    title={`${opt.label} — ${opt.desc}`}
                  >
                    <OptIcon className="w-3.5 h-3.5" />
                    <span>{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-charcoal-850 border border-brand-border text-xs font-mono text-brand-secondary shadow-sm">
            <div className="w-2.5 h-2.5 rounded-full bg-coral-accent" />
            <span>Accent: <strong className="text-coral-accent font-bold capitalize">{accentColor}</strong></span>
          </div>
        </div>
      </div>

      {/* Main Settings Navigation & Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Section Switcher & Persistent Menu Theme Toggle */}
        <div className="lg:col-span-4 space-y-3 p-3 rounded-3xl glass-panel border border-brand-border shadow-lg sticky top-24">
          <div className="px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-brand-muted">
            Settings Menu
          </div>
          <nav className="space-y-1">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              const isAccountWithChanges = sec.id === 'account' && hasUnsavedChanges;

              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleSectionSelect(sec.id)}
                  className={`w-full flex items-center justify-between p-3.5 rounded-2xl transition-all cursor-pointer text-left ${
                    isActive
                      ? 'bg-coral-accent/15 text-coral-accent border border-coral-accent/40 shadow-sm'
                      : 'text-brand-secondary hover:bg-charcoal-850 hover:text-brand-primary'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl border ${
                      isActive ? 'bg-coral-accent text-charcoal-950 border-coral-accent' : 'bg-charcoal-850 border-brand-border'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">{sec.label}</div>
                      <div className="text-[11px] text-brand-muted line-clamp-1">{sec.desc}</div>
                    </div>
                  </div>

                  {isAccountWithChanges && (
                    <span className="w-2 h-2 rounded-full bg-brand-warning animate-pulse shrink-0" title="Unsaved changes" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Persistent Sidebar Theme Switcher inside Settings Menu */}
          <div
            data-testid="settings-sidebar-theme-toggle"
            className="mt-3 pt-3 border-t border-brand-border/70 px-2 pb-1 space-y-2"
          >
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-brand-muted">
              <span>Quick Theme Switch</span>
              <span className="text-coral-accent font-bold">
                {themeStateInfo.label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-charcoal-900 border border-brand-border">
              {THEME_OPTIONS.map((opt) => {
                const OptIcon = opt.icon;
                const isSelected = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`settings-sidebar-theme-${opt.id}`}
                    onClick={() => {
                      playClickSound();
                      if (onThemeChange) onThemeChange(opt.id);
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'btn-coral text-charcoal-950 shadow-sm'
                        : 'text-brand-secondary hover:text-brand-primary hover:bg-charcoal-850'
                    }`}
                  >
                    <OptIcon className="w-3.5 h-3.5" />
                    <span>{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] font-mono text-brand-muted leading-snug">
              {themeStateInfo.statusDescription}
            </p>
          </div>
        </div>

        {/* Right Column: Section Content Panels */}
        <div className="lg:col-span-8 space-y-6">
          {/* =========================================================================
              SECTION 1: APPEARANCE (THEME, ACCENT PALETTES, DISPLAY, AUDIO)
              ========================================================================= */}
          {activeSection === 'appearance' && (
            <div className="space-y-6">
              {/* Theme Mode Selector */}
              <div className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-lg text-brand-primary flex items-center gap-2">
                      <Sun className="w-5 h-5 text-coral-accent" />
                      <span>Display Theme Mode</span>
                    </h3>
                    <p className="text-xs text-brand-secondary mt-1">
                      Select your visual environment preference. Persists across reloads and applies globally.
                    </p>
                  </div>
                  <span
                    data-testid="active-theme-status-badge"
                    className="px-3 py-1 rounded-full bg-coral-accent/15 border border-coral-accent/30 text-coral-accent text-xs font-mono font-bold"
                  >
                    {themeStateInfo.label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {THEME_OPTIONS.map((item) => {
                    const ItemIcon = item.icon;
                    const isSelected = theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`appearance-theme-card-${item.id}`}
                        onClick={() => {
                          playClickSound();
                          if (onThemeChange) onThemeChange(item.id);
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative ${
                          isSelected
                            ? 'bg-coral-accent/15 border-coral-accent shadow-md'
                            : 'bg-charcoal-850 border-brand-border hover:border-brand-muted hover:bg-charcoal-800'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className={`p-2 rounded-xl ${isSelected ? 'bg-coral-accent text-charcoal-950' : 'bg-charcoal-800 text-brand-secondary'}`}>
                            <ItemIcon className="w-4 h-4" />
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-coral-accent" />}
                        </div>
                        <div className="text-xs font-bold text-brand-primary">{item.label}</div>
                        <div className="text-[10px] text-brand-muted mt-0.5">{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Accent Color Palette Picker */}
              <div className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-5">
                <div>
                  <h3 className="font-display font-bold text-lg text-brand-primary flex items-center gap-2">
                    <Palette className="w-5 h-5 text-coral-accent" />
                    <span>Global Adaptive Accent Color</span>
                  </h3>
                  <p className="text-xs text-brand-secondary mt-1">
                    Transforms buttons, active tabs, telemetry highlights, glows, and borders across all pages.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                  {Object.entries(ACCENT_PALETTES).map(([key, palette]) => {
                    const isSelected = accentColor === key;
                    const previewColor = theme === 'light' ? palette.light.accent : palette.dark.accent;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          if (onAccentChange) onAccentChange(key);
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative flex items-center gap-3.5 ${
                          isSelected
                            ? 'bg-charcoal-800 border-coral-accent shadow-md ring-2 ring-coral-accent/30'
                            : 'bg-charcoal-850 border-brand-border hover:bg-charcoal-800 hover:border-brand-muted'
                        }`}
                      >
                        <div
                          className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center shadow-inner border border-white/10"
                          style={{ backgroundColor: previewColor }}
                        >
                          {isSelected && <Check className="w-4 h-4 text-charcoal-950 font-black" />}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-brand-primary flex items-center justify-between">
                            <span>{palette.name}</span>
                            {isSelected && (
                              <span className="text-[9px] font-mono text-coral-accent bg-coral-accent/15 px-1.5 py-0.5 rounded font-bold">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-brand-muted truncate mt-0.5">{palette.label}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Display & Sound Toggles */}
              <div className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-4">
                <h3 className="font-display font-bold text-lg text-brand-primary">Display & Audio Feedback</h3>

                <div className="divide-y divide-brand-border">
                  {/* Sound FX Toggle */}
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-charcoal-850 border border-brand-border text-coral-accent">
                        {soundActive ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-brand-primary">Tactile Audio & Sound Effects</div>
                        <div className="text-[11px] text-brand-secondary">Subtle synthesized feedback on clicks, saves, and scans</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSoundToggle && onSoundToggle(!soundActive)}
                      className={`w-12 h-6.5 rounded-full p-1 transition-colors cursor-pointer ${
                        soundActive ? 'bg-coral-accent' : 'bg-charcoal-700'
                      }`}
                    >
                      <div className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                        soundActive ? 'translate-x-5.5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>

                  {/* 3D Canvas Background Toggle */}
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-charcoal-850 border border-brand-border text-coral-accent">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-brand-primary">3D Background Canvas</div>
                        <div className="text-[11px] text-brand-secondary">Render ambient Three.js WebGL particles in background</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => on3DToggle && on3DToggle(!enable3D)}
                      className={`w-12 h-6.5 rounded-full p-1 transition-colors cursor-pointer ${
                        enable3D ? 'bg-coral-accent' : 'bg-charcoal-700'
                      }`}
                    >
                      <div className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                        enable3D ? 'translate-x-5.5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              SECTION 2: ACCOUNT & PROFILE (EDITABLE CANDIDATE BIO)
              ========================================================================= */}
          {activeSection === 'account' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProfile} className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-5">
                <div className="flex items-center justify-between border-b border-brand-border pb-4">
                  <div>
                    <h3 className="font-display font-bold text-lg text-brand-primary flex items-center gap-2">
                      <User className="w-5 h-5 text-coral-accent" />
                      <span>Candidate Profile & Identity</span>
                    </h3>
                    <p className="text-xs text-brand-secondary mt-0.5">
                      Persisted to your account. Feeds directly into semantic matching and AI resume tailoring.
                    </p>
                  </div>

                  {hasUnsavedChanges && (
                    <span className="text-xs font-mono font-bold text-brand-warning bg-brand-warning/15 px-3 py-1 rounded-full border border-brand-warning/30 animate-pulse">
                      ● Unsaved Changes
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => handleProfileFieldChange(setFormName, e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => handleProfileFieldChange(setFormEmail, e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={formPhone}
                      onChange={(e) => handleProfileFieldChange(setFormPhone, e.target.value)}
                      placeholder="Optional phone number"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-1">Location / Target City</label>
                    <input
                      type="text"
                      value={formLocation}
                      onChange={(e) => handleProfileFieldChange(setFormLocation, e.target.value)}
                      placeholder="e.g. Bangalore, India (or Remote)"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-1">Primary Target Role</label>
                    <input
                      type="text"
                      required
                      value={formRole}
                      onChange={(e) => handleProfileFieldChange(setFormRole, e.target.value)}
                      placeholder="e.g. Backend Engineer"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-coral-accent font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-1">Total Experience Years</label>
                    <select
                      value={formExp}
                      onChange={(e) => handleProfileFieldChange(setFormExp, Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary bg-charcoal-900 font-mono"
                    >
                      <option value={0}>0 (Fresher / Graduate)</option>
                      <option value={1}>1 Year (Junior)</option>
                      <option value={2}>2 Years (Associate)</option>
                      <option value={3}>3 Years (Mid-Level)</option>
                      <option value={5}>5 Years (Senior)</option>
                      <option value={8}>8+ Years (Staff / Principal)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-brand-primary block mb-1">Target Annual Compensation</label>
                  <input
                    type="text"
                    value={formSalary}
                    onChange={(e) => handleProfileFieldChange(setFormSalary, e.target.value)}
                    placeholder="e.g. ₹20,00,000 - ₹35,00,000"
                    className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-brand-primary block mb-1">Professional Resume Summary</label>
                  <textarea
                    rows={4}
                    value={formSummary}
                    onChange={(e) => handleProfileFieldChange(setFormSummary, e.target.value)}
                    placeholder="Brief overview of technical specializations and architecture experience..."
                    className="w-full p-3.5 rounded-xl glass-input text-xs text-brand-primary resize-none font-sans"
                  />
                </div>

                {/* Form Action Controls */}
                <div className="pt-4 border-t border-brand-border flex items-center justify-end gap-3">
                  {hasUnsavedChanges && (
                    <button
                      type="button"
                      onClick={handleCancelProfileChanges}
                      className="px-5 py-2.5 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 text-xs font-bold text-brand-secondary border border-brand-border cursor-pointer transition-all"
                    >
                      Cancel
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-6 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50 hover:scale-102 transition-all"
                  >
                    <Save className="w-4 h-4 text-charcoal-950" />
                    <span>{isSaving ? 'Saving to Database...' : 'Save Profile Changes'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* =========================================================================
              SECTION 3: JOB & SEARCH PREFERENCES
              ========================================================================= */}
          {activeSection === 'preferences' && (
            <div className="space-y-6">
              <div className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-6">
                <div>
                  <h3 className="font-display font-bold text-lg text-brand-primary flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-coral-accent" />
                    <span>Job Search & Heuristic Match Filters</span>
                  </h3>
                  <p className="text-xs text-brand-secondary mt-1">
                    Control minimum fit score thresholds and query batching for live search runs.
                  </p>
                </div>

                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-brand-primary mb-2">
                      <span>Minimum Match Score Filter</span>
                      <span className="text-coral-accent font-mono font-bold text-sm">{localScore}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={90}
                      step={5}
                      value={localScore}
                      onChange={(e) => setLocalScore(Number(e.target.value))}
                      className="w-full accent-coral-accent cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-brand-muted font-mono mt-1">
                      <span>0% (Show All)</span>
                      <span>50% (Balanced Fit)</span>
                      <span>85%+ (Strict High Fit)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="text-xs font-semibold text-brand-primary block mb-1">Default Results Per Query</label>
                      <select
                        value={localBatch}
                        onChange={(e) => setLocalBatch(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl glass-input text-xs text-brand-primary bg-charcoal-900 font-mono"
                      >
                        <option value={10}>10 Postings per Query</option>
                        <option value={20}>20 Postings per Query</option>
                        <option value={30}>30 Postings per Query</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-brand-primary block mb-1">Verified Career Link Priority</label>
                      <div className="p-2.5 rounded-xl bg-charcoal-850 border border-brand-border text-xs text-brand-secondary flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-coral-accent shrink-0" />
                        <span>Direct Company & ATS Links Only</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-2">Allowed Work Arrangement Modes</label>
                    <div className="grid grid-cols-3 gap-3">
                      {['remote', 'hybrid', 'onsite'].map((mode) => (
                        <label
                          key={mode}
                          className={`p-3 rounded-2xl border text-center text-xs font-bold capitalize cursor-pointer transition-all ${
                            localModes[mode]
                              ? 'bg-coral-accent/15 border-coral-accent/40 text-coral-accent'
                              : 'bg-charcoal-850 border-brand-border text-brand-secondary'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={localModes[mode]}
                            onChange={(e) => setLocalModes({ ...localModes, [mode]: e.target.checked })}
                            className="hidden"
                          />
                          <span>{mode}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-brand-border flex justify-end">
                    <button
                      type="button"
                      onClick={handleSavePreferencesClick}
                      className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer flex items-center gap-2 hover:scale-102 transition-all"
                    >
                      <Save className="w-4 h-4 text-charcoal-950" />
                      <span>Save Job Preferences</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              SECTION 4: AI INTELLIGENCE & ANALYSIS
              ========================================================================= */}
          {activeSection === 'ai' && (
            <div className="space-y-6">
              <div className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-6">
                <div>
                  <h3 className="font-display font-bold text-lg text-brand-primary flex items-center gap-2">
                    <Zap className="w-5 h-5 text-coral-accent" />
                    <span>AI Reasoning & Phrasing Controls</span>
                  </h3>
                  <p className="text-xs text-brand-secondary mt-1">
                    Directly alters the voice, depth, and syntax of generated bullet replacements and JD alignment audits.
                  </p>
                </div>

                <div className="space-y-5">
                  {/* Tailoring Tone */}
                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-2">Tailoring & Pitch Tone</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { id: 'Executive & Impact-driven', label: 'Executive & Impact', desc: 'Focuses on leadership, throughput & business ROI' },
                        { id: 'Technical & Exhaustive', label: 'Technical & Systems', desc: 'Emphasizes low-level architecture & concurrency' },
                        { id: 'Concise & Metric-focused', label: 'Concise & Metrics', desc: 'Short, quantitative statements with % deltas' }
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setLocalTone(t.id);
                          }}
                          className={`p-3.5 rounded-2xl border text-xs text-left transition-all cursor-pointer ${
                            localTone === t.id
                              ? 'bg-coral-accent/15 border-coral-accent text-coral-accent shadow-sm'
                              : 'bg-charcoal-850 border-brand-border text-brand-secondary hover:border-brand-muted'
                          }`}
                        >
                          <div className="font-bold">{t.label}</div>
                          <div className="text-[10px] text-brand-muted mt-1">{t.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Analysis Depth */}
                  <div>
                    <label className="text-xs font-semibold text-brand-primary block mb-2">Resume Audit Analysis Depth</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { id: 'Quick', label: 'Quick Scan', desc: 'Top 2 priority bullet rewrites and core fit check' },
                        { id: 'Balanced', label: 'Balanced Audit', desc: 'Standard 4 bullet improvements + full gap audit' },
                        { id: 'Deep', label: 'Deep Exhaustive', desc: 'Comprehensive multi-bullet rewrite + deep ATS analysis' }
                      ].map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setLocalDepth(d.id);
                          }}
                          className={`p-3.5 rounded-2xl border text-xs text-left transition-all cursor-pointer ${
                            localDepth === d.id
                              ? 'bg-coral-accent/15 border-coral-accent text-coral-accent shadow-sm'
                              : 'bg-charcoal-850 border-brand-border text-brand-secondary hover:border-brand-muted'
                          }`}
                        >
                          <div className="font-bold">{d.label}</div>
                          <div className="text-[10px] text-brand-muted mt-1">{d.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-brand-primary">
                      <Shield className="w-4 h-4 text-coral-accent" />
                      <span>Evidence-Based Guard Active</span>
                    </div>
                    <p className="text-[11px] text-brand-secondary leading-relaxed">
                      Recommendations only restructure existing verified experience and keywords ({profile?.skills?.length || 0} registered skills). Hallucinated skills or fake metrics are prevented.
                    </p>
                  </div>

                  <div className="pt-4 border-t border-brand-border flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveAiClick}
                      className="px-5 py-2.5 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer flex items-center gap-2 hover:scale-102 transition-all"
                    >
                      <Save className="w-4 h-4 text-charcoal-950" />
                      <span>Save AI Settings</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              SECTION 5: DATA & PRIVACY
              ========================================================================= */}
          {activeSection === 'data' && (
            <div className="space-y-6">
              <div className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-6">
                <div>
                  <h3 className="font-display font-bold text-lg text-brand-primary flex items-center gap-2">
                    <Shield className="w-5 h-5 text-coral-accent" />
                    <span>Data Governance & Privacy Controls</span>
                  </h3>
                  <p className="text-xs text-brand-secondary mt-1">
                    Export your tracking history, clear local search memory, reset settings, or end session.
                  </p>
                </div>

                <div className="space-y-4 divide-y divide-brand-border">
                  {/* Export CSV */}
                  <div className="pt-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-brand-primary">Export Application Pipeline</div>
                      <div className="text-[11px] text-brand-secondary">Download structured CSV with all tracked vacancies & dates</div>
                    </div>
                    <button
                      onClick={() => {
                        playClickSound();
                        if (onExportCSV) onExportCSV();
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-brand-border text-xs font-bold text-brand-primary transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-coral-accent" />
                      <span>Export CSV</span>
                    </button>
                  </div>

                  {/* Clear Local Cache */}
                  <div className="pt-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-brand-primary">Clear Local Search Memory</div>
                      <div className="text-[11px] text-brand-secondary">Removes keyword cache and cached search indexes</div>
                    </div>
                    <button
                      onClick={() => {
                        playClickSound();
                        try {
                          localStorage.removeItem('hirelogix_search_cache');
                          localStorage.removeItem('jobpilot_search_cache');
                        } catch {}
                        if (showToast) showToast('Local search cache cleared safely.', 'info');
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-brand-border text-xs font-bold text-brand-secondary hover:text-brand-primary transition-all cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear Cache</span>
                    </button>
                  </div>

                  {/* Reset Settings to Defaults */}
                  <div className="pt-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-brand-warning">Reset Settings to Factory Defaults</div>
                      <div className="text-[11px] text-brand-secondary">Restores theme, accent, and matching defaults without removing your profile or jobs</div>
                    </div>
                    <button
                      onClick={() => {
                        playClickSound();
                        setShowResetModal(true);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-warning/15 hover:bg-brand-warning/25 border border-brand-warning/30 text-xs font-bold text-brand-warning transition-all cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Settings</span>
                    </button>
                  </div>

                  {/* Sign Out */}
                  <div className="pt-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-brand-danger">Sign Out Active Session</div>
                      <div className="text-[11px] text-brand-secondary">Safely log out of your current candidate credentials</div>
                    </div>
                    <button
                      onClick={() => {
                        playClickSound();
                        setShowSignoutModal(true);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-danger/15 hover:bg-brand-danger/25 border border-brand-danger/30 text-xs font-bold text-brand-danger transition-all cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              SECTION 6: ABOUT WORKSPACE (TRUTHFUL ACCOUNT & APPLICATION INFO)
              ========================================================================= */}
          {activeSection === 'about' && (
            <div className="space-y-6">
              <div className="p-7 rounded-3xl glass-panel border border-brand-border shadow-xl space-y-6">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-charcoal-850 border border-coral-accent/40 shadow-lg shadow-coral-accent/15 overflow-hidden flex items-center justify-center shrink-0">
                    <img src="/logo.png" alt="HireLogix" className="w-full h-full object-cover object-center" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-xl text-brand-primary">
                      HireLogix Career Intelligence Workspace
                    </h3>
                    <div className="text-xs font-mono font-bold text-coral-accent mt-0.5">
                      Resume Analysis • ATS Optimization • Job Search & Pipeline Tracking
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1">
                    <span className="text-[10px] font-mono text-brand-muted uppercase block">Active Account</span>
                    <div className="text-sm font-bold text-brand-primary truncate">
                      {profile?.name || 'Signed-in Candidate'}
                    </div>
                    <div className="text-[11px] font-mono text-brand-secondary truncate">
                      {profile?.email || 'No email set'}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1">
                    <span className="text-[10px] font-mono text-brand-muted uppercase block">Verified Skills</span>
                    <div className="text-sm font-bold text-coral-accent font-mono">
                      {Array.isArray(profile?.skills) ? profile.skills.length : 0} Skills
                    </div>
                    <div className="text-[11px] text-brand-secondary">
                      Extracted from your profile & resumes
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-charcoal-850 border border-brand-border space-y-1">
                    <span className="text-[10px] font-mono text-brand-muted uppercase block">Target Role</span>
                    <div className="text-sm font-bold text-brand-primary truncate">
                      {profile?.target_role || profile?.target_roles?.[0] || 'Not set yet'}
                    </div>
                    <div className="text-[11px] text-brand-secondary">
                      Editable under Account & Profile
                    </div>
                  </div>
                </div>

                <p className="text-xs text-brand-secondary leading-relaxed">
                  All resume audits, ATS scores, skill gap comparisons, cover letters, and application records are derived directly from the resumes you upload, the job descriptions you provide, and live job searches you run.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          MODAL: UNSAVED CHANGES GUARD
          ========================================================================= */}
      <AnimatePresence>
        {showUnsavedModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md p-6 rounded-3xl glass-panel border border-brand-warning/40 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-brand-warning/15 text-brand-warning">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-brand-primary">Unsaved Profile Changes</h3>
                  <p className="text-xs text-brand-secondary">You have unsaved changes in your candidate profile.</p>
                </div>
              </div>

              <p className="text-xs text-brand-secondary leading-relaxed">
                Do you want to save your profile changes before navigating away, or discard the edits?
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleConfirmDiscard}
                  className="px-4 py-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-brand-border text-xs font-bold text-brand-secondary cursor-pointer"
                >
                  Discard Changes
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="px-4 py-2 rounded-xl btn-coral text-xs font-black text-charcoal-950 shadow-md cursor-pointer"
                >
                  Save & Continue
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MODAL: RESET SETTINGS CONFIRMATION
          ========================================================================= */}
      <AnimatePresence>
        {showResetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md p-6 rounded-3xl glass-panel border border-brand-warning/40 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-brand-warning/15 text-brand-warning">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-brand-primary">Reset Preferences?</h3>
                  <p className="text-xs text-brand-secondary">Restore factory appearance and match settings</p>
                </div>
              </div>

              <p className="text-xs text-brand-secondary leading-relaxed">
                This will reset your theme, accent color, match threshold, and AI tone to factory defaults. Your <strong>candidate profile, saved vacancies, and applications will remain completely safe</strong>.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-brand-border text-xs font-bold text-brand-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-4 py-2 rounded-xl bg-brand-warning text-xs font-black text-charcoal-950 shadow-md cursor-pointer"
                >
                  Confirm Reset
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MODAL: SIGNOUT CONFIRMATION
          ========================================================================= */}
      <AnimatePresence>
        {showSignoutModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md p-6 rounded-3xl glass-panel border border-brand-danger/40 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-brand-danger/15 text-brand-danger">
                  <LogOut className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-brand-primary">Sign Out Session</h3>
                  <p className="text-xs text-brand-secondary">Terminate candidate session</p>
                </div>
              </div>

              <p className="text-xs text-brand-secondary leading-relaxed">
                Are you sure you want to log out of HireLogix? You will return to the authentication gateway.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSignoutModal(false)}
                  className="px-4 py-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-brand-border text-xs font-bold text-brand-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSignoutModal(false);
                    if (onSwitchProfile) onSwitchProfile();
                  }}
                  className="px-4 py-2 rounded-xl bg-brand-danger text-xs font-black text-white shadow-md cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
