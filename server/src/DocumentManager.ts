import { AlexOptions } from 'alex';
import {
	Connection,
	Diagnostic,
	ExecuteCommandParams,
	TextDocuments,
} from 'vscode-languageserver';
import {
	DocumentUri,
	TextDocument,
	TextEdit,
} from 'vscode-languageserver-textdocument';

import { AlexVSCode } from './alexVSCode';
import { applyIgnore, applyQuickFixes } from './codeActions';
import { executeLinter, QuickFixes } from './linter';

export type LintOptions = {
	fix?: boolean;
	force?: boolean;
	format?: boolean;
};

// Usable settings
export interface VsCodeAlexLinterSettings extends AlexOptions {
	strategy: string;
}

type Lint = { options?: LintOptions; uri: string };

// Documents manager
export class DocumentManager {
	// list of documents managed by the client
	documents: TextDocuments<TextDocument> = new TextDocuments(TextDocument);
	// connection to client
	connection: Connection;
	// Counter for job id
	currentTaskId: number = 0;

	// Cache the settings of all open documents
	private currentTextDocumentUri: DocumentUri = '';
	private documentSettings: Map<string, Thenable<VsCodeAlexLinterSettings>> =
		new Map();

	// Memory stored values
	private docLinters: Map<string, AlexVSCode> = new Map<string, AlexVSCode>();
	private docsDiagnostics: Map<string, Diagnostic[]> = new Map<
		string,
		Diagnostic[]
	>();
	private docsDiagsQuickFixes: Map<string, QuickFixes> = new Map<
		string,
		QuickFixes
	>();
	// Lint/fix queue
	private currentlyLinted: Lint[] = [];
	private queuedLints: Lint[] = [];

	// Initialize documentManager
	constructor(cnx: Connection) {
		this.connection = cnx;
	}

	// Cancels a document validation
	async cancelDocumentValidation(textDocumentUri: string) {
		// Remove duplicates in queue ( ref: https://stackoverflow.com/a/56757215/7113625 )
		this.queuedLints = this.queuedLints.filter(
			(v, i, a) =>
				a.findIndex((t) => JSON.stringify(t) === JSON.stringify(v)) === i
		);
		this.queuedLints = this.queuedLints.filter(
			(queuedLint) => queuedLint.uri !== textDocumentUri
		);
		// Find currently linted document
		this.currentlyLinted = this.currentlyLinted.filter(
			(currLinted) => currLinted.uri !== textDocumentUri
		);
	}

	// Delete stored doc linter
	deleteDocLinter(textDocumentUri: string) {
		this.docLinters.delete(textDocumentUri);
	}
	// Commands execution
	async executeCommand(params: ExecuteCommandParams) {
		switch (params.command) {
			case 'alex-linter.insertIgnore': {
				await applyIgnore(
					params.arguments as Parameters<typeof applyIgnore>[0],
					this
				);
				break;
			}
			case 'alex-linter.lint': {
				const document: TextDocument = this.getDocumentFromUri(
					this.currentTextDocumentUri
				)!;
				await this.validateTextDocument(document);
				break;
			}
			case 'alex-linter.quickFix': {
				const [diagnostic, textDocumentUri, value] = params.arguments!;
				await applyQuickFixes(diagnostic, textDocumentUri, value, this);
				break;
			}
		}
	}

	// Format a text document
	async formatTextDocument(textDocument: TextDocument): Promise<TextEdit[]> {
		return await this.validateTextDocument(textDocument, { format: true });
	}

	// Return NpmalexLinter instance associated to a document
	getDocLinter(textDocumentUri: string): AlexVSCode | undefined {
		return this.docLinters.get(textDocumentUri);
	}

	// Return quick fixes associated to a document
	getDocQuickFixes(textDocumentUri: string): QuickFixes {
		return this.docsDiagsQuickFixes.get(textDocumentUri) || {};
	}

	// Return TextDocument from uri
	getDocumentFromUri(docUri: string, isCurrent = false): TextDocument {
		const textDocument = this.documents.get(docUri)!;
		if (isCurrent) {
			this.setCurrentDocumentUri(docUri);
		}
		return textDocument;
	}

	// Get document settings from workspace configuration or cache
	getDocumentSettings(resource: string): Thenable<VsCodeAlexLinterSettings> {
		let result = this.documentSettings.get(resource);
		if (!result) {
			result = this.connection.workspace.getConfiguration({
				scopeUri: resource,
				section: 'alex-linter',
			});
			this.documentSettings.set(resource, result!);
		}
		return result!;
	}

	// Get task id from counter
	getNewTaskId() {
		this.currentTaskId++;
		return this.currentTaskId;
	}

	// Split source string into array of lines
	getTextDocumentLines(textDocument: TextDocument) {
		return textDocument.getText().replaceAll(/\r?\n/g, '\r\n').split('\r\n');
	}

	// If document has been updated during an operation, get its most recent state
	getUpToDateTextDocument(textDocument: TextDocument): TextDocument {
		return this.documents.get(textDocument.uri)!;
	}

