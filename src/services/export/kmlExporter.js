import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { formatArea, formatDistance } from '../../utils/formatters';
import { normalizePoint } from '../../utils/coordinates';
import { notify } from '../../design/notify';

/**
 * Genera el contenido XML de un archivo KML 2.2 a partir de una medición o polígono.
 */
export const generateKmlString = (measurement) => {
  const {
    name = 'Medición GeoCatastro',
    mode = 'area',
    points = [],
    stats = {},
    notes = '',
  } = measurement;
  const isPolygon = mode === 'area' && points.length >= 3;

  const escapeXml = (unsafe) => {
    return String(unsafe || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };

  let coordinatesStr = '';
  const normalizedPoints = points.map(normalizePoint).filter(Boolean);

  normalizedPoints.forEach((pt) => {
    coordinatesStr += `${pt.lng},${pt.lat},0 `;
  });

  if (isPolygon && normalizedPoints.length > 0) {
    const first = normalizedPoints[0];
    coordinatesStr += `${first.lng},${first.lat},0`;
  }

  const descLines = [];
  if (notes) descLines.push(`Notas: ${escapeXml(notes)}`);
  if (isPolygon) {
    descLines.push(`Área: ${formatArea(stats.area || 0)}`);
    descLines.push(`Perímetro: ${formatDistance(stats.perimeter || 0)}`);
  } else {
    descLines.push(`Distancia: ${formatDistance(stats.distance || 0)}`);
  }
  descLines.push(`Vértices: ${normalizedPoints.length}`);
  descLines.push('Generado por: GeoCatastro App');

  const description = descLines.join('<br/>');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(name)}</name>
    <description>${escapeXml(notes)}</description>
    <Style id="polyStyle">
      <LineStyle>
        <color>ffcc6600</color>
        <width>3</width>
      </LineStyle>
      <PolyStyle>
        <color>66ff9900</color>
        <fill>1</fill>
        <outline>1</outline>
      </PolyStyle>
    </Style>
    <Style id="lineStyle">
      <LineStyle>
        <color>ff3339e6</color>
        <width>4</width>
      </LineStyle>
    </Style>
    <Placemark>
      <name>${escapeXml(name)}</name>
      <description><![CDATA[${description}]]></description>
      <styleUrl>${isPolygon ? '#polyStyle' : '#lineStyle'}</styleUrl>
      ${
        isPolygon
          ? `
      <Polygon>
        <extrude>1</extrude>
        <altitudeMode>clampToGround</altitudeMode>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${coordinatesStr.trim()}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>`
          : `
      <LineString>
        <extrude>1</extrude>
        <altitudeMode>clampToGround</altitudeMode>
        <coordinates>${coordinatesStr.trim()}</coordinates>
      </LineString>`
      }
    </Placemark>
  </Document>
</kml>`;
};

/**
 * Exporta y comparte una medición como archivo KML usando la API Expo SDK 57.
 */
export const exportMeasurementToKml = async (measurement) => {
  try {
    if (!measurement?.points || measurement.points.length === 0) {
      notify('No hay puntos en la medición para exportar.', 'warning', { title: 'Aviso' });
      return false;
    }

    const kmlContent = generateKmlString(measurement);
    const safeTitle = (measurement.name || 'Medicion_GeoCatastro')
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .substring(0, 30);
    const fileName = `${safeTitle}_${Date.now()}.kml`;
    const file = new File(Paths.cache, fileName);
    file.create({ intermediates: true, overwrite: true });
    file.write(kmlContent);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/vnd.google-earth.kml+xml',
        dialogTitle: 'Exportar Medición a KML (Google Earth, QGIS)',
      });
      return true;
    } else {
      notify('La función de compartir archivos no está disponible en este dispositivo.', 'error', {
        title: 'Error',
      });
      return false;
    }
  } catch (error) {
    console.error('Error exportando KML:', error);
    notify('No se pudo generar el archivo KML: ' + (error.message || error.toString()), 'error', {
      title: 'Error',
    });
    return false;
  }
};
