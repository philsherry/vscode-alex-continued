'use strict';

// Drives the compiled language server over stdio, as an editor does, using
// the sequence that used to crash it: a lint is in flight, a second is
// queued, then the file is closed before the queued lint runs.
//
// The other tests use a stand-in for the document manager. This one runs the
// real server, so it catches a break in how the pieces fit together.
// `npm run test:unit` builds `server/out` first.

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const serverPath = path.join(__dirname, '..', 'out', 'server.js');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SETTINGS = {
	noBinary: false,
	profanitySureness: 'maybe',
	strategy: 'onType',
};

async function initialize(editor) {
	const result = await Promise.race([
		editor.request('initialize', {
			capabilities: {
				workspace: { configuration: true, workspaceFolders: true },
			},
			processId: process.pid,
			rootUri: null,
		}),
		sleep(10_000).then(() => 'timeout'),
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

// A minimal editor: speaks JSON-RPC to the server and answers its questions.
function startEditor({ refuseRegistration = false } = {}) {
	const child = spawn(process.execPath, [serverPath, '--stdio'], {
		stdio: ['pipe', 'pipe', 'pipe'],
	});
	const editor = {
		child,
		exited: null,
		heldConfigRequests: [],
		holdConfig: true,
		logged: [],
		published: [],
		stderr: '',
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
		for (const held of editor.heldConfigRequests.splice(0)) {
			answerConfig(held);
		}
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
			if (headerEnd === -1) {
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
				} else if (
					refuseRegistration &&
					message.method === 'client/registerCapability'
				) {
					send({
						error: { code: -32_603, message: 'registration refused' },
						id: message.id,
					});
				} else {
					send({ id: message.id, result: null });
				}
			} else if (message.method === 'window/logMessage') {
				editor.logged.push(message.params.message);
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

test('the server survives a file closed while its lint was queued', async () => {
	const editor = startEditor();
	try {
		await initialize(editor);
		const uri = 'file:///project/notes.md';

		// A lint starts and waits on the editor for settings...
		editor.notify('textDocument/didOpen', {
			textDocument: {
				languageId: 'markdown',
				text: 'He is an addict.',
				uri,
				version: 1,
			},
		});
		await sleep(200);
		// ...a second lint is queued behind it...
		editor.notify('textDocument/didChange', {
			contentChanges: [{ text: 'She is an addict.' }],
			textDocument: { uri, version: 2 },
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
				languageId: 'markdown',
				text: 'He is an addict.',
				uri,
				version: 1,
			},
		});
		editor.notify('textDocument/didClose', { textDocument: { uri } });
		editor.notify('textDocument/didOpen', {
			textDocument: {
				languageId: 'markdown',
				text: 'Disabled people wrote this.',
				uri: 'file:///project/again.md',
				version: 1,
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
			published.at(-1).diagnostics.map((d) => d.code),
			['invalid']
		);
	} finally {
		editor.child.kill();
	}
});

test('the server carries on if the editor refuses a registration', async () => {
	const editor = startEditor({ refuseRegistration: true });
	try {
		await initialize(editor);
		await sleep(500);

		assert.equal(
			editor.exited,
			null,
			'the server exited: ' + editor.stderr.slice(-600)
		);
		assert.match(
			editor.stderr + editor.logged.join('\n'),
			/registration error/
		);
		assert.equal(await shutdown(editor), 'ok');
	} finally {
		editor.child.kill();
	}
});
