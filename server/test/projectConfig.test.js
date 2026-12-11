'use strict';

// How a project's config combines with the VS Code settings when a file is
// linted. These go through the real linter, so they show what a user would
// see: which findings appear.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');
const { TextDocument } = require('vscode-languageserver-textdocument');

const { AlexVSCode } = require('../out/alexVSCode');
const { executeLinter } = require('../out/linter');
const { fakeDocManager } = require('./fakeDocManager');

const TEXT = 'Why do disabled people need that? Fuck that, just do it.';
const roots = [];

test.after(() => {
	for (const root of roots) {
		fs.rmSync(root, { force: true, recursive: true });
	}
});

const DEFAULT_SETTINGS = { profanitySureness: 'maybe' };

// Lint TEXT in a project built from { 'relative/path': 'contents' }, with the
// given VS Code settings. Returns the words that were flagged.
async function lint(files, settings = DEFAULT_SETTINGS, text = TEXT) {
	const doc = 'doc.txt';
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alex-lint-'));
	roots.push(root);
	for (const [name, contents] of Object.entries(files)) {
		const file = path.join(root, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, contents);
	}
	const uri = pathToFileURL(path.join(root, doc)).href;
	const document = TextDocument.create(uri, 'plaintext', 1, text);
	const docManager = fakeDocManager({ upToDate: document });
	docManager.getDocumentSettings = () => Promise.resolve(settings);
	await executeLinter(document, docManager);
	return {
		calls: docManager.calls,
		count: (docManager.calls.diagnostics || []).length,
		words: (docManager.calls.diagnostics || []).map(
			(d) => (d.message.match(/"([^"]+)"/) || [])[1]
		),
	};
}

test('with no project config, the VS Code settings decide', async () => {
	const { words } = await lint({});
	assert.ok(words.includes('disabled'));
	assert.ok(words.includes('Fuck'));
});

test('an .alexrc.yaml that allows a rule removes that finding', async () => {
	const { words } = await lint({ '.alexrc.yaml': 'allow:\n  - invalid\n' });
	assert.ok(
		!words.includes('disabled'),
		'"disabled" is rule "invalid", so it is allowed'
	);
	assert.ok(words.includes('Fuck'), 'other findings remain');
});

test('allowing the word itself does nothing when the rule ID differs', async () => {
	// "disabled" is reported under the rule "invalid", so this config is a
	// mistake that the docs warn about. Pin the behaviour so it is noticed
	// if alex ever changes it.
	const { words } = await lint({ '.alexrc.yaml': 'allow:\n  - disabled\n' });
	assert.ok(words.includes('disabled'));
});

// "damn" gives two findings at sureness 0 and 1, and one at sureness 2, so
// the count shows which level was really used.
const MILD = 'He said damn again.';

test('a project profanitySureness wins over the VS Code setting', async () => {
	const settingsOnly = await lint({}, { profanitySureness: 'maybe' }, MILD);
	const projectStricter = await lint(
		{ '.alexrc.yaml': 'profanitySureness: 2\n' },
		{ profanitySureness: 'maybe' },
		MILD
	);
	assert.equal(settingsOnly.count, 2);
	assert.equal(
		projectStricter.count,
		1,
		'the project config said "likely" only'
	);
});

test('a project profanitySureness can also ask for more than the setting', async () => {
	const settingsOnly = await lint({}, { profanitySureness: 'likely' }, MILD);
	const projectLooser = await lint(
		{ '.alexrc.yaml': 'profanitySureness: 1\n' },
		{ profanitySureness: 'likely' },
		MILD
	);
	assert.equal(settingsOnly.count, 1);
	assert.equal(projectLooser.count, 2);
});

test('the VS Code setting names map to numbers', () => {
	assert.equal(
		new AlexVSCode({ profanitySureness: 'unlikely' }).settings
			.profanitySureness,
		0
	);
	assert.equal(
		new AlexVSCode({ profanitySureness: 'maybe' }).settings.profanitySureness,
		1
	);
	assert.equal(
		new AlexVSCode({ profanitySureness: 'likely' }).settings.profanitySureness,
		2
	);
});

test('a config file number is kept as it is', () => {
	assert.equal(
		new AlexVSCode({ profanitySureness: 0 }).settings.profanitySureness,
		0
	);
	assert.equal(
		new AlexVSCode({ profanitySureness: 2 }).settings.profanitySureness,
		2
	);
});

test('an unknown profanitySureness is dropped, not turned into -1', () => {
	assert.equal(
		new AlexVSCode({ profanitySureness: 'sometimes' }).settings
			.profanitySureness,
		undefined
	);
	assert.equal(new AlexVSCode({}).settings.profanitySureness, undefined);
});

test('a file matched by .alexignore is not linted at all', async () => {
	const { calls, words } = await lint({ '.alexignore': 'doc.txt\n' });
	assert.deepEqual(words, []);
	assert.equal(calls.diagnostics, undefined, 'no diagnostics were produced');
	assert.ok(calls.includes('resetDiagnostics'), 'old diagnostics were cleared');
	assert.ok(!calls.includes('getNewTaskId'), 'no lint was started');
});

test('a file not matched by .alexignore is linted', async () => {
	const { words } = await lint({ '.alexignore': 'other.txt\n' });
	assert.ok(words.includes('disabled'));
});

test('a broken config does not stop the file being linted', async () => {
	const originalError = console.error;
	const logged = [];
	console.error = (...args) => {
		logged.push(args.join(' '));
	};
	try {
		const { words } = await lint({ '.alexrc.yaml': 'allow: [unclosed\n' });
		assert.ok(words.includes('disabled'), 'settings still apply');
	} finally {
		console.error = originalError;
	}
	assert.ok(
		logged.some((line) => line.includes('config error')),
		'the problem was logged'
	);
});

test('a skipped JavaScript config is announced once, however many times the file is linted', async () => {
	const { executeLinter } = require('../out/linter');
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alex-skipped-'));
	roots.push(root);
	fs.writeFileSync(path.join(root, '.alexrc.js'), 'module.exports = {}');
	const file = path.join(root, 'doc.md');
	fs.writeFileSync(file, 'Nothing odd here.');
	const doc = TextDocument.create(
		pathToFileURL(file).href,
		'markdown',
		1,
		'Nothing odd here.'
	);
	const docManager = fakeDocManager({ upToDate: doc });

	await executeLinter(doc, docManager);
	await executeLinter(doc, docManager);

	assert.equal(docManager.warnings.length, 1);
	assert.match(docManager.warnings[0], /\.alexrc\.js/);
	assert.match(docManager.warnings[0], /\.alexrc\.yaml/);
});
