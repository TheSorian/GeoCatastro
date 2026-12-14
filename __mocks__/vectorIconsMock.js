const React = require('react');
const { Text } = require('react-native');

/**
 * Mock de @expo/vector-icons para Jest: un Text con el nombre del glifo.
 *
 * Se exporta también `__esModule: true` porque `icons.js` hace
 * `export { default as MaterialCommunityIcons } from '@expo/vector-icons/...'`
 * y Babel interop necesita el flag para resolver el default.
 */
const Glyph = ({ name, ...props }) => React.createElement(Text, props, `icon:${name}`);

const api = {
  MaterialCommunityIcons: Glyph,
  Ionicons: Glyph,
  AntDesign: Glyph,
  Feather: Glyph,
  FontAwesome: Glyph,
  FontAwesome5: Glyph,
  Fontisto: Glyph,
  Entypo: Glyph,
  EvilIcons: Glyph,
  Octicons: Glyph,
  Zocial: Glyph,
  SimpleLineIcons: Glyph,
};

module.exports = { __esModule: true, ...api, default: Glyph };
