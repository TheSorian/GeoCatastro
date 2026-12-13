const expoConfig = require('eslint-config-expo/flat');

/**
 * ESLint en formato flat (ESLint 9).
 *
 * Reglas propias del proyecto, centradas en las decisiones del plan:
 * - Nada de `Alert.alert` para feedback: hay Toast y ConfirmDialog.
 * - Nada de emojis como iconos: hay `src/design/icons.js`.
 * - Nada de hex sueltos fuera de la capa de tema/mapa.
 *
 * Los avisos de `src/services/cadastre/injectedScripts.js` están excluidos:
 * es HTML inyectado en el portal del Catastro, no chrome de la app.
 */
module.exports = [
  ...expoConfig,
  {
    ignores: [
      'node_modules/**',
      'android/**',
      'ios/**',
      '.expo/**',
      'dist/**',
      'coverage/**',
      'src/services/cadastre/injectedScripts.js',
      'src/map/**',
      '**/*.bundle.js',
    ],
  },
  {
    files: ['**/*.js', '**/*.jsx'],
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],

      // Reglas del React Compiler incluidas en eslint-config-expo 57.
      // La app arrastra patrones heredados (Animated.Value en refs,
      // carga de datos en efectos al abrir un modal) que son correctos
      // en React Native clásico. Se dejan como aviso para no bloquear
      // el CI con una reescritura masiva; se irán resolviendo por archivo
      // cuando se migre a TypeScript.
      'react-hooks/refs': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/static-components': 'warn',
      // Feedback bloqueante nativo fuera de diálogos de confirmación
      'no-restricted-syntax': [
        'warn',
        {
          selector: "CallExpression[callee.object.name='Alert'][callee.property.name='alert']",
          message:
            'Usa useToast() para mensajes informativos o ConfirmDialog para confirmaciones (Alert.alert solo si no hay alternativa en un flujo nativo).',
        },
      ],
      'no-restricted-imports': [
        'warn',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Alert'],
              message: 'Usa Toast/ConfirmDialog del sistema de diseño.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['__tests__/**/*.js', '**/*.test.js'],
    languageOptions: {
      globals: {
        describe: 'readonly',
        test: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        jest: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        global: 'readonly',
      },
    },
  },
];
