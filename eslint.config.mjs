import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	{ ignores: ['**/out/'] },
	{
		files: ['server/src/**/*.ts', 'client/src/**/*.ts'],
		extends: [js.configs.recommended, tseslint.configs.recommended],
		rules: {
			semi: ['error', 'always'],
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
