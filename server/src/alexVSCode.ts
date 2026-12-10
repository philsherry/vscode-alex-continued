/*!
 * alex-vscode | MIT (c) Shinnosuke Watanabe
 * https://github.com/shinnn/alex-vscode
*/
'use strict';

import { AlexOptions, markdown, text } from 'alex';
import { TextDocument } from "vscode-languageserver";
import { parseSuppressions } from './suppressions';

export class AlexVSCode {
    private _text: string = '';
    get text() { return this._text; }
    messages: any;

    private _settings: AlexOptions;
    get settings(): AlexOptions { return this._settings; }

    constructor (currentSettings: AlexOptions) {
        // VS Code settings give a name; an .alexrc gives the number (0 to 2)
        const rawSureness = currentSettings?.profanitySureness as unknown;
        const named = ['unlikely', 'maybe', 'likely'].indexOf(rawSureness as string);
        const profanitySureness = (typeof rawSureness === 'number'
            ? rawSureness
            : named >= 0 ? named : undefined) as 0 | 1 | 2 | undefined;
        this._settings = {
            ...currentSettings,
            profanitySureness
        };
    }

    isTextDocument(textDocument: TextDocument) {
        if (
            textDocument !== null &&
            typeof textDocument === 'object' &&
            typeof textDocument.getText === 'function'
        ) {
            return true;
        }

        return false;
    }

    run(textDocument: TextDocument) {
        if (!this.isTextDocument(textDocument)) {
            throw new TypeError(
                String(textDocument) +
                ' is not a textDocument. Expected a VS Code\'s textDocument.'
            );
        }

        this._text = textDocument.getText();
        // Markdown goes through alex's markdown mode. It skips code and link
        // addresses. Everything else is checked as plain text. The comments
        // that silence findings are Markdown's, and are handled here.
        const isMarkdown = textDocument.languageId === 'markdown';
        const check = isMarkdown ? markdown : text;
        const { source, silenced, problems } = isMarkdown
            ? parseSuppressions(this._text, 'alex')
            : { source: this._text, silenced: [], problems: [] };
        const lineStarts = [0];
        for (let i = this._text.indexOf('\n'); i >= 0; i = this._text.indexOf('\n', i + 1)) {
            lineStarts.push(i + 1);
        }
        const positionAt = (offset: number) => {
            let line = lineStarts.length - 1;
            while (lineStarts[line] > offset) {
                line--;
            }
            return { line, character: offset - lineStarts[line] };
        };
        let messages: any[] = check(source, this._settings).messages;
        messages = messages.map((message: any) => ({
            message: this.parseMessage(message.reason),
            // The rule ID is what goes in an `allow` list, such as `invalid`
            ruleId: message.ruleId as string | undefined,
            // https://github.com/Microsoft/vscode-languageserver-node/blob/v2.6.2/types/src/main.ts#L130-L147
            severity: message.fatal === true ? 1 : 2,
            range: {
                start: {
                    line: (message.location.start.line || message.line || 1) - 1,
                    character: (message.location.start.column || message.column || 1) - 1
                },
                end: {
                    line: (message.location.end.line || message.line || 1) - 1,
                    character: (message.location.end.column || message.column || 1) - 1
                }
            },
            resolved: false
        })) as any[];
        messages = messages.filter((message: any) => {
            const offset = lineStarts[message.range.start.line] + message.range.start.character;
            return !silenced.some((s) => s.name === message.ruleId && offset >= s.start && offset < s.end);
        });
        messages.push(...problems.map((problem) => ({
            message: { result: problem.message, replace: [] },
            ruleId: 'ignore-comment',
            severity: 2,
            range: { start: positionAt(problem.start), end: positionAt(problem.end) },
            resolved: false
        })));
        messages.sort((a, b) => a.range.start.line - b.range.start.line
            || a.range.start.character - b.range.start.character);
        // todo fix type
        this.messages = messages;
        return Promise.resolve([]);
    }

    private parseMessage(message: string): { result: string, replace: string[] } {
        const results = message?.split(', use');
        const replace = this.getOdd(results?.[1]?.split('`'));
        // alex marks words with backticks, which a screen reader may read out.
        // The full stop makes VoiceOver pause before the line and column.
        const result = results?.[0]?.replace(/`([^`]*)`/g, '"$1"').replace(/([^.!?])$/, '$1.');
        return { result, replace };
    }

    /**
     * @param candid Array of results
     * @return Returns an array where index 0 = array of even ones, and index 1 = array of odd ones
    */
    private getOdd(candid: string[]): string[] {
        const oddOnes: string[] = [];
        for (let i = 0; i < candid?.length; i++) {
            (i % 2 == 0 ? [] : oddOnes).push(candid[i]);
        }
        return oddOnes;
    }
}
