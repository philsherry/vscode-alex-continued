/*!
 * alex-vscode | MIT (c) Shinnosuke Watanabe
 * https://github.com/shinnn/alex-vscode
*/
'use strict';

import { AlexOptions, markdown, text } from 'alex';
import { TextDocument } from "vscode-languageserver";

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
        // addresses, and understands <!--alex ignore--> comments. Everything
        // else is checked as plain text.
        const check = textDocument.languageId === 'markdown' ? markdown : text;
        let messages = check(this._text, this._settings).messages;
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
        // todo fix type
        this.messages = messages;
        return Promise.resolve([]);
    }

    private parseMessage(message: string): { result: string, replace: string[] } {
        const results = message?.split(', use');
        const replace = this.getOdd(results?.[1]?.split('`'));
        return { result: results?.[0], replace };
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
