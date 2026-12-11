'use strict';

// Tests for reading a project's .alexrc, package.json "alex" field and
// .alexignore. Each test builds a small project in a temporary folder.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { loadProjectConfig } = require('../out/alexConfig');

const roots = [];

// Build a project from { 'relative/path': 'contents' } and return helpers.
function project(files) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alex-config-'));
	roots.push(root);
	for (const [name, contents] of Object.entries(files)) {
		const file = path.join(root, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, contents);
	}
	return {
		root,
		load: (doc) => loadProjectConfig(pathToFileURL(path.join(root, doc)).href),
	};
}

test.after(() => {
	for (const root of roots) {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

// ---------- config files ----------

test('no config anywhere: empty options, not ignored', () => {
	const p = project({ 'doc.md': '' });
	const config = p.load('doc.md');
	assert.deepEqual(config.options, {});
	assert.equal(config.ignored, false);
	assert.equal(config.configPath, undefined);
	assert.equal(config.error, undefined);
});

for (const name of ['.alexrc', '.alexrc.json', '.alexrc.yml', '.alexrc.yaml']) {
	test(`reads ${name}`, () => {
		const contents =
			name.endsWith('.yml') || name.endsWith('.yaml')
				? 'allow:\n  - invalid\nnoBinary: true\n'
				: '{ "allow": ["invalid"], "noBinary": true }';
		const p = project({ [name]: contents, 'doc.md': '' });
		const config = p.load('doc.md');
		assert.deepEqual(config.options, { allow: ['invalid'], noBinary: true });
		assert.equal(config.configPath, path.join(p.root, name));
		assert.equal(config.error, undefined);
	});
}

test('an .alexrc with no extension can hold YAML as well as JSON', () => {
	const p = project({ '.alexrc': 'profanitySureness: 2\n', 'doc.md': '' });
	assert.deepEqual(p.load('doc.md').options, { profanitySureness: 2 });
});

test('reads the "alex" field of package.json', () => {
	const p = project({
		'package.json': JSON.stringify({
			name: 'book',
			alex: { allow: ['invalid'] },
		}),
		'doc.md': '',
	});
	const config = p.load('doc.md');
	assert.deepEqual(config.options, { allow: ['invalid'] });
	assert.equal(config.configPath, path.join(p.root, 'package.json'));
});

test('a package.json without an "alex" field does not stop the search', () => {
	const p = project({
		'.alexrc.yaml': 'noBinary: true\n',
		'sub/package.json': JSON.stringify({ name: 'sub' }),
		'sub/doc.md': '',
	});
	const config = p.load('sub/doc.md');
	assert.deepEqual(config.options, { noBinary: true });
	assert.equal(config.configPath, path.join(p.root, '.alexrc.yaml'));
});

test('a broken package.json is ignored without an error', () => {
	const p = project({ 'package.json': '{ not json', 'doc.md': '' });
	const config = p.load('doc.md');
	assert.deepEqual(config.options, {});
	assert.equal(config.error, undefined);
});

test('the nearest config wins, and configs are not merged', () => {
	const p = project({
		'.alexrc.yaml': 'noBinary: true\nallow:\n  - invalid\n',
		'chapter/.alexrc.yaml': 'profanitySureness: 0\n',
		'chapter/doc.md': '',
	});
	const config = p.load('chapter/doc.md');
	assert.deepEqual(config.options, { profanitySureness: 0 });
	assert.equal(config.configPath, path.join(p.root, 'chapter', '.alexrc.yaml'));
});

test('a config in a parent folder applies to files in nested folders', () => {
	const p = project({ '.alexrc.yaml': 'noBinary: true\n', 'a/b/c/doc.md': '' });
	assert.deepEqual(p.load('a/b/c/doc.md').options, { noBinary: true });
});

test('in one folder, .alexrc is read before the other names', () => {
	const p = project({
		'.alexrc': '{ "noBinary": true }',
		'.alexrc.yaml': 'noBinary: false\n',
		'doc.md': '',
	});
	assert.deepEqual(p.load('doc.md').options, { noBinary: true });
});

test('in one folder, an .alexrc wins over package.json', () => {
	const p = project({
		'.alexrc.yaml': 'noBinary: true\n',
		'package.json': JSON.stringify({ alex: { noBinary: false } }),
		'doc.md': '',
	});
	assert.deepEqual(p.load('doc.md').options, { noBinary: true });
});

test('an empty config file means no options, not an error', () => {
	const p = project({ '.alexrc.yaml': '', 'doc.md': '' });
	const config = p.load('doc.md');
	assert.deepEqual(config.options, {});
	assert.equal(config.error, undefined);
	assert.equal(config.configPath, path.join(p.root, '.alexrc.yaml'));
});

test('invalid YAML is reported, not thrown, and gives no options', () => {
	const p = project({ '.alexrc.yaml': 'allow: [unclosed\n', 'doc.md': '' });
	const config = p.load('doc.md');
	assert.deepEqual(config.options, {});
	assert.equal(config.configPath, path.join(p.root, '.alexrc.yaml'));
	assert.match(config.error, /\.alexrc\.yaml/);
});

test('a config that is a list, not a mapping, is reported', () => {
	const p = project({ '.alexrc.yaml': '- invalid\n- nuts\n', 'doc.md': '' });
	const config = p.load('doc.md');
	assert.deepEqual(config.options, {});
	assert.match(config.error, /mapping/);
});

test('a broken config nearby does not fall back to a parent config', () => {
	const p = project({
		'.alexrc.yaml': 'noBinary: true\n',
		'chapter/.alexrc.yaml': 'allow: [unclosed\n',
		'chapter/doc.md': '',
	});
	const config = p.load('chapter/doc.md');
	assert.deepEqual(config.options, {});
	assert.ok(config.error);
});

test('.alexrc.js is never loaded or run', () => {
	const marker = path.join(os.tmpdir(), `alex-ran-${process.pid}`);
	const p = project({
		'.alexrc.js': `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran'); module.exports = { noBinary: true };`,
		'doc.md': '',
	});
	const config = p.load('doc.md');
	assert.deepEqual(config.options, {});
	assert.equal(
		fs.existsSync(marker),
		false,
		'the JavaScript config was not executed'
	);
});

test('a folder named like a config file is not read as one', () => {
	const p = project({ '.alexrc.yaml/readme.txt': 'x', 'doc.md': '' });
	const config = p.load('doc.md');
	assert.deepEqual(config.options, {});
	assert.equal(config.error, undefined);
});

test('an untitled document has no project to look in', () => {
	const config = loadProjectConfig('untitled:Untitled-1');
	assert.deepEqual(config, { options: {}, ignored: false });
});

// ---------- .alexignore ----------

test('.alexignore skips a file that matches a pattern', () => {
	const p = project({
		'.alexignore': 'drafts/\n*.tmp.md\n',
		'drafts/a.md': '',
		'b.tmp.md': '',
		'keep.md': '',
	});
	assert.equal(p.load('drafts/a.md').ignored, true);
	assert.equal(p.load('b.tmp.md').ignored, true);
	assert.equal(p.load('keep.md').ignored, false);
	assert.equal(p.load('keep.md').ignorePath, path.join(p.root, '.alexignore'));
});

test('.alexignore understands negation, like a .gitignore', () => {
	const p = project({
		'.alexignore': '*.md\n!keep.md\n',
		'a.md': '',
		'keep.md': '',
	});
	assert.equal(p.load('a.md').ignored, true);
	assert.equal(p.load('keep.md').ignored, false);
});

test('.alexignore ignores comments and blank lines', () => {
	const p = project({ '.alexignore': '# nothing here\n\n', 'a.md': '' });
	assert.equal(p.load('a.md').ignored, false);
});

test('an .alexignore in a parent folder applies to nested files', () => {
	const p = project({ '.alexignore': 'secret/\n', 'secret/deep/a.md': '' });
	assert.equal(p.load('secret/deep/a.md').ignored, true);
});

test('patterns are relative to the folder holding the .alexignore', () => {
	const p = project({
		'.alexignore': '/top.md\n',
		'top.md': '',
		'sub/top.md': '',
	});
	assert.equal(p.load('top.md').ignored, true);
	assert.equal(p.load('sub/top.md').ignored, false);
});

test('the nearest .alexignore is used, and ignore files are not merged', () => {
	const p = project({
		'.alexignore': 'a.md\n',
		'sub/.alexignore': 'b.md\n',
		'sub/a.md': '',
		'sub/b.md': '',
	});
	assert.equal(
		p.load('sub/a.md').ignored,
		false,
		'the parent pattern does not apply'
	);
	assert.equal(p.load('sub/b.md').ignored, true);
});

test('config and ignore are found independently', () => {
	const p = project({
		'.alexrc.yaml': 'noBinary: true\n',
		'sub/.alexignore': 'a.md\n',
		'sub/a.md': '',
	});
	const config = p.load('sub/a.md');
	assert.equal(config.ignored, true);
	assert.deepEqual(config.options, { noBinary: true });
});

test('a JavaScript config is reported as skipped, not run', () => {
	for (const name of ['.alexrc.js', '.alexrc.cjs', '.alexrc.mjs']) {
		const p = project({
			[name]: 'throw new Error("must not run")',
			'doc.md': '',
		});
		const result = p.load('doc.md');
		assert.equal(result.skippedPath, path.join(p.root, name));
		assert.deepEqual(result.options, {});
	}
});

test('a JavaScript config in a nearer folder is reported even when a supported one sits further up', () => {
	const p = project({
		'.alexrc.yaml': 'allow: [invalid]',
		'sub/.alexrc.js': 'module.exports = {}',
		'sub/doc.md': '',
	});
	const result = p.load('sub/doc.md');
	assert.equal(result.skippedPath, path.join(p.root, 'sub', '.alexrc.js'));
	assert.deepEqual(result.options, { allow: ['invalid'] });
});

test('no JavaScript config: nothing is reported as skipped', () => {
	const p = project({ '.alexrc.yaml': 'allow: [invalid]', 'doc.md': '' });
	assert.equal(p.load('doc.md').skippedPath, undefined);
});
