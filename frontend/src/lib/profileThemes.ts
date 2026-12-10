export interface ProfileThemeConfig {
  presetId: string;
  primaryColor: string;
  accentColor: string;
}

export interface ProfileThemePreset {
  id: string;
  name: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
}

export const PROFILE_THEME_PRESETS: ProfileThemePreset[] = [
  {
    id: 'excode-classic',
    name: 'ExCode Klasik',
    tagline: 'Hijau & Biru khas ExCode',
    primaryColor: '#58cc02',
    accentColor: '#1cb0f6'
  },
  {
    id: 'sunset-amber',
    name: 'Sunset Amber',
    tagline: 'Hangat oranye ke merah bata',
    primaryColor: '#f59e0b',
    accentColor: '#ef4444'
  },
  {
    id: 'ocean-pulse',
    name: 'Ocean Pulse',
    tagline: 'Biru laut hingga indigo',
    primaryColor: '#0ea5e9',
    accentColor: '#6366f1'
  },
  {
    id: 'berry-violet',
    name: 'Berry Violet',
    tagline: 'Ungu neon hingga magenta',
    primaryColor: '#8b5cf6',
    accentColor: '#ec4899'
  },
  {
    id: 'cyber-teal',
    name: 'Cyber Teal',
    tagline: 'Toska cerah hingga biru dalam',
    primaryColor: '#14b8a6',
    accentColor: '#0284c7'
  },
  {
    id: 'sakura-bloom',
    name: 'Sakura Bloom',
    tagline: 'Merah muda lembut & coral',
    primaryColor: '#f43f5e',
    accentColor: '#fb7185'
  },
  {
    id: 'royal-gold',
    name: 'Royal Gold',
    tagline: 'Emas mewah & violet gelap',
    primaryColor: '#eab308',
    accentColor: '#7c3aed'
  },
  {
    id: 'midnight-nitro',
    name: 'Midnight Nitro',
    tagline: 'Slate gelap elegan ala Discord',
    primaryColor: '#334155',
    accentColor: '#4f46e5'
  }
];

export const DEFAULT_PROFILE_THEME: ProfileThemeConfig = {
  presetId: PROFILE_THEME_PRESETS[0].id,
  primaryColor: PROFILE_THEME_PRESETS[0].primaryColor,
  accentColor: PROFILE_THEME_PRESETS[0].accentColor
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeProfileTheme(raw?: Partial<ProfileThemeConfig> | null): ProfileThemeConfig {
  if (!raw) return { ...DEFAULT_PROFILE_THEME };
  const preset = PROFILE_THEME_PRESETS.find((p) => p.id === raw.presetId);
  const primary = raw.primaryColor && HEX_COLOR_RE.test(raw.primaryColor)
    ? raw.primaryColor
    : (preset?.primaryColor ?? DEFAULT_PROFILE_THEME.primaryColor);
  const accent = raw.accentColor && HEX_COLOR_RE.test(raw.accentColor)
    ? raw.accentColor
    : (preset?.accentColor ?? DEFAULT_PROFILE_THEME.accentColor);

  return {
    presetId: raw.presetId || preset?.id || 'custom',
    primaryColor: primary,
    accentColor: accent
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = HEX_COLOR_RE.test(hex) ? hex.slice(1) : '58cc02';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getThemePresetName(theme: ProfileThemeConfig): string {
  const found = PROFILE_THEME_PRESETS.find((p) => p.id === theme.presetId);
  if (found && found.primaryColor.toLowerCase() === theme.primaryColor.toLowerCase() && found.accentColor.toLowerCase() === theme.accentColor.toLowerCase()) {
    return found.name;
  }
  return 'Tema Kustom';
}

export function buildDiscordThemeStyles(theme?: Partial<ProfileThemeConfig> | null) {
  const t = normalizeProfileTheme(theme);
  return {
    theme: t,
    bannerGradient: `linear-gradient(135deg, ${t.primaryColor} 0%, ${t.accentColor} 100%)`,
    cardSurfaceBg: `linear-gradient(180deg, ${hexToRgba(t.primaryColor, 0.08)} 0%, ${hexToRgba(t.accentColor, 0.08)} 100%), #ffffff`,
    cardBorderColor: hexToRgba(t.primaryColor, 0.45),
    selectedCardBg: `linear-gradient(135deg, ${hexToRgba(t.primaryColor, 0.14)} 0%, ${hexToRgba(t.accentColor, 0.14)} 100%), #ffffff`,
    softListBg: `linear-gradient(135deg, ${hexToRgba(t.primaryColor, 0.06)} 0%, ${hexToRgba(t.accentColor, 0.06)} 100%), #ffffff`,
    badgeBg: hexToRgba(t.primaryColor, 0.14),
    badgeText: t.primaryColor,
    ringColor: t.primaryColor
  };
}

const PROFILE_THEME_STORAGE_PREFIX = 'excode_profile_theme_v1:';

export function loadStoredProfileTheme(scope: string): ProfileThemeConfig {
  try {
    const raw = localStorage.getItem(`${PROFILE_THEME_STORAGE_PREFIX}${scope}`);
    if (raw) {
      return normalizeProfileTheme(JSON.parse(raw) as Partial<ProfileThemeConfig>);
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_PROFILE_THEME };
}

export function saveStoredProfileTheme(scope: string, theme: ProfileThemeConfig): void {
  try {
    localStorage.setItem(`${PROFILE_THEME_STORAGE_PREFIX}${scope}`, JSON.stringify(normalizeProfileTheme(theme)));
  } catch {
    // ignore storage errors
  }
}
