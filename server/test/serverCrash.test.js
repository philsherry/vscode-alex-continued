'use strict';

// Drives the compiled language server over stdio, as an editor does, using
// the sequence that used to crash it: a lint is in flight, a second is
// queued, then the file is closed before the queued lint runs.
//
// The other tests use a stand-in for the document manager. This one runs the
// real server, so it catches a break in how the pieces fit together.
// `npm run test:unit` builds `server/out` first.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

const serverPath = path.join(__dirname, '..', 'out', 'server.js');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SETTINGS = {
	strategy: 'onType',
	noBinary: false,
	profanitySureness: 'maybe',
};

// A minimal editor: speaks JSON-RPC to the server and answers its questions.
function startEditor() {
	const child = spawn(process.execPath, [serverPath, '--stdio'], {
		stdio: ['pipe', 'pipe', 'pipe'],
	});
	const editor = {
		child,
		stderr: '',
		exited: null,
		published: [],
		heldConfigRequests: [],
		holdConfig: true,
	};
	let nextId = 1;
	const pending = new Map();
	let buffer = Buffer.alloc(0);

	const send = (message) => {
		const body = JSON.stringify({ jsonrpc: '2.0', ...message });
		child.stdin.write(
			`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`
		);
	};
	const answerConfig = (message) =>
		send({
			id: message.id,
			result: (message.params.items || []).map(() => SETTINGS),
		});

	editor.request = (method, params) =>
		new Promise((resolve) => {
			const id = nextId++;
			pending.set(id, resolve);
			send({ id, method, params });
		});
	editor.notify = (method, params) => send({ method, params });
	editor.releaseConfig = () => {
		editor.holdConfig = false;
		editor.heldConfigRequests.splice(0).forEach(answerConfig);
	};

	child.stderr.on('data', (data) => {
		editor.stderr += data;
	});
	child.on('exit', (code, signal) => {
		editor.exited = { code, signal };
	});
	child.stdout.on('data', (chunk) => {
		buffer = Buffer.concat([buffer, chunk]);
		for (;;) {
			const headerEnd = buffer.indexOf('\r\n\r\n');
			if (headerEnd < 0) {
				return;
			}
			const length = Number(
				/Content-Length: (\d+)/i.exec(
					buffer.subarray(0, headerEnd).toString()
				)[1]
			);
			if (buffer.length < headerEnd + 4 + length) {
				return;
			}
			const message = JSON.parse(
				buffer.subarray(headerEnd + 4, headerEnd + 4 + length).toString()
			);
			buffer = buffer.subarray(headerEnd + 4 + length);

			if (message.id !== undefined && message.method) {
				// A request from the server to the editor
				if (message.method === 'workspace/configuration') {
					if (editor.holdConfig) {
						editor.heldConfigRequests.push(message);
					} else {
						answerConfig(message);
					}
				} else {
					send({ id: message.id, result: null });
				}
			} else if (message.method === 'textDocument/publishDiagnostics') {
				editor.published.push(message.params);
			} else if (message.id !== undefined && pending.has(message.id)) {
				pending.get(message.id)(message.result);
				pending.delete(message.id);
			}
		}
	});
	return editor;
}

async function initialize(editor) {
	const result = await Promise.race([
		editor.request('initialize', {
			processId: process.pid,
			rootUri: null,
			capabilities: {
				workspace: { configuration: true, workspaceFolders: true },
			},
		}),
		sleep(10000).then(() => 'timeout'),
	]);
	assert.notEqual(
		result,
		'timeout',
		'no reply to initialize. stderr: ' + editor.stderr.slice(-600)
	);
	editor.notify('initialized', {});
	await sleep(300);
}

async function shutdown(editor) {
	if (editor.exited) {
		return 'already exited';
	}
	const reply = await Promise.race([
		editor.request('shutdown', null).then(() => 'ok'),
		sleep(3000).then(() => 'timeout'),
	]);
	editor.notify('exit', null);
	await sleep(200);
	editor.child.kill();
	return reply;
}

test('the server survives a file closed while its lint was queued', async () => {
	const editor = startEditor();
	try {
		await initialize(editor);
		const uri = 'file:///project/notes.md';

		// A lint starts and waits on the editor for settings...
		editor.notify('textDocument/didOpen', {
			textDocument: {
				uri,
				languageId: 'markdown',
				version: 1,
				text: 'He is an addict.',
			},
		});
		await sleep(200);
		// ...a second lint is queued behind it...
		editor.notify('textDocument/didChange', {
			textDocument: { uri, version: 2 },
			contentChanges: [{ text: 'She is an addict.' }],
		});
		await sleep(200);
		// ...and the file is closed before the queued lint can run.
		editor.notify('textDocument/didClose', { textDocument: { uri } });
		await sleep(200);

		editor.releaseConfig();
		await sleep(1500);

		assert.equal(
			editor.exited,
			null,
			'the server exited: ' + JSON.stringify(editor.exited)
		);
		assert.doesNotMatch(editor.stderr, /TypeError/);
		assert.equal(await shutdown(editor), 'ok');
	} finally {
		editor.child.kill();
	}
});

test('the server still lints a file after that sequence', async () => {
	const editor = startEditor();
	try {
		await initialize(editor);
		editor.releaseConfig();
		const uri = 'file:///project/other.md';

		editor.notify('textDocument/didOpen', {
			textDocument: {
				uri,
				languageId: 'markdown',
				version: 1,
				text: 'He is an addict.',
			},
		});
		editor.notify('textDocument/didClose', { textDocument: { uri } });
		editor.notify('textDocument/didOpen', {
			textDocument: {
				uri: 'file:///project/again.md',
				languageId: 'markdown',
				version: 1,
				text: 'Disabled people wrote this.',
			},
		});
		await sleep(2000);

		assert.equal(editor.exited, null);
		// The server publishes after each lint, so the last message is the current state
		const published = editor.published.filter((p) =>
			p.uri.endsWith('again.md')
		);
		assert.ok(published.length > 0, 'nothing was published for again.md');
		assert.deepEqual(
			published[published.length - 1].diagnostics.map((d) => d.code),
			['invalid']
		);
	} finally {
		editor.child.kill();
	}
});
