jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(),
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: jest.fn(),
  Directory: jest.fn(),
  Paths: { cache: 'file:///cache/', document: 'file:///docs/' },
}));

import { generateKmlString } from '../src/services/export/kmlExporter';
import { parseKmlString } from '../src/services/export/kmlImporter';
import {
  generateGeoJsonString,
  generateGpxString,
  generateInspireGmlString,
  parseGeoJsonString,
  parseGpxString,
  parseGmlString,
} from '../src/services/export/geoExporter';

const SAMPLE_MEASUREMENT = {
  name: 'Finca Norte',
  mode: 'area',
  notes: 'Olivar de regadío',
  points: [
    { lat: 40.4168, lng: -3.7038 },
    { lat: 40.4168, lng: -3.7026 },
    { lat: 40.4177, lng: -3.7026 },
    { lat: 40.4177, lng: -3.7038 },
  ],
  stats: { area: 10000, perimeter: 400, distance: 400, pointsCount: 4 },
};

describe('Multi-format geographic export & import', () => {
  test('KML roundtrip preserves polygon mode and 4 vertices', () => {
    const kml = generateKmlString(SAMPLE_MEASUREMENT);
    expect(kml).toContain('<Polygon>');
    const parsed = parseKmlString(kml);
    expect(parsed.success).toBe(true);
    expect(parsed.mode).toBe('area');
    expect(parsed.name).toBe('Finca Norte');
    expect(parsed.points).toHaveLength(4);
    expect(parsed.stats.area).toBeGreaterThan(9500);
  });

  test('GeoJSON roundtrip preserves properties and polygon geometry', () => {
    const geojson = generateGeoJsonString(SAMPLE_MEASUREMENT);
    const parsed = parseGeoJsonString(geojson);
    expect(parsed.success).toBe(true);
    expect(parsed.mode).toBe('area');
    expect(parsed.name).toBe('Finca Norte');
    expect(parsed.points).toHaveLength(4);
  });

  test('GPX roundtrip preserves closed polygon track', () => {
    const gpx = generateGpxString(SAMPLE_MEASUREMENT);
    expect(gpx).toContain('<trkpt');
    const parsed = parseGpxString(gpx);
    expect(parsed.success).toBe(true);
    expect(parsed.mode).toBe('area');
    expect(parsed.points).toHaveLength(4);
  });

  test('GML INSPIRE roundtrip converts ETRS89 UTM and parses back to WGS84', () => {
    const gml = generateInspireGmlString(SAMPLE_MEASUREMENT, {
      srs: 'EPSG:25830',
      refCat: '1234567VK4713F',
    });
    expect(gml).toContain('cp:CadastralParcel');
    expect(gml).toContain('EPSG::25830');
    const parsed = parseGmlString(gml);
    expect(parsed.success).toBe(true);
    expect(parsed.mode).toBe('area');
    expect(parsed.points).toHaveLength(4);
    expect(Math.abs(parsed.points[0].lat - 40.4168)).toBeLessThan(0.0001);
    expect(Math.abs(parsed.points[0].lng - -3.7038)).toBeLessThan(0.0001);
  });
});
