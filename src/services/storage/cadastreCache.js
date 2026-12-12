import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = '@catastro_list_cache_v1:';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días
const memoryCache = new Map();

/**
 * Lee una lista cacheada (memoria + AsyncStorage) si no ha caducado.
 */
export async function getCachedList(key) {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && Array.isArray(mem.items) && now - mem.savedAt < CACHE_TTL_MS) {
    return mem.items;
  }

  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.items) &&
      parsed.items.length > 0 &&
      now - (parsed.savedAt || 0) < CACHE_TTL_MS
    ) {
      memoryCache.set(key, parsed);
      return parsed.items;
    }
  } catch (e) {}

  return null;
}

/**
 * Guarda una lista en caché en memoria y AsyncStorage.
 */
export async function setCachedList(key, items) {
  if (!Array.isArray(items) || items.length === 0) return;
  const entry = { items, savedAt: Date.now() };
  memoryCache.set(key, entry);
  try {
    await AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch (e) {}
}
