'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
	ORIGINAL_EXTENSION_ID,
	CONFLICT_MESSAGE,
	isOriginalInstalled,
} = require('../out/conflict');

test('detects the original extension when VS Code has it', () => {
	const seen = [];
	const found = isOriginalInstalled((id) => {
		seen.push(id);
		return { id };
	});
	assert.equal(found, true);
	assert.deepEqual(seen, ['tlahmann.alex-linter']);
});

test('stays quiet when the original is not installed', () => {
	assert.equal(
		isOriginalInstalled(() => undefined),
		false
	);
});

test('the message names the original and says what to do', () => {
	assert.ok(CONFLICT_MESSAGE.includes(ORIGINAL_EXTENSION_ID));
	assert.match(CONFLICT_MESSAGE, /Uninstall the original, then reload/);
});
