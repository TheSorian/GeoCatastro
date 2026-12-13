import { Platform } from 'react-native';

/**
 * Alertas por geocerca (fase 3.5).
 *
 * Desactivadas en esta compilación: expo-notifications arrastra Firebase y,
 * sin google-services.json, puede cerrar la app en el splash de Android.
 */

export const GEOFENCE_TASK = 'GEOCAT_FAVORITE_GEOFENCE';
const SETTINGS_KEY = '@catastro_geofence_settings_v1';
const DEFAULT_RADIUS = 150;

const DISABLED_REASON =
  'Las alertas de llegada están desactivadas en esta versión para que la app pueda arrancar.';

let AsyncStorageRef = null;
const getStorage = () => {
  if (!AsyncStorageRef) {
    // Import perezoso: el módulo se usa en runtime de app, no en tests.
    // eslint-disable-next-line global-require
    const mod = require('@react-native-async-storage/async-storage');
    AsyncStorageRef = mod?.default || mod;
  }
  return AsyncStorageRef;
};

/** Lee la configuración guardada (activado, radio, refs vigiladas). */
export async function getGeofenceSettings() {
  try {
    const raw = await getStorage().getItem(SETTINGS_KEY);
    if (!raw) return { enabled: false, radius: DEFAULT_RADIUS, refs: [] };
    const parsed = JSON.parse(raw);
    return {
      enabled: !!parsed.enabled,
      radius: Number(parsed.radius) || DEFAULT_RADIUS,
      refs: Array.isArray(parsed.refs) ? parsed.refs : [],
    };
  } catch (e) {
    return { enabled: false, radius: DEFAULT_RADIUS, refs: [] };
  }
}

export async function saveGeofenceSettings(settings) {
  const payload = {
    enabled: !!settings?.enabled,
    radius: Number(settings?.radius) || DEFAULT_RADIUS,
    refs: Array.isArray(settings?.refs) ? settings.refs : [],
  };
  try {
    await getStorage().setItem(SETTINGS_KEY, JSON.stringify(payload));
  } catch (e) {
    // silencioso: la configuración no es crítica
  }
  return payload;
}

/**
 * Comprueba si las geocercas pueden funcionar en este dispositivo.
 * Devuelve un motivo legible cuando no.
 */
export function getGeofenceAvailability() {
  if (Platform.OS !== 'android') {
    return { available: false, reason: 'Las alertas de finca solo están disponibles en Android.' };
  }
  return { available: false, reason: DISABLED_REASON };
}

/**
 * Pide permiso de notificaciones y de ubicación en segundo plano y
 * arranca la vigilancia de las fincas seleccionadas.
 *
 * @returns {Promise<{ok:boolean, reason?:string}>}
 */
export async function startGeofencing() {
  const availability = getGeofenceAvailability();
  return { ok: false, reason: availability.reason };
}

/** Detiene la vigilancia (si estaba activa). */
export async function stopGeofencing() {
  return false;
}

/** Indica si la tarea está registrada ahora mismo. */
export async function isGeofencingActive() {
  return false;
}
