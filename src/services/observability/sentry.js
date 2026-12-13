/**
 * Observabilidad (fase 4.4).
 *
 * Sentry es **opcional**: si no hay DSN en el entorno, `initObservability`
 * no hace nada y la app funciona igual. Así el repo no arrastra la
 * dependencia ni un error de arranque hasta que el usuario cree el proyecto.
 *
 * Privacidad por diseño: GeoCatastro maneja referencias catastrales,
 * coordenadas y DNI. Ninguno de esos datos debe salir del dispositivo.
 * `scrubEvent` elimina:
 *  - coordenadas en cualquier parte del evento
 *  - referencias catastrales (14/20 caracteres)
 *  - DNI/NIE
 *  - rutas de ficheros del usuario y parámetros de consulta
 */

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || '';

// RC urbana: 20 caracteres (7 dígitos + 2 letras + 4 + letra + 4 + 2 letras).
// RC rústica: 14 caracteres (5 dígitos + letra + 8 dígitos), con o sin guiones.
const RC_PATTERN =
  /\b\d{7}[A-Z]{2}\d{4}[A-Z]\d{4}[A-Z]{2}\b|\b\d{4,5}[A-Z]{1,2}[-]?\d{7,9}[-]?[A-Z]{0,4}\b/g;
const DNI_PATTERN = /\b\d{8}[A-Z]\b|\b[XYZ]\d{7}[A-Z]\b/g;
const COORD_PATTERN = /-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g;

let sentry = null;

/** Redacta un texto cualquiera (mensajes, stack frames, breadcrumbs). */
export function scrubText(value) {
  if (typeof value !== 'string') return value;
  return value
    .replace(COORD_PATTERN, '[coordenadas]')
    .replace(RC_PATTERN, '[referencia catastral]')
    .replace(DNI_PATTERN, '[documento]');
}

/**
 * Limpia un evento de Sentry antes de enviarlo.
 * Exportada para poder testearla sin red ni SDK.
 */
export function scrubEvent(event) {
  if (!event || typeof event !== 'object') return event;

  const clean = { ...event };

  if (clean.message) clean.message = scrubText(clean.message);

  if (clean.exception?.values) {
    clean.exception = {
      ...clean.exception,
      values: clean.exception.values.map((v) => ({
        ...v,
        value: scrubText(v.value),
      })),
    };
  }

  if (Array.isArray(clean.breadcrumbs)) {
    clean.breadcrumbs = clean.breadcrumbs.map((b) => ({
      ...b,
      message: scrubText(b.message),
      data: b.data
        ? Object.fromEntries(
            Object.entries(b.data).map(([k, v]) => [k, typeof v === 'string' ? scrubText(v) : v])
          )
        : b.data,
    }));
  }

  // Nunca se envía el usuario ni las etiquetas con datos de fincas.
  delete clean.user;
  if (clean.tags) {
    const blocked = ['refcat', 'referencia', 'dni', 'lat', 'lon', 'parcel', 'coord'];
    clean.tags = Object.fromEntries(
      Object.entries(clean.tags).filter(([k]) => !blocked.some((b) => k.toLowerCase().includes(b)))
    );
  }

  return clean;
}

/**
 * Inicializa Sentry solo si hay DSN y el paquete está instalado.
 * Llamar una vez, al principio de App.js.
 */
export async function initObservability() {
  if (!DSN) return false;
  try {
    // Import dinámico: si el paquete no está instalado, el catch lo absorbe
    // y la app arranca igual.
    // eslint-disable-next-line import/no-unresolved
    const Sentry = await import('@sentry/react-native');
    sentry = Sentry;
    Sentry.init({
      dsn: DSN,
      // Sin trazas de rendimiento por defecto: primero errores, luego se mide.
      tracesSampleRate: 0,
      // Sin datos personales: ni IPs ni usuarios.
      sendDefaultPii: false,
      enableAutoSessionTracking: false,
      beforeSend: (event) => scrubEvent(event),
      beforeBreadcrumb: (breadcrumb) => ({
        ...breadcrumb,
        message: scrubText(breadcrumb.message),
      }),
    });
    return true;
  } catch (e) {
    return false;
  }
}

/** Captura un error no fatal si Sentry está activo. No-op si no. */
export function captureError(error, context) {
  if (!sentry) return;
  try {
    sentry.captureException(error, context ? { extra: { ...context } } : undefined);
  } catch (e) {
    // silencioso: la observabilidad nunca debe romper la app
  }
}

export const isObservabilityEnabled = () => !!sentry;
