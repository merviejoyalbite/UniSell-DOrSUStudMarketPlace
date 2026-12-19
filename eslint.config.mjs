import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'unisell/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
