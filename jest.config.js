/**
 * Configuración de Jest en dos proyectos:
 *
 * - `services`: lógica pura en Node (catastro, exportadores, storage).
 *   Se mantienen así porque no necesitan el runtime de React Native y son
 *   mucho más rápidos.
 * - `components`: sistema de diseño y pantallas con el preset de React
 *   Native + @testing-library/react-native.
 */
module.exports = {
  projects: [
    {
      displayName: 'services',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/__tests__/*.test.js'],
      transform: {
        '^.+\\.[jt]sx?$': [
          'babel-jest',
          {
            babelrc: false,
            configFile: false,
            presets: [['@babel/preset-env', { targets: { node: 'current' } }]],
          },
        ],
      },
    },
    {
      displayName: 'components',
      preset: '@react-native/jest-preset',
      testMatch: ['<rootDir>/__tests__/ui/*.test.js'],
      setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
      moduleNameMapper: {
        // @expo/vector-icons carga las fuentes .ttf al importar el módulo:
        // en Jest no hay loader para binarios. Se mockea el paquete entero.
        '@expo/vector-icons/(.*)$': '<rootDir>/__mocks__/vectorIconsMock.js',
        '^@expo/vector-icons$': '<rootDir>/__mocks__/vectorIconsMock.js',
        '^expo-notifications$': '<rootDir>/__mocks__/expoNotificationsMock.js',
        '^expo-task-manager$': '<rootDir>/__mocks__/expoTaskManagerMock.js',
      },
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|expo(nent)?|expo-.*|@expo(nent)?/.*|@expo-google-fonts/.*|react-native-svg|react-native-reanimated|react-native-worklets|react-native-gesture-handler|@react-native-async-storage)/)',
      ],
    },
  ],
};
