import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  caption,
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
    <View style={styles.wrap}>
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label || caption || icon}
        accessibilityState={{ selected: isActive }}
        style={({ pressed }) => [
          styles.base,
          ELEVATION.md,
          {
            height: size,
            width: extended ? undefined : size,
            borderRadius: size / 2,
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
      {!!caption && (
        <View
          style={[
            styles.captionPill,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text numberOfLines={1} style={[styles.caption, { color: colors.textSecondary }]}>
            {caption}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 0,
  },
  label: { marginLeft: SPACING.sm, marginRight: SPACING.lg, fontSize: 13 },
  captionPill: {
    marginTop: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 64,
  },
  caption: { fontSize: 10, lineHeight: 13, fontWeight: '700' },
});
