/**
 * Asociación entre mediciones propias y parcelas catastrales.
 *
 * Las mediciones se guardan en `measurementsStorage` y las parcelas pueden
 * llegar de tres sitios distintos: la ficha abierta (`parcelDetails`), un
 * favorito (`currentFavoriteData`) o una medición antigua. Para que la
 * asociación no dependa de cuál de ellos se usó, se normalizan las
 * referencias (sin espacios ni signos, en mayúsculas) y se guardan todas
 * las disponibles en la medición:
 *
 * - `parcelRef`: referencia principal (ref20 o, si no existe, refCat).
 * - `parcelRefCat`: referencia catastral de 14/16/20 caracteres.
 * - `parcelRef20`: referencia de 20 caracteres del inmueble.
 * - `parcelName`: nombre legible (alias del favorito o dirección).
 */

/**
 * Normaliza una referencia catastral para compararla: sin espacios ni
 * separadores y en mayúsculas. `48020 01 001 E01` → `4802001001E01`.
 */
export function normalizeParcelRef(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  return raw
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 32);
}

/**
 * ¿Parece una referencia catastral real y no un id interno (`fav_…`) ni un
 * texto como «Sin edificio en el punto exacto»? Las referencias son
 * alfanuméricas de 14/16/18/20 posiciones y llevan bastantes dígitos.
 */
function looksLikeRef(value) {
  const clean = normalizeParcelRef(value);
  if (clean.length < 14) return false;
  const digits = (clean.match(/\d/g) || []).length;
  return digits >= 8;
}

/**
 * Referencias normalizadas de una parcela o favorito, sin duplicados.
 * Solo se incluye `id` cuando tiene pinta de referencia catastral.
 */
export function getParcelRefs(parcel) {
  if (!parcel || typeof parcel !== 'object') return [];
  const candidates = [parcel.ref20, parcel.refCat];
  if (looksLikeRef(parcel.id)) candidates.push(parcel.id);
  const refs = candidates.map(normalizeParcelRef).filter(Boolean);
  return [...new Set(refs)];
}

/** Referencias guardadas en una medición, sin duplicados. */
export function getMeasurementRefs(measurement) {
  if (!measurement || typeof measurement !== 'object') return [];
  const refs = [measurement.parcelRef, measurement.parcelRefCat, measurement.parcelRef20]
    .map(normalizeParcelRef)
    .filter(Boolean);
  return [...new Set(refs)];
}

/**
 * Datos de asociación listos para guardar en una medición a partir de la
 * parcela o favorito activo. Devuelve `{}` si la parcela no tiene referencia.
 *
 * @param {Object} parcel  `parcelDetails` o `currentFavoriteData`
 * @param {Object} [extra] datos de la ficha abierta (p. ej. `parcelDetails`
 *                         cuando la parcela es un favorito sin refCat)
 */
export function buildParcelLink(parcel, extra = null) {
  if (!parcel || typeof parcel !== 'object') return {};
  if (parcel.noExactBuilding) return {};
  const rawRef20 = parcel.ref20 || extra?.ref20;
  const rawRefCat = parcel.refCat || extra?.refCat;
  const rawId = parcel.id;
  const ref20 = looksLikeRef(rawRef20) ? normalizeParcelRef(rawRef20) : '';
  const refCat = looksLikeRef(rawRefCat) ? normalizeParcelRef(rawRefCat) : '';
  const ref = ref20 || refCat || (looksLikeRef(rawId) ? normalizeParcelRef(rawId) : '');
  if (!ref) return {};

  const name = String(
    parcel.customName || extra?.customName || parcel.address || extra?.address || ''
  ).trim();

  return {
    parcelRef: ref,
    parcelRefCat: refCat,
    parcelRef20: ref20,
    parcelName: name,
  };
}

/**
 * Datos de asociación guardados en una medición, listos para reutilizarlos
 * (por ejemplo al cargar una medición antigua y volver a guardarla).
 */
export function getMeasurementParcelLink(measurement) {
  if (!measurement || typeof measurement !== 'object') return {};
  const ref20 = normalizeParcelRef(measurement.parcelRef20);
  const refCat = normalizeParcelRef(measurement.parcelRefCat);
  const ref = normalizeParcelRef(measurement.parcelRef) || ref20 || refCat;
  if (!ref) return {};
  return {
    parcelRef: ref,
    parcelRefCat: refCat,
    parcelRef20: ref20,
    parcelName: String(measurement.parcelName || '').trim(),
  };
}

/**
 * ¿Son la misma parcela? Dos referencias coinciden si son iguales o si una
 * es prefijo de la otra teniendo al menos 14 caracteres: la referencia
 * catastral de 14 posiciones identifica la parcela y las de 20 son la
 * misma parcela más el inmueble.
 */
function refsMatch(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 14 || b.length < 14) return false;
  return a.startsWith(b) || b.startsWith(a);
}

/**
 * Filtra las mediciones guardadas que pertenecen a una parcela concreta.
 */
export function filterMeasurementsByParcel(measurements, parcel) {
  const refs = getParcelRefs(parcel);
  if (refs.length === 0 || !Array.isArray(measurements)) return [];
  return measurements.filter((m) => {
    const measRefs = getMeasurementRefs(m);
    return measRefs.some((mr) => refs.some((pr) => refsMatch(mr, pr)));
  });
}
