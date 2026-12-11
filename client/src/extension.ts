import * as path from 'node:path';
import {
	commands,
	ExtensionContext,
	extensions,
	window,
	workspace,
} from 'vscode';
import {
	LanguageClient,
	LanguageClientOptions,
	ServerOptions,
	TransportKind,
} from 'vscode-languageclient/node';

import {
	CONFLICT_MESSAGE,
	isOriginalInstalled,
	ORIGINAL_EXTENSION_ID,
} from './conflict';
import { reasonProblem } from './reason';

// The language client creates the diagnostic collection with this name. The
// extension must not create one as well: VS Code warns when a name is used twice.
const DIAGNOSTICS_COLLECTION_NAME = 'AlexLinter';

let client: LanguageClient;

export function activate(context: ExtensionContext) {
	// Tell the user before the clash fails with a message that does not say why
	if (isOriginalInstalled((id) => extensions.getExtension(id))) {
		const showExtension = 'Show the original extension';
		void window
			.showWarningMessage(CONFLICT_MESSAGE, showExtension)
			.then((choice) => {
				if (choice === showExtension) {
					void commands.executeCommand(
						'workbench.extensions.search',
						`@installed ${ORIGINAL_EXTENSION_ID}`
					);
				}
			});
	}

	///////////////////////////////////////////////
	/////////////// Server + client ///////////////
	///////////////////////////////////////////////

	// The server is implemented in node
	const serverModule = context.asAbsolutePath(
		path.join('server', 'out', 'server.js')
	);
	// If the extension is launched in debug mode then the debug server options are used
	// Otherwise the run options are used
	const serverOptions: ServerOptions = {
		debug: {
			module: serverModule,
			options: {
				env: { DEBUG: 'vscode-alex-linter,npm-alex-linter' },
				execArgv: ['--nolazy', '--inspect=6009'],
			},
			transport: TransportKind.ipc,
		},
		run: { module: serverModule, transport: TransportKind.ipc },
	};
	// Options to control the language client
	const clientOptions: LanguageClientOptions = {
		diagnosticCollectionName: DIAGNOSTICS_COLLECTION_NAME,
		// Register the server for plain text, markdown, and latex documents
		documentSelector: [
			{ language: 'plaintext', scheme: 'file' },
			{ language: 'markdown', scheme: 'file' },
			{ language: 'latex', scheme: 'file' },
		],
		progressOnInitialization: true,
		synchronize: {
			// Notify the server about file changes to '.clientrc files contained in the workspace
			fileEvents: workspace.createFileSystemWatcher('**/.clientrc'),
		},
	};
	// Create the language client and start the client.
	client = new LanguageClient(
		'alexLinter',
		'Alex Linter',
		serverOptions,
		clientOptions
	);

	// The ignore quick fixes run this: ask why, then let the server write the comments
	context.subscriptions.push(
		commands.registerCommand(
			'alex-linter.ignore',
			async (...target: unknown[]) => {
				const reason = await window.showInputBox({
					ignoreFocusOut: true,
					prompt: 'Why ignore this?',
					title: `Ignore "${target[3]}"`,
					validateInput: reasonProblem,
				});
				if (reason !== undefined) {
					await commands.executeCommand(
						'alex-linter.insertIgnore',
						...target,
						reason
					);
				}
			}
		)
	);

	// Start the client. This will also launch the server. It comes after the
	// command, so the command is still disposed of if starting fails
	// eslint-disable-next-line unicorn/prefer-single-call -- the order matters
	context.subscriptions.push(client.start());
}

// Stop client when extension is deactivated
export function deactivate(): Thenable<void> {
	return client.stop();
}
