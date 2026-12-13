import React from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { RADIUS, SPACING, TYPOGRAPHY, CONTROL_HEIGHTS } from '../tokens';

/**
 * Control segmentado para filtros (Todas / Rústicas / Urbanas) y para
 * el selector de tema en Ajustes.
 */
export default function SegmentedControl({ options = [], value, onChange, style }) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.base,
        { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        style,
      ]}
      accessibilityRole="tablist"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange?.(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: Boolean(selected) }}
            accessibilityLabel={opt.label}
            style={[styles.item, selected && { backgroundColor: colors.surface }]}
          >
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.label,
                {
                  color: selected ? colors.text : colors.textMuted,
                  fontWeight: selected ? '700' : '600',
                },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 3,
    gap: 3,
  },
  item: {
    flex: 1,
    minHeight: CONTROL_HEIGHTS.sm - 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
  },
});
