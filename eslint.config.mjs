import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import regexp from 'eslint-plugin-regexp';
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	{ ignores: ['**/out/'] },
	{
		files: ['server/src/**/*.ts', 'client/src/**/*.ts'],
		extends: [
			js.configs.recommended,
			tseslint.configs.recommended,
			sonarjs.configs.recommended,
			regexp.configs['flat/recommended'],
			comments.recommended,
		],
		rules: {
			semi: ['error', 'always'],
			// a disabled rule needs its reason beside it
			'@eslint-community/eslint-comments/require-description': 'error',
			// the older recommended sets had these on
			'no-inner-declarations': 'error',
			'@typescript-eslint/adjacent-overload-signatures': 'error',
			'@typescript-eslint/no-empty-function': 'error',
			'@typescript-eslint/no-inferrable-types': 'off',
			'@typescript-eslint/no-unused-vars': 'off',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/explicit-module-boundary-types': 'off',
			'@typescript-eslint/no-non-null-assertion': 'off',
		},
	}
);
