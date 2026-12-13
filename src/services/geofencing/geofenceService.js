import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getFavorites } from '../storage/favoritesStorage';

/**
 * Alertas por geocerca (fase 3.5).
 *
 * Alcance decidido en el plan: **solo Android**, todo local, sin backend.
 * En iOS no se registra nada (los permisos «always» añaden mucha fricción
 * y el plan los deja para después de ver uso real).
 *
 * Requiere un rebuild del APK: `ACCESS_BACKGROUND_LOCATION` y el
 * foreground service se declaran en app.json mediante el plugin de
 * expo-location. No funciona en Expo Go.
 */

export const GEOFENCE_TASK = 'GEOCAT_FAVORITE_GEOFENCE';
const SETTINGS_KEY = '@catastro_geofence_settings_v1';
const DEFAULT_RADIUS = 150;

/**
 * El handler se registra en el ámbito global del módulo (requisito de
 * expo-task-manager: la tarea debe definirse cuando el bundle arranca,
 * aunque la app esté cerrada).
 */
try {
  if (Platform.OS === 'android' && !TaskManager.isTaskDefined(GEOFENCE_TASK)) {
    TaskManager.defineTask(GEOFENCE_TASK, async ({ data, error }) => {
      if (error || !data) return;
      const { eventType, region } = data;

      const entering = eventType === Location.GeofencingEventType.Enter;
      const title = entering ? 'Has llegado a una finca' : 'Has salido de una finca';
      const body = region?.identifier
        ? `${entering ? 'Estás en' : 'Acabas de dejar'} ${region.identifier}`
        : 'Alerta de finca guardada';

      await Notifications.scheduleNotificationAsync({
        content: { title, body, data: { geofence: true } },
        trigger: null, // inmediata
      });
    });
  }
} catch (_error) {
  // Si el módulo nativo no está listo, la app debe arrancar igual.
}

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
  return { available: true, reason: '' };
}

/**
 * Pide permiso de notificaciones y de ubicación en segundo plano y
 * arranca la vigilancia de las fincas seleccionadas.
 *
 * @returns {Promise<{ok:boolean, reason?:string}>}
 */
export async function startGeofencing({ radius, refs } = {}) {
  const availability = getGeofenceAvailability();
  if (!availability.available) return { ok: false, reason: availability.reason };

  try {
    const notif = await Notifications.requestPermissionsAsync();
    if (notif.status !== 'granted') {
      return { ok: false, reason: 'Sin permiso de notificaciones no se pueden mostrar alertas.' };
    }

    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      return { ok: false, reason: 'GeoCatastro necesita tu ubicación para vigilar una finca.' };
    }

    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      return {
        ok: false,
        reason:
          'Para avisarte al llegar hace falta el permiso de ubicación «todo el tiempo». Puedes activarlo en los ajustes de Android.',
      };
    }

    const favorites = await getFavorites();
    const watched = favorites.filter(
      (fav) => (!refs?.length || refs.includes(fav.id)) && fav.lat && fav.lon
    );

    if (watched.length === 0) {
      return { ok: false, reason: 'Ninguna de las fincas seleccionadas tiene coordenadas.' };
    }

    await Location.startGeofencingAsync(
      GEOFENCE_TASK,
      watched.map((fav) => ({
        identifier: fav.customName || fav.address || fav.ref20 || 'Finca',
        latitude: Number(fav.lat),
        longitude: Number(fav.lon),
        radius: Number(radius) || DEFAULT_RADIUS,
        notifyOnEnter: true,
        notifyOnExit: true,
      }))
    );

    return { ok: true, watched: watched.length };
  } catch (e) {
    return { ok: false, reason: e?.message || 'No se pudieron activar las alertas.' };
  }
}

/** Detiene la vigilancia (si estaba activa). */
export async function stopGeofencing() {
  try {
    const started = await TaskManager.isTaskRegisteredAsync(GEOFENCE_TASK);
    if (started) await Location.stopGeofencingAsync(GEOFENCE_TASK);
    return true;
  } catch (e) {
    return false;
  }
}

/** Indica si la tarea está registrada ahora mismo. */
export async function isGeofencingActive() {
  try {
    return await TaskManager.isTaskRegisteredAsync(GEOFENCE_TASK);
  } catch (e) {
    return false;
  }
}
