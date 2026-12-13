import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAppTheme } from '../../utils/theme';
import { ELEVATION, RADIUS, SPACING, TYPOGRAPHY } from '../tokens';
import Icon from './Icon';

/**
 * Botón flotante sobre el mapa.
 *
 * Dos modos:
 * - circular (icono solo, 48 px) → nunca texto de 9 px ilegible.
 * - extended (icono + etiqueta al lado) → recomendado para acciones
 *   principales, mantiene el mapa despejado.
 */
export default function Fab({
  icon,
  label,
  onPress,
  active = false,
  variant = 'surface',
  size = 48,
  iconSize = 22,
  accessibilityLabel,
  style,
}) {
  const { colors } = useAppTheme();
  const isActive = Boolean(active);
  const extended = !!label && variant === 'extended';

  const background = isActive ? colors.primary : colors.surface;
  const foreground = isActive ? colors.primaryText : colors.text;

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onPress?.();
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label || icon}
      accessibilityState={{ selected: isActive }}
      style={({ pressed }) => [
        styles.base,
        ELEVATION.md,
        {
          height: size,
          width: extended ? undefined : size,
          borderRadius: extended ? size / 2 : size / 2,
          backgroundColor: background,
          borderColor: isActive ? colors.primary : colors.border,
          opacity: pressed ? 0.9 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={foreground} />
      {extended && (
        <Text style={[TYPOGRAPHY.label, styles.label, { color: foreground }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 0,
  },
  label: { marginLeft: SPACING.sm, marginRight: SPACING.lg, fontSize: 13 },
});
