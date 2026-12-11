'use strict';

// Regression tests for the language server crash:
//   TypeError: Cannot read properties of undefined (reading 'getText')
//
// `getUpToDateTextDocument` returns undefined when a file was closed,
// renamed or deleted while its lint was still queued. The code then went
// on to call `getText()` on it.
//
// These run against the compiled output, so build first (`npm run test:unit`
// does that).

const test = require('node:test');
const assert = require('node:assert/strict');
const { TextDocument } = require('vscode-languageserver-textdocument');

const { executeLinter } = require('../out/linter');
const { applyTextDocumentEditOnWorkspace } = require('../out/clientUtils');

const { fakeDocManager } = require('./fakeDocManager');

const queued = TextDocument.create(
	'file:///project/notes.md',
	'markdown',
	1,
	'He is an addict.'
);

test('executeLinter: a document closed while queued is skipped, not a crash', async () => {
	const docManager = fakeDocManager({ upToDate: undefined });

	const edits = await executeLinter(queued, docManager);

	assert.deepEqual(edits, []);
	// It stopped before doing any work for a document that is gone
	assert.deepEqual(docManager.calls, []);
});

test('executeLinter: a document closed while queued is skipped when formatting too', async () => {
	const docManager = fakeDocManager({ upToDate: undefined });

	const edits = await executeLinter(queued, docManager, {
		fix: false,
		format: true,
	});

	assert.deepEqual(edits, []);
	assert.deepEqual(docManager.calls, []);
});

test('executeLinter: control, a document that is still open is linted', async () => {
	const docManager = fakeDocManager({ upToDate: queued });

	await executeLinter(queued, docManager);

	assert.ok(
		docManager.calls.includes('updateDiagnostics'),
		'diagnostics were published'
	);
	assert.ok(
		docManager.calls.diagnostics.length > 0,
		'alex found something to report'
	);
});

test('applyTextDocumentEditOnWorkspace: a document that has gone applies no edit', async () => {
	const docManager = fakeDocManager({ upToDate: undefined });
	const diagnostic = {
		range: { start: { line: 0, character: 0 }, end: { line: 0, character: 2 } },
		message: 'x',
	};

	await assert.doesNotReject(() =>
		applyTextDocumentEditOnWorkspace(docManager, queued, diagnostic, 'They')
	);

	assert.ok(
		!docManager.calls.includes('applyEdit'),
		'no edit was sent to the editor'
	);
});

test('applyTextDocumentEditOnWorkspace: control, an open document gets its edit', async () => {
	const docManager = fakeDocManager({ upToDate: queued });
	const diagnostic = {
		range: { start: { line: 0, character: 0 }, end: { line: 0, character: 2 } },
		message: 'x',
	};

	await applyTextDocumentEditOnWorkspace(
		docManager,
		queued,
		diagnostic,
		'They'
	);

	assert.ok(
		docManager.calls.includes('applyEdit'),
		'the edit was sent to the editor'
	);
});

test("a diagnostic shows alex's rule ID, which is what goes in an allow list", async () => {
	const doc = TextDocument.create(
		'file:///project/rules.md',
		'markdown',
		1,
		'Disabled people wrote this.\n\nHe is an addict.'
	);
	const docManager = fakeDocManager({ upToDate: doc });

	await executeLinter(doc, docManager);

	const codes = docManager.diagnostics.map((d) => d.code).sort();
	assert.ok(
		['addict', 'he-she', 'invalid'].every((id) => codes.includes(id)),
		codes.join()
	);
	assert.ok(codes.every((code) => !String(code).startsWith('alexLintError')));
});

test('quick fixes stay with their own finding when one rule fires twice', async () => {
	const { provideQuickFixCodeActions } = require('../out/codeActions');
	const doc = TextDocument.create(
		'file:///project/twice.md',
		'markdown',
		1,
		'An addict here.\n\nAnother addict there.'
	);
	const docManager = fakeDocManager({ upToDate: doc });

	await executeLinter(doc, docManager);

	const fixes = docManager.quickFixes;
	const actionsFor = (d) =>
		provideQuickFixCodeActions(
			doc,
			{
				textDocument: { uri: doc.uri },
				range: d.range,
				context: { diagnostics: [d] },
			},
			fixes
		);
	const withFixes = docManager.diagnostics.filter(
		(d) => actionsFor(d).length > 0
	);

	// The same rule fired on both lines, and each line got its own fixes
	const onLine = (line) =>
		withFixes.filter((d) => d.code === 'addict' && d.range.start.line === line);
	assert.equal(onLine(0).length, 1);
	assert.equal(onLine(2).length, 1);
	assert.ok(
		actionsFor(onLine(0)[0]).every((a) => a.diagnostics[0] === onLine(0)[0])
	);
	assert.equal(Object.keys(fixes).length, withFixes.length);
});
