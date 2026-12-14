import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { RADIUS, TYPOGRAPHY, SPACING } from '../tokens';
import Icon from './Icon';

/**
 * Etiqueta de estado con icono opcional (rústico, urbano, favorito, región…).
 * Sustituye a los badges con emoji de la ficha actual.
 */
export default function Badge({ label, icon, tone = 'neutral', style }) {
  const { colors } = useAppTheme();
  const toneColors = getTone(tone, colors);

  return (
    <View
      style={[
        styles.base,
        { backgroundColor: toneColors.bg, borderColor: toneColors.border },
        style,
      ]}
    >
      {!!icon && <Icon name={icon} size={13} color={toneColors.text} />}
      <Text numberOfLines={1} style={[TYPOGRAPHY.label, { color: toneColors.text }]}>
        {label}
      </Text>
    </View>
  );
}

function getTone(tone, colors) {
  switch (tone) {
    case 'success':
      return { bg: colors.successBg, border: colors.successBorder, text: colors.success };
    case 'warning':
      return { bg: colors.warningBg, border: colors.warningBorder, text: colors.warning };
    case 'danger':
      return { bg: colors.dangerBg, border: colors.dangerBorder, text: colors.danger };
    case 'primary':
      return { bg: colors.primaryBg, border: colors.primaryBorder, text: colors.primary };
    default:
      return { bg: colors.surfaceAlt, border: colors.border, text: colors.textSecondary };
  }
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
});
