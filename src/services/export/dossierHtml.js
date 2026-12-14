import { formatArea, formatDistance, formatDate } from '../../utils/formatters';
import { formatUtm, latLonToUtm, normalizePoint } from '../../utils/coordinates';

/**
 * Construye el HTML imprimible del dosier de finca (documento de apoyo).
 *
 * Decisión de diseño: este documento NO imita ni sustituye a la ficha
 * oficial del Catastro. Es un dossier de trabajo con datos del usuario y
 * copia textual de los datos catastrales que ya se muestran en la app.
 * La ficha oficial, cuando existe, se adjunta siempre como archivo PDF
 * aparte y sin modificar.
 *
 * El módulo es puro (sin React Native ni Expo) para poder testearlo en Node.
 */

const REGION_LABELS = {
  ES: 'Catastro estatal (Sede Electrónica del Catastro)',
  NA: 'Catastro de Navarra',
  VI: 'Catastro de Álava',
  BI: 'Catastro de Bizkaia',
  SS: 'Catastro de Gipuzkoa',
};

const MAX_VERTICES_TABLE = 40;

/** Paleta para impresión (fija, clara, legible en papel). */
const PRINT_COLORS = {
  text: '#1a1a1a',
  muted: '#5b6470',
  border: '#d5d9df',
  soft: '#f4f6f8',
  accent: '#0b4f8a',
  warningBg: '#fff8e1',
  warningBorder: '#e0b23c',
  warningText: '#6b4e00',
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Tipo MIME de una foto según su nombre o URI. */
export function getPhotoMimeType(nameOrUri) {
  const ext = String(nameOrUri || '')
    .toLowerCase()
    .match(/\.(jpe?g|png|webp|gif)$/)?.[1];
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    default:
      return 'image/jpeg';
  }
}

/** Extrae los m² de una superficie catastral tipo "14.250 m²" o "95 m²". */
export function parseCadastralArea(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const raw = String(value || '').trim();
  if (!raw) return null;
  // Los miles pueden venir con punto ("14.250") y los decimales con coma.
  const normalized = raw.replace(/\./g, '').replace(',', '.');
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) ? num : null;
}

function formatDateTime(value) {
  try {
    const date = value instanceof Date ? value : new Date(value || Date.now());
    if (Number.isNaN(date.getTime())) return '';
    return formatDate(date.toISOString());
  } catch {
    return '';
  }
}

function renderDatosTable(parcel, region) {
  const rows = [];
  const push = (label, value) => {
    if (value === undefined || value === null || value === '') return;
    rows.push(`<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(String(value))}</td></tr>`);
  };

  push('Nombre', parcel.customName);
  push('Dirección / descripción', parcel.address);
  push('Referencia catastral', parcel.refCat);
  if (parcel.ref20 && parcel.ref20 !== parcel.refCat) {
    push('Ref. inmueble (20)', parcel.ref20);
  }
  push('Municipio', parcel.munName);
  push('Superficie catastral', parcel.superficie);
  push('Uso', parcel.uso);
  push('Tipo', parcel.isRustic === true ? 'Rústica' : parcel.isRustic === false ? 'Urbana' : '');
  push('Antigüedad', parcel.antiguedad);
  push('Coeficiente', parcel.coeficiente);

  const lat = Number(parcel.lat);
  const lon = Number(parcel.lon);
  if (Number.isFinite(lat) && Number.isFinite(lon) && parcel.lat && parcel.lon) {
    push('Coordenadas WGS84', `${lat.toFixed(6)}, ${lon.toFixed(6)}`);
    const utm = formatUtm(lat, lon);
    if (utm) push('Coordenadas UTM', utm);
  }

  push('Fuente de los datos', REGION_LABELS[region] || 'Catastro');

  if (rows.length === 0) {
    return '<p class="muted">No hay datos de la finca disponibles.</p>';
  }
  return `<table class="kv">${rows.join('')}</table>`;
}

