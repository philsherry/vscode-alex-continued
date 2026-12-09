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

// A stand-in for DocumentManager that records what the code asks of it.
function fakeDocManager({ upToDate }) {
    const calls = [];
    const record = (name, result) => (...args) => {
        calls.push(name);
        return result === undefined ? undefined : typeof result === 'function' ? result(...args) : result;
    };
    return {
        calls,
        getUpToDateTextDocument: () => upToDate,
        resetDiagnostics: record('resetDiagnostics', Promise.resolve()),
        getNewTaskId: record('getNewTaskId', 1),
        getDocumentSettings: record('getDocumentSettings', Promise.resolve({ profanitySureness: 'maybe' })),
        setDocLinter: record('setDocLinter'),
        setDocQuickFixes: record('setDocQuickFixes'),
        updateDiagnostics: record('updateDiagnostics', (_uri, diagnostics) => {
            calls.diagnostics = diagnostics;
            return Promise.resolve();
        }),
        connection: {
            sendNotification: record('sendNotification'),
            workspace: { applyEdit: record('applyEdit', Promise.resolve({ applied: true })) }
        }
    };
}

const queued = TextDocument.create('file:///project/notes.md', 'markdown', 1, 'He is an addict.');

test('executeLinter: a document closed while queued is skipped, not a crash', async () => {
    const docManager = fakeDocManager({ upToDate: undefined });

    const edits = await executeLinter(queued, docManager);

    assert.deepEqual(edits, []);
    // It stopped before doing any work for a document that is gone
    assert.deepEqual(docManager.calls, []);
});

test('executeLinter: a document closed while queued is skipped when formatting too', async () => {
    const docManager = fakeDocManager({ upToDate: undefined });

    const edits = await executeLinter(queued, docManager, { fix: false, format: true });

    assert.deepEqual(edits, []);
    assert.deepEqual(docManager.calls, []);
});

test('executeLinter: control, a document that is still open is linted', async () => {
    const docManager = fakeDocManager({ upToDate: queued });

    await executeLinter(queued, docManager);

    assert.ok(docManager.calls.includes('updateDiagnostics'), 'diagnostics were published');
    assert.ok(docManager.calls.diagnostics.length > 0, 'alex found something to report');
});

test('applyTextDocumentEditOnWorkspace: a document that has gone applies no edit', async () => {
    const docManager = fakeDocManager({ upToDate: undefined });
    const diagnostic = { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 2 } }, message: 'x' };

    await assert.doesNotReject(() => applyTextDocumentEditOnWorkspace(docManager, queued, diagnostic, 'They'));

    assert.ok(!docManager.calls.includes('applyEdit'), 'no edit was sent to the editor');
});

test('applyTextDocumentEditOnWorkspace: control, an open document gets its edit', async () => {
    const docManager = fakeDocManager({ upToDate: queued });
    const diagnostic = { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 2 } }, message: 'x' };

    await applyTextDocumentEditOnWorkspace(docManager, queued, diagnostic, 'They');

    assert.ok(docManager.calls.includes('applyEdit'), 'the edit was sent to the editor');
});
