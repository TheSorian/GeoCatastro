import AsyncStorage from '@react-native-async-storage/async-storage';
import { deletePhotoFileAsync } from './photoStorage';

const FAVORITES_STORAGE_KEY = '@catastro_favorites_v1';

/**
 * Obtiene todas las parcelas favoritas guardadas.
 */
export const getFavorites = async () => {
  try {
    const raw = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Error cargando favoritos:', e);
    return [];
  }
};

/**
 * Guarda directamente una lista completa de favoritos (útil para restaurar backups).
 */
export const saveFavoritesList = async (list) => {
  try {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(list || []));
    return list;
  } catch (e) {
    console.error('Error guardando lista de favoritos:', e);
    throw e;
  }
};

/**
 * Busca un favorito por cualquiera de sus identificadores/referencias.
 */
export const getFavoriteByRef = async (refCat) => {
  if (!refCat) return null;
  try {
    const current = await getFavorites();
    const clean = String(refCat).trim();
    return (
      current.find(
        (item) => item.id === clean || item.refCat === clean || item.ref20 === clean
      ) || null
    );
  } catch (e) {
    return null;
  }
};

/**
 * Guarda o actualiza una parcela en favoritos con fotos opcionales.
 */
export const saveFavorite = async (parcel, customName = '', notes = '', photos = []) => {
  try {
    const current = await getFavorites();
    const cleanRef = String(parcel.ref20 || parcel.refCat || parcel.id || '').trim();
    const id = parcel.id || cleanRef || `fav_${Date.now()}`;

    const existingIndex = current.findIndex(
      (item) =>
        item.id === id ||
        (parcel.refCat && item.refCat === parcel.refCat) ||
        (cleanRef && item.ref20 === cleanRef)
    );

    const safePhotos = Array.isArray(photos) ? photos : [];

    // Limpiar fotos antiguas que el usuario haya quitado al editar
    if (existingIndex >= 0) {
      const oldPhotos = current[existingIndex].photos || [];
      const keptUris = new Set(safePhotos.map((p) => p?.uri).filter(Boolean));
      for (const oldPh of oldPhotos) {
        if (oldPh?.uri && !keptUris.has(oldPh.uri)) {
          await deletePhotoFileAsync(oldPh.uri);
        }
      }
    }

    const favoriteItem = {
      id: existingIndex >= 0 ? current[existingIndex].id : id,
      refCat: parcel.refCat || cleanRef,
      ref20: parcel.ref20 || cleanRef,
      address: parcel.address || 'Ubicación Catastral',
      customName: (customName || '').trim() || parcel.address || 'Parcela Guardada',
      notes: (notes || '').trim(),
      photos: safePhotos,
      lat: parcel.lat,
      lon: parcel.lon,
      region: parcel.region || 'ES',
      count: parcel.count || 1,
      del: parcel.del || '',
      mun: parcel.mun || '',
      polCode: parcel.polCode || '',
      parCode: parcel.parCode || '',
      subareaCode: parcel.subareaCode || '',
      superficie: parcel.superficie || '',
      uso: parcel.uso || '',
      savedAt: new Date().toISOString(),
    };

    let updated;
    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = { ...updated[existingIndex], ...favoriteItem };
    } else {
      updated = [favoriteItem, ...current];
    }

    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updated));
    return favoriteItem;
  } catch (e) {
    console.error('Error guardando favorito:', e);
    throw e;
  }
};

/**
 * Elimina una parcela de favoritos y borra sus fotos locales asociadas.
 */
export const removeFavorite = async (id) => {
  try {
    const current = await getFavorites();
    const toDelete = current.filter((item) => item.id === id || item.refCat === id);
    for (const item of toDelete) {
      if (Array.isArray(item.photos)) {
        for (const ph of item.photos) {
          if (ph?.uri) {
            await deletePhotoFileAsync(ph.uri);
          }
        }
      }
    }

    const updated = current.filter((item) => item.id !== id && item.refCat !== id);
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error('Error eliminando favorito:', e);
    throw e;
  }
};

/**
 * Comprueba si una referencia está guardada en favoritos.
 */
export const isFavorite = async (refCat) => {
  const found = await getFavoriteByRef(refCat);
  return !!found;
};
