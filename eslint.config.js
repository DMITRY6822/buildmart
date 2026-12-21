import js from '@eslint/js'
import globals from 'globals'

export default [
  {
    ignores: ['backend/.strapi/**', 'backend/build/**', 'backend/dist/**', 'backend/public/**'],
  },
  js.configs.recommended,
  {
    files: ['storefront/js/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['backend/**/*.js','backend/**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['tests/**/*.js','scripts/**/*.js'],
    languageOptions: { globals: globals.nodeBuiltin },
  },
]
