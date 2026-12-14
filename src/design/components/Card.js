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
  const isInteractive = Boolean(onPress);
  const Comp = isInteractive ? Pressable : View;

  const buildStyle = (pressed = false) => [
    styles.base,
    ELEVATION[elevation] || {},
    padded && styles.padded,
    {
      backgroundColor: colors.card,
      borderColor: colors.border,
      opacity: pressed ? 0.94 : 1,
    },
    style,
  ];

  return (
    <Comp
      onPress={onPress}
      accessibilityRole={accessibilityRole || (isInteractive ? 'button' : undefined)}
      accessibilityLabel={accessibilityLabel}
      style={isInteractive ? ({ pressed }) => buildStyle(pressed) : buildStyle(false)}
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
