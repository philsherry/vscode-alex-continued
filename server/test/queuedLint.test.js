'use strict';

// A lint asked for while another is running waits in a queue. It has to run
// with the options it was asked with.

const assert = require('node:assert/strict');
const test = require('node:test');

const { DocumentManager } = require('../out/DocumentManager');

const uri = 'file:///project/notes.md';
const document = {
	getText: () => 'He is an addict.',
	languageId: 'markdown',
	uri,
};

test('a queued format request still runs as a format request', async () => {
	const states = [];
	const { promise: settings, resolve: releaseSettings } =
		Promise.withResolvers();
	const manager = new DocumentManager({
		sendDiagnostics: async () => {},
		sendNotification: (_type, params) => {
			states.push(params.state);
		},
		workspace: { getConfiguration: () => settings },
	});
	manager.documents.get = () => document;

	const first = manager.validateTextDocument(document);
	await manager.validateTextDocument(document, { format: true });
	releaseSettings({ profanitySureness: 'maybe' });
	await first;

	assert.deepEqual(states, [
		'lint.start',
		'lint.end',
		'lint.start.format',
		'lint.end',
	]);
});
