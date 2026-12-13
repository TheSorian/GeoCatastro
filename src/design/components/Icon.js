import React from 'react';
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
