// Design tokens for the entire app — all values are now responsive
import { rf, rs } from './responsive';

export const colors = {
  primary: '#3B82F6',
  primaryLight: '#60A5FA',
  primaryDark: '#2563EB',
  secondary: '#8B5CF6',
  accent: '#10B981',
  danger: '#EF4444',
  warning: '#F59E0B',
  info: '#0EA5E9',

  // Backgrounds
  bg: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceElevated: '#F8FAFC',
  border: '#E2E8F0',
  borderLight: '#F8FAFC',

  // Text
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',

  // Status
  online: '#10B981',
  offline: '#EF4444',
  pending: '#F59E0B',
};

// Typography — responsive font sizes using rf() so they scale gently on big screens
export const typography = {
  xs:   rf(12),
  sm:   rf(14),
  base: rf(16),
  lg:   rf(18),
  xl:   rf(20),
  '2xl': rf(24),
  '3xl': rf(30),
};

// Spacing — responsive spacing using rs() so padding/margins scale proportionally
export const spacing = {
  xs:   rs(4),
  sm:   rs(8),
  md:   rs(12),
  lg:   rs(16),
  xl:   rs(20),
  '2xl': rs(24),
  '3xl': rs(32),
};

export const radius = {
  sm:   rs(6),
  md:   rs(10),
  lg:   rs(14),
  xl:   rs(18),
  full: 999,
};

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
};
