'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const manifest = require('../../package.json');

// The original has a command of the same name, so say whose this one is
test('every command says which extension it belongs to', () => {
	for (const command of manifest.contributes.commands) {
		assert.equal(command.category, manifest.displayName, command.command);
		assert.doesNotMatch(command.title, /^Alex Linter:/);
	}
});

test('each strategy is described as what it does', () => {
	const { enum: values, enumDescriptions } = manifest.contributes.configuration.properties['alex-linter.strategy'];
	const describes = (value) => enumDescriptions[values.indexOf(value)];
	assert.match(describes('onType'), /while typing/);
	assert.match(describes('onSave'), /when saving/);
});
