export interface CoverColorPreset {
  key: string;
  label: string;
  gradient: string;
  glow: string;
}

export const COVER_COLOR_PRESETS: CoverColorPreset[] = [
  {
    key: 'emerald',
    label: 'Emerald Green',
    gradient: 'linear-gradient(135deg, #22c55e, #059669)',
    glow: 'rgba(34, 197, 94, 0.35)',
  },
  {
    key: 'silver',
    label: 'Metallic Silver',
    gradient: 'linear-gradient(135deg, #d4d4d8, #52525b)',
    glow: 'rgba(212, 212, 216, 0.25)',
  },
  {
    key: 'teal',
    label: 'Teal Cyan',
    gradient: 'linear-gradient(135deg, #2dd4bf, #0891b2)',
    glow: 'rgba(45, 212, 191, 0.35)',
  },
  {
    key: 'red',
    label: 'Crimson Red',
    gradient: 'linear-gradient(135deg, #ef4444, #be123c)',
    glow: 'rgba(239, 68, 68, 0.35)',
  },
  {
    key: 'gold',
    label: 'Royal Gold',
    gradient: 'linear-gradient(135deg, #facc15, #d97706)',
    glow: 'rgba(250, 204, 21, 0.35)',
  },
  {
    key: 'amber',
    label: 'Sunset Orange',
    gradient: 'linear-gradient(135deg, #fb923c, #d97706)',
    glow: 'rgba(251, 146, 60, 0.35)',
  },
  {
    key: 'blue',
    label: 'Electric Blue',
    gradient: 'linear-gradient(135deg, #22d3ee, #2563eb)',
    glow: 'rgba(56, 189, 248, 0.35)',
  },
  {
    key: 'purple',
    label: 'Royal Purple',
    gradient: 'linear-gradient(135deg, #c084fc, #7c3aed)',
    glow: 'rgba(168, 85, 247, 0.35)',
  },
  {
    key: 'pink',
    label: 'Neon Pink',
    gradient: 'linear-gradient(135deg, #f472b6, #db2777)',
    glow: 'rgba(244, 114, 182, 0.35)',
  },
  {
    key: 'fire',
    label: 'Red & Blue',
    gradient: 'linear-gradient(135deg, #ef4444, #2563eb)',
    glow: 'rgba(239, 68, 68, 0.32)',
  },
];

const DEFAULT_CYCLE_ORDER = [
  'silver',
  'teal',
  'red',
  'gold',
  'amber',
  'gold',
  'emerald',
  'blue',
  'fire',
  'red',
];

function isValidHex(val: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val.trim());
}

export function sanitizeCoverColor(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed === 'auto') return null;
  if (COVER_COLOR_PRESETS.some((p) => p.key === trimmed)) {
    return trimmed;
  }
  if (isValidHex(trimmed)) {
    return trimmed.toLowerCase();
  }
  return null;
}

export function resolveCoverStyle(
  ringColor: string | null | undefined,
  fallbackIndex = 0,
): { background: string; boxShadow: string; hexHint: string; label: string } {
  const clean = typeof ringColor === 'string' ? ringColor.trim() : '';

  if (clean && isValidHex(clean)) {
    return {
      background: `linear-gradient(135deg, ${clean}, color-mix(in srgb, ${clean} 60%, #000000))`,
      boxShadow: `0 10px 25px -5px ${clean}55`,
      hexHint: clean,
      label: clean.toUpperCase(),
    };
  }

  const presetKey =
    COVER_COLOR_PRESETS.find((p) => p.key === clean)?.key ??
    DEFAULT_CYCLE_ORDER[fallbackIndex % DEFAULT_CYCLE_ORDER.length];
  const preset =
    COVER_COLOR_PRESETS.find((p) => p.key === presetKey) ?? COVER_COLOR_PRESETS[0];

  const hexMatch = preset.gradient.match(/#[0-9a-f]{6}/i);
  return {
    background: preset.gradient,
    boxShadow: `0 10px 25px -5px ${preset.glow}`,
    hexHint: hexMatch ? hexMatch[0] : '#22c55e',
    label: preset.label,
  };
}
