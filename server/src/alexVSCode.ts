/*!
 * alex-vscode | MIT (c) Shinnosuke Watanabe
 * https://github.com/shinnn/alex-vscode
 */
'use strict';

import { AlexOptions, markdown, text } from 'alex';
import { DiagnosticSeverity, Range } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { parseSuppressions } from './suppressions';

// Something alex, or an ignore comment, reports about a document
export type Finding = {
	message: { replace: string[]; result: string };
	range: Range;
	resolved: boolean;
	ruleId?: string;
	severity: DiagnosticSeverity;
};

export class AlexVSCode {
	messages: Finding[] = [];
	get settings(): AlexOptions {
		return this._settings;
	}
	get text() {
		return this._text;
	}

	private _settings: AlexOptions;
	private _text: string = '';

	constructor(currentSettings: AlexOptions) {
		// VS Code settings give a name; an .alexrc gives the number (0 to 2)
		const rawSureness = currentSettings?.profanitySureness as unknown;
		const named = ['unlikely', 'maybe', 'likely'].indexOf(
			rawSureness as string
		);
		const fromName = named === -1 ? undefined : named;
		const profanitySureness = (
			typeof rawSureness === 'number' ? rawSureness : fromName
		) as 0 | 1 | 2 | undefined;
		this._settings = {
			...currentSettings,
			profanitySureness,
		};
	}

	isTextDocument(textDocument: TextDocument) {
		return (
			textDocument != null &&
			typeof textDocument === 'object' &&
			typeof textDocument.getText === 'function'
		);
	}

	run(textDocument: TextDocument) {
		if (!this.isTextDocument(textDocument)) {
			throw new TypeError(
				String(textDocument) +
					" is not a textDocument. Expected a VS Code's textDocument."
			);
		}

		this._text = textDocument.getText();
		// Markdown goes through alex's markdown mode. It skips code and link
		// addresses. Everything else is checked as plain text. The comments
		// that silence findings are Markdown's, and are handled here.
		const isMarkdown = textDocument.languageId === 'markdown';
		const check = isMarkdown ? markdown : text;
		const { problems, silenced, source } = isMarkdown
			? parseSuppressions(this._text, 'alex')
			: { problems: [], silenced: [], source: this._text };
		const lineStarts = [0];
		for (
			let i = this._text.indexOf('\n');
			i >= 0;
			i = this._text.indexOf('\n', i + 1)
		) {
			lineStarts.push(i + 1);
		}
		const positionAt = (offset: number) => {
			let line = lineStarts.length - 1;
			while (lineStarts[line] > offset) {
				line--;
			}
			return { character: offset - lineStarts[line], line };
		};
		let messages: Finding[] = check(source, this._settings).messages.map(
			(message) => ({
				message: this.parseMessage(message.reason),
				range: {
					end: {
						character: (message.location.end.column || message.column || 1) - 1,
						line: (message.location.end.line || message.line || 1) - 1,
					},
					start: {
						character:
							(message.location.start.column || message.column || 1) - 1,
						line: (message.location.start.line || message.line || 1) - 1,
					},
				},
				resolved: false,
				// The rule ID is what goes in an `allow` list, such as `invalid`
				ruleId: message.ruleId as string | undefined,
				// https://github.com/Microsoft/vscode-languageserver-node/blob/v2.6.2/types/src/main.ts#L130-L147
				severity:
					message.fatal === true
						? DiagnosticSeverity.Error
						: DiagnosticSeverity.Warning,
			})
		);
		messages = messages.filter((message) => {
			const offset =
				lineStarts[message.range.start.line] + message.range.start.character;
			return silenced.every(
				(s) =>
					!(s.name === message.ruleId && offset >= s.start && offset < s.end)
			);
		});
		messages.push(
			...problems.map((problem) => ({
				message: { replace: [], result: problem.message },
				range: {
					end: positionAt(problem.end),
					start: positionAt(problem.start),
				},
				resolved: false,
				ruleId: 'ignore-comment',
				severity: DiagnosticSeverity.Warning,
			}))
		);
		messages.sort(
			(a, b) =>
				a.range.start.line - b.range.start.line ||
				a.range.start.character - b.range.start.character
		);
		this.messages = messages;
		return Promise.resolve([]);
	}

	/**
	@param candid Array of results
	@returns Returns an array where index 0 = array of even ones, and index 1 = array of odd ones
	*/
	private getOdd(candid: string[]): string[] {
		const oddOnes: string[] = [];
		for (let i = 0; i < candid?.length; i++) {
			(i % 2 == 0 ? [] : oddOnes).push(candid[i]);
		}
		return oddOnes;
	}

	private parseMessage(message: string): { replace: string[]; result: string } {
		const results = message?.split(', use');
		const replace = this.getOdd(results?.[1]?.split('`'));
		// alex marks words with backticks, which a screen reader may read out.
		// The full stop makes VoiceOver pause before the line and column.
		const result = results?.[0]
			?.replaceAll(/`([^`]*)`/g, '"$1"')
			.replace(/([^.!?])$/, '$1.');
		return { replace, result };
	}
}
