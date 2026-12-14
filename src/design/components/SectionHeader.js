import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { SPACING, TYPOGRAPHY } from '../tokens';

/** Cabecera de sección con título opcional a la derecha (acción). */
export default function SectionHeader({ title, right, style }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.base, style]}>
      <Text style={[TYPOGRAPHY.overline, { color: colors.textMuted }]}>{title}</Text>
      {!!right && <View>{right}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xs,
  },
});
