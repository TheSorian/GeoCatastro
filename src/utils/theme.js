import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_STORAGE_KEY = '@catastro_theme_mode';

export const PALETTES = {
  light: {
    mode: 'light',
    isDark: false,
    background: '#f5f5f5',
    surface: '#ffffff',
    surfaceAlt: '#f8f9fa',
    card: '#ffffff',
    inputBg: '#fafafa',
    text: '#111111',
    textSecondary: '#555555',
    textMuted: '#888888',
    border: '#e5e7eb',
    borderStrong: '#cccccc',
    primary: '#0066cc',
    primaryText: '#ffffff',
    primaryBg: '#e6f2ff',
    primaryBorder: '#99c2ff',
    danger: '#cc0000',
    dangerBg: '#fff5f5',
    dangerBorder: '#feb2b2',
    warning: '#d48806',
    warningBg: '#fffbe6',
    warningBorder: '#ffd666',
    success: '#2e7d32',
    successBg: '#e8f5e9',
    successBorder: '#a5d6a7',
    backdrop: 'rgba(0,0,0,0.5)',
    handle: '#cccccc',
    statusBarStyle: 'dark-content',
  },
  dark: {
    mode: 'dark',
    isDark: true,
    background: '#0f172a',
    surface: '#1e293b',
    surfaceAlt: '#273549',
    card: '#1e293b',
    inputBg: '#0f172a',
    text: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    border: '#334155',
    borderStrong: '#475569',
    primary: '#38bdf8',
    primaryText: '#0f172a',
    primaryBg: '#0c2d48',
    primaryBorder: '#0284c7',
    danger: '#f87171',
    dangerBg: '#3b1518',
    dangerBorder: '#b91c1c',
    warning: '#fbbf24',
    warningBg: '#332508',
    warningBorder: '#b45309',
    success: '#4ade80',
    successBg: '#122e1c',
    successBorder: '#15803d',
    backdrop: 'rgba(0,0,0,0.72)',
    handle: '#64748b',
    statusBarStyle: 'light-content',
  },
  contrast: {
    mode: 'contrast',
    isDark: false,
    background: '#ffffff',
    surface: '#ffffff',
    surfaceAlt: '#f1f5f9',
    card: '#ffffff',
    inputBg: '#ffffff',
    text: '#000000',
    textSecondary: '#111111',
    textMuted: '#333333',
    border: '#000000',
    borderStrong: '#000000',
    primary: '#003d99',
    primaryText: '#ffffff',
    primaryBg: '#dbeafe',
    primaryBorder: '#003d99',
    danger: '#990000',
    dangerBg: '#fee2e2',
    dangerBorder: '#990000',
    warning: '#92400e',
    warningBg: '#fef3c7',
    warningBorder: '#92400e',
    success: '#14532d',
    successBg: '#dcfce7',
    successBorder: '#14532d',
    backdrop: 'rgba(0,0,0,0.75)',
    handle: '#000000',
    statusBarStyle: 'dark-content',
  },
};

const ThemeContext = createContext({
  themeMode: 'system',
  resolvedMode: 'light',
  colors: PALETTES.light,
  setThemeMode: () => {},
});

export const ThemeProvider = ({ children }) => {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState('system');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved && ['system', 'light', 'dark', 'contrast'].includes(saved)) {
          setThemeModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setThemeMode = async (nextMode) => {
    const valid = ['system', 'light', 'dark', 'contrast'].includes(nextMode) ? nextMode : 'system';
    setThemeModeState(valid);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, valid);
    } catch (e) {}
  };

  const resolvedMode = useMemo(() => {
    if (themeMode === 'system') {
      return systemScheme === 'dark' ? 'dark' : 'light';
    }
    return themeMode;
  }, [themeMode, systemScheme]);

  const colors = PALETTES[resolvedMode] || PALETTES.light;

  const value = useMemo(
    () => ({ themeMode, resolvedMode, colors, setThemeMode }),
    [themeMode, resolvedMode, colors]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useAppTheme = () => useContext(ThemeContext);
