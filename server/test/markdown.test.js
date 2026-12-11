'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Markdown files are checked in alex's markdown mode, and the extension
// wakes up for every language it claims to check.
const { test } = require('node:test');

const { AlexVSCode } = require('../out/alexVSCode');

const SAMPLE = [
	'# Heading',
	'',
	'Some disabled people wrote this.',
	'',
	'```js',
	'const x = handicapped;',
	'```',
	'',
	'See [the guide](https://example.com/handicapped-guide) and `handicapped` inline.',
	'',
	'<!--alex ignore: invalid -- it is the point of the sample-->',
	'This disabled person is not flagged.',
	'<!--alex resume: invalid-->',
	'',
	'This disabled person is flagged.',
	'',
].join('\n');

async function check(languageId) {
	const linter = new AlexVSCode({});
	await linter.run({ getText: () => SAMPLE, languageId });
	// Report the 1-based line of each finding.
	return linter.messages.map((m) => m.range.start.line + 1);
}

test('markdown skips code, link addresses and silenced words', async () => {
	assert.deepEqual(await check('markdown'), [3, 15]);
});

test('plain text checks everything, including code and link addresses', async () => {
	const lines = await check('plaintext');
	for (const expected of [3, 6, 9, 12, 15]) {
		assert.ok(
			lines.includes(expected),
			`line ${expected} flagged in plain text`
		);
	}
});

test('a document with no language id is checked as plain text', async () => {
	assert.deepEqual(await check(), await check('plaintext'));
});

test('the extension activates for every language the client checks', () => {
	const root = path.join(__dirname, '..', '..');
	const manifest = JSON.parse(
		fs.readFileSync(path.join(root, 'package.json'), 'utf8')
	);
	const client = fs.readFileSync(
		path.join(root, 'client', 'src', 'extension.ts'),
		'utf8'
	);
	const languages = client
		.matchAll(/language:\s*'([^']+)'/g)
		.map((m) => m[1])
		.toArray();
	assert.ok(languages.length >= 3, 'found the client document selector');
	for (const language of languages) {
		assert.ok(
			manifest.activationEvents.includes(`onLanguage:${language}`),
			`activationEvents has onLanguage:${language}`
		);
	}
});
