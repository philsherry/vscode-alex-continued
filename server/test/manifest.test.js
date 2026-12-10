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
