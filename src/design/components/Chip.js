import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { RADIUS, TYPOGRAPHY, SPACING } from '../tokens';
import Icon from './Icon';

/**
 * Chip compacto para filtros, regiones y estados.
 * Si recibe `onPress` se comporta como control; si no, es sólo etiqueta.
 */
export default function Chip({
  label,
  icon,
  onPress,
  active = false,
  tone = 'neutral',
  size = 'md',
  disabled = false,
  accessibilityLabel,
  style,
}) {
  const { colors } = useAppTheme();
  const toneColors = getTone(tone, colors, active);
  const padding = size === 'sm' ? SPACING.sm : SPACING.md;
  const Comp = onPress ? Pressable : View;

  return (
    <Comp
      onPress={onPress ? () => !disabled && onPress() : undefined}
      disabled={onPress ? disabled : undefined}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={onPress ? { selected: active, disabled } : undefined}
      style={({ pressed } = {}) => [
        styles.base,
        {
          backgroundColor: toneColors.bg,
          borderColor: toneColors.border,
          paddingHorizontal: padding,
          paddingVertical: size === 'sm' ? 3 : 6,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {!!icon && <Icon name={icon} size={size === 'sm' ? 13 : 15} color={toneColors.text} />}
      {!!label && (
        <Text
          numberOfLines={1}
          style={[
            TYPOGRAPHY.label,
            { color: toneColors.text, fontSize: size === 'sm' ? 11 : 12 },
          ]}
        >
          {label}
        </Text>
      )}
    </Comp>
  );
}

function getTone(tone, colors, active) {
  if (active) {
    return { bg: colors.primary, border: colors.primary, text: colors.primaryText };
  }
  switch (tone) {
    case 'success':
      return { bg: colors.successBg, border: colors.successBorder, text: colors.success };
    case 'warning':
      return { bg: colors.warningBg, border: colors.warningBorder, text: colors.warning };
    case 'danger':
      return { bg: colors.dangerBg, border: colors.dangerBorder, text: colors.danger };
    case 'primary':
      return { bg: colors.primaryBg, border: colors.primaryBorder, text: colors.primary };
    case 'neutral':
    default:
      return { bg: colors.surfaceAlt, border: colors.border, text: colors.textSecondary };
  }
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
});
