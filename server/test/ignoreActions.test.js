'use strict';
const assert = require('node:assert/strict');
// The quick fixes that offer to ignore a finding, and what they do.
const { test } = require('node:test');

const { applyIgnore, provideIgnoreCodeActions } = require('../out/codeActions');
const { fakeDocManager } = require('./fakeDocManager');

const doc = (text, languageId = 'markdown') => ({
	getText: () => text,
	languageId,
	uri: 'file:///a.md',
	version: 3,
});
const finding = (code = 'fatherland-motherland', source = 'alexLinter') => ({
	code,
	message: 'm',
	range: { end: { character: 1, line: 0 }, start: { character: 0, line: 0 } },
	source,
});
const TEXT = 'I miss my motherland.\n';

test('each alex finding offers "here" and "in this file", once per name', () => {
	const actions = provideIgnoreCodeActions(doc(TEXT), [finding(), finding()]);
	assert.deepEqual(
		actions.map((a) => a.title),
		[
			'Ignore "fatherland-motherland" here…',
			'Ignore "fatherland-motherland" in this file…',
		]
	);
	assert.equal(actions[0].command.command, 'alex-linter.ignore');
});

test('no action outside Markdown, for other linters, or for comment warnings', () => {
	assert.deepEqual(
		provideIgnoreCodeActions(doc(TEXT, 'plaintext'), [finding()]),
		[]
	);
	assert.deepEqual(
		provideIgnoreCodeActions(doc(TEXT), [finding('so', 'write-good')]),
		[]
	);
	assert.deepEqual(
		provideIgnoreCodeActions(doc(TEXT), [finding('ignore-comment')]),
		[]
	);
});

async function run(textNow, reason = 'a title') {
	const [action] = provideIgnoreCodeActions(doc(TEXT), [finding()]);
	const manager = fakeDocManager({ upToDate: doc(textNow) });
	let sent;
	manager.getDocumentFromUri = () => doc(textNow);
	manager.validateTextDocument = () => Promise.resolve();
	manager.connection.workspace.applyEdit = (edit) => {
		sent = edit;
		return Promise.resolve({ applied: true });
	};
	await applyIgnore([...action.command.arguments, reason], manager);
	return sent;
}

test('applying it edits the version of the file that is open', async () => {
	const { documentChanges } = await run(TEXT);
	const [change] = documentChanges;
	assert.equal(change.textDocument.version, 3);
	assert.equal(change.edits.length, 2);
	assert.match(
		change.edits[0].newText,
		/ignore: fatherland-motherland -- a title/
	);
});

test('nothing happens if the line has changed since, or there is no reason', async () => {
	assert.equal(await run('Something else.\n'), undefined);
	assert.equal(await run(TEXT, '  '), undefined);
});

test('a finding that moved while the reason was typed is still ignored', async () => {
	const { documentChanges } = await run(`New line.\n\n${TEXT}`);
	const [change] = documentChanges;
	assert.equal(change.edits[0].range.start.line, 2);
	assert.equal(
		await run(`New.\n\n${TEXT}${TEXT}`),
		undefined,
		'two such lines: which one?'
	);
});
