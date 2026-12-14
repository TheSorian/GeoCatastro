import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { getUtmZone, latLonToUtm, normalizePoint, utmToLatLon } from '../../utils/coordinates';
import { generateKmlString } from './kmlExporter';
import { computeMeasurementStats, parseKmlString } from './kmlImporter';
import { notify } from '../../design/notify';

function escapeXml(unsafe) {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Genera GeoJSON FeatureCollection estándar (RFC 7946).
 */
export function generateGeoJsonString(measurement) {
  const {
    name = 'Medición GeoCatastro',
    mode = 'area',
    points = [],
    stats = {},
    notes = '',
  } = measurement;
  const norm = points.map(normalizePoint).filter(Boolean);
  const isPolygon = mode === 'area' && norm.length >= 3;

  const coords = norm.map((p) => [p.lng, p.lat]);
  if (isPolygon && coords.length > 0) {
    coords.push([...coords[0]]);
  }

  const featureCollection = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          name,
          notes,
          mode: isPolygon ? 'area' : 'distance',
          areaSqm: stats.area || 0,
          distanceMeters: stats.distance || 0,
          perimeterMeters: stats.perimeter || 0,
          source: 'GeoCatastro',
        },
        geometry: {
          type: isPolygon ? 'Polygon' : 'LineString',
          coordinates: isPolygon ? [coords] : coords,
        },
      },
    ],
  };

  return JSON.stringify(featureCollection, null, 2);
}

/**
 * Genera GPX 1.1 (track o ruta).
 */
export function generateGpxString(measurement) {
  const { name = 'Medición GeoCatastro', mode = 'area', points = [], notes = '' } = measurement;
  const norm = points.map(normalizePoint).filter(Boolean);
  const isPolygon = mode === 'area' && norm.length >= 3;

  const gpxPts = isPolygon && norm.length > 0 ? [...norm, norm[0]] : norm;
  const trkPts = gpxPts
    .map((p) => `      <trkpt lat="${p.lat}" lon="${p.lng}"></trkpt>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="GeoCatastro" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(name)}</name>
    ${notes ? `<desc>${escapeXml(notes)}</desc>` : ''}
  </metadata>
  <trk>
    <name>${escapeXml(name)}</name>
    ${notes ? `<desc>${escapeXml(notes)}</desc>` : ''}
    <trkseg>
${trkPts}
    </trkseg>
  </trk>
</gpx>`;
}

/**
 * Genera GML INSPIRE v4 (`cp:CadastralParcel`) válido para validaciones gráficas (EPSG:258xx o EPSG:4326).
 */
export function generateInspireGmlString(measurement, { srs = 'EPSG:25830', refCat = '' } = {}) {
  const { name = 'Parcela GeoCatastro', points = [], stats = {} } = measurement;
  const norm = points.map(normalizePoint).filter(Boolean);
  const closed = norm.length >= 3 ? [...norm, norm[0]] : norm;

  let zone = 30;
  let epsgCode = '25830';
  let useWgs84 = false;

  if (srs === 'EPSG:4326') {
    useWgs84 = true;
    epsgCode = '4326';
  } else if (norm.length > 0) {
    const matchZone = String(srs).match(/258(\d{2})/);
    zone = matchZone ? parseInt(matchZone[1], 10) : getUtmZone(norm[0].lng);
    epsgCode = String(25800 + zone);
  }

  const posList = closed
    .map((p) => {
      if (useWgs84) {
        return `${p.lat.toFixed(7)} ${p.lng.toFixed(7)}`;
      }
      const utm = latLonToUtm(p.lat, p.lng, zone);
      return `${utm.rawX.toFixed(2)} ${utm.rawY.toFixed(2)}`;
    })
    .join(' ');

  const localId = escapeXml(refCat || name.replace(/\s+/g, '_'));
  const areaVal = Math.round(stats.area || computeMeasurementStats(norm, true).area || 0);
  const srsUrn = `urn:ogc:def:crs:EPSG::${epsgCode}`;

  return `<?xml version="1.0" encoding="utf-8"?>
<gml:FeatureCollection xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:cp="http://inspire.ec.europa.eu/schemas/cp/4.0" xmlns:base="http://inspire.ec.europa.eu/schemas/base/3.3" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" gml:id="ES.LOCAL.CP">
  <gml:featureMember>
    <cp:CadastralParcel gml:id="ES.LOCAL.CP.${localId}">
      <cp:areaValue uom="m2">${areaVal}</cp:areaValue>
      <cp:geometry>
        <gml:MultiSurface gml:id="MultiSurface_${localId}" srsName="${srsUrn}">
          <gml:surfaceMember>
            <gml:Surface gml:id="Surface_${localId}" srsName="${srsUrn}">
              <gml:patches>
                <gml:PolygonPatch>
                  <gml:exterior>
                    <gml:LinearRing>
                      <gml:posList srsDimension="2">${posList}</gml:posList>
                    </gml:LinearRing>
                  </gml:exterior>
                </gml:PolygonPatch>
              </gml:patches>
            </gml:Surface>
          </gml:surfaceMember>
        </gml:MultiSurface>
      </cp:geometry>
      <cp:inspireId>
        <base:Identifier>
          <base:localId>${localId}</base:localId>
          <base:namespace>ES.LOCAL.CP</base:namespace>
        </base:Identifier>
      </cp:inspireId>
      <cp:label>${escapeXml(name)}</cp:label>
      <cp:nationalCadastralReference>${localId}</cp:nationalCadastralReference>
    </cp:CadastralParcel>
  </gml:featureMember>
</gml:FeatureCollection>`;
}

/**
 * Exporta una medición al formato elegido ('kml' | 'geojson' | 'gpx' | 'gml').
 */
export async function exportMeasurementToFormat(measurement, format = 'kml') {
  try {
    if (!measurement?.points || measurement.points.length === 0) {
      notify('No hay puntos en la medición para exportar.', 'warning', { title: 'Aviso' });
      return false;
    }

    const fmt = String(format || 'kml').toLowerCase();
    let content = '';
    let ext = 'kml';
    let mimeType = 'application/vnd.google-earth.kml+xml';

    if (fmt === 'geojson') {
      content = generateGeoJsonString(measurement);
      ext = 'geojson';
      mimeType = 'application/geo+json';
    } else if (fmt === 'gpx') {
      content = generateGpxString(measurement);
      ext = 'gpx';
      mimeType = 'application/gpx+xml';
    } else if (fmt === 'gml') {
      const norm = measurement.points.map(normalizePoint).filter(Boolean);
      const zone = norm.length > 0 ? getUtmZone(norm[0].lng) : 30;
      content = generateInspireGmlString(measurement, { srs: `EPSG:${25800 + zone}` });
      ext = 'gml';
      mimeType = 'application/gml+xml';
    } else {
      content = generateKmlString(measurement);
      ext = 'kml';
      mimeType = 'application/vnd.google-earth.kml+xml';
    }

    const safeTitle = (measurement.name || 'Medicion_GeoCatastro')
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .substring(0, 30);
    const fileName = `${safeTitle}_${Date.now()}.${ext}`;
    const file = new File(Paths.cache, fileName);
    file.create({ intermediates: true, overwrite: true });
    file.write(content);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType,
        dialogTitle: `Exportar medición (${ext.toUpperCase()})`,
      });
      return true;
    } else {
      notify(`Archivo guardado: ${fileName}`, 'success', { title: 'Exportado' });
      return true;
    }
  } catch (error) {
    console.error('Error exportando archivo geográfico:', error);
    notify('No se pudo exportar el archivo: ' + (error.message || error.toString()), 'error', {
      title: 'Error',
    });
    return false;
  }
}

