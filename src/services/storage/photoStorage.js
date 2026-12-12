import { File, Directory, Paths } from 'expo-file-system';

const PHOTOS_SUBDIR = 'geocatastro_photos';
const MAX_BACKUP_PHOTO_BYTES = 4 * 1024 * 1024;

function getPhotosDir() {
  return new Directory(Paths.document, PHOTOS_SUBDIR);
}

function ensurePhotosDir() {
  const dir = getPhotosDir();
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function sanitizeFilename(name) {
  const clean = String(name || 'foto.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  return clean || 'foto.jpg';
}

/**
 * Copia una foto seleccionada a almacenamiento persistente (documentDirectory/geocatastro_photos).
 */
export async function persistPhotoAsync(sourceUri, originalName = 'foto.jpg') {
  if (!sourceUri) return sourceUri;
  const dir = ensurePhotosDir();

  // Si ya está persistida en el directorio definitivo, devolver tal cual
  if (sourceUri.startsWith(dir.uri)) {
    return sourceUri;
  }

  const cleanName = sanitizeFilename(originalName);
  const extMatch = cleanName.match(/\.(jpe?g|png|webp)$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.jpg';
  const base = cleanName.replace(/\.[^.]+$/, '').substring(0, 32);
  const uniqueName = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${base}${ext}`;

  const destFile = new File(dir, uniqueName);
  try {
    const srcFile = new File(sourceUri);
    await srcFile.copy(destFile);
    return destFile.uri;
  } catch (e) {
    // Fallback leyendo en base64 si el sistema no permite copia directa
    try {
      const srcFile = new File(sourceUri);
      const b64 = await srcFile.base64();
      destFile.create({ intermediates: true, overwrite: true });
      destFile.write(b64, { encoding: 'base64' });
      return destFile.uri;
    } catch (innerErr) {
      console.warn('No se pudo copiar foto a almacenamiento persistente:', innerErr);
      return sourceUri;
    }
  }
}

/**
 * Elimina una foto persistida dentro de geocatastro_photos.
 */
export async function deletePhotoFileAsync(uri) {
  if (!uri) return;
  try {
    const dir = getPhotosDir();
    if (!uri.includes(PHOTOS_SUBDIR) && !uri.startsWith(dir.uri)) return;
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch (e) {
    console.warn('Error borrando foto persistida:', e);
  }
}

/**
 * Lee una foto local y devuelve su contenido en base64 si pesa <= 4 MB.
 */
export async function photoToBase64Async(uri) {
  if (!uri) return { skipped: true, reason: 'missing_uri' };
  try {
    const file = new File(uri);
    if (!file.exists) {
      return { skipped: true, reason: 'not_found' };
    }
    if (file.size && file.size > MAX_BACKUP_PHOTO_BYTES) {
      return { skipped: true, reason: 'too_large' };
    }
    const base64Data = await file.base64();
    return { skipped: false, base64Data, size: file.size || 0 };
  } catch (e) {
    return { skipped: true, reason: 'read_error' };
  }
}

/**
 * Restaura una foto desde base64 en almacenamiento persistente y devuelve su URI.
 */
export async function restoreBase64PhotoAsync(base64Data, fileName = 'foto_restaurada.jpg') {
  if (!base64Data) return null;
  const dir = ensurePhotosDir();
  const cleanName = sanitizeFilename(fileName);
  const uniqueName = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${cleanName}`;
  const destFile = new File(dir, uniqueName);
  destFile.create({ intermediates: true, overwrite: true });
  destFile.write(base64Data, { encoding: 'base64' });
  return destFile.uri;
}
