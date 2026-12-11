import { AlexOptions } from 'alex';
import * as path from 'node:path';
import { Command, Diagnostic, NotificationType } from 'vscode-languageserver';
import { TextDocument, TextEdit } from 'vscode-languageserver-textdocument';

import { loadProjectConfig } from './alexConfig';
import { AlexVSCode, Finding } from './alexVSCode';
import { quickFixKey, quickFixLabel } from './codeActions';
import { DocumentManager, LintOptions } from './DocumentManager';
// const { performance } = require('perf_hooks');

// Status notifications
interface StatusParams {
	documents: [
		{
			documentUri: string;
			updatedSource?: string;
		},
	];
	id: number;
	lastFileName?: string;
	lastLintTimeMs?: number;
	state: string;
}
export const StatusNotificationType = new NotificationType<StatusParams>(
	'alexLinter/status'
);

// Create commands
const COMMAND_LINT = Command.create('Lint', 'alex-linter.lint');
const COMMAND_LINT_QUICKFIX = Command.create(
	'Quick fix',
	'alex-linter.quickFix'
);
const COMMAND_INSERT_IGNORE = Command.create(
	'Ignore',
	'alex-linter.insertIgnore'
);
export const commands = [
	COMMAND_INSERT_IGNORE,
	COMMAND_LINT,
	COMMAND_LINT_QUICKFIX,
];

// Paths already reported, so the message shows once and not on every lint
const reportedSkippedConfigs = new Set<string>();

// The replacements on offer, by the finding they fix
export type QuickFix = { errId: string; label: string; value: string };
export type QuickFixes = Record<string, QuickFix[]>;

// Validate a file
export async function executeLinter(
	textDocument: TextDocument,
	docManager: DocumentManager,
	opts: LintOptions = {}
): Promise<TextEdit[]> {
	// const perfStart = performance.now();

	// In case lint was queues, get most recent version of textDocument
	textDocument = docManager.getUpToDateTextDocument(textDocument);

	// The document may have been closed or deleted while the lint was queued
	if (!textDocument) {
		return [];
	}

	// Honour a project's .alexignore and .alexrc, as the Alex CLI does
	const project = loadProjectConfig(textDocument.uri);
	if (project.error) {
		console.error('VsCode Alex config error: ' + project.error);
	}
	warnAboutSkippedConfig(project.skippedPath, docManager);
	if (project.ignored) {
		if (!opts.format) {
			await docManager.resetDiagnostics(textDocument.uri);
		}
		return [];
	}

	// Propose to replace tabs by spaces if there are, because CodeNarc hates tabs :/
	const source: string = textDocument.getText();
	const fileNm = path.basename(textDocument.uri);

	// Remove already existing diagnostics except if format
	if (!opts.format) {
		await docManager.resetDiagnostics(textDocument.uri);
	}

	// Get a new task id
	const linterTaskId = docManager.getNewTaskId();

	// Notify client that lint is starting
	// console.log(`Start linting ${ textDocument.uri }`);
	const formatSuffix = opts.format ? '.format' : '';
	const suffix = opts.fix ? '.fix' : formatSuffix;
	docManager.connection.sendNotification(StatusNotificationType, {
		documents: [{ documentUri: textDocument.uri }],
		id: linterTaskId,
		lastFileName: fileNm,
		state: 'lint.start' + suffix,
	});

	// Get settings and stop if action not enabled
	const settings = await docManager.getDocumentSettings(textDocument.uri);
	// A config file in the project wins over the VS Code settings
	const linter = new AlexVSCode({
		...settings,
		...project.options,
	} as AlexOptions);

	// Run alexVSCode linter
	try {
		await linter.run(textDocument);
		if (!opts.format) {
			docManager.setDocLinter(textDocument.uri, linter);
		}
	} catch (error) {
		if (error instanceof Error) {
			// If error, send notification to client
			console.error(
				'VsCode Alex Lint error: ' + error.message + '\n' + error.stack
			);
		}
		// console.log(`Error linting ${ textDocument.uri }` + e.message + '\n' + e.stack);
		docManager.connection.sendNotification(StatusNotificationType, {
			documents: [{ documentUri: textDocument.uri }],
			id: linterTaskId,
			lastFileName: fileNm,
			state: 'lint.error',
		});
		return [];
	}
	// console.info(`Completed linting ${ textDocument.uri } in ${ (performance.now() - perfStart).toFixed(0) } ms`);

	// // Parse results
	const lintResults = linter.messages;
	const diagnostics: Diagnostic[] = parseLinterResultsIntoDiagnostics(
		lintResults,
		source,
		textDocument,
		docManager
	);

	// Send diagnostics to client except if format
	await docManager.updateDiagnostics(textDocument.uri, diagnostics);

	const textEdits: TextEdit[] = [];

	// Just Notify client of end of linting
	docManager.connection.sendNotification(StatusNotificationType, {
		documents: [
			{
				documentUri: textDocument.uri,
			},
		],
		id: linterTaskId,
		lastFileName: fileNm,
		state: 'lint.end',
		// lastLintTimeMs: performance.now() - perfStart
	});
	return textEdits;
}

// Parse results into VsCode diagnostic
export function parseLinterResultsIntoDiagnostics(
	lintResults: Finding[],
	source: string,
	textDocument: TextDocument,
	docManager: DocumentManager
) {
	// Build diagnostics
	const diagnostics: Diagnostic[] = [];
	const docQuickFixes: QuickFixes = {};
	// console.log(`Parsing results of ${ textDocument.uri }`);
	// Get each error for the file
	for (const r of lintResults) {
		// Create vscode Diagnostic
		// Show alex's rule ID, so people know what to put in an `allow` list
		const diagCode: string = r.ruleId || 'alex';
		const fixKey: string = quickFixKey(diagCode, r.range, r.message?.result);
		const diagnostic: Diagnostic = {
			code: diagCode,
			message: r.message?.result,
			range: r.range,
			severity: r.severity,
			source: 'alexLinter',
		};
		// Add quick fix if error is fixable. This will be reused in CodeActionProvider
		if (r.message?.replace?.length) {
			docQuickFixes[fixKey] = [];
			for (const [j, replace] of r.message.replace.entries()) {
				docQuickFixes[fixKey].push({
					errId: 'err.id-' + j,
					label: quickFixLabel(replace),
					value: replace,
				});
			}
		}

		diagnostics.push(diagnostic);
	}
	docManager.setDocQuickFixes(textDocument.uri, docQuickFixes);
	return diagnostics;
}

export function skippedConfigMessage(file: string): string {
	return (
		`Alex found ${path.basename(file)} but does not run JavaScript config files, because that would run code from your project. ` +
		'It is ignored. Move the options to .alexrc.yaml or .alexrc.json.'
	);
}

function warnAboutSkippedConfig(
	file: string | undefined,
	docManager: DocumentManager
) {
	if (!file || reportedSkippedConfigs.has(file)) {
		return;
	}
	reportedSkippedConfigs.add(file);
	console.warn('VsCode Alex config skipped: ' + file);
	// Resolves when the user dismisses it, so do not wait for it
	Promise.resolve(
		docManager.connection.window.showWarningMessage(skippedConfigMessage(file))
		// eslint-disable-next-line unicorn/prefer-await -- awaiting would hold up the lint
	).catch(() => {
		// nothing to do if the warning cannot be shown
	});
}
