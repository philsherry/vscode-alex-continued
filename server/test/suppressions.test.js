'use strict';
// Findings are silenced by one pair of comments, with a reason. alex's own
// comments are switched off, so there is one way to do it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AlexVSCode } = require('../out/alexVSCode');

const WORD = 'I miss my motherland.';
const IGNORE =
	'<!--alex ignore: fatherland-motherland -- it is the name of a novel-->';
const BARE = '<!--alex ignore: fatherland-motherland-->';
const RESUME = '<!--alex resume: fatherland-motherland-->';

async function check(lines, languageId = 'markdown') {
	const linter = new AlexVSCode({});
	await linter.run({ languageId, getText: () => lines.join('\n') + '\n' });
	return linter.messages.map((m) => [m.range.start.line + 1, m.ruleId]);
}
const found = (line) => [line, 'fatherland-motherland'];
const comment = (line) => [line, 'ignore-comment'];

test('ignore: with a reason, and resume:, silence what is between them', async () => {
	assert.deepEqual(await check([IGNORE, WORD, '', WORD, RESUME, '', WORD]), [
		found(7),
	]);
});

test('only the named rule is silenced, and several can be named', async () => {
	const [[, master]] = await check(['The master.']);
	const both = 'The master of my motherland.';
	assert.deepEqual(await check([IGNORE, both, RESUME]), [[2, master]]);
	assert.deepEqual(
		await check([
			`<!--alex ignore: fatherland-motherland, ${master} -- a quoted title-->`,
			both,
			`<!--alex resume: fatherland-motherland ${master}-->`,
		]),
		[]
	);
});

test('without a reason nothing is silenced, and the comment is reported', async () => {
	assert.deepEqual(await check([BARE, WORD, RESUME]), [comment(1), found(2)]);
	assert.deepEqual(
		await check([
			'<!--alex ignore: fatherland-motherland -- -->',
			WORD,
			RESUME,
		]),
		[comment(1), found(2)]
	);
});

test('without a resume: nothing is silenced, and the comment is reported', async () => {
	assert.deepEqual(await check([IGNORE, WORD]), [comment(1), found(2)]);
});

test('ignore: and resume: have to name something', async () => {
	assert.deepEqual(await check(['<!--alex ignore: -- why-->', WORD]), [
		comment(1),
		found(2),
	]);
});

test('a resume: on its own is reported', async () => {
	assert.deepEqual(await check([RESUME]), [comment(1)]);
});

test('the comments alex has built in silence nothing, and are reported', async () => {
	for (const old of [
		'ignore',
		'ignore fatherland-motherland',
		'disable fatherland-motherland',
		'enable fatherland-motherland',
		'ignore : fatherland-motherland',
	]) {
		assert.deepEqual(
			await check([`<!--alex ${old}-->`, WORD]),
			[comment(1), found(2)],
			old
		);
	}
});

test('what the report says can be read aloud, and says what to write', async () => {
	const linter = new AlexVSCode({});
	await linter.run({
		languageId: 'markdown',
		getText: () => '<!--alex disable fatherland-motherland-->\n',
	});
	assert.equal(
		linter.messages[0].message.result,
		'This comment does nothing. Use <!--alex ignore: name--> and <!--alex resume: name-->, with the reason after -- in the first.'
	);
});

test('comments shown as code are neither obeyed nor reported', async () => {
	assert.deepEqual(
		await check([
			'```markdown',
			'<!--alex disable x-->',
			'```',
			'',
			`Write \`${IGNORE}\` here.`,
		]),
		[]
	);
});

test('plain text has no comments to obey or report', async () => {
	const lines = ['<!--alex ignore: x-->', 'The master.'];
	const found = (await check(lines, 'plaintext')).map((f) => f[0]);
	assert.ok(found.includes(2));
	assert.ok(
		!(await check(lines, 'plaintext')).some((f) => f[1] === 'ignore-comment')
	);
});
