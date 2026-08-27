import { createContext, useState, useContext, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAppFontScale } from '../theme/responsive';

export const THEME_COLORS = {
  light: {
    bg: '#F1F5F9', // light slate
    background: '#F1F5F9', // alias for bg
    surface: '#FFFFFF',
    border: '#E2E8F0',
    text: '#0F172A',
    textMuted: '#64748B',
    primary: '#3B82F6',
    primaryHover: '#2563EB',
    danger: '#EF4444',
    success: '#10B981',
    warning: '#F59E0B',
    // Extended tokens — eliminates hardcoded color strings in components
    white: '#FFFFFF',
    overlay: 'rgba(0,0,0,0.45)',
    cardBg: '#F8FAFC',
    inputBg: '#F1F5F9',
    disabled: '#CBD5E1',
    brandDark: '#0A0E1A',
    brandBlue: '#0A3561',
    brandPurple: '#8B5CF6',
    brandAccent: '#3B82F6',
  },
  dark: {
    bg: '#0F172A',
    background: '#0F172A', // alias for bg
    surface: '#1E293B',
    border: '#334155',
    text: '#F8FAFC',
    textMuted: '#94A3B8',
    primary: '#60A5FA',
    primaryHover: '#93C5FD',
    danger: '#F87171',
    success: '#34D399',
    warning: '#FBBF24',
    // Extended tokens — eliminates hardcoded color strings in components
    white: '#FFFFFF',
    overlay: 'rgba(0,0,0,0.6)',
    cardBg: '#1E293B',
    inputBg: '#0F172A',
    disabled: '#475569',
    brandDark: '#0A0E1A',
    brandBlue: '#0A3561',
    brandPurple: '#8B5CF6',
    brandAccent: '#3B82F6',
  }
};

const FONT_SIZE_KEY = 'app_font_scale';
const SCALE_STEPS = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4];
const DEFAULT_SCALE = 1.0;

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [themeName, setThemeName] = useState('light');
  const [fontScale, setFontScale] = useState(DEFAULT_SCALE);

  useEffect(() => {
    AsyncStorage.getItem('app_theme').then(t => {
      if (t === 'dark') setThemeName('dark');
      else setThemeName('light');
    }).catch(() => {});

    AsyncStorage.getItem(FONT_SIZE_KEY).then(val => {
      if (val) {
        const parsed = parseFloat(val);
        if (!isNaN(parsed) && SCALE_STEPS.includes(parsed)) {
          setAppFontScale(parsed);
          setFontScale(parsed);
        }
      }
    }).catch(() => {});
  }, []);

  const toggleTheme = useCallback(async () => {
    setThemeName(prev => {
      const newTheme = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem('app_theme', newTheme).catch(() => {});
      return newTheme;
    });
  }, []);

  const setScale = useCallback(async (newScale) => {
    setAppFontScale(newScale);
    setFontScale(newScale);
    AsyncStorage.setItem(FONT_SIZE_KEY, String(newScale)).catch(() => {});
  }, []);

  const increaseFontSize = useCallback(() => {
    setFontScale(prev => {
      const idx = SCALE_STEPS.indexOf(prev);
      const next = idx < SCALE_STEPS.length - 1 ? SCALE_STEPS[idx + 1] : prev;
      setAppFontScale(next);
      if (next !== prev) AsyncStorage.setItem(FONT_SIZE_KEY, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const decreaseFontSize = useCallback(() => {
    setFontScale(prev => {
      const idx = SCALE_STEPS.indexOf(prev);
      const next = idx > 0 ? SCALE_STEPS[idx - 1] : prev;
      setAppFontScale(next);
      if (next !== prev) AsyncStorage.setItem(FONT_SIZE_KEY, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const resetFontSize = useCallback(() => {
    setScale(DEFAULT_SCALE);
  }, [setScale]);

  const themeValue = useMemo(() => {
    setAppFontScale(fontScale);
    return {
      themeName,
      toggleTheme,
      fontScale,
      increaseFontSize,
      decreaseFontSize,
      resetFontSize,
      canIncreaseFontSize: fontScale < SCALE_STEPS[SCALE_STEPS.length - 1],
      canDecreaseFontSize: fontScale > SCALE_STEPS[0],
      fontSizeLabel: `${Math.round(fontScale * 100)}%`,
      isDefaultFontSize: fontScale === DEFAULT_SCALE,
      THEME: {
        ...THEME_COLORS[themeName],
        fontScale,
        _themeKey: `${themeName}_${fontScale}`
      }
    };
  }, [themeName, fontScale, toggleTheme, increaseFontSize, decreaseFontSize, resetFontSize]);

  return (
    <ThemeContext.Provider value={themeValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

