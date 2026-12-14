import React from 'react';
import { Pressable, View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { SPACING, TYPOGRAPHY, TOUCH_TARGET } from '../tokens';
import Icon from './Icon';

/**
 * Fila de lista estándar: icono opcional, título, subtítulo y acción derecha.
 * Garantiza altura táctil mínima y estado pressed visible.
 */
export default function ListRow({
  icon,
  iconColor,
  title,
  subtitle,
  right,
  onPress,
  onLongPress,
  selected = false,
  showChevron = false,
  destructive = false,
  accessibilityLabel,
  style,
  children,
}) {
  const { colors } = useAppTheme();
  const isSelected = Boolean(selected);
  const isInteractive = Boolean(onPress || onLongPress);
  const Comp = isInteractive ? Pressable : View;
  const titleColor = destructive ? colors.danger : colors.text;

  const buildStyle = (pressed = false) => [
    styles.base,
    {
      backgroundColor: isSelected ? colors.primaryBg : 'transparent',
      opacity: pressed ? 0.75 : 1,
    },
    style,
  ];

  return (
    <Comp
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={onPress ? { selected: isSelected } : undefined}
      style={isInteractive ? ({ pressed }) => buildStyle(pressed) : buildStyle(false)}
    >
      {!!icon && (
        <View style={styles.iconWrap}>
          <Icon
            name={icon}
            size={20}
            color={iconColor || (isSelected ? colors.primary : colors.textSecondary)}
          />
        </View>
      )}

      <View style={styles.content}>
        {!!title && (
          <Text numberOfLines={1} style={[TYPOGRAPHY.bodyStrong, { color: titleColor }]}>
            {title}
          </Text>
        )}
        {!!subtitle && (
          <Text
            numberOfLines={2}
            style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 2 }]}
          >
            {subtitle}
          </Text>
        )}
        {children}
      </View>

      {!!right && <View style={styles.right}>{right}</View>}
      {showChevron && <Icon name="chevronRight" size={18} color={colors.textMuted} />}
    </Comp>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH_TARGET + 8,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  iconWrap: {
    width: 28,
    alignItems: 'flex-start',
  },
  content: { flex: 1 },
  right: {
    marginLeft: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
});
