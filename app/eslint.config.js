const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: { ...globals.node }
    },
    rules: {
      semi: ['error', 'always'],
      quotes: ['error', 'single'],
      eqeqeq: 'error',
      'no-unused-vars': 'error',
      'no-console': 'off'
    }
  },
  { ignores: ['node_modules/**', 'dist/**', 'reports/**'] }
];
