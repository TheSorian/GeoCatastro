import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';
import { getFavorites, saveFavoritesList } from './favoritesStorage';
import { getSavedMeasurements, saveMeasurementsList } from './measurementsStorage';
import { photoToBase64Async, restoreBase64PhotoAsync } from './photoStorage';
import { notify } from '../../design/notify';

/**
 * Exporta una copia de seguridad UNIFICADA de toda la app (Favoritos + Mediciones)
 * en un único archivo JSON compartible, compatible con Expo SDK 57.
 */
export const exportUnifiedBackup = async ({ includePhotos = true } = {}) => {
  try {
    const favorites = await getFavorites();
    const measurements = await getSavedMeasurements();

    let skippedPhotosCount = 0;
    const serializedFavorites = [];

    for (const fav of favorites || []) {
      const photosOut = [];
      for (const ph of fav.photos || []) {
        if (includePhotos && ph?.uri) {
          const encoded = await photoToBase64Async(ph.uri);
          if (!encoded.skipped && encoded.base64Data) {
            photosOut.push({
              uri: ph.uri,
              name: ph.name || 'foto.jpg',
              size: encoded.size || ph.size,
              timestamp: ph.timestamp,
              base64Data: encoded.base64Data,
            });
          } else {
            skippedPhotosCount++;
            photosOut.push({
              uri: ph.uri,
              name: ph.name || 'foto.jpg',
              size: ph.size,
              timestamp: ph.timestamp,
            });
          }
        } else {
          photosOut.push(ph);
        }
      }
      serializedFavorites.push({ ...fav, photos: photosOut });
    }

    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];

    const backupPayload = {
      app: 'GeoCatastro',
      backupVersion: '2.0',
      exportedAt: now.toISOString(),
      summary: {
        totalFavorites: serializedFavorites.length,
        totalMeasurements: measurements.length,
        skippedPhotosCount,
      },
      data: {
        favorites: serializedFavorites,
        measurements: measurements || [],
      },
    };

    const jsonContent = JSON.stringify(backupPayload, null, 2);
    const fileName = `GeoCatastro_CopiaSeguridad_${dateStr}.json`;
    const backupFile = new File(Paths.cache, fileName);
    backupFile.create({ intermediates: true, overwrite: true });
    backupFile.write(jsonContent);

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(backupFile.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Exportar Copia de Seguridad de GeoCatastro',
        UTI: 'public.json',
      });
      return {
        success: true,
        countFavorites: serializedFavorites.length,
        countMeasurements: measurements.length,
        skippedPhotosCount,
      };
    } else {
      notify(`Copia guardada en el dispositivo: ${fileName}`, 'success', { title: 'Exportado' });
      return {
        success: true,
        countFavorites: serializedFavorites.length,
        countMeasurements: measurements.length,
        skippedPhotosCount,
      };
    }
  } catch (error) {
    notify(
      'No se pudo generar la copia de seguridad: ' + (error.message || error.toString()),
      'error',
      {
        title: 'Error',
      }
    );
    return { success: false, error };
  }
};

/**
 * Importa y restaura una copia de seguridad UNIFICADA desde un archivo JSON (v1.0 y v2.0).
 * Fusiona los datos con los existentes sin duplicar referencias ni IDs.
 */
export const restoreUnifiedBackup = async () => {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/json', '*/*'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { canceled: true };
    }

    const picked = result.assets[0];
    const pickedFile = new File(picked.uri);
    const jsonStr = await pickedFile.text();

    let backupData;
    try {
      backupData = JSON.parse(jsonStr);
    } catch (e) {
      notify('El archivo seleccionado no contiene un formato JSON válido.', 'error', {
        title: 'Archivo no válido',
      });
      return { success: false };
    }

    const favsToRestore =
      backupData?.data?.favorites ||
      (Array.isArray(backupData?.favorites) ? backupData.favorites : []);
    const measToRestore =
      backupData?.data?.measurements ||
      (Array.isArray(backupData?.measurements) ? backupData.measurements : []);

    if (favsToRestore.length === 0 && measToRestore.length === 0) {
      notify('No se encontraron fincas favoritas ni mediciones en el archivo.', 'warning', {
        title: 'Copia vacía o incompatible',
      });
      return { success: false };
    }

    // 1. Restaurar / Fusionar Favoritos usando clave correcta (id / ref20 / refCat)
    const currentFavs = await getFavorites();
    const favMap = new Map();
    currentFavs.forEach((f) => {
      const key = f.id || f.ref20 || f.refCat;
      if (key) favMap.set(key, f);
    });

    let restoredPhotosCount = 0;
    for (const f of favsToRestore) {
      const key = f.id || f.ref20 || f.refCat;
      if (!key) continue;

      const restoredPhotos = [];
      for (const ph of f.photos || []) {
        if (ph?.base64Data) {
          try {
            const restoredUri = await restoreBase64PhotoAsync(
              ph.base64Data,
              ph.name || 'foto_restaurada.jpg'
            );
            if (restoredUri) {
              restoredPhotosCount++;
              restoredPhotos.push({
                uri: restoredUri,
                name: ph.name || 'foto_restaurada.jpg',
                size: ph.size,
                timestamp: ph.timestamp || Date.now(),
              });
            }
          } catch (ePhoto) {}
        } else if (ph?.uri) {
          restoredPhotos.push(ph);
        }
      }

      const prev = favMap.get(key) || {};
      favMap.set(key, {
        ...prev,
        ...f,
        id: key,
        photos: restoredPhotos.length > 0 ? restoredPhotos : prev.photos || [],
      });
    }
    await saveFavoritesList(Array.from(favMap.values()));

    // 2. Restaurar / Fusionar Mediciones
    const currentMeas = await getSavedMeasurements();
    const measMap = new Map();
    currentMeas.forEach((m) => {
      if (m.id) measMap.set(m.id, m);
    });

    measToRestore.forEach((m) => {
      const key = m.id || `meas_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      measMap.set(key, { ...m, id: key });
    });
    await saveMeasurementsList(Array.from(measMap.values()));

    return {
      success: true,
      restoredFavorites: favsToRestore.length,
      restoredMeasurements: measToRestore.length,
      restoredPhotosCount,
      totalFavoritesNow: favMap.size,
      totalMeasurementsNow: measMap.size,
    };
  } catch (error) {
    notify(
      'Fallo al restaurar la copia de seguridad: ' + (error.message || error.toString()),
      'error',
      {
        title: 'Error',
      }
    );
    return { success: false, error };
  }
};
