import {
  getUtmZone,
  latLonToUtm,
  utmToLatLon,
  formatUtm,
  calculateDistanceMeters,
  calculatePolygonAreaSqm,
} from '../src/utils/coordinates';

describe('coordinates utilities', () => {
  test('detects correct UTM zones for Spain', () => {
    expect(getUtmZone(-15.43)).toBe(28); // Canarias
    expect(getUtmZone(-8.54)).toBe(29); // Galicia
    expect(getUtmZone(-3.7)).toBe(30); // Madrid / País Vasco / Navarra
    expect(getUtmZone(2.17)).toBe(31); // Cataluña / Baleares
  });

  test('converts WGS84 to ETRS89 UTM and back with < 1m error across zones', () => {
    const samples = [
      { lat: 28.1235, lon: -15.4363, expectedZone: 28 },
      { lat: 42.8805, lon: -8.5456, expectedZone: 29 },
      { lat: 40.4168, lon: -3.7038, expectedZone: 30 },
      { lat: 41.3851, lon: 2.1734, expectedZone: 31 },
    ];

    for (const s of samples) {
      const utm = latLonToUtm(s.lat, s.lon);
      expect(utm).not.toBeNull();
      expect(utm.zone).toBe(s.expectedZone);
      expect(utm.epsg).toBe(`EPSG:${25800 + s.expectedZone}`);

      const roundtrip = utmToLatLon(utm.rawX, utm.rawY, utm.zone);
      expect(roundtrip).not.toBeNull();
      const errMeters = calculateDistanceMeters(s.lat, s.lon, roundtrip.lat, roundtrip.lon);
      expect(errMeters).toBeLessThan(0.1);
    }
  });

  test('formats UTM coordinates readably', () => {
    const str = formatUtm(42.8467, -2.6716);
    expect(str).toContain('ETRS89 Huso 30N');
    expect(str).toMatch(/X:\s*\d+/);
    expect(str).toMatch(/Y:\s*\d+/);
  });

  test('computes distance and polygon area accurately (~100m x 100m square = 10,000 m²)', () => {
    const baseLat = 40.4168;
    const baseLon = -3.7038;
    const dLat = 100 / 111132.954;
    const dLon = 100 / (111319.49079327357 * Math.cos((baseLat * Math.PI) / 180));

    const square = [
      { lat: baseLat, lng: baseLon },
      { lat: baseLat, lng: baseLon + dLon },
      { lat: baseLat + dLat, lng: baseLon + dLon },
      { lat: baseLat + dLat, lng: baseLon },
    ];

    const side = calculateDistanceMeters(baseLat, baseLon, baseLat + dLat, baseLon);
    expect(side).toBeGreaterThan(99);
    expect(side).toBeLessThan(101);

    const area = calculatePolygonAreaSqm(square);
    expect(area).toBeGreaterThan(9950);
    expect(area).toBeLessThan(10050);
  });
});
