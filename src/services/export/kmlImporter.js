import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Alert } from 'react-native';
import { calculateDistanceMeters, calculatePolygonAreaSqm } from '../../utils/coordinates';
import { notify } from '../../design/notify';

/**
 * Calcula estadísticas métricas consistentes a partir de una lista de puntos [{lat, lng}].
 */
export function computeMeasurementStats(points, isPolygon) {
  let distance = 0;
  let perimeter = 0;
  let area = 0;

  if (isPolygon && points.length >= 3) {
    area = calculatePolygonAreaSqm(points);
    for (let i = 0; i < points.length; i++) {
      const next = points[(i + 1) % points.length];
      perimeter += calculateDistanceMeters(points[i].lat, points[i].lng, next.lat, next.lng);
    }
    distance = perimeter;
  } else {
    for (let i = 0; i < points.length - 1; i++) {
      distance += calculateDistanceMeters(
        points[i].lat,
        points[i].lng,
        points[i + 1].lat,
        points[i + 1].lng
      );
    }
  }

  return {
    distance,
    area,
    perimeter: isPolygon ? perimeter : distance,
    pointsCount: points.length,
  };
}

/**
 * Parsea un texto KML y extrae los puntos geográficos y metadatos.
 */
export const parseKmlString = (kmlText, defaultName = 'KML Importado') => {
  try {
    const nameMatch = kmlText.match(/<name[^>]*>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/name>/i);
    const parsedName = nameMatch && nameMatch[1] ? nameMatch[1].trim() : defaultName;

    const descMatch = kmlText.match(
      /<description[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i
    );
    const parsedNotes =
      descMatch && descMatch[1] ? descMatch[1].replace(/<[^>]+>/g, ' ').trim() : '';

    const isPolygon = /<Polygon[\s>]/i.test(kmlText);

    const coordsMatch = kmlText.match(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i);
    if (!coordsMatch || !coordsMatch[1]) {
      throw new Error('No se encontraron coordenadas en el archivo KML.');
    }

    const rawCoords = coordsMatch[1].trim().split(/\s+/);
    const points = [];

    for (const tuple of rawCoords) {
      const parts = tuple.split(',').map(Number);
      if (parts.length >= 2) {
        const lon = parts[0];
        const lat = parts[1];
        if (!isNaN(lat) && !isNaN(lon)) {
          if (points.length > 0 && isPolygon) {
            const first = points[0];
            if (Math.abs(first.lat - lat) < 0.000001 && Math.abs(first.lng - lon) < 0.000001) {
              continue;
            }
          }
          points.push({ lat, lng: lon });
        }
      }
    }

    if (points.length === 0) {
      throw new Error('No se pudieron extraer vértices válidos del archivo KML.');
    }

    const stats = computeMeasurementStats(points, isPolygon);

    return {
      success: true,
      name: parsedName,
      mode: isPolygon ? 'area' : 'distance',
      points,
      stats,
      notes: parsedNotes,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Error al procesar el archivo KML',
    };
  }
};

/**
 * Abre el selector de documentos para importar un archivo KML.
 */
export const importKmlFile = async () => {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['*/*', 'application/vnd.google-earth.kml+xml', 'text/xml', 'application/xml'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const picked = result.assets[0];
    const file = new File(picked.uri);
    const kmlContent = await file.text();
    const fileName = picked.name || 'archivo.kml';

    const parsed = parseKmlString(kmlContent, fileName.replace(/\.kml$/i, ''));
    if (!parsed.success) {
      notify(parsed.error, 'error', { title: 'Error al importar KML' });
      return null;
    }

    return parsed;
  } catch (error) {
    console.error('Error importando KML:', error);
    notify(error.message || error.toString(), 'error', { title: 'Error al importar KML' });
    return null;
  }
};
