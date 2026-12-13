/**
 * Tokens de diseño de GeoCatastro.
 *
 * Una sola fuente para espaciado, radios, tipografía, elevación y movimiento.
 * Los componentes NUNCA deben usar números mágicos ni colores sueltos.
 *
 * Escala de espaciado en base 4: usar `space(n)` en lugar de píxeles directos.
 */

export const space = (n) => n * 4;

export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const RADIUS = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
};

/**
 * Escala tipográfica. `lineHeight` siempre explícito para evitar
 * saltos de línea inconsistentes entre iOS y Android.
 */
export const TYPOGRAPHY = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  subheading: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '500' },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.3 },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.8 },
  mono: { fontSize: 13, lineHeight: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
};

/**
 * Tamaño mínimo de un objetivo táctil (Material/HIG). Todo control
 * interactivo debe llegar al menos a este tamaño.
 */
export const TOUCH_TARGET = 44;

export const CONTROL_HEIGHTS = {
  sm: 36,
  md: TOUCH_TARGET,
  lg: 52,
};

/**
 * Elevación multiplataforma. `shadow` se usa en iOS, `elevation` en Android.
 * Los valores están pensados para no ensuciar el mapa.
 */
export const ELEVATION = {
  none: {},
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 8,
  },
};

/** Duraciones y curva comunes de animación (ms). */
export const MOTION = {
  fast: 140,
  normal: 220,
  slow: 320,
  /** Curva tipo "ease-out" estándar. */
  easing: [0.2, 0, 0, 1],
};

/** Alturas de referencia de la hoja inferior. */
export const SHEET_SNAP = {
  collapsed: 0.34,
  half: 0.6,
  full: 0.92,
};

/** Iconos por nombre semántico para no repetir nombres de familia en la UI. */
export const ICON_SIZE = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};
