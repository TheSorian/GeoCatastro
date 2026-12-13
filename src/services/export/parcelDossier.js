import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { cadastreService } from '../cadastre/CadastreService';
import { getFavorites } from '../storage/favoritesStorage';
import { getSavedMeasurements } from '../storage/measurementsStorage';
import { photoToBase64Async } from '../storage/photoStorage';

/**
 * Dosier de finca (fase 3.4.1 del plan).
 *
 * Decisión de diseño tomada tras el análisis 3.4.0:
 * - NO se genera un PDF que imite un documento del Catastro.
 * - Se reúne lo que ya hay: ficha oficial descargable (si la región la
 *   ofrece), notas, fotos y mediciones propias.
 * - Los PDF oficiales se re-descargan en el momento y NUNCA se reutiliza
 *   `Paths.cache`, porque el sistema puede purgarla. Además se comparten
 *   tal cual: no se modifican ni se fusionan, para no invalidar su firma.
 */

const DOSSIER_DIR = 'geocatastro_dosier';

function getDossierDir() {
  const dir = new Directory(Paths.cache, DOSSIER_DIR);
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function safeName(text, fallback = 'finca') {
  const clean = String(text || '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 48);
  return clean || fallback;
}

/**
 * Descarga la ficha oficial de una parcela concreta, si el proveedor
 * de esa región ofrece PDF directo (hoy: Álava, Navarra y, vía captura,
 * Bizkaia). Devuelve null si no hay PDF disponible.
 */
export async function fetchOfficialFichaForParcel(parcel, region) {
  try {
    const item = {
      refCat: parcel.refCat || parcel.ref20,
      ref20: parcel.ref20 || parcel.refCat,
      del: parcel.del,
      mun: parcel.mun,
      polCode: parcel.polCode,
      parCode: parcel.parCode,
      subareaCode: parcel.subareaCode,
      cargo: parcel.cargo,
      isRustic: parcel.isRustic,
      interior: parcel.address,
    };
    const config = cadastreService.getFichaConfig(region || parcel.region || 'ES', item, item, '');
    if (typeof config?.fetchPdf !== 'function') return null;
    const res = await config.fetchPdf();
    if (!res?.success || !res.pdfBase64) return null;
    return { base64: res.pdfBase64, pdfUrl: res.pdfUrl || '', title: config.title || 'Ficha' };
  } catch (e) {
    return null;
  }
}

/** Escribe un bloque de texto legible con todo lo propio de la finca. */
export function buildDossierSummary(parcel, { photosCount = 0, measurements = [] } = {}) {
  const lines = [
    'DOSIER DE FINCA · GeoCatastro',
    '================================',
    'Documento de apoyo generado por el usuario.',
    'NO es una certificación catastral y no tiene validez legal.',
    'Los datos oficiales son los de la Sede Electrónica del Catastro',
    'o del catastro foral correspondiente.',
    '',
    `Generado: ${new Date().toLocaleString('es-ES')}`,
    '',
    'DATOS DE LA FINCA',
    '-----------------',
    `Nombre: ${parcel.customName || parcel.address || '-'}`,
    `Dirección: ${parcel.address || '-'}`,
    `Referencia catastral: ${parcel.ref20 || parcel.refCat || '-'}`,
    `Superficie catastral: ${parcel.superficie || '-'}`,
    `Uso: ${parcel.uso || '-'}`,
    `Tipo: ${parcel.isRustic ? 'Rústica' : 'Urbana'}`,
  ];

  if (parcel.lat && parcel.lon) {
    lines.push(
      `Coordenadas WGS84: ${Number(parcel.lat).toFixed(6)}, ${Number(parcel.lon).toFixed(6)}`
    );
  }

  if (parcel.notes) {
    lines.push('', 'NOTAS PRIVADAS', '--------------', parcel.notes);
  }

  lines.push(
    '',
    'FOTOS',
    '-----',
    photosCount > 0 ? `${photosCount} foto(s) adjunta(s)` : 'Sin fotos'
  );

  lines.push('', 'MEDICIONES PROPIAS', '------------------');
  if (measurements.length === 0) {
    lines.push('No se han adjuntado mediciones a este dosier.');
  } else {
    measurements.forEach((m) => {
      const area = m.stats?.area ? `${(m.stats.area / 10000).toFixed(2)} ha` : '';
      const perim = m.stats?.perimeter ? `${Math.round(m.stats.perimeter)} m de perímetro` : '';
      lines.push(`- ${m.name}${area ? ` · ${area}` : ''}${perim ? ` · ${perim}` : ''}`);
      if (m.notes) lines.push(`  ${m.notes}`);
    });
  }

  lines.push(
    '',
    'AVISO',
    '-----',
    'Este documento reúne información de titularidad pública y datos',
    'privados del usuario. Compártelo solo con quien debas.'
  );

  return lines.join('\n');
}

/**
 * Prepara el dosier: descarga la ficha oficial si existe, escribe el
 * resumen de datos propios y las fotos, y abre el diálogo de compartir
 * del sistema con todos los archivos.
 *
 * @returns {Promise<{success:boolean, files:string[], officialPdf:boolean, message?:string}>}
 */
export async function shareParcelDossier(parcel, { region, measurements = [] } = {}) {
  try {
    const dir = getDossierDir();
    const files = [];
    const stamp = Date.now();
    const baseName = safeName(parcel.customName || parcel.ref20 || parcel.refCat, 'finca');

    // 1) Ficha oficial (re-descargada, nunca desde caché)
    const official = await fetchOfficialFichaForParcel(parcel, region);
    if (official?.base64) {
      const pdfFile = new File(dir, `${baseName}_ficha_oficial_${stamp}.pdf`);
      pdfFile.create({ intermediates: true, overwrite: true });
      pdfFile.write(official.base64, { encoding: 'base64' });
      files.push(pdfFile.uri);
    }

    // 2) Resumen de datos propios
    const photos = parcel.photos || [];
    const summary = buildDossierSummary(parcel, { photosCount: photos.length, measurements });
    const txtFile = new File(dir, `${baseName}_datos_propios_${stamp}.txt`);
    txtFile.create({ intermediates: true, overwrite: true });
    txtFile.write(summary);
    files.push(txtFile.uri);

    // 3) Fotos (solo las que se pueden leer; las >4 MB se omiten aquí)
    for (let i = 0; i < photos.length; i += 1) {
      const ph = photos[i];
      if (!ph?.uri) continue;
      const encoded = await photoToBase64Async(ph.uri);
      if (encoded.skipped || !encoded.base64Data) continue;
      const ext = String(ph.name || '').match(/\.(jpe?g|png|webp)$/i)?.[0] || '.jpg';
      const photoFile = new File(dir, `${baseName}_foto_${i + 1}_${stamp}${ext}`);
      photoFile.create({ intermediates: true, overwrite: true });
      photoFile.write(encoded.base64Data, { encoding: 'base64' });
      files.push(photoFile.uri);
    }

    if (!(await Sharing.isAvailableAsync())) {
      return { success: false, files, officialPdf: !!official, message: 'Compartir no disponible' };
    }

    // Compartir: el sistema acepta un archivo cada vez; se encadenan
    // para que el usuario elija destino de cada pieza.
    for (const uri of files) {
      // eslint-disable-next-line no-await-in-loop
      await Sharing.shareAsync(uri, {
        mimeType: uri.endsWith('.pdf')
          ? 'application/pdf'
          : uri.endsWith('.txt')
            ? 'text/plain'
            : 'image/jpeg',
        dialogTitle: 'Dosier de finca GeoCatastro',
      });
    }

    return { success: true, files, officialPdf: !!official };
  } catch (e) {
    return { success: false, files: [], officialPdf: false, message: e?.message || 'Error' };
  }
}
