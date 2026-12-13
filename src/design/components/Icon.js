import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons, ICONS } from '../icons';

/**
 * Icono semántico de GeoCatastro.
 *
 * @param {string} name  clave de ICONS (o glifo directo si no existe la clave)
 * @param {number} size  tamaño en px (usar ICON_SIZE)
 * @param {string} color color del glifo (normalmente `colors.text`)
 */
export default function Icon({ name, size = 20, color = '#111111', style, ...rest }) {
  const glyph = ICONS[name] || name || 'help-circle-outline';

  // Brújula del seguimiento en vivo: aguja + «N» debajo, para distinguirla
  // del blanco de «centrar en mi ubicación» sin depender de etiquetas de texto.
  if (glyph === 'compassLive' || glyph === 'compass-outline') {
    return (
      <View style={[styles.compass, style, { width: size + 6, height: size + 9 }]} {...rest}>
        <MaterialCommunityIcons name="navigation" size={size} color={color} />
        <Text style={[styles.compassNorth, { color, fontSize: Math.max(8, size * 0.42) }]}>N</Text>
      </View>
    );
  }

  return (
    <MaterialCommunityIcons
      name={glyph}
      size={size}
      color={color}
      style={style}
      importantForAccessibility="no"
      accessibilityElementsHidden
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  compass: { alignItems: 'center', justifyContent: 'center' },
  compassNorth: { fontWeight: '800', lineHeight: 10, marginTop: -3, includeFontPadding: false },
});
