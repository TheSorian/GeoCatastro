/**
 * Regresiones visuales de la cabecera del buscador y de la botonera del mapa.
 *
 * La cabecera se adaptaba mal en pantallas estrechas: título a 18 px + chips
 * grandes empujaban el botón de ajustes fuera del contenedor. Estos tests
 * comprueban el modo compacto y que los dos botones de ubicación no comparten
 * glifo.
 */

import React from 'react';
import fs from 'fs';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import SearchBar, { getHeaderLayout } from '../../src/components/Search/SearchBar';
import { ICONS } from '../../src/design/icons';
import Icon from '../../src/design/components/Icon';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
}));

jest.mock('expo-font', () => ({
  isLoaded: () => true,
  loadAsync: jest.fn(async () => {}),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe('cabecera del buscador', () => {
  test('el modo compacto se activa antes de que el botón de ajustes se salga', () => {
    expect(getHeaderLayout(500)).toEqual({ compact: false, hideTitle: false });
    expect(getHeaderLayout(390)).toEqual({ compact: true, hideTitle: false });
    expect(getHeaderLayout(360)).toEqual({ compact: true, hideTitle: true });
  });

  test('el botón de ajustes sigue presente en la cabecera', () => {
    render(
      <SafeAreaProvider initialMetrics={metrics}>
        <SearchBar
          query=""
          setQuery={jest.fn()}
          onSearchTextChange={jest.fn()}
          onExecuteSearch={jest.fn()}
          onClearInput={jest.fn()}
          suggestions={[]}
          recentSearches={[]}
          showRecent={false}
          setShowRecent={jest.fn()}
          onRemoveRecentSearch={jest.fn()}
          onClearAllRecent={jest.fn()}
          loading={false}
          selectedRegion="ES"
          onChangeRegion={jest.fn()}
          onOpenRusticModal={jest.fn()}
          onOpenFavoritesModal={jest.fn()}
          onOpenSettingsModal={jest.fn()}
          onOpenRecentModal={jest.fn()}
        />
      </SafeAreaProvider>
    );
    expect(screen.getByText('Rústica')).toBeTruthy();
    expect(screen.getByText('Favoritos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ajustes' })).toBeTruthy();
  });
});

describe('botones del mapa', () => {
  test('centrar en la ubicación y seguir en vivo usan iconos distintos', () => {
    expect(ICONS.crosshair).not.toBe(ICONS.gps);
  });

  test('seguimiento en vivo usa una brújula con la N bajo la aguja', () => {
    expect(ICONS.gps).toBe('compassLive');
    render(<Icon name="gps" size={22} />);
    expect(screen.getByText('N')).toBeTruthy();
    expect(screen.getByText('icon:navigation')).toBeTruthy();
  });

  test('el mapa no añade controles de zoom que se solapan con la botonera', () => {
    const template = fs.readFileSync('src/components/Map/mapTemplate.js', 'utf8');
    expect(template).not.toMatch(/L\.control\.zoom/);
  });
});