	// Remove diagnostic after it has been cleared
	async removeDiagnostics(
		diagnosticsToRemove: Diagnostic[],
		textDocumentUri: string,
		isRemovingAll?: boolean,
		recalculateRangeLinePos?: number
	) {
		let docDiagnostics: Diagnostic[] =
			this.docsDiagnostics.get(textDocumentUri) || [];
		for (const diagnosticToRemove of diagnosticsToRemove) {
			// Keep only diagnostics not matching diagnosticToRemove ()
			const diagnosticCodeNarcCode = (diagnosticToRemove.code as string).split(
				'-',
				1
			)[0];
			docDiagnostics = docDiagnostics?.filter((diag) =>
				isRemovingAll
					? (diag.code as string).split('-', 1)[0] !== diagnosticCodeNarcCode
					: diag.code !== diagnosticToRemove.code
			);
			// Recalculate diagnostic ranges if line number has changed
			if (recalculateRangeLinePos || recalculateRangeLinePos === 0) {
				docDiagnostics = docDiagnostics?.map((diag) => {
					if (diag?.range?.start?.line >= recalculateRangeLinePos) {
						diag.range.start.line += 1;
						diag.range.end.line += 1;
					}
					return diag;
				});
			}
		}
		await this.updateDiagnostics(textDocumentUri, docDiagnostics);
	}

	// Remove document settings when closed
	removeDocumentSettings(uri: string) {
		if (uri === 'all') {
			this.documentSettings.clear();
		} else {
			this.documentSettings.delete(uri);
		}
	}
	// Update diagnostics on client and store them in docsDiagnostics field
	async resetDiagnostics(docUri: string) {
		// console.log(`Reset diagnostics for ${ docUri }`);
		const emptydiagnostics: Diagnostic[] = [];
		await this.connection.sendDiagnostics({
			diagnostics: emptydiagnostics,
			uri: docUri,
		});
		this.docsDiagnostics.set(docUri, emptydiagnostics);
		this.docsDiagsQuickFixes.set(docUri, {});
		this.deleteDocLinter(docUri);
	}

	// Store URI of currently edited document
	setCurrentDocumentUri(uri: string) {
		this.currentTextDocumentUri = uri;
	}

	// Set document NpmalexLinter instance
	setDocLinter(textDocumentUri: string, linter: AlexVSCode) {
		this.docLinters.set(textDocumentUri, linter);
	}

	// Set document quick fixes
	setDocQuickFixes(textDocumentUri: string, docQuickFixes: QuickFixes) {
		this.docsDiagsQuickFixes.set(textDocumentUri, docQuickFixes);
	}

	// Update diagnostics on client and store them in docsDiagnostics field
	async updateDiagnostics(docUri: string, diagnostics: Diagnostic[]) {
		// console.log(`Update diagnostics for ${ docUri }: ${ diagnostics.length } diagnostics sent`);
		await this.connection.sendDiagnostics({
			diagnostics: diagnostics,
			uri: docUri,
		});
		this.docsDiagnostics.set(docUri, diagnostics);
	}

	// Validate a text document by calling linter
	async validateTextDocument(
		textDocument: TextDocument,
		opts?: LintOptions
	): Promise<TextEdit[]> {
		// Remove duplicates in queue ( ref: https://stackoverflow.com/a/56757215/7113625 )
		this.queuedLints = this.queuedLints.filter(
			(v, i, a) =>
				a.findIndex((t) => JSON.stringify(t) === JSON.stringify(v)) === i
		);

		const currentlyLintDocPos = this.currentlyLinted.findIndex(
			(currLinted) => currLinted.uri === textDocument.uri
		);
		// Current document is not already linted, let's lint it now !
		if (currentlyLintDocPos === -1) {
			// Add current lint in currentlyLinted
			this.currentlyLinted.push({ options: opts, uri: textDocument.uri });
			const res = await executeLinter(textDocument, this, opts);
			// Remove current lint frrom currently linter
			const justLintedPos = this.currentlyLinted.findIndex(
				(currLinted) =>
					JSON.stringify(currLinted) ===
					JSON.stringify({ options: opts, uri: textDocument.uri })
			);
			this.currentlyLinted.splice(justLintedPos, 1);
			// Check if there is another lint in queue for the same file
			const indexNextInQueue = this.queuedLints.findIndex(
				(queuedItem) => queuedItem.uri === textDocument.uri
			);
			// There is another lint in queue for the same file: process it
			if (indexNextInQueue !== -1) {
				const lintToProcess = this.queuedLints[indexNextInQueue];
				this.queuedLints.splice(indexNextInQueue, 1);
				// console.log(`Run queued lint for ${ textDocument.uri } (${ JSON.stringify(lintToProcess.options || '{}') })`);
				return await this.validateTextDocument(
					textDocument,
					lintToProcess.options
				);
			}
			return res;
		}
		// This file is already linted: add lint in queue , it will be processed when the response will arrive
		this.queuedLints.push({ options: opts, uri: textDocument.uri });
		// console.log(`${ textDocument.uri } is already being linted: add request in queue`);
		return [];
	}
}
