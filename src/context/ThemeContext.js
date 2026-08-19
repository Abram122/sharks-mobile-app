import { createContext, useState, useContext, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [themeName, setThemeName] = useState('light');

  useEffect(() => {
    AsyncStorage.getItem('app_theme').then(t => {
      if (t === 'dark') setThemeName('dark');
      else setThemeName('light');
    });
  }, []);

  const toggleTheme = useCallback(async () => {
    setThemeName(prev => {
      const newTheme = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem('app_theme', newTheme);
      return newTheme;
    });
  }, []);

  const themeValue = useMemo(() => ({
    themeName,
    toggleTheme,
    THEME: THEME_COLORS[themeName]
  }), [themeName, toggleTheme]);

  return (
    <ThemeContext.Provider value={themeValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