/**
 * Parsea un archivo GeoJSON a medición interna.
 */
export function parseGeoJsonString(text, defaultName = 'GeoJSON Importado') {
  try {
    const obj = JSON.parse(text);
    const feature =
      obj?.type === 'FeatureCollection'
        ? obj.features?.[0]
        : obj?.type === 'Feature'
          ? obj
          : { type: 'Feature', geometry: obj, properties: {} };

    const geom = feature?.geometry;
    if (!geom || !geom.coordinates) {
      throw new Error('No se encontró geometría válida en el archivo GeoJSON.');
    }

    let rawRing = [];
    let isPolygon = false;

    if (geom.type === 'Polygon') {
      rawRing = geom.coordinates[0] || [];
      isPolygon = true;
    } else if (geom.type === 'MultiPolygon') {
      rawRing = geom.coordinates[0]?.[0] || [];
      isPolygon = true;
    } else if (geom.type === 'LineString') {
      rawRing = geom.coordinates;
    } else if (geom.type === 'MultiLineString') {
      rawRing = geom.coordinates[0] || [];
    } else {
      throw new Error(`Tipo de geometría GeoJSON no soportado: ${geom.type}`);
    }

    const points = [];
    for (const pair of rawRing) {
      if (Array.isArray(pair) && pair.length >= 2) {
        const lon = Number(pair[0]);
        const lat = Number(pair[1]);
        if (!isNaN(lat) && !isNaN(lon)) {
          if (isPolygon && points.length > 0) {
            const first = points[0];
            if (Math.abs(first.lat - lat) < 1e-6 && Math.abs(first.lng - lon) < 1e-6) continue;
          }
          points.push({ lat, lng: lon });
        }
      }
    }

    if (points.length === 0) {
      throw new Error('El GeoJSON no contiene vértices válidos.');
    }

    const props = feature.properties || {};
    const stats = computeMeasurementStats(points, isPolygon);

    return {
      success: true,
      name: props.name || defaultName,
      mode: isPolygon ? 'area' : 'distance',
      points,
      stats,
      notes: props.notes || '',
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Error al parsear GeoJSON',
    };
  }
}

/**
 * Parsea un archivo GPX a medición interna.
 */
