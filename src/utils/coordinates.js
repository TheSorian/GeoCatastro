/**
 * Utilidades geodésicas y métricas compartidas:
 * - Conversión WGS84 <-> ETRS89 UTM (Husos 28, 29, 30, 31 para España)
 * - Distancias Haversine y áreas de polígonos
 */

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_E_PRIME2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;

/**
 * Determina el huso UTM correspondiente a una longitud en España/Europa occidental.
 */
export function getUtmZone(lon) {
  if (lon < -12) return 28;
  if (lon < -6) return 29;
  if (lon < 0) return 30;
  return 31;
}

/**
 * Convierte coordenadas WGS84 (lat, lon) a ETRS89 UTM.
 * Autodetecta huso 28/29/30/31 salvo que se especifique forcedZone.
 */
export function latLonToUtm(lat, lon, forcedZone = null) {
  const numLat = Number(lat);
  const numLon = Number(lon);
  if (isNaN(numLat) || isNaN(numLon)) {
    return null;
  }

  const zone = forcedZone || getUtmZone(numLon);
  const centralMeridianDeg = (zone - 30) * 6 - 3;

  const latRad = numLat * (Math.PI / 180);
  const lonRad = numLon * (Math.PI / 180);
  const lon0Rad = centralMeridianDeg * (Math.PI / 180);

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const tanLat = Math.tan(latRad);

  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = WGS84_E_PRIME2 * cosLat * cosLat;
  const A = cosLat * (lonRad - lon0Rad);

  const M =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * WGS84_E2 * WGS84_E2) / 64 - (5 * Math.pow(WGS84_E2, 3)) / 256) *
      latRad -
      ((3 * WGS84_E2) / 8 + (3 * WGS84_E2 * WGS84_E2) / 32 + (45 * Math.pow(WGS84_E2, 3)) / 1024) *
        Math.sin(2 * latRad) +
      ((15 * WGS84_E2 * WGS84_E2) / 256 + (45 * Math.pow(WGS84_E2, 3)) / 1024) *
        Math.sin(4 * latRad) -
      ((35 * Math.pow(WGS84_E2, 3)) / 3072) * Math.sin(6 * latRad));

  const rawX =
    500000 +
    UTM_K0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * WGS84_E_PRIME2) * Math.pow(A, 5)) / 120);

  const rawY =
    UTM_K0 *
    (M +
      N *
        tanLat *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * WGS84_E_PRIME2) * Math.pow(A, 6)) / 720));

  return {
    x: Math.round(rawX),
    y: Math.round(rawY),
    rawX,
    rawY,
    zone,
    hemisphere: 'N',
    epsg: `EPSG:${25800 + zone}`,
  };
}

/**
 * Convierte coordenadas ETRS89 UTM a WGS84 (lat, lon).
 */
export function utmToLatLon(x, y, zone = 30) {
  const numX = Number(x);
  const numY = Number(y);
  if (isNaN(numX) || isNaN(numY)) {
    return null;
  }

  const centralMeridianDeg = (zone - 30) * 6 - 3;
  const xRel = numX - 500000.0;
  const yRel = numY;

  const M = yRel / UTM_K0;
  const mu =
    M /
    (WGS84_A *
      (1 - WGS84_E2 / 4 - (3 * WGS84_E2 * WGS84_E2) / 64 - (5 * Math.pow(WGS84_E2, 3)) / 256));

  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const J1 = (3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32;
  const J2 = (21 * Math.pow(e1, 2)) / 16 - (55 * Math.pow(e1, 4)) / 32;
  const J3 = (151 * Math.pow(e1, 3)) / 96;
  const J4 = (1097 * Math.pow(e1, 4)) / 512;

  const fp =
    mu +
    J1 * Math.sin(2 * mu) +
    J2 * Math.sin(4 * mu) +
    J3 * Math.sin(6 * mu) +
    J4 * Math.sin(8 * mu);

  const cosFp = Math.cos(fp);
  const sinFp = Math.sin(fp);
  const tanFp = Math.tan(fp);

  const C1 = WGS84_E_PRIME2 * cosFp * cosFp;
  const T1 = tanFp * tanFp;
  const R1 = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinFp * sinFp, 1.5);
  const N1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinFp * sinFp);

  const D = xRel / (N1 * UTM_K0);

  const latRad =
    fp -
    ((N1 * tanFp) / R1) *
      (Math.pow(D, 2) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * Math.pow(C1, 2) - 9 * WGS84_E_PRIME2) * Math.pow(D, 4)) / 24 +
        ((61 +
          90 * T1 +
          298 * C1 +
          45 * Math.pow(T1, 2) -
          252 * WGS84_E_PRIME2 -
          3 * Math.pow(C1, 2)) *
          Math.pow(D, 6)) /
          720);

  const lonRad =
    (centralMeridianDeg * Math.PI) / 180 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * Math.pow(C1, 2) + 8 * WGS84_E_PRIME2 + 24 * Math.pow(T1, 2)) *
        Math.pow(D, 5)) /
        120) /
      cosFp;

  return {
    lat: latRad * (180 / Math.PI),
    lon: lonRad * (180 / Math.PI),
  };
}

/**
 * Formatea una coordenada lat/lon a cadena legible ETRS89 UTM.
 */
export function formatUtm(lat, lon) {
  const utm = latLonToUtm(lat, lon);
  if (!utm) return '';
  return `ETRS89 Huso ${utm.zone}N · X: ${utm.x} · Y: ${utm.y}`;
}

/**
 * Calcula la distancia Haversine en metros entre dos coordenadas WGS84.
 */
export function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Extrae (lat, lon) normalizados de cualquier representación de punto.
 */
export function normalizePoint(pt) {
  if (!pt) return null;
  if (Array.isArray(pt)) {
    const lat = Number(pt[0]);
    const lng = Number(pt[1]);
    return !isNaN(lat) && !isNaN(lng) ? { lat, lng } : null;
  }
  const lat = Number(pt.lat !== undefined ? pt.lat : pt.latitude);
  const lng = Number(pt.lng !== undefined ? pt.lng : pt.lon !== undefined ? pt.lon : pt.longitude);
  return !isNaN(lat) && !isNaN(lng) ? { lat, lng } : null;
}

/**
 * Calcula el área de un polígono en coordenadas WGS84 (en metros cuadrados).
 */
export function calculatePolygonAreaSqm(points) {
  if (!Array.isArray(points) || points.length < 3) return 0;
  const coords = points.map(normalizePoint).filter(Boolean);
  if (coords.length < 3) return 0;

  const len = coords.length;
  let avgLat = 0;
  for (let i = 0; i < len; i++) {
    avgLat += coords[i].lat;
  }
  avgLat = (avgLat / len) * (Math.PI / 180);

  const kx = 111319.49079327357 * Math.cos(avgLat);
  const ky = 111132.954;

  let area = 0;
  for (let j = 0; j < len; j++) {
    const c1 = coords[j];
    const c2 = coords[(j + 1) % len];
    const x1 = c1.lng * kx;
    const y1 = c1.lat * ky;
    const x2 = c2.lng * kx;
    const y2 = c2.lat * ky;
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area / 2.0);
}
