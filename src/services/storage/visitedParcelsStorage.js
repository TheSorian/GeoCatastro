import AsyncStorage from '@react-native-async-storage/async-storage';

const VISITED_STORAGE_KEY = '@catastro_visited_parcels_v1';
const MAX_ENTRIES = 25;

/**
 * Historial de parcelas abiertas.
 *
 * Distinto del historial de *búsquedas* (`@catastro_recent_searches`, que
 * guarda texto). Aquí se guardan parcelas realmente consultadas, con sus
 * datos, para poder volver a ellas desde «Recientes».
 *
 * Todo local: no sale del dispositivo.
 */

export const getVisitedParcels = async () => {
  try {
    const raw = await AsyncStorage.getItem(VISITED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
};

const keyOf = (parcel) =>
  String(parcel?.ref20 || parcel?.refCat || parcel?.id || '').trim();

/**
 * Registra una parcela visitada. Si ya existe, la sube al principio y
 * actualiza los datos. Ignora entradas sin referencia.
 */
export const addVisitedParcel = async (parcel) => {
  const ref = keyOf(parcel);
  if (!ref) return [];

  try {
    const current = await getVisitedParcels();
    const entry = {
      id: ref,
      refCat: parcel.refCat || ref,
      ref20: parcel.ref20 || ref,
      address: parcel.address || 'Ubicación catastral',
      superficie: parcel.superficie || '',
      uso: parcel.uso || '',
      isRustic: !!parcel.isRustic,
      region: parcel.region || 'ES',
      lat: parcel.lat,
      lon: parcel.lon,
      del: parcel.del || '',
      mun: parcel.mun || '',
      visitedAt: new Date().toISOString(),
    };

    const next = [entry, ...current.filter((item) => item.id !== ref)].slice(0, MAX_ENTRIES);
    await AsyncStorage.setItem(VISITED_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch (e) {
    return [];
  }
};

export const removeVisitedParcel = async (ref) => {
  try {
    const current = await getVisitedParcels();
    const next = current.filter((item) => item.id !== ref);
    await AsyncStorage.setItem(VISITED_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch (e) {
    return [];
  }
};

export const clearVisitedParcels = async () => {
  try {
    await AsyncStorage.removeItem(VISITED_STORAGE_KEY);
  } catch (e) {
    // silencioso
  }
};
