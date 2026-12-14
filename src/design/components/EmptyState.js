import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { SPACING, TYPOGRAPHY, RADIUS } from '../tokens';
import Icon from './Icon';
import { EMPTY_ICON } from '../icons';

/**
 * Estado vacío consistente: icono grande suave, título y descripción.
 * Se usa en favoritos, mediciones y resultados de búsqueda.
 */
export default function EmptyState({
  icon = EMPTY_ICON,
  title,
  description,
  action,
  compact = false,
}) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.base, compact && styles.compact]}>
      <View style={[styles.iconBubble, { backgroundColor: colors.surfaceAlt }]}>
        <Icon name={icon} size={compact ? 26 : 34} color={colors.textMuted} />
      </View>
      {!!title && (
        <Text style={[TYPOGRAPHY.subheading, styles.center, { color: colors.text }]}>{title}</Text>
      )}
      {!!description && (
        <Text style={[TYPOGRAPHY.caption, styles.center, { color: colors.textMuted }]}>
          {description}
        </Text>
      )}
      {!!action && <View style={styles.action}>{action}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
    gap: SPACING.sm,
  },
  compact: { paddingVertical: SPACING.lg },
  iconBubble: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  center: { textAlign: 'center' },
  action: { marginTop: SPACING.md },
});
