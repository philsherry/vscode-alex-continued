#!/usr/bin/env node
/**
 * check.cjs: confirm the release metadata agrees before tagging.
 *
 * Checks that the first versioned heading in CHANGELOG.md matches the version
 * in package.json, carries a date, and has a body. The release workflow runs
 * this before it tags, and `npm run release:check` runs it locally.
 *
 * Plain CommonJS, so it runs with `node` alone.
 */

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const { version } = JSON.parse(
	fs.readFileSync(path.join(root, 'package.json'), 'utf8')
);
const lines = fs
	.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')
	.split('\n');

const problems = [];
const headingIndex = lines.findIndex((line) => /^## \[\d/.test(line));

if (headingIndex === -1) {
	problems.push(
		'CHANGELOG.md has no versioned heading such as "## [1.2.3] - 2026-01-31"'
	);
} else {
	const heading = lines[headingIndex];
	const match = /^## \[(\d+\.\d+\.\d+[^\]]*)\] - (\d{4}-\d{2}-\d{2})$/.exec(
		heading
	);
	if (!match) {
		problems.push(
			`The first versioned heading "${heading}" should look like "## [1.2.3] - 2026-01-31"`
		);
	} else if (match[1] !== version) {
		problems.push(
			`package.json is at ${version} but the first CHANGELOG.md heading is ${match[1]}`
		);
	}

	let end = lines.length;
	for (let i = headingIndex + 1; i < lines.length; i += 1) {
		if (lines[i].startsWith('## [')) {
			end = i;
			break;
		}
	}
	if (
		!lines
			.slice(headingIndex + 1, end)
			.join('')
			.trim()
	) {
		problems.push(`The CHANGELOG.md section for ${version} is empty`);
	}
}

if (problems.length) {
	for (const problem of problems) {
		console.error(`release check: ${problem}`);
	}
	process.exit(1);
}

console.log(`release check: ${version} is consistent with CHANGELOG.md`);
