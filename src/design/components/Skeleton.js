import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../utils/theme';
import { RADIUS, SPACING } from '../tokens';

/**
 * Placeholder animado de carga. Evita el salto visual entre
 * "no hay nada" y "ya hay datos".
 */
export default function Skeleton({ width = '100%', height = 14, radius = RADIUS.xs, style }) {
  const { colors } = useAppTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        { width, height, borderRadius: radius, backgroundColor: colors.surfaceAlt, opacity: pulse },
        style,
      ]}
    />
  );
}

/** Bloque de esqueleto típico de una ficha: título, subtítulo y dos líneas. */
export function SkeletonBlock({ lines = 3 }) {
  return (
    <View style={styles.block}>
      <Skeleton width="62%" height={20} />
      <Skeleton width="40%" height={13} />
      {Array.from({ length: Math.max(0, lines - 2) }).map((_, i) => (
        <Skeleton key={i} width={i % 2 === 0 ? '88%' : '70%'} height={13} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: SPACING.sm, padding: SPACING.lg },
});
