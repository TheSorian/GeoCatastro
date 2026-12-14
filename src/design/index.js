/**
 * Punto de entrada del sistema de diseño.
 * Importar siempre desde aquí: `import { Button, Icon } from '../design';`
 */
export { default as Icon } from './components/Icon';
export { default as Button } from './components/Button';
export { default as IconButton } from './components/IconButton';
export { default as Chip } from './components/Chip';
export { default as Card } from './components/Card';
export { default as Badge } from './components/Badge';
export { default as ListRow } from './components/ListRow';
export { default as ModalSheet } from './components/ModalSheet';
export { default as Toast, ToastProvider, useToast } from './components/Toast';
export { default as Skeleton, SkeletonBlock } from './components/Skeleton';
export { default as EmptyState } from './components/EmptyState';
export { default as SectionHeader } from './components/SectionHeader';
export { default as SegmentedControl } from './components/SegmentedControl';
export { default as ConfirmDialog } from './components/ConfirmDialog';
export { default as Fab } from './components/Fab';
export * from './tokens';
export * from './icons';

export { notify, registerNotifier, isNotifierReady } from './notify';
