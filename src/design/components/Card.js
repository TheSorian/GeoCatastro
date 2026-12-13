import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { RADIUS, ELEVATION, SPACING } from '../tokens';

/**
 * Contenedor con superficie, borde y elevación coherentes.
 * Si recibe `onPress` es pulsable con estado pressed.
 */
export default function Card({
  children,
  onPress,
  padded = true,
  elevation = 'sm',
  style,
  accessibilityLabel,
  accessibilityRole,
}) {
  const { colors } = useAppTheme();
  const Comp = onPress ? Pressable : View;

  return (
    <Comp
      onPress={onPress}
      accessibilityRole={accessibilityRole || (onPress ? 'button' : undefined)}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed } = {}) => [
        styles.base,
        ELEVATION[elevation] || {},
        padded && styles.padded,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.94 : 1,
        },
        style,
      ]}
    >
      {children}
    </Comp>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  padded: { padding: SPACING.lg },
});