function renderVertices(points) {
  const norm = (Array.isArray(points) ? points : []).map(normalizePoint).filter(Boolean);
  if (norm.length === 0) return '';
  if (norm.length > MAX_VERTICES_TABLE) {
    return `<p class="muted">La medición tiene ${norm.length} vértices. La lista completa está disponible exportándola en KML, GeoJSON, GPX o GML.</p>`;
  }
  const rows = norm
    .map((p, i) => {
      const utm = latLonToUtm(p.lat, p.lng);
      const utmText = utm ? `${utm.x} , ${utm.y} (huso ${utm.zone})` : '—';
      return `<tr><td>${i + 1}</td><td>${p.lat.toFixed(6)}</td><td>${p.lng.toFixed(6)}</td><td>${utmText}</td></tr>`;
    })
    .join('');
  return `<table class="vertices">
    <thead><tr><th>#</th><th>Latitud</th><th>Longitud</th><th>UTM ETRS89 (X, Y)</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderMeasurement(measurement, parcel) {
  const stats = measurement.stats || {};
  const isArea = measurement.mode === 'area';
  const points = Array.isArray(measurement.points) ? measurement.points : [];
  const vertices = points.length || stats.pointsCount || 0;
  const statsItems = [];

  if (isArea) {
    statsItems.push(
      `<span class="stat"><b>Superficie medida</b> ${escapeHtml(formatArea(stats.area || 0))}</span>`
    );
    statsItems.push(
      `<span class="stat"><b>Perímetro</b> ${escapeHtml(formatDistance(stats.perimeter || 0))}</span>`
    );
  } else {
    statsItems.push(
      `<span class="stat"><b>Longitud</b> ${escapeHtml(formatDistance(stats.distance || 0))}</span>`
    );
  }
  statsItems.push(`<span class="stat"><b>Vértices</b> ${vertices}</span>`);

  let compare = '';
  if (isArea) {
    const cadastralArea = parseCadastralArea(parcel.superficie);
    const measured = Number(stats.area) || 0;
    if (cadastralArea && measured > 0) {
      const diff = measured - cadastralArea;
      const pct = (diff / cadastralArea) * 100;
      const sign = diff >= 0 ? '+' : '−';
      compare = `<p class="compare">Frente a la superficie catastral (${escapeHtml(
        parcel.superficie
      )}): diferencia de ${sign}${escapeHtml(formatArea(Math.abs(diff)))} (${sign}${Math.abs(
        pct
      ).toFixed(1)} %).</p>`;
    }
  }

  const notes = measurement.notes ? `<p class="notes">${escapeHtml(measurement.notes)}</p>` : '';

  return `<div class="card measure">
    <div class="card-head">
      <span class="card-title">${escapeHtml(measurement.name || 'Medición')}</span>
      <span class="tag">${isArea ? 'Superficie' : 'Distancia'}</span>
    </div>
    <div class="muted">Guardada el ${escapeHtml(formatDateTime(measurement.createdAt))}</div>
    <div class="stats">${statsItems.join('')}</div>
    ${compare}
    ${notes}
    ${renderVertices(points)}
  </div>`;
}

function renderPhotos(photos, omittedPhotos) {
  const list = Array.isArray(photos) ? photos.filter((p) => p?.src) : [];
  const parts = [];
  if (list.length > 0) {
    const items = list
      .map(
        (photo) => `<div class="photo">
          <img src="${photo.src}" alt="${escapeHtml(photo.caption || 'Foto')}" />
          <div class="photo-cap">${escapeHtml(photo.caption || '')}</div>
        </div>`
      )
      .join('');
    parts.push(`<div class="photo-grid">${items}</div>`);
  } else {
    parts.push('<p class="muted">Sin fotos adjuntas.</p>');
  }
  if (omittedPhotos > 0) {
    parts.push(
      `<p class="muted">${omittedPhotos} foto(s) no incluidas en este PDF (más de 4 MB o no disponibles en el dispositivo).</p>`
    );
  }
  return parts.join('');
}

/**
 * Genera el documento HTML completo (A4) del dosier de finca.
 *
 * @param {Object} parcel  ficha de la parcela (o favorito)
 * @param {Object} [options]
 * @param {string} [options.region]          código de región ('ES', 'NA', 'VI', 'BI', 'SS')
 * @param {Array}  [options.measurements]    mediciones propias asociadas a la parcela
 * @param {Array}  [options.photos]          `[{ src: 'data:image/jpeg;base64,…', caption }]`
 * @param {number} [options.omittedPhotos]   fotos no incrustadas (por tamaño o límite)
 * @param {string} [options.officialFichaTitle] título de la ficha oficial adjunta, si existe
 * @param {Date}   [options.generatedAt]
 * @returns {string} HTML
 */
export function buildDossierHtml(
  parcel,
  {
    region = 'ES',
    measurements = [],
    photos = [],
    omittedPhotos = 0,
    officialFichaTitle = '',
    generatedAt = new Date(),
  } = {}
) {
  const safeParcel = parcel || {};
  const title = safeParcel.customName || safeParcel.ref20 || safeParcel.refCat || 'Finca';
  const subtitle = safeParcel.customName ? safeParcel.address || '' : '';
  const refLine = safeParcel.ref20 || safeParcel.refCat || '';
  const list = Array.isArray(measurements) ? measurements : [];

  const measurementsHtml =
    list.length === 0
      ? '<p class="muted">No se han adjuntado mediciones a esta ficha.</p>'
      : list.map((m) => renderMeasurement(m, safeParcel)).join('');

  const fichaOficialHtml = officialFichaTitle
    ? `<p>Se adjunta como archivo PDF aparte la ficha oficial (${escapeHtml(
        officialFichaTitle
      )}), descargada en el momento de generar el dosier y sin modificar.</p>`
    : '<p class="muted">Esta región no ofrece descarga directa de la ficha oficial en PDF. Consúltala en el portal del catastro correspondiente.</p>';

  const notasHtml = safeParcel.notes
    ? `<div class="card"><p class="notes">${escapeHtml(safeParcel.notes)}</p></div>`
    : '<p class="muted">Sin notas privadas.</p>';

  const c = PRINT_COLORS;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Dosier de finca · ${escapeHtml(title)}</title>
<style>
  /* Los márgenes se hacen con padding del propio body: en iOS el HTML se
     imprime a página completa (sin la opción margins) y en Android el
     WebView vuelve a aplicar @page, así que se anula con margin: 0.
     Un pie flotante (position: fixed) no se repite de forma fiable al
     imprimir en iOS, así que el aviso va arriba, al pie del documento y en
     el encabezado «documento de apoyo». */
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: ${c.text};
    font-size: 10px;
    line-height: 1.45;
    padding: 34px 38px 40px 38px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .topbar {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 1.5px solid ${c.accent};
    padding-bottom: 4px;
    margin-bottom: 8px;
  }
  .brand { color: ${c.accent}; font-weight: 800; font-size: 12px; letter-spacing: 0.2px; }
  .doc-kind { color: ${c.muted}; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.5px; }
  h1 { font-size: 17px; line-height: 1.2; margin: 0 0 2px 0; }
  .subtitle { font-size: 10.5px; color: ${c.muted}; margin-bottom: 2px; }
  .meta { font-size: 8.5px; color: ${c.muted}; }
  .legal {
    margin: 9px 0 10px 0;
    padding: 7px 9px;
    border: 1px solid ${c.warningBorder};
    background: ${c.warningBg};
    color: ${c.warningText};
    border-radius: 4px;
    font-size: 8.8px;
    line-height: 1.4;
  }
  .section-title {
    font-size: 9.5px;
    font-weight: 800;
    color: ${c.accent};
    text-transform: uppercase;
    letter-spacing: 0.6px;
    border-bottom: 0.75px solid ${c.border};
    padding-bottom: 2px;
    margin: 14px 0 6px 0;
  }
  .card {
    border: 0.75px solid ${c.border};
    border-radius: 4px;
    padding: 7px 9px;
    margin-bottom: 7px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }
  .card-title { font-weight: 700; font-size: 11px; }
  .tag {
    font-size: 7.5px;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: ${c.accent};
    background: ${c.soft};
    border: 0.75px solid ${c.border};
    border-radius: 8px;
    padding: 1px 6px;
    white-space: nowrap;
  }
  .muted { color: ${c.muted}; font-size: 8.5px; }
  .notes { white-space: pre-wrap; margin: 4px 0 0 0; }
  table { width: 100%; border-collapse: collapse; }
  .kv { margin-top: 2px; }
  .kv th {
    text-align: left;
    vertical-align: top;
    font-weight: 600;
    color: ${c.muted};
    font-size: 8.8px;
    width: 34%;
    padding: 2.5px 6px 2.5px 0;
    border-bottom: 0.5px solid ${c.border};
  }
  .kv td {
    vertical-align: top;
    font-size: 9.5px;
    padding: 2.5px 0;
    border-bottom: 0.5px solid ${c.border};
    word-break: break-word;
  }
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    margin-top: 4px;
    font-size: 9.5px;
  }
  .stat b { color: ${c.muted}; font-weight: 600; font-size: 8.5px; margin-right: 3px; }
  .compare {
    margin: 5px 0 0 0;
    padding: 4px 6px;
    background: ${c.soft};
    border-radius: 3px;
    font-size: 8.8px;
  }
  .vertices { margin-top: 6px; font-size: 8px; }
  .vertices th {
    text-align: left;
    color: ${c.muted};
    font-weight: 600;
    border-bottom: 0.75px solid ${c.border};
    padding: 2px 4px 2px 0;
  }
  .vertices td {
    border-bottom: 0.5px solid ${c.border};
    padding: 1.5px 4px 1.5px 0;
    font-variant-numeric: tabular-nums;
  }
  .photo-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .photo {
    width: calc(50% - 4px);
    border: 0.75px solid ${c.border};
    border-radius: 4px;
    padding: 4px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  /* Ancho fijo por foto: con flex-wrap no se fían los calc() de porcentaje
     en los motores de impresión de Android. */
  .photo img {
    width: 225px;
    max-width: 100%;
    height: 140px;
    object-fit: cover;
    border-radius: 2px;
    display: block;
  }
  .photo-cap {
    font-size: 7.8px;
    color: ${c.muted};
    margin-top: 3px;
    word-break: break-word;
  }
  .doc-footer {
    margin-top: 14px;
    padding-top: 4px;
    text-align: center;
    font-size: 7.5px;
    color: ${c.muted};
    border-top: 0.5px solid ${c.border};
  }
</style>
</head>
<body>
  <div class="topbar">
    <span class="brand">GeoCatastro</span>
    <span class="doc-kind">Dosier de finca · documento de apoyo</span>
  </div>

  <h1>${escapeHtml(title)}</h1>
  ${subtitle && subtitle !== title ? `<div class="subtitle">${escapeHtml(subtitle)}</div>` : ''}
  ${refLine && refLine !== title ? `<div class="subtitle">Ref. catastral: ${escapeHtml(refLine)}</div>` : ''}
  <div class="meta">Generado el ${escapeHtml(formatDateTime(generatedAt))}</div>

  <div class="legal">
    <b>Documento no oficial.</b> Este dosier lo genera el usuario con sus propios datos.
    <b>NO es una certificación catastral y no tiene validez legal.</b> Los datos oficiales son los
    que figuran en la Sede Electrónica del Catastro o en el catastro foral correspondiente. La
    ficha oficial, si se adjunta, se comparte como archivo aparte y sin modificar.
  </div>

  <div class="section-title">Datos de la finca</div>
  ${renderDatosTable(safeParcel, region)}

  <div class="section-title">Notas privadas</div>
  ${notasHtml}

  <div class="section-title">Mediciones propias (${list.length})</div>
  ${measurementsHtml}

  <div class="section-title">Fotos (${Array.isArray(photos) ? photos.length : 0})</div>
  ${renderPhotos(photos, omittedPhotos)}

  <div class="section-title">Ficha oficial</div>
  <div class="card">${fichaOficialHtml}</div>

  <div class="section-title">Aviso</div>
  <p class="muted">Este documento reúne información de titularidad pública y datos privados del
  usuario. Compártelo solo con quien debas. Las mediciones son propias, tomadas con el GPS del
  dispositivo, y pueden diferir de la superficie catastral.</p>

  <div class="doc-footer">GeoCatastro · Dosier de finca (documento de apoyo) · NO es una certificación catastral</div>
</body>
</html>`;
}
