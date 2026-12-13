import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAppTheme } from '../../utils/theme';
import { RADIUS, TOUCH_TARGET, ELEVATION } from '../tokens';
import Icon from './Icon';

/**
 * Botón cuadrado sólo-icono con objetivo táctil garantizado (≥44 px).
 *
 * variant: `plain` (sin fondo) | `surface` (fondo sólido) | `glass` (sobre mapa)
 */
export default function IconButton({
  icon,
  onPress,
  size = 44,
  iconSize = 22,
  variant = 'surface',
  active = false,
  color,
  disabled = false,
  haptic = true,
  accessibilityLabel,
  style,
}) {
  const { colors } = useAppTheme();
  const dim = Math.max(size, TOUCH_TARGET);

  const background =
    variant === 'plain'
      ? 'transparent'
      : active
        ? colors.primaryBg
        : variant === 'glass'
          ? withAlpha(colors.surface, 0.92)
          : colors.surface;

  const borderColor =
    variant === 'plain' ? 'transparent' : active ? colors.primary : colors.border;

  const handlePress = (event) => {
    if (disabled) return;
    if (haptic) Haptics.selectionAsync().catch(() => {});
    onPress?.(event);
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        variant !== 'plain' && ELEVATION.sm,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: background,
          borderColor,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={color || (active ? colors.primary : colors.text)} />
    </Pressable>
  );
}

/** Convierte un hex #rrggbb en rgba con alfa. Si no es hex, devuelve igual. */
function withAlpha(color, alpha) {
  if (typeof color !== 'string' || !color.startsWith('#') || color.length !== 7) return color;
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: RADIUS.pill,
  },
});