export function parseGpxString(gpxText, defaultName = 'GPX Importado') {
  try {
    const nameMatch = gpxText.match(/<name[^>]*>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/name>/i);
    const parsedName = nameMatch && nameMatch[1] ? nameMatch[1].trim() : defaultName;

    const ptRegex =
      /<(?:trkpt|rtept|wpt)[^>]*lat=["']([^"']+)["'][^>]*lon=["']([^"']+)["'][^>]*>/gi;
    const points = [];
    let match;
    while ((match = ptRegex.exec(gpxText)) !== null) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (!isNaN(lat) && !isNaN(lng)) {
        points.push({ lat, lng });
      }
    }

    if (points.length === 0) {
      throw new Error('No se encontraron puntos (trkpt/rtept/wpt) en el archivo GPX.');
    }

    // Detectar si es un polígono cerrado
    let isPolygon = false;
    if (points.length >= 4) {
      const first = points[0];
      const last = points[points.length - 1];
      if (Math.abs(first.lat - last.lat) < 1e-5 && Math.abs(first.lng - last.lng) < 1e-5) {
        isPolygon = true;
        points.pop();
      }
    }

    const stats = computeMeasurementStats(points, isPolygon);
    return {
      success: true,
      name: parsedName,
      mode: isPolygon ? 'area' : 'distance',
      points,
      stats,
      notes: '',
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Error al parsear GPX',
    };
  }
}

/**
 * Parsea un GML (INSPIRE / Catastro) detectando coordenadas EPSG:4326 o UTM EPSG:25828..25831.
 */
export function parseGmlString(gmlText, defaultName = 'GML Importado') {
  try {
    const labelMatch = gmlText.match(
      /<(?:cp:label|cp:nationalCadastralReference)[^>]*>([^<]+)<\//i
    );
    const parsedName = labelMatch && labelMatch[1] ? labelMatch[1].trim() : defaultName;

    const srsMatch = gmlText.match(/srsName=["'][^"']*EPSG[:/]+(\d+)["']/i);
    const epsg = srsMatch ? parseInt(srsMatch[1], 10) : 4326;
    const isUtm = epsg >= 25828 && epsg <= 25831;
    const utmZone = isUtm ? epsg - 25800 : 30;

    const posListMatch = gmlText.match(/<gml:posList[^>]*>([^<]+)<\/gml:posList>/i);
    if (!posListMatch || !posListMatch[1]) {
      throw new Error('No se encontró <gml:posList> en el archivo GML.');
    }

    const nums = posListMatch[1].trim().split(/\s+/).map(Number);
    const points = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const a = nums[i];
      const b = nums[i + 1];
      if (isNaN(a) || isNaN(b)) continue;

      let lat, lng;
      if (isUtm || Math.abs(a) > 180 || Math.abs(b) > 180) {
        const converted = utmToLatLon(a, b, utmZone);
        lat = converted.lat;
        lng = converted.lon;
      } else {
        // EPSG:4326 en GML suele ir lat lon; si el primer valor cae en longitud peninsular (-10..5) y segundo >27, invertir
        if (Math.abs(a) <= 18 && b >= 27 && b <= 45) {
          lat = b;
          lng = a;
        } else {
          lat = a;
          lng = b;
        }
      }

      if (points.length > 0) {
        const first = points[0];
        if (Math.abs(first.lat - lat) < 1e-6 && Math.abs(first.lng - lng) < 1e-6) {
          continue;
        }
      }
      points.push({ lat, lng });
    }

    if (points.length === 0) {
      throw new Error('No se pudieron extraer vértices válidos del archivo GML.');
    }

    const isPolygon = points.length >= 3;
    const stats = computeMeasurementStats(points, isPolygon);

    return {
      success: true,
      name: parsedName,
      mode: isPolygon ? 'area' : 'distance',
      points,
      stats,
      notes: `Importado de GML (EPSG:${epsg})`,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Error al parsear GML',
    };
  }
}

/**
 * Selector e importador unificado (.kml, .geojson/.json, .gpx, .gml).
 */
export async function importGeoFile() {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['*/*'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const picked = result.assets[0];
    const file = new File(picked.uri);
    const content = await file.text();
    const fileName = picked.name || 'archivo';
    const lowerName = fileName.toLowerCase();
    const cleanBase = fileName.replace(/\.(kml|geojson|json|gpx|gml|xml)$/i, '');

    let parsed;
    if (
      lowerName.endsWith('.geojson') ||
      lowerName.endsWith('.json') ||
      content.trim().startsWith('{')
    ) {
      parsed = parseGeoJsonString(content, cleanBase);
    } else if (lowerName.endsWith('.gpx') || /<gpx[\s>]/i.test(content)) {
      parsed = parseGpxString(content, cleanBase);
    } else if (lowerName.endsWith('.gml') || /<gml:posList/i.test(content)) {
      parsed = parseGmlString(content, cleanBase);
    } else {
      parsed = parseKmlString(content, cleanBase);
    }

    if (!parsed.success) {
      notify(parsed.error, 'error', { title: 'Error al importar archivo' });
      return null;
    }

    return parsed;
  } catch (error) {
    console.error('Error importando archivo geográfico:', error);
    notify(error.message || error.toString(), 'error', { title: 'Error al importar archivo' });
    return null;
  }
}
