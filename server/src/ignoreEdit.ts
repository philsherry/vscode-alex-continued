// Where the quick fixes put the comments that silence a finding.

import { parseSuppressions } from './suppressions';

export type Scope = 'here' | 'file';
export interface Insertion { line: number; character: number; newText: string }

// Lines of front matter at the top of the file, which must stay at the top.
// alex reads YAML (---) and TOML (+++).
function frontMatterLength(lines: string[]): number {
    let close: RegExp;
    if (lines[0] === '---') {
        close = /^(?:---|\.\.\.)\s*$/;
    } else if (lines[0] === '+++') {
        close = /^\+\+\+\s*$/;
    } else {
        return 0;
    }
    return lines.findIndex((line, i) => i > 0 && close.test(line)) + 1;
}

// The blank lines that end a block. A blank line inside fenced code does not.
function breakLines(lines: string[]): boolean[] {
    let fence: string | undefined;
    return lines.map((line) => {
        const marker = /^\s*(`{3,}(?!`)|~{3,}(?!~))(.*)$/.exec(line);
        if (fence) {
            if (marker && marker[1].startsWith(fence) && !marker[2].trim()) {
                fence = undefined;
            }
            return false;
        }
        fence = marker?.[1];
        return !line.trim();
    });
}

const listItem = /^ {0,3}(?:[-*+]|\d+[.)])\s/;
const partOfList = (line: string) => listItem.test(line) || /^(?: {2}|\t)/.test(line);

// The first and last lines of the block that holds a line. A list with blank
// lines between its items is one block, so the comments never split it.
function blockAround(lines: string[], line: number, top: number, last: number): [number, number] {
    const breaks = breakLines(lines);
    const up = (from: number) => {
        while (from > top && !breaks[from - 1]) {
            from--;
        }
        return from;
    };
    const down = (from: number) => {
        while (from < last && !breaks[from + 1]) {
            from++;
        }
        return from;
    };
    let first = up(line);
    let end = down(line);
    // An indented block sits inside a list item, and its comments can too
    if (/^\s/.test(lines[first]) || !lines.slice(first, end + 1).some((l) => listItem.test(l))) {
        return [first, end];
    }
    // Take in the blocks before and after that belong to the same list
    while (first > top) {
        let previous = first - 1;
        while (previous >= top && breaks[previous]) {
            previous--;
        }
        if (previous < top || !partOfList(lines[up(previous)])) {
            break;
        }
        first = up(previous);
    }
    while (end < last) {
        let next = end + 1;
        while (next <= last && breaks[next]) {
            next++;
        }
        if (next > last || !partOfList(lines[next])) {
            break;
        }
        end = down(next);
    }
    return [first, end];
}

// Returns undefined when the new pair would not work, for example when it
// would overlap a pair that is already there for the same name.
export function ignoreEdits(text: string, line: number, name: string, reason: string, scope: Scope): Insertion[] | undefined {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const lines = text.split(eol);
    const top = frontMatterLength(lines);
    // The empty string after a final newline is not a line to wrap
    const last = lines[lines.length - 1] === '' ? lines.length - 2 : lines.length - 1;
    if (line < top || line > last || !lines[line].trim()) {
        return undefined;
    }

    const [first, end] = scope === 'here' ? blockAround(lines, line, top, last) : [top, last];

    // In the whole file, an indent could only turn a comment into code
    const indent = scope === 'here' ? /^[ \t]*/.exec(lines[first])![0] : '';
    const open = `${indent}<!--alex ignore: ${name} -- ${reason.trim()}-->`;
    const close = `${indent}<!--alex resume: ${name}-->`;
    const result = [...lines.slice(0, first), open, ...lines.slice(first, end + 1), close, ...lines.slice(end + 1)];

    // Ask the parser whether it reads the result the way we mean it
    const before = parseSuppressions(text, 'alex');
    const after = parseSuppressions(result.join(eol), 'alex');
    const count = (parsed: typeof before) => parsed.silenced.filter((s) => s.name === name).length;
    if (count(after) !== count(before) + 1 || after.problems.length > before.problems.length) {
        return undefined;
    }

    return [
        { line: first, character: 0, newText: open + eol },
        { line: end, character: lines[end].length, newText: eol + close }
    ];
}
