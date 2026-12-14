import React from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAppTheme } from '../../utils/theme';
import { RADIUS, TYPOGRAPHY, CONTROL_HEIGHTS, SPACING } from '../tokens';
import Icon from './Icon';

/**
 * Botón de GeoCatastro.
 *
 * variants: primary | secondary | ghost | danger
 * sizes:    sm | md | lg
 *
 * Garantiza altura táctil mínima de 44 px (salvo sm, 36, que sólo se usa
 * dentro de filas ya grandes) y feedback háptico en pulsación.
 */
export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled = false,
  loading = false,
  fullWidth = false,
  haptic = true,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const { colors } = useAppTheme();
  const height = CONTROL_HEIGHTS[size] || CONTROL_HEIGHTS.md;
  const palette = getPalette(variant, colors);
  const isDisabled = Boolean(disabled || loading);

  const handlePress = (event) => {
    if (isDisabled) return;
    if (haptic) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress?.(event);
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.5 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <>
          {!!icon && (
            <View style={size === 'sm' ? styles.iconGapSm : styles.iconGap}>
              <Icon name={icon} size={size === 'lg' ? 20 : 18} color={palette.text} />
            </View>
          )}
          {!!title && (
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY[size === 'lg' ? 'subheading' : 'bodyStrong'],
                { color: palette.text, fontSize: size === 'sm' ? 13 : undefined },
                textStyle,
              ]}
            >
              {title}
            </Text>
          )}
          {!!iconRight && (
            <View style={styles.iconGap}>
              <Icon name={iconRight} size={18} color={palette.text} />
            </View>
          )}
        </>
      )}
    </Pressable>
  );
}

function getPalette(variant, colors) {
  switch (variant) {
    case 'secondary':
      return { bg: colors.surfaceAlt, text: colors.text, border: colors.border };
    case 'ghost':
      return { bg: 'transparent', text: colors.primary, border: 'transparent' };
    case 'danger':
      return { bg: colors.danger, text: '#ffffff', border: colors.danger };
    case 'primary':
    default:
      return { bg: colors.primary, text: colors.primaryText, border: colors.primary };
  }
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.xs,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  iconGap: { marginRight: 2 },
  iconGapSm: { marginRight: 1 },
});
