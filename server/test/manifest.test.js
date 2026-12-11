'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');

const manifest = require('../../package.json');

// The original has a command of the same name, so say whose this one is
test('every command says which extension it belongs to', () => {
	for (const command of manifest.contributes.commands) {
		assert.equal(command.category, manifest.displayName, command.command);
		assert.doesNotMatch(command.title, /^Alex Linter:/);
	}
});

test('each strategy is described as what it does', () => {
	const { enum: values, enumDescriptions } =
		manifest.contributes.configuration.properties['alex-linter.strategy'];
	const describes = (value) => enumDescriptions[values.indexOf(value)];
	assert.match(describes('onType'), /while typing/);
	assert.match(describes('onSave'), /when saving/);
});

// Older VS Code ships a Node that no longer gets security fixes
test('the oldest supported VS Code is 1.123, everywhere', () => {
	assert.equal(manifest.engines.vscode, '^1.123.0');
	assert.equal(require('../../client/package.json').engines.vscode, '^1.123.0');
	for (const folder of ['client', 'server']) {
		const { devDependencies } = require(`../../${folder}/package.json`);
		// no 1.123 types were published
		assert.equal(devDependencies['@types/vscode'], '~1.120.0', folder);
	}
});

test('the node floor is the same everywhere', () => {
	const fs = require('node:fs');
	const read = (file) => fs.readFileSync(`${__dirname}/../../${file}`, 'utf8');
	assert.equal(manifest.engines.node, '>=24');
	assert.match(
		read('.github/workflows/ci.yml'),
		/node: \[["']24["'], ["']lts\/\*["'], ["']node["']\]/
	);
	// the required check keeps its name when the floor moves
	assert.match(
		read('.github/workflows/ci.yml'),
		/name: Node \$\{\{ matrix\.label \|\| matrix\.node \}\}/
	);
	const versions = read('.github/workflows/release.yml').match(
		/node-version: .*/g
	);
	assert.deepEqual(versions, ['node-version: 24', 'node-version: 24']);
});
