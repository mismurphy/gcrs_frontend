import base from './eslint.config.mjs';

export default [
  ...base,
  {
    rules: {
      'react/jsx-uses-vars': 'error',
      'react/jsx-uses-react': 'error',
      'no-unused-vars': ['warn', { args: 'none', varsIgnorePattern: '^_' }],
      'no-unreachable': 'warn',
      'no-console': 'warn'
    }
  }
];
