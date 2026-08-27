import React, { createContext, useContext, useMemo } from 'react';
import { useTheme } from './ThemeContext';

const FontSizeContext = createContext(null);

export function FontSizeProvider({ children }) {
  const {
    fontScale,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    canIncreaseFontSize,
    canDecreaseFontSize,
    fontSizeLabel,
    isDefaultFontSize,
  } = useTheme();

  const value = useMemo(() => ({
    fontScale,
    increase: increaseFontSize,
    decrease: decreaseFontSize,
    reset: resetFontSize,
    canIncrease: canIncreaseFontSize,
    canDecrease: canDecreaseFontSize,
    scaleLabel: fontSizeLabel,
    isDefault: isDefaultFontSize,
  }), [
    fontScale,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    canIncreaseFontSize,
    canDecreaseFontSize,
    fontSizeLabel,
    isDefaultFontSize,
  ]);

  return (
    <FontSizeContext.Provider value={value}>
      {children}
    </FontSizeContext.Provider>
  );
}

export const useFontSize = () => {
  const ctx = useContext(FontSizeContext);
  if (ctx) return ctx;
  // Fallback to useTheme directly
  const theme = useTheme();
  return {
    fontScale: theme.fontScale,
    increase: theme.increaseFontSize,
    decrease: theme.decreaseFontSize,
    reset: theme.resetFontSize,
    canIncrease: theme.canIncreaseFontSize,
    canDecrease: theme.canDecreaseFontSize,
    scaleLabel: theme.fontSizeLabel,
    isDefault: theme.isDefaultFontSize,
  };
};

