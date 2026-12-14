jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: jest.fn(),
  Directory: jest.fn(),
  Paths: { cache: 'file:///cache/', document: 'file:///docs/' },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

import { cadastreService } from '../src/services/cadastre/CadastreService';

describe('CadastreService region detection', () => {
  test('detects Madrid as ES', () => {
    expect(cadastreService.detectRegionFromCoords(40.4168, -3.7038)).toBe('ES');
  });

  test('detects Bilbao as BI', () => {
    expect(cadastreService.detectRegionFromCoords(43.263, -2.935)).toBe('BI');
  });

  test('detects Donostia / San Sebastián as SS', () => {
    expect(cadastreService.detectRegionFromCoords(43.3183, -1.9812)).toBe('SS');
  });

  test('detects Vitoria-Gasteiz as VI', () => {
    expect(cadastreService.detectRegionFromCoords(42.8467, -2.6716)).toBe('VI');
  });

  test('detects Condado de Treviño enclave inside Álava as ES', () => {
    expect(cadastreService.detectRegionFromCoords(42.735, -2.747)).toBe('ES');
  });

  test('detects Pamplona as NA', () => {
    expect(cadastreService.detectRegionFromCoords(42.8125, -1.6458)).toBe('NA');
  });

  test('detects region from address text hints', () => {
    expect(cadastreService.detectRegionFromCoords(null, null, 'Bilbao, Bizkaia')).toBe('BI');
    expect(cadastreService.detectRegionFromCoords(null, null, 'Condado de Treviño, Burgos')).toBe(
      'ES'
    );
    expect(cadastreService.detectRegionFromCoords(null, null, 'Iruña, Navarra')).toBe('NA');
  });
});
