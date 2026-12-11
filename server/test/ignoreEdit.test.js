'use strict';
// Where the quick fixes put the comments that silence a finding.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ignoreEdits } = require('../out/ignoreEdit');
const { AlexVSCode } = require('../out/alexVSCode');

const NAME = 'fatherland-motherland';
const WORD = 'I miss my motherland.';
const IGNORE = `<!--alex ignore: ${NAME} -- a title-->`;
const RESUME = `<!--alex resume: ${NAME}-->`;

// Apply the insertions from the bottom up, so earlier positions still hold
function apply(text, edits) {
	const lines = text.split('\n');
	for (const { line, character, newText } of [...edits].reverse()) {
		const offset =
			lines.slice(0, line).join('\n').length + (line ? 1 : 0) + character;
		const whole = lines.join('\n');
		lines.splice(
			0,
			lines.length,
			...(whole.slice(0, offset) + newText + whole.slice(offset)).split('\n')
		);
	}
	return lines.join('\n');
}
const fix = (text, line, scope = 'here') => {
	const edits = ignoreEdits(text, line, NAME, 'a title', scope);
	return edits && apply(text, edits);
};
async function findings(text) {
	const linter = new AlexVSCode({});
	await linter.run({ languageId: 'markdown', getText: () => text });
	return linter.messages.map((m) => m.ruleId);
}

test('here: wraps the block of non-blank lines, and the finding goes', async () => {
	const result = fix(`Intro.\n\nOne.\n${WORD}\nThree.\n\nEnd.\n`, 3);
	assert.equal(
		result,
		`Intro.\n\n${IGNORE}\nOne.\n${WORD}\nThree.\n${RESUME}\n\nEnd.\n`
	);
	assert.deepEqual(await findings(result), []);
});

test('here: a whole list or table stays whole', () => {
	assert.equal(
		fix(`- one\n- ${WORD}\n`, 1),
		`${IGNORE}\n- one\n- ${WORD}\n${RESUME}\n`
	);
});

test('a file with no final newline, and CRLF line endings', async () => {
	assert.equal(fix(WORD, 0), `${IGNORE}\n${WORD}\n${RESUME}`);
	assert.equal(fix(`${WORD}\r\n`, 0), `${IGNORE}\r\n${WORD}\r\n${RESUME}\r\n`);
});

test('the comments take the indentation of the first line', async () => {
	const result = fix(`- item\n\n  ${WORD}\n`, 2);
	assert.equal(result, `- item\n\n  ${IGNORE}\n  ${WORD}\n  ${RESUME}\n`);
	assert.deepEqual(await findings(result), []);
});

test('file: covers everything after the front matter', async () => {
	const front = '---\ntitle: A\n---\n';
	const result = fix(`${front}\n${WORD}\n\n${WORD}\n`, 4, 'file');
	assert.equal(result, `${front}${IGNORE}\n\n${WORD}\n\n${WORD}\n${RESUME}\n`);
	assert.deepEqual(await findings(result), []);
});

test('here: never goes above the front matter', () => {
	assert.equal(
		fix(`---\ntitle: A\n---\n${WORD}\n`, 3),
		`---\ntitle: A\n---\n${IGNORE}\n${WORD}\n${RESUME}\n`
	);
});

test('nothing when the new pair would overlap one for the same name', () => {
	const pair = `${IGNORE}\nQuoted.\n${RESUME}`;
	assert.equal(fix(`${pair}\n\n${WORD}\n`, 4, 'file'), undefined);
	assert.equal(fix(`${pair}\n${WORD}\n`, 3), undefined);
	assert.equal(
		fix(`${IGNORE}\n\n${WORD}\n`, 2),
		undefined,
		'an ignore: with no resume:'
	);
});

test('here: a pair elsewhere in the file is no obstacle', async () => {
	const result = fix(`${IGNORE}\nQuoted.\n${RESUME}\n\n${WORD}\n`, 4);
	assert.deepEqual(await findings(result), []);
});

test('here: a list with blank lines between its items stays one list', async () => {
	for (const [one, two, three] of [
		['- one', `- ${WORD}`, '- three'],
		['1. one', `2. ${WORD}`, '3. three'],
	]) {
		const list = `${one}\n\n${two}\n${three}\n`;
		const expected = `Intro.\n\n${IGNORE}\n${list}${RESUME}\n\nOutro.\n`;
		assert.equal(fix(`Intro.\n\n${list}\nOutro.\n`, 4), expected);
		assert.deepEqual(await findings(expected), []);
	}
	const first = `- ${WORD}\n\n  More of the item.\n\n- two\n`;
	assert.equal(fix(first, 0), `${IGNORE}\n${first}${RESUME}\n`);
});

test('here: a fenced block with a blank line in it stays whole', async () => {
	const text = `\`\`\`\ncode a\n\ncode b\n\`\`\`\n${WORD}\n`;
	assert.equal(fix(text, 5), `${IGNORE}\n${text}${RESUME}\n`);
});

test('TOML front matter stays at the top', () => {
	const front = '+++\ntitle = "x"\n+++\n';
	assert.equal(
		fix(`${front}${WORD}\n`, 3, 'file'),
		`${front}${IGNORE}\n${WORD}\n${RESUME}\n`
	);
});

test('file: no indentation, even when the file starts with indented code', async () => {
	const result = fix(`    code\n\n${WORD}\n`, 2, 'file');
	assert.equal(result, `${IGNORE}\n    code\n\n${WORD}\n${RESUME}\n`);
	assert.deepEqual(await findings(result), []);
});
