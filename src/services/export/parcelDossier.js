import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { cadastreService } from '../cadastre/CadastreService';
import { photoToBase64Async } from '../storage/photoStorage';
import { buildDossierHtml, getPhotoMimeType } from './dossierHtml';

/**
 * Dosier de finca (fases 3.4.1 y 3.4.3 del plan).
 *
 * Decisión de diseño tomada tras el análisis 3.4.0:
 * - NO se genera un PDF que imite un documento del Catastro.
 * - Se reúne lo que ya hay: ficha oficial descargable (si la región la
 *   ofrece), notas, fotos y mediciones propias asociadas a la parcela.
 * - Los PDF oficiales se re-descargan en el momento y NUNCA se reutiliza
 *   `Paths.cache`, porque el sistema puede purgarla. Además se comparten
 *   tal cual: no se modifican ni se fusionan, para no invalidar su firma.
 * - El dosier propio es un **PDF de apoyo** (`expo-print`) con el aviso
 *   visible de que no es una certificación catastral. Las fotos van
 *   incrustadas en base64 porque en iOS el HTML impreso no puede leer
 *   assets locales.
 */

const DOSSIER_DIR = 'geocatastro_dosier';

/** Tamaño A4 en puntos (72 ppp), el que usan expo-print y la impresión. */
const A4_WIDTH_PT = 595;
const A4_HEIGHT_PT = 842;

/** Límites del PDF para que no se dispare el tamaño del HTML impreso. */
const MAX_PHOTOS_IN_PDF = 6;
const MAX_PHOTO_PAYLOAD_CHARS = 9_000_000;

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

/**
 * Lee las fotos de la parcela y las convierte en data URIs incrustables.
 * Las que pesan demasiado (>4 MB), no existen o superan el cupo del PDF se
 * cuentan en `omitted`.
 */
async function collectInlinePhotos(photos = []) {
  const inlinePhotos = [];
  let omitted = 0;
  let budget = MAX_PHOTO_PAYLOAD_CHARS;

  for (let i = 0; i < photos.length; i += 1) {
    const ph = photos[i];
    if (!ph?.uri || inlinePhotos.length >= MAX_PHOTOS_IN_PDF) {
      omitted += 1;
      continue;
    }
    const encoded = await photoToBase64Async(ph.uri);
    if (encoded.skipped || !encoded.base64Data || encoded.base64Data.length > budget) {
      omitted += 1;
      continue;
    }
    budget -= encoded.base64Data.length;
    inlinePhotos.push({
      src: `data:${getPhotoMimeType(ph.name || ph.uri)};base64,${encoded.base64Data}`,
      caption: ph.name || `Foto ${inlinePhotos.length + 1}`,
    });
  }

  return { inlinePhotos, omitted };
}

/**
 * Genera el PDF propio del dosier a partir del HTML y lo deja en la
 * carpeta del dosier con un nombre legible. Si copiar falla, devuelve
 * el archivo temporal que crea `expo-print`.
 */
function saveDossierPdf(dir, fileName, html) {
  // Sin `margins`: los márgenes los pone el propio HTML (padding del body y
  // `@page { margin: 0 }`), que se comporta igual en iOS y Android. La opción
  // `margins` solo existe en iOS y sumaría un segundo margen.
  return Print.printToFileAsync({
    html,
    width: A4_WIDTH_PT,
    height: A4_HEIGHT_PT,
  }).then(async (printed) => {
    const printedUri = printed?.uri;
    if (!printedUri) return null;
    try {
      const destFile = new File(dir, fileName);
      const srcFile = new File(printedUri);
      await srcFile.copy(destFile, { overwrite: true });
      return destFile.uri;
    } catch (e) {
      return printedUri;
    }
  });
}

/**
 * Prepara el dosier: descarga la ficha oficial si existe, genera el PDF
 * de datos propios (con notas, fotos y mediciones de la parcela) y abre
 * el diálogo de compartir del sistema con los archivos.
 *
 * @param {Object} parcel  ficha de la parcela o favorito
 * @param {Object} [options]
 * @param {string} [options.region]
 * @param {Array}  [options.measurements] mediciones asociadas a la parcela
 * @returns {Promise<{success:boolean, files:string[], officialPdf:boolean, measurementsCount?:number, message?:string}>}
 */
export async function shareParcelDossier(parcel, { region, measurements = [] } = {}) {
  try {
    const dir = getDossierDir();
    const files = [];
    const stamp = Date.now();
    const baseName = safeName(parcel.customName || parcel.ref20 || parcel.refCat, 'finca');
    const linkedMeasurements = Array.isArray(measurements) ? measurements : [];

    // 1) Ficha oficial (re-descargada, nunca desde caché)
    const official = await fetchOfficialFichaForParcel(parcel, region);
    if (official?.base64) {
      const pdfFile = new File(dir, `${baseName}_ficha_oficial_${stamp}.pdf`);
      pdfFile.create({ intermediates: true, overwrite: true });
      pdfFile.write(official.base64, { encoding: 'base64' });
      files.push(pdfFile.uri);
    }

    // 2) Fotos en base64 para incrustarlas en el PDF
    const photos = Array.isArray(parcel.photos) ? parcel.photos : [];
    const { inlinePhotos, omitted } = await collectInlinePhotos(photos);

    // 3) PDF propio (documento de apoyo, no oficial)
    const html = buildDossierHtml(parcel, {
      region,
      measurements: linkedMeasurements,
      photos: inlinePhotos,
      omittedPhotos: omitted,
      officialFichaTitle: official?.title || '',
      generatedAt: new Date(),
    });
    const dossierUri = await saveDossierPdf(dir, `${baseName}_dosier_${stamp}.pdf`, html);
    if (dossierUri) files.push(dossierUri);

    if (files.length === 0) {
      return {
        success: false,
        files: [],
        officialPdf: false,
        message: 'No se pudo generar el PDF del dosier.',
      };
    }

    if (!(await Sharing.isAvailableAsync())) {
      return {
        success: false,
        files,
        officialPdf: !!official,
        message: 'Compartir no disponible',
      };
    }

    // Compartir: el sistema acepta un archivo cada vez; se encadenan
    // para que el usuario elija destino de cada pieza.
    for (const uri of files) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Dosier de finca GeoCatastro',
      });
    }

    return {
      success: true,
      files,
      officialPdf: !!official,
      measurementsCount: linkedMeasurements.length,
    };
  } catch (e) {
    return { success: false, files: [], officialPdf: false, message: e?.message || 'Error' };
  }
}
