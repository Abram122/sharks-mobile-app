// Design tokens for the entire app — all values are now responsive
import { rf, rs } from './responsive';

export const colors = {
  primary: '#0f4c81',
  primaryLight: '#1a6bb5',
  primaryDark: '#0a3560',
  secondary: '#e8a020',
  accent: '#27ae60',
  danger: '#e74c3c',
  warning: '#f39c12',
  info: '#3498db',

  // Backgrounds
  bg: '#f0f4f8',
  surface: '#ffffff',
  surfaceElevated: '#f8fafc',
  border: '#e2e8f0',
  borderLight: '#f1f5f9',

  // Text
  textPrimary: '#1a202c',
  textSecondary: '#4a5568',
  textMuted: '#718096',
  textInverse: '#ffffff',

  // Status
  online: '#27ae60',
  offline: '#e74c3c',
  pending: '#f39c12',
};

// Typography — dynamic responsive font sizes using rf() that reflect user fontScale preference
export const typography = {
  get xs() { return rf(12); },
  get sm() { return rf(14); },
  get base() { return rf(16); },
  get lg() { return rf(18); },
  get xl() { return rf(20); },
  get '2xl'() { return rf(24); },
  get '3xl'() { return rf(30); },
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
