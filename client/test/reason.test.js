'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');

const { reasonProblem } = require('../out/reason');

test('a reason must say something, and must not end the comment', () => {
	assert.equal(reasonProblem('the name of a novel'), undefined);
	assert.equal(reasonProblem('  '), 'Say why, or press Escape to cancel.');
	assert.equal(
		reasonProblem('a --> b'),
		'Leave out "-->", which ends the comment.'
	);
});
