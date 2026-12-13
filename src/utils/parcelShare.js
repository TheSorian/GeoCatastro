import { Share, Alert } from 'react-native';
import { formatUtm } from './coordinates';
import { notify } from '../design/notify';

function getOfficialPortalLink(parcelDetails, region) {
  const ref = encodeURIComponent(String(parcelDetails?.refCat || '').trim());
  if (region === 'NA') {
    const c = encodeURIComponent(parcelDetails?.del || '');
    const po = encodeURIComponent(parcelDetails?.mun || '');
    const pa = encodeURIComponent(parcelDetails?.parCode || '');
    if (c && po && pa) {
      return `https://catastro.navarra.es/ref_catastral/unidades.aspx?C=${c}&PO=${po}&PA=${pa}&lang=es`;
    }
    return 'https://catastro.navarra.es/';
  }
  if (region === 'VI') {
    const c = encodeURIComponent(parcelDetails?.mun || '');
    const po = encodeURIComponent(parcelDetails?.polCode || '');
    const pa = encodeURIComponent(parcelDetails?.parCode || '');
    if (c && po && pa) {
      return `https://catastroalava.tracasa.es/ref_catastral/edificios.aspx?C=${c}&PO=${po}&PA=${pa}&lang=es`;
    }
    return 'https://catastroalava.tracasa.es/';
  }
  if (region === 'BI') {
    return 'https://appsec.ebizkaia.eus/O4GC000C/vistas/fichaCatastral.xhtml?language=es';
  }
  if (region === 'SS') {
    const ayto = encodeURIComponent(parcelDetails?.mun || '69');
    return `https://ssl6.gipuzkoa.eus/Catastro/tooltip/urbana.aspx?id=${ref}&idioma=esp&aytoId=${ayto}&herr=1`;
  }
  return `https://www1.sedecatastro.gob.es/Cartografia/mapa.aspx?refcat=${ref}`;
}

/**
 * Comparte un resumen completo de la parcela (dirección, RC, superficie, coordenadas y enlaces).
 */
export async function shareParcelSummary(parcelDetails, region = 'ES') {
  if (!parcelDetails) return;

  const lines = ['Ficha GeoCatastro'];
  if (parcelDetails.address) {
    lines.push(`Dirección: ${parcelDetails.address}`);
  }
  if (parcelDetails.refCat && !parcelDetails.noExactBuilding) {
    lines.push(`Ref. Catastral: ${parcelDetails.refCat}`);
  }
  if (parcelDetails.ref20 && parcelDetails.ref20 !== parcelDetails.refCat) {
    lines.push(`Ref. Inmueble: ${parcelDetails.ref20}`);
  }
  if (parcelDetails.superficie) {
    lines.push(`Superficie: ${parcelDetails.superficie}`);
  }
  if (parcelDetails.uso) {
    lines.push(`Uso: ${parcelDetails.uso}`);
  }

  if (parcelDetails.lat && parcelDetails.lon) {
    const lat = Number(parcelDetails.lat).toFixed(6);
    const lon = Number(parcelDetails.lon).toFixed(6);
    lines.push(`WGS84: ${lat}, ${lon}`);
    const utmStr = formatUtm(parcelDetails.lat, parcelDetails.lon);
    if (utmStr) lines.push(utmStr);
    lines.push(`Google Maps: https://maps.google.com/?q=${lat},${lon}`);
  }

  if (!parcelDetails.noExactBuilding && parcelDetails.refCat) {
    lines.push(`Catastro: ${getOfficialPortalLink(parcelDetails, region)}`);
  }

  try {
    await Share.share({
      title: parcelDetails.address || 'Parcela Catastral',
      message: lines.join('\n'),
    });
  } catch (err) {
    notify('No se pudo compartir la ficha de la parcela.', 'error', { title: 'Error' });
  }
}
