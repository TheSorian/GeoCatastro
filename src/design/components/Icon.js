import React from 'react';
import { Text } from 'react-native';
import { ICONS } from '../icons';

/**
 * Icono semántico. Usa un carácter del sistema para no cargar fuentes
 * embebidas durante el arranque.
 */
export default function Icon({ name, size = 20, color = '#111111', style }) {
  const glyph = ICONS[name] || '•';
  return (
    <Text
      style={[{ fontSize: Math.max(12, size - 4), color, lineHeight: size + 2 }, style]}
      importantForAccessibility="no"
      accessibilityElementsHidden
    >
      {glyph}
    </Text>
  );
}
