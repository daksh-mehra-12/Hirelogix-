/**
 * Global Theme & Accent Management Service for HireLogix
 * Supports Themes: 'light' | 'dark' | 'system'
 * Supports Accents: 'coral' | 'violet' | 'cyan' | 'amber' | 'emerald'
 * Persists to localStorage and synchronizes with system prefers-color-scheme.
 */

const THEME_STORAGE_KEY = 'hirelogix_theme';
const LEGACY_THEME_KEY = 'jobpilot_theme';
const ACCENT_STORAGE_KEY = 'hirelogix_accent_color';

export const ACCENT_PALETTES = {
  coral: {
    id: 'coral',
    name: 'Coral Glow',
    label: 'Terracotta Coral',
    light: {
      accent: '#C2410C',
      hover: '#9A3412',
      dark: '#7C2D12',
      soft: '#FFEDD5',
      glow: 'rgba(194, 65, 12, 0.16)'
    },
    dark: {
      accent: '#FF6B4A',
      hover: '#FF8065',
      dark: '#D94F35',
      soft: 'rgba(255, 107, 74, 0.15)',
      glow: 'rgba(255, 107, 74, 0.25)'
    }
  },
  violet: {
    id: 'violet',
    name: 'Electric Violet',
    label: 'Royal Violet',
    light: {
      accent: '#6D28D9',
      hover: '#5B21B6',
      dark: '#4C1D95',
      soft: '#EDE9FE',
      glow: 'rgba(109, 40, 217, 0.16)'
    },
    dark: {
      accent: '#8B5CF6',
      hover: '#A78BFA',
      dark: '#7C3AED',
      soft: 'rgba(139, 92, 246, 0.15)',
      glow: 'rgba(139, 92, 246, 0.25)'
    }
  },
  cyan: {
    id: 'cyan',
    name: 'Cyber Cyan',
    label: 'Deep Cyan / Teal',
    light: {
      accent: '#0E7490',
      hover: '#155E75',
      dark: '#164E63',
      soft: '#CFFAFE',
      glow: 'rgba(14, 116, 144, 0.16)'
    },
    dark: {
      accent: '#06B6D4',
      hover: '#22D3EE',
      dark: '#0891B2',
      soft: 'rgba(6, 182, 212, 0.15)',
      glow: 'rgba(6, 182, 212, 0.25)'
    }
  },
  amber: {
    id: 'amber',
    name: 'Solar Amber',
    label: 'Rich Bronze / Gold',
    light: {
      accent: '#B45309',
      hover: '#92400E',
      dark: '#78350F',
      soft: '#FEF3C7',
      glow: 'rgba(180, 83, 9, 0.16)'
    },
    dark: {
      accent: '#F59E0B',
      hover: '#FBBF24',
      dark: '#D97706',
      soft: 'rgba(245, 158, 11, 0.15)',
      glow: 'rgba(245, 158, 11, 0.25)'
    }
  },
  emerald: {
    id: 'emerald',
    name: 'Quantum Emerald',
    label: 'Forest Emerald',
    light: {
      accent: '#047857',
      hover: '#065F46',
      dark: '#064E3B',
      soft: '#D1FAE5',
      glow: 'rgba(4, 120, 87, 0.16)'
    },
    dark: {
      accent: '#10B981',
      hover: '#34D399',
      dark: '#059669',
      soft: 'rgba(16, 185, 129, 0.15)',
      glow: 'rgba(16, 185, 129, 0.25)'
    }
  }
};

export function getStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem(LEGACY_THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch (e) {
    console.warn('Could not read theme from localStorage:', e);
  }
  return 'dark';
}

export function getStoredAccent() {
  try {
    const saved = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (saved && ACCENT_PALETTES[saved]) {
      return saved;
    }
  } catch (e) {
    console.warn('Could not read accent from localStorage:', e);
  }
  return 'coral';
}

export function getEffectiveTheme(themeSetting) {
  if (themeSetting === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  return themeSetting === 'light' ? 'light' : 'dark';
}

export function applyAccent(accentName = 'coral', effectiveTheme = 'dark') {
  const palette = ACCENT_PALETTES[accentName] || ACCENT_PALETTES.coral;
  const colors = effectiveTheme === 'light' ? palette.light : palette.dark;
  const root = document.documentElement;

  root.style.setProperty('--accent', colors.accent);
  root.style.setProperty('--accent-hover', colors.hover);
  root.style.setProperty('--accent-dark', colors.dark);
  root.style.setProperty('--accent-soft', colors.soft);
  root.style.setProperty('--accent-glow', colors.glow);
  root.setAttribute('data-accent', palette.id);

  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, palette.id);
  } catch (e) {
    console.warn('Could not save accent to localStorage:', e);
  }

  return palette.id;
}

export function applyTheme(themeSetting, accentSetting) {
  const normalizedSetting =
    themeSetting === 'light' || themeSetting === 'dark' || themeSetting === 'system'
      ? themeSetting
      : 'dark';
  const effective = getEffectiveTheme(normalizedSetting);
  const root = document.documentElement;

  root.setAttribute('data-theme-mode', normalizedSetting);

  if (effective === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  }

  const activeAccent = accentSetting || getStoredAccent();
  applyAccent(activeAccent, effective);

  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalizedSetting);
  } catch (e) {
    console.warn('Could not save theme to localStorage:', e);
  }

  return effective;
}

export function setupSystemThemeListener(onThemeChange) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = (e) => {
    const current = getStoredTheme();
    if (current === 'system') {
      const activeAccent = getStoredAccent();
      applyTheme('system', activeAccent);
      if (onThemeChange) {
        onThemeChange(e.matches ? 'dark' : 'light');
      }
    }
  };

  mediaQuery.addEventListener('change', handler);
  return () => mediaQuery.removeEventListener('change', handler);
}
