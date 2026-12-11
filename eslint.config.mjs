import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import jsdoc from 'eslint-plugin-jsdoc';
import perfectionist from 'eslint-plugin-perfectionist';
import regexp from 'eslint-plugin-regexp';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	{ ignores: ['**/out/', 'examples/', 'tmp/', '.docs/', '.superpowers/'] },
	{
		extends: [
			js.configs.recommended,
			sonarjs.configs.recommended,
			regexp.configs['flat/recommended'],
			comments.recommended,
			unicorn.configs.recommended,
			perfectionist.configs['recommended-natural'],
		],
		files: ['**/*.{js,cjs,mjs,ts}'],
		languageOptions: { globals: globals.node },
		plugins: { jsdoc },
		rules: {
			// a disabled rule needs its reason beside it
			'@eslint-community/eslint-comments/require-description': 'error',
			// comments that are wrong or say nothing; nothing here asks for more comments
			'jsdoc/check-access': 'error',
			'jsdoc/check-property-names': 'error',
			'jsdoc/check-tag-names': 'error',
			'jsdoc/empty-tags': 'error',
			'jsdoc/implements-on-classes': 'error',
			'jsdoc/informative-docs': 'error',
			'jsdoc/no-defaults': 'error',
			// the older recommended sets had this on
			'no-inner-declarations': 'error',
			// a comment in a class starts a group, so members stay under their heading
			'perfectionist/sort-classes': [
				'error',
				{ partitionByComment: true, type: 'natural' },
			],
			semi: ['error', 'always'],
			// perfectionist already sorts class members, in a different order
			'unicorn/consistent-class-member-order': 'off',
			// file names here are camelCase
			'unicorn/filename-case': 'off',
			// without esModuleInterop, a default import of a Node module is undefined
			'unicorn/import-style': 'off',
			'unicorn/name-replacements': 'off',
			// the language server protocol uses null
			'unicorn/no-null': 'off',
			// the extension and server set their state when they start
			'unicorn/no-top-level-assignment-in-function': 'off',
			// the extension and server are built as CommonJS
			'unicorn/prefer-module': 'off',
			// types are declared at the top of a file
			'unicorn/prefer-smaller-scope': 'off',
			// rewrites names such as `args` and `docs`, which we read easily
		},
	},
	{ files: ['**/*.{js,cjs}'], languageOptions: { sourceType: 'commonjs' } },
	{
		// tests race a reply against a timeout, and drive a server by hand
		files: ['**/test/**'],
		rules: {
			'sonarjs/cognitive-complexity': 'off',
			'unicorn/prefer-await': 'off',
		},
	},
	{
		extends: [tseslint.configs.recommended],
		files: ['**/*.ts'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
			},
		},
		rules: {
			// the older recommended sets had these on
			'@typescript-eslint/adjacent-overload-signatures': 'error',
			'@typescript-eslint/no-empty-function': 'error',
			// the server passes untyped objects around: typing them is its own change
			'@typescript-eslint/no-explicit-any': 'off',
		},
	}
);
