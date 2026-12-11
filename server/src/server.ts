import { TextDocument, TextEdit } from 'vscode-languageserver-textdocument';
import {
	CodeAction,
	CodeActionKind,
	CodeActionParams,
	createConnection,
	DidChangeConfigurationNotification,
	DidSaveTextDocumentNotification,
	DocumentFormattingParams,
	ExecuteCommandParams,
	NotificationType,
	ProposedFeatures,
	TextDocumentChangeEvent,
	TextDocumentSyncKind,
} from 'vscode-languageserver/node';

import {
	provideIgnoreCodeActions,
	provideQuickFixCodeActions,
} from './codeActions';
import { DocumentManager } from './DocumentManager';
import { commands } from './linter';
// const { performance } = require('perf_hooks');

// Active Document notifications to language server
interface ActiveDocumentNotificationParams {
	uri: string;
}
export const ActiveDocumentNotificationType =
	new NotificationType<ActiveDocumentNotificationParams>(
		'alexLinter/activeDocument'
	);

// Create a connection for the server. The connection uses Node's IPC as a transport.
// Also include all preview / proposed LSP features.
const connection = createConnection(ProposedFeatures.all);

// Doc manager is a live instance managing the extension all along its execution
const docManager = new DocumentManager(connection);

let lastChangeConfigEventReceived: number;
const delayBeforeLintAgainAfterConfigUpdate = 1500;

connection.onInitialize(() => {
	return {
		capabilities: {
			codeActionProvider: {
				codeActionKinds: [CodeActionKind.QuickFix],
			},
			documentFormattingProvider: true,
			executeCommandProvider: {
				commands: commands.map((command) => command.command),
				dynamicRegistration: true,
			},
			textDocumentSync: {
				change: TextDocumentSyncKind.Incremental,
				openClose: true,
				willSaveWaitUntil: true,
			},
		},
	};
});

// Register workspace actions when server is initialized
connection.onInitialized(async () => {
	// Register for the client notifications we can use
	// not awaited yet, so this catches only errors thrown at once
	// eslint-disable-next-line sonarjs/no-try-promise -- awaiting changes behaviour
	try {
		connection.client.register(DidChangeConfigurationNotification.type);
	} catch (error) {
		if (error instanceof Error) {
			// If error, send notification to client
			throw new Error(
				'VsCode Alex Linter "DidChangeConfigurationNotification" registration error: ' +
					error.message +
					'\n' +
					error.stack,
				{ cause: error }
			);
		}
	}
	// not awaited yet, so this catches only errors thrown at once
	// eslint-disable-next-line sonarjs/no-try-promise -- awaiting changes behaviour
	try {
		connection.client.register(DidSaveTextDocumentNotification.type);
	} catch (error) {
		if (error instanceof Error) {
			// If error, send notification to client
			throw new Error(
				'VsCode Alex Linter "DidSaveTextDocumentNotification" registration error: ' +
					error.message +
					'\n' +
					error.stack,
				{ cause: error }
			);
		}
	}
});

// Lint again all opened documents in configuration changed
// wait N seconds in case a new config change arrive, run just after the last one
connection.onDidChangeConfiguration(async () => {
	lastChangeConfigEventReceived = performance.now();
	setTimeout(async () => {
		if (
			performance.now() - lastChangeConfigEventReceived <=
			delayBeforeLintAgainAfterConfigUpdate
		) {
			return;
		}

		// Reset all cached document settings
		docManager.removeDocumentSettings('all');
		// Revalidate all open text documents
		for (const doc of docManager.documents.all()) {
			const settings = await docManager.getDocumentSettings(doc.uri);
			if (settings?.strategy === 'user') {
				await resetDiagnostics(doc.uri);
				continue;
			}
			await docManager.validateTextDocument(doc);
		}
	}, delayBeforeLintAgainAfterConfigUpdate);
});

// Handle command requests from client
connection.onExecuteCommand(async (params: ExecuteCommandParams) => {
	await docManager.executeCommand(params);
});

// Handle formatting request from client
connection.onDocumentFormatting(
	async (params: DocumentFormattingParams): Promise<TextEdit[]> => {
		const { textDocument } = params;
		const settings = await docManager.getDocumentSettings(textDocument.uri);
		if (settings?.strategy === 'user') {
			throw undefined;
		}
		const document = docManager.getDocumentFromUri(textDocument.uri);
		const textEdits: TextEdit[] = await docManager.formatTextDocument(document);
		// If document has been updated, lint again the sources
		if (textEdits.length > 0) {
			setTimeout(async () => {
				const documentUpdated = docManager.getDocumentFromUri(textDocument.uri);
				await docManager.validateTextDocument(documentUpdated);
			}, 500);
		}
		return textEdits;
	}
);

// Manage to provide code actions (QuickFixes) when the user selects a part of the source code containing diagnostics
connection.onCodeAction(
	async (codeActionParams: CodeActionParams): Promise<CodeAction[]> => {
		if (codeActionParams.context.diagnostics.length === 0) {
			return [];
		}
		const document = docManager.getDocumentFromUri(
			codeActionParams.textDocument.uri
		);
		if (document == null) {
			return [];
		}
		const docQuickFixes: any = docManager.getDocQuickFixes(
			codeActionParams.textDocument.uri
		);
		return [
			...provideQuickFixCodeActions(document, codeActionParams, docQuickFixes),
			...provideIgnoreCodeActions(
				document,
				codeActionParams.context.diagnostics
			),
		];
	}
);

// Notification from client that active window has changed
connection.onNotification(ActiveDocumentNotificationType, (params) => {
	docManager.setCurrentDocumentUri(params.uri);
});

// Lint text document on open
docManager.documents.onDidOpen(async (event) => {
	const textDocument: TextDocument = docManager.getDocumentFromUri(
		event.document.uri,
		true
	);
	const settings = await docManager.getDocumentSettings(textDocument.uri);
	if (settings?.strategy === 'user') {
		return;
	}
	await docManager.validateTextDocument(textDocument);
});

// The content of a text document has changed. This event is emitted
// when the text document first opened or when its content has changed.
docManager.documents.onDidChangeContent(
	async (change: TextDocumentChangeEvent<TextDocument>) => {
		const settings = await docManager.getDocumentSettings(change.document.uri);
		if (settings?.strategy === 'user') {
			return;
		}
		docManager.setCurrentDocumentUri(change.document.uri);
		if (settings?.strategy === 'onType') {
			await docManager.validateTextDocument(change.document);
		}
	}
);

// Lint on save if it has been configured
docManager.documents.onDidSave(async (event) => {
	const textDocument: TextDocument = docManager.getDocumentFromUri(
		event.document.uri,
		true
	);
	const settings = await docManager.getDocumentSettings(textDocument.uri);
	if (settings?.strategy === 'user') {
		// Open question: should saving a document reset the diagnostics?
		// await resetDiagnostics(textDocument.uri);
		return;
	}
	if (settings?.strategy === 'onSave') {
		await docManager.validateTextDocument(textDocument);
	}
});

// Only keep settings for open documents
docManager.documents.onDidClose(async (event) => {
	await resetDiagnostics(event.document.uri);
});

async function resetDiagnostics(documentUri: string) {
	await docManager.resetDiagnostics(documentUri);
	docManager.removeDocumentSettings(documentUri);
}

// Make the text document manager listen on the connection
// for open, change and close text document events
docManager.documents.listen(connection);

// Listen on the connection
connection.listen();
