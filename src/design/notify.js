/**
 * Notificador global del sistema de diseño.
 *
 * Los servicios y utilidades (exportadores, backup, importadores…) no son
 * componentes de React y no pueden usar `useToast()`. Antes llamaban a
 * `Alert.alert`, que es bloqueante y no tiene el aspecto de la app.
 *
 * `ToastProvider` registra aquí su función `show` al montarse. Las
 * utilidades llaman a `notify(...)` y el toast aparece desde el provider,
 * con el mismo estilo que el resto de la app.
 *
 * Si no hay provider montado (tests, arranque muy temprano), el mensaje se
 * descarta: nunca se cae la app por no poder mostrar un aviso.
 */

let handler = null;

/** Lo llama el ToastProvider. Devuelve una función para desregistrarse. */
export function registerNotifier(show) {
  handler = show;
  return () => {
    if (handler === show) handler = null;
  };
}

/**
 * Muestra un aviso por el sistema de toasts.
 *
 * @param {string} message  texto principal
 * @param {'info'|'success'|'warning'|'error'} type
 * @param {{title?: string}} options
 */
export function notify(message, type = 'info', options = {}) {
  if (!message) return;
  if (handler) {
    try {
      handler(message, type, options);
    } catch (e) {
      // un fallo al avisar nunca debe romper el flujo principal
    }
  }
}

export const isNotifierReady = () => !!handler;
