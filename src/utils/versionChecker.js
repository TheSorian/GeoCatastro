import { Linking } from 'react-native';
import { notify } from '../design/notify';

/**
 * Comprueba si hay una versión nueva publicada en GitHub.
 *
 * Devuelve un resultado en lugar de abrir diálogos: así la pantalla de
 * Ajustes puede decidir qué mostrar (toast o ConfirmDialog) y el aviso
 * automático del arranque puede limitarse a un toast informativo.
 *
 * @returns {Promise<{status:'update'|'latest'|'error', latestTag?:string, downloadUrl?:string, message?:string}>}
 */
export const checkAppUpdate = async (currentVersion) => {
  try {
    const response = await fetch(
      'https://api.github.com/repos/TheSorian/GeoCatastro/releases/latest'
    );
    if (!response.ok) {
      return { status: 'error', message: 'No se pudo consultar la última versión disponible.' };
    }

    const data = await response.json();
    const latestTag = data?.tag_name || '';
    const cleanLatest = latestTag.replace(/^v/, '').trim();

    if (cleanLatest && isVersionNewer(currentVersion, cleanLatest)) {
      return {
        status: 'update',
        latestTag,
        downloadUrl: data?.assets?.[0]?.browser_download_url || data?.html_url || '',
        htmlUrl: data?.html_url || '',
      };
    }

    return { status: 'latest', latestTag };
  } catch (e) {
    return { status: 'error', message: 'No se pudo comprobar si hay actualizaciones.' };
  }
};

/** Abre la descarga de la nueva versión (con GitHub como respaldo). */
export const openUpdateDownload = async (result) => {
  try {
    if (result?.downloadUrl) {
      await Linking.openURL(result.downloadUrl);
      return true;
    }
    if (result?.htmlUrl) {
      await Linking.openURL(result.htmlUrl);
      return true;
    }
  } catch (e) {
    try {
      if (result?.htmlUrl) {
        await Linking.openURL(result.htmlUrl);
        return true;
      }
    } catch (inner) {
      notify('No se pudo abrir la descarga.', 'error');
    }
  }
  return false;
};

/**
 * Comprobación automática al arrancar: un toast discreto, sin diálogo.
 * Si el usuario quiere actualizar, lo hace desde Ajustes.
 */
export const notifyIfUpdateAvailable = async (currentVersion) => {
  const result = await checkAppUpdate(currentVersion);
  if (result.status === 'update') {
    notify(`Hay una versión nueva (${result.latestTag}).`, 'info', {
      title: 'GeoCatastro actualizable',
    });
  }
  return result;
};

/** Comprobación manual: toast con el resultado. La actualización pide confirmación en Ajustes. */
export const checkUpdatesWithToast = async (currentVersion) => {
  const result = await checkAppUpdate(currentVersion);
  if (result.status === 'latest') {
    notify(`Ya tienes la última versión (v${currentVersion}).`, 'success', {
      title: 'App actualizada',
    });
  } else if (result.status === 'error') {
    notify(result.message, 'warning', { title: 'Sin conexión' });
  }
  return result;
};

/** Compara versiones semánticas simples (1.10.0 > 1.9.9). */
export const isVersionNewer = (current, latest) => {
  if (!latest) return false;
  const cur = String(current || '0')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const lat = String(latest)
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(cur.length, lat.length); i += 1) {
    const c = cur[i] || 0;
    const l = lat[i] || 0;
    if (l > c) return true;
    if (l < c) return false;
  }
  return false;
};

export default checkAppUpdate;
