/**
 * Iconografía centralizada de GeoCatastro.
 *
 * Regla: ningún componente debe importar `@expo/vector-icons` directamente
 * para un icono de interfaz. Se usa `<Icon name="parcel" />` y este módulo
 * decide la familia y el glifo.
 *
 * - MaterialCommunityIcons para todo lo catastral / GIS / acciones.
 * - Ionicons queda reservado para navegación si hace falta.
 *
 * Los emojis que queden en HTML inyectado dentro de portales externos
 * (`injectedScripts.js`) no pasan por aquí: no son chrome de la app.
 */

export { default as MaterialCommunityIcons } from '@expo/vector-icons/MaterialCommunityIcons';

/** Mapa semántico → glifo de MaterialCommunityIcons. */
export const ICONS = {
  // Marca y navegación
  logo: 'map-marker-radius',
  search: 'magnify',
  close: 'close',
  back: 'chevron-left',
  chevronRight: 'chevron-right',
  chevronDown: 'chevron-down',
  more: 'dots-horizontal',

  // Parcela y catastro
  parcel: 'vector-square',
  parcelRustic: 'grass',
  land: 'terrain',
  building: 'office-building',
  house: 'home-variant',
  map: 'map-outline',
  layers: 'layers-triple',
  pin: 'map-marker',
  crosshair: 'crosshairs-gps',
  compass: 'compass-outline',
  ruler: 'ruler-square',
  area: 'shape-polygon-plus',
  perimeter: 'vector-polyline',
  walk: 'walk',
  satellite: 'satellite-variant',
  photo: 'camera',
  gallery: 'image-multiple-outline',

  // Fichas y documentos
  document: 'file-document-outline',
  pdf: 'file-pdf-box',
  portal: 'web',
  share: 'share-variant',
  copy: 'content-copy',
  download: 'download',
  print: 'printer-outline',

  // Acciones
  favorite: 'star',
  favoriteOutline: 'star-outline',
  save: 'content-save-outline',
  edit: 'pencil',
  delete: 'trash-can-outline',
  add: 'plus',
  remove: 'minus',
  check: 'check',
  undo: 'undo-variant',
  refresh: 'refresh',
  filter: 'filter-variant',

  // Estado y feedback
  info: 'information-outline',
  success: 'check-circle-outline',
  warning: 'alert-outline',
  error: 'alert-circle-outline',
  loading: 'loading',
  offline: 'cloud-off-outline',
  online: 'cloud-check-outline',

  // Ajustes
  settings: 'cog-outline',
  notification: 'bell-ring-outline',
  lock: 'lock-outline',
  pallet: 'pallet',
  theme: 'theme-light-dark',
  dark: 'weather-night',
  light: 'white-balance-sunny',
  contrast: 'contrast-circle',
  security: 'shield-lock-outline',
  location: 'map-marker-account-outline',
  update: 'update',

  // Medición / datos
  measure: 'tape-measure',
  measurement: 'vector-polyline',
  stats: 'chart-box-outline',
  history: 'history',
  compare: 'compare-horizontal',
  backup: 'database-arrow-up-outline',
  restore: 'database-arrow-down-outline',
  // `crosshair` = centrar en la propia ubicación (blanco); `gps` = seguir en vivo
  // (aguja de brújula con la «N» debajo, compuesta en Icon.js).
  gps: 'compassLive',
  snap: 'magnet-on',
  import: 'import',
  export: 'export',
};

/**
 * Icono por defecto del estado vacío / placeholder.
 */
export const EMPTY_ICON = 'map-search-outline';
