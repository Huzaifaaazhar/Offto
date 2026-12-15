// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'scripts/out/*'],
  },
  {
    // React Compiler lint rules that do not fit this codebase on purpose:
    //  - Reanimated shared values are mutable by design (`sv.value = ...` inside handlers).
    //  - Sheets and panels keep their content mounted through the exit animation by mirroring the
    //    open prop into state inside an effect.
    rules: {
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
