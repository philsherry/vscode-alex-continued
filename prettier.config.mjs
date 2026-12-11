/**
@type {import('prettier').Config}
*/
export default {
	// Leave code examples in Markdown as written
	embeddedLanguageFormatting: 'off',
	overrides: [{ files: ['*.yml', '*.yaml'], options: { singleQuote: false } }],
	printWidth: 80,
	proseWrap: 'preserve',
	semi: true,
	singleQuote: true,
	trailingComma: 'es5',
	// Tabs, so each reader can choose their own width
	useTabs: true,
};
