'use strict';

// The sample projects in examples/ are what the README and the hand-test
// instructions point people at, so they have to do what they say.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');
const { TextDocument } = require('vscode-languageserver-textdocument');

const { AlexVSCode } = require('../out/alexVSCode');
const { executeLinter } = require('../out/linter');
const { fakeDocManager } = require('./fakeDocManager');

const EXAMPLE = path.join(__dirname, '..', '..', 'examples', 'project-config');

async function lint(relative) {
	const file = path.join(EXAMPLE, relative);
	const document = TextDocument.create(
		pathToFileURL(file).href,
		'markdown',
		1,
		fs.readFileSync(file, 'utf8')
	);
	const docManager = fakeDocManager({ upToDate: document });
	// The VS Code setting is the loosest, so the project file has to be what
	// changes the result.
	docManager.getDocumentSettings = () =>
		Promise.resolve({ profanitySureness: 'unlikely' });
	await executeLinter(document, docManager);
	return (docManager.calls.diagnostics || []).map(
		(d) => (d.message.match(/"([^"]+)"/) || [])[1]
	);
}

test('project-config/notes.md: the allowed rule is quiet and others still flag', async () => {
	const words = await lint('notes.md');
	assert.ok(!words.includes('disabled'), 'invalid is allowed by .alexrc.yaml');
	assert.ok(words.includes('master'), 'other rules still apply');
});

test('project-config/drafts/scratch.md: .alexignore silences the file', async () => {
	assert.deepEqual(await lint('drafts/scratch.md'), []);
});

test('example.md: the comments work, and only silence what is between them', async () => {
	const file = path.join(__dirname, '..', '..', 'example.md');
	const source = fs.readFileSync(file, 'utf8');
	const linter = new AlexVSCode({});
	await linter.run({ getText: () => source, languageId: 'markdown' });
	const rules = linter.messages.map((m) => m.ruleId);
	assert.ok(
		!rules.includes('ignore-comment'),
		'no comment in the example is broken'
	);
	// Flagged: the first paragraph, and before and after the comments
	const flagged = linter.messages
		.filter((m) => m.ruleId === 'fatherland-motherland')
		.map((m) => source.split('\n')[m.range.start.line]);
	assert.equal(flagged.length, 3);
	assert.ok(flagged.every((line) => !line.startsWith('Between the comments')));
});
