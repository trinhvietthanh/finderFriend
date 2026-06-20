// "Quanh Đây" design tokens (Zenly-inspired youthful brand).
// Brand violet→blue gradient, mint/coral/amber accents, squircle radii,
// heavy rounded typography, soft shadows.

import i18next from 'i18next';

export const Brand = {
  violet: '#7B61FF',
  blue: '#4F8DFD',
  ink: '#5B6FF5',
  cyan: '#22D3EE',
  scanCyan: '#8B72FF',
  successFrom: '#19D39A',
  successTo: '#12B886',
  onlineDot: '#12C48B',
  coralFrom: '#FF7A66',
  coralTo: '#FF6B57',
  amberFrom: '#FFC23C',
  amberTo: '#FF9F45',
  warnDot: '#FFB020',
  offlineDot: '#B9B8C9',
} as const;

export const gradients = {
  brand: ['#7B61FF', '#4F8DFD'] as const,
  success: ['#19D39A', '#12B886'] as const,
  danger: ['#FF4D4D', '#FF5E3A', '#FF8A3D'] as const,
  coral: ['#FF7A66', '#FF6B57'] as const,
  amber: ['#FFC23C', '#FF9F45'] as const,
};

// Backwards-compatible palette object (existing screens import `colors`).
export const colors = {
  // brand
  primary: Brand.violet,
  primaryDark: Brand.blue,
  brandInk: Brand.ink,
  cyan: Brand.cyan,
  // semantic
  danger: '#FF5E3A',
  success: Brand.successTo,
  warning: Brand.amberTo,
  // surfaces
  bg: '#F4F5FF',
  card: '#FFFFFF',
  cardAlt: '#F8F8FE',
  segmentTrack: '#E8E7F8',
  infoTint: '#EFEAFF',
  subtleTint: '#F6F5FE',
  // text
  text: '#221F3B',
  textSecondary: '#6B6A82',
  textMuted: '#8B8AA3',
  border: '#ECEAF8',
  // status dots
  online: Brand.onlineDot,
  offline: Brand.offlineDot,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const radius = {
  chip: 14,
  sm: 14,
  avatar: 18,
  md: 18,
  card: 20,
  lg: 20,
  button: 20,
  sheet: 30,
  pill: 999,
};

export const shadows = {
  card: {
    shadowColor: '#221F3B',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  float: {
    shadowColor: '#221F3B',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  brandGlow: {
    shadowColor: Brand.violet,
    shadowOpacity: 0.34,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  successGlow: {
    shadowColor: Brand.successTo,
    shadowOpacity: 0.34,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  dangerGlow: {
    shadowColor: Brand.coralTo,
    shadowOpacity: 0.34,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
} as const;

// A friendly palette to colour friend avatars/bubbles.
export const AVATAR_COLORS = [
  '#7B61FF',
  '#4F8DFD',
  '#22D3EE',
  '#12B886',
  '#FF7A66',
  '#FF9F45',
  '#F25CC1',
  '#5B6FF5',
] as const;

/** Deterministically pick an avatar colour for a given id/name. */
export function colorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export const presenceColor = (presence: 'online' | 'offline' | 'no_gps'): string => {
  if (presence === 'online') return Brand.onlineDot;
  if (presence === 'no_gps') return Brand.warnDot;
  return Brand.offlineDot;
};

export const presenceLabel = (presence: 'online' | 'offline' | 'no_gps'): string => {
  if (presence === 'online') return i18next.t('presence.online');
  if (presence === 'no_gps') return i18next.t('presence.noGps');
  return i18next.t('presence.offline');
};

export const presenceEmoji = (presence: 'online' | 'offline' | 'no_gps'): string => {
  if (presence === 'online') return '😎';
  if (presence === 'no_gps') return '📡';
  return '😴';
};
