'use strict';
const assert = require('node:assert/strict');
// Screen readers can read a backtick aloud, so messages use plain quotes.
const { test } = require('node:test');

const { AlexVSCode } = require('../out/alexVSCode');
const { quickFixLabel } = require('../out/codeActions');

test('findings quote words without backticks, and keep their replacements', async () => {
	const linter = new AlexVSCode({});
	await linter.run({
		getText: () => 'He is a fireman.\n',
		languageId: 'plaintext',
	});
	const messages = linter.messages.map((m) => m.message);
	assert.ok(messages.length > 0);
	for (const { result } of messages) {
		assert.doesNotMatch(result, /`/);
		assert.match(result, /"[^"]+"/);
	}
	const fireman = messages.find((m) => m.result.includes('"fireman"'));
	assert.ok(fireman.replace.includes('fire fighter'), JSON.stringify(fireman));
});

test('a quick fix is labelled without backticks', () => {
	assert.equal(quickFixLabel('firefighter'), 'Change to "firefighter"');
});

// Without it, VoiceOver runs the message into the source and line number
test('every finding ends as a sentence, with one full stop', async () => {
	const linter = new AlexVSCode({});
	await linter.run({
		getText: () => 'He is a fireman. The butthole is crazy.\n',
		languageId: 'plaintext',
	});
	assert.ok(linter.messages.length > 1);
	for (const { message } of linter.messages) {
		assert.match(message.result, /[^.!?][.!?]$/, message.result);
	}
});
