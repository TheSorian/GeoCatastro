import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SECURE_DNI_KEY = 'catastro_user_dni';
const LEGACY_DNI_KEY = '@catastro_user_dni';

/**
 * Obtiene el DNI/NIF guardado de forma cifrada en SecureStore.
 * Si existe una copia antigua en AsyncStorage, la migra automáticamente y la borra.
 */
export async function getStoredDni() {
  try {
    const secureVal = await SecureStore.getItemAsync(SECURE_DNI_KEY);
    if (secureVal) {
      return secureVal;
    }

    const legacyVal = await AsyncStorage.getItem(LEGACY_DNI_KEY);
    if (legacyVal) {
      const clean = String(legacyVal).trim().toUpperCase();
      if (clean) {
        await SecureStore.setItemAsync(SECURE_DNI_KEY, clean);
      }
      await AsyncStorage.removeItem(LEGACY_DNI_KEY);
      return clean;
    }
  } catch (e) {
    console.warn('Error leyendo DNI seguro:', e);
  }
  return '';
}

/**
 * Guarda el DNI/NIF en SecureStore.
 */
export async function saveStoredDni(dni) {
  const clean = String(dni || '')
    .trim()
    .toUpperCase();
  if (!clean) {
    await clearStoredDni();
    return '';
  }
  await SecureStore.setItemAsync(SECURE_DNI_KEY, clean);
  await AsyncStorage.removeItem(LEGACY_DNI_KEY).catch(() => {});
  return clean;
}

/**
 * Elimina el DNI/NIF guardado.
 */
export async function clearStoredDni() {
  try {
    await SecureStore.deleteItemAsync(SECURE_DNI_KEY);
  } catch (e) {}
  try {
    await AsyncStorage.removeItem(LEGACY_DNI_KEY);
  } catch (e) {}
}
