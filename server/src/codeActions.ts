import {
	CodeAction,
	CodeActionKind,
	CodeActionParams,
	Diagnostic,
	NotificationType,
	TextDocument,
	TextEdit,
} from 'vscode-languageserver';

import { applyTextDocumentEditOnWorkspace } from './clientUtils';
import { DocumentManager } from './DocumentManager';
import { ignoreEdits, Scope } from './ignoreEdit';

// Status notifications
interface StatusParams {
	documents: [
		{
			documentUri: string;
			updatedSource?: string;
		},
	];
	lastFileName?: string;
	lastLintTimeMs?: number;
	state: string;
}

// Quick fixes are stored per finding. The rule ID alone is not enough, since
// one rule can fire many times in a document, and two rules can share an ID
// and a position (alex reports `addict` as both equality and profanity), so
// the position and message are part of the key.
export function quickFixKey(
	code: number | string | undefined,
	range: { start: { character: number; line: number } },
	message: string | undefined
): string {
	return `${code}@${range.start.line}:${range.start.character}:${message}`;
}

export function quickFixLabel(replacement: string): string {
	return `Change to "${replacement}"`;
}
export const StatusNotificationType = new NotificationType<StatusParams>(
	'alexLinter/status'
);

// Write the two comments. The finding may have moved while the reason was
// typed, so look for its line again.
export async function applyIgnore(
	args: [string, number, string, string, Scope, string],
	docManager: DocumentManager
) {
	const [uri, line, lineText, name, scope, reason] = args;
	const textDocument: TextDocument = docManager.getUpToDateTextDocument(
		docManager.getDocumentFromUri(uri)
	);
	if (!textDocument || !reason?.trim() || reason.includes('-->')) {
		return;
	}
	const text = textDocument.getText();
	const lines = text.split(/\r?\n/);
	const matches = lines.reduce<number[]>(
		(found, l, i) => (l === lineText ? [...found, i] : found),
		[]
	);
	const onlyMatch = matches.length === 1 ? matches[0] : undefined;
	const target = lines[line] === lineText ? line : onlyMatch;
	const insertions =
		target !== undefined && ignoreEdits(text, target, name, reason, scope);
	if (!insertions) {
		return;
	}
	const edits = insertions.map(({ newText, ...position }) =>
		TextEdit.insert(position, newText)
	);
	await docManager.connection.workspace.applyEdit({
		documentChanges: [
			{ edits, textDocument: { uri, version: textDocument.version } },
		],
	});
	await docManager.validateTextDocument(textDocument, { force: true });
}

// Apply quick fixes
export async function applyQuickFixes(
	diagnostic: Diagnostic,
	textDocumentUri: string,
	edits: string,
	docManager: DocumentManager
) {
	// Sometimes it comes there whereas it shouldn't ... let's avoid a crash
	if (diagnostic == null) {
		console.warn('Warning: no diagnostics set');
		return;
	}
	if (edits === null || edits === '') {
		console.warn('Warning: no edits set');
		return;
	}

	const textDocument: TextDocument =
		docManager.getDocumentFromUri(textDocumentUri);
	// console.log(`Start fixing ${ textDocument.uri }`);
	await docManager.connection.sendNotification(StatusNotificationType, {
		documents: [{ documentUri: textDocument.uri }],
		lastFileName: textDocument.uri,
		state: 'alex-linter.applyQuickFix',
	});

	await applyTextDocumentEditOnWorkspace(
		docManager,
		textDocument,
		diagnostic,
		edits
	);
	docManager.validateTextDocument(textDocument, { force: true });
	// console.log(`End fixing ${ textDocument.uri }`);
}

// Quick fix in the whole file
export async function applyQuickFixesInFile(
	diagnostics: Diagnostic[],
	textDocumentUri: string,
	docManager: DocumentManager
) {
	const textDocument: TextDocument =
		docManager.getDocumentFromUri(textDocumentUri);
	const fixRules = (diagnostics[0].code as string).split('-')[0];
	// console.log(`Request apply QuickFixes in file for all ${ fixRules } error in ${ textDocumentUri }`);
	await docManager.validateTextDocument(textDocument, {
		fix: true,
		fixrules: fixRules,
	});
}

// Offer to silence each alex finding. The client asks why first, so the
// action runs a client command rather than editing the file itself.
export function provideIgnoreCodeActions(
	textDocument: TextDocument,
	diagnostics: Diagnostic[]
): CodeAction[] {
	if (textDocument.languageId !== 'markdown') {
		return [];
	}
	const text = textDocument.getText();
	const lines = text.split(/\r?\n/);
	const offered = new Set<string>();
	const codeActions: CodeAction[] = [];
	for (const diagnostic of diagnostics) {
		const name = String(diagnostic.code);
		const line = diagnostic.range.start.line;
		if (
			diagnostic.source !== 'alexLinter' ||
			name === 'ignore-comment' ||
			offered.has(`${name}@${line}`)
		) {
			continue;
		}
		offered.add(`${name}@${line}`);
		const scopes: [Scope, string][] = [
			['here', 'here'],
			['file', 'in this file'],
		];
		for (const [scope, where] of scopes) {
			// A stand-in reason, to see whether the comments would work at all
			if (!ignoreEdits(text, line, name, 'reason', scope)) {
				continue;
			}
			const title = `Ignore "${name}" ${where}…`;
			codeActions.push({
				command: {
					arguments: [textDocument.uri, line, lines[line], name, scope],
					command: 'alex-linter.ignore',
					title,
				},
				diagnostics: [diagnostic],
				kind: CodeActionKind.QuickFix,
				title,
			});
		}
	}
	return codeActions;
}

/**
 * Provide quickfixes for a piece of code *
 * @export
 * @param {TextDocument} textDocument
 * @param {CodeActionParams} parms
 * @returns {CodeAction[]}
 */
export function provideQuickFixCodeActions(
	textDocument: TextDocument,
	codeActionParams: CodeActionParams,
	docQuickFixes: any
): CodeAction[] {
	const diagnostics = codeActionParams.context.diagnostics;
	if (
		diagnostics === null ||
		diagnostics === undefined ||
		diagnostics.length === 0
	) {
		return [];
	}
	const quickFixCodeActions: CodeAction[] = [];
	for (const diagnostic of codeActionParams.context.diagnostics) {
		// Get corresponding QuickFix if existing and convert it as QuickAction
		const fixKey: string = quickFixKey(
			diagnostic.code,
			diagnostic.range,
			diagnostic.message
		);
		if (docQuickFixes && docQuickFixes[fixKey]) {
			for (const quickFix of docQuickFixes[fixKey]) {
				const codeActions = createQuickFixCodeActions(
					diagnostic,
					quickFix,
					textDocument.uri
				);
				quickFixCodeActions.push(...codeActions);
			}
		}
	}
	// console.log(`Provided ${ quickFixCodeActions.length } codeActions for ${ textDocument.uri }`);
	return quickFixCodeActions;
}

// Create QuickFix codeActions for diagnostic
function createQuickFixCodeActions(
	diagnostic: Diagnostic,
	quickFix: any,
	textDocumentUri: string
): CodeAction[] {
	const codeActions: CodeAction[] = [];

	// Quick fix only this error
	const quickFixAction: CodeAction = {
		command: {
			arguments: [diagnostic, textDocumentUri, quickFix.value],
			command: 'alex-linter.quickFix',
			title: quickFix.label,
		},
		diagnostics: [diagnostic],
		isPreferred: codeActions.length === 0,
		kind: CodeActionKind.QuickFix,
		title: quickFix.label,
	};
	codeActions.push(quickFixAction);

	return codeActions;
}
