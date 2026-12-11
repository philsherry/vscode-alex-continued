// The comments that silence findings:
//
//   <!--alex ignore: fatherland-motherland -- it is the name of a novel-->
//   ...
//   <!--alex resume: fatherland-motherland-->
//
// alex has comments of its own (ignore, disable and enable). They are switched
// off, so there is one way to do this and it always says why.

export interface Silenced { name: string; start: number; end: number }
export interface Problem { start: number; end: number; message: string }
export interface Suppressions {
    // The source with every alex comment blanked, so alex obeys none of them.
    // Every other character keeps its position.
    source: string;
    silenced: Silenced[];
    problems: Problem[];
}

const blank = (text: string) => text.replace(/[^\r\n]/g, ' ');

// One expression, because the closing fence has to match the opening one
// eslint-disable-next-line sonarjs/regex-complexity -- splitting it would scan the text twice
const fenced = /^ {0,3}(`{3,}(?!`)|~{3,}(?!~))[^\n]*(?:\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))|(?![\s\S]))/gm;
const inlineCode = /(?<!`)(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])+?(?<!`)\1(?!`)/g;

// Four spaces or a tab start a code block, except inside a list or footnote.
function maskIndentedCode(text: string): string {
    let startsBlock = true;
    let inList = false;
    return text.split('\n').map((line) => {
        if (!line.trim()) {
            startsBlock = true;
            return line;
        }
        if (/^(?: {4}| {0,3}\t)/.test(line) && startsBlock && !inList) {
            return blank(line);
        }
        const heading = /^ {0,3}#/.test(line);
        if (/^\s*(?:[-*+]|\d+[.)]|\[\^[^\]]+\]:)\s/.test(line)) {
            inList = true;
        } else if (heading || (startsBlock && /^\S/.test(line))) {
            inList = false;
        }
        startsBlock = heading;
        return line;
    }).join('\n');
}

type Ignore = { start: number; end: number; names: string[]; reasoned: boolean };
type Resume = { start: number; end: number; names: string[]; used: boolean };

// Finds the comments, and blanks them so that they are not checked themselves
function readDirectives(source: string, tool: string) {
    // Used only to tell whether a comment is shown as code
    const code = maskIndentedCode(source.replace(fenced, blank)).replace(inlineCode, blank);
    const directive = new RegExp(`^<!--\\s*${tool}\\s+(ignore|resume|disable|enable)\\b(:?)([\\s\\S]*?)-->$`);
    const ignores: Ignore[] = [];
    const resumes: Resume[] = [];
    const problems: Problem[] = [];
    let masked = source;

    for (const match of source.matchAll(/<!--[\s\S]*?-->/g)) {
        const start = match.index as number;
        const end = start + match[0].length;
        const found = directive.exec(match[0]);
        if (!found || code.slice(start, start + 4) !== '<!--') {
            continue;
        }
        masked = masked.slice(0, start) + blank(match[0]) + masked.slice(end);

        const [, keyword, colon, rest] = found;
        // The reason follows --, which cannot be mistaken for part of a name
        const [list, ...why] = rest.split(/\s--(?=\s|$)/);
        const names = list.split(/[\s,]+/).filter(Boolean);
        if (!colon || (keyword !== 'ignore' && keyword !== 'resume')) {
            problems.push({ start, end, message: `This comment does nothing. Use <!--${tool} ignore: name--> and <!--${tool} resume: name-->, with the reason after -- in the first.` });
        } else if (names.length === 0) {
            problems.push({ start, end, message: `This "${keyword}:" comment does nothing. Say what it covers.` });
        } else if (keyword === 'ignore') {
            ignores.push({ start, end, names, reasoned: why.join('').trim() !== '' });
        } else {
            resumes.push({ start, end, names, used: false });
        }
    }

    return { masked, ignores, resumes, problems };
}

export function parseSuppressions(source: string, tool: string): Suppressions {
    const { masked, ignores, resumes, problems } = readDirectives(source, tool);

    const silenced: Silenced[] = [];
    for (const ignore of ignores) {
        const unclosed: string[] = [];
        for (const name of ignore.names) {
            const resume = resumes.find((r) => r.start >= ignore.end && r.names.includes(name));
            if (!resume) {
                unclosed.push(name);
                continue;
            }
            resume.used = true;
            if (ignore.reasoned) {
                silenced.push({ name, start: ignore.end, end: resume.start });
            }
        }
        const { start, end } = ignore;
        if (!ignore.reasoned) {
            problems.push({ start, end, message: 'This "ignore:" comment does nothing. Say why, after -- and before the end of the comment.' });
        } else if (unclosed.length) {
            problems.push({ start, end, message: `This "ignore:" comment does nothing for "${unclosed.join(' ')}". Add <!--${tool} resume: ${unclosed.join(' ')}--> where checking should start again.` });
        }
    }
    for (const { start, end, used } of resumes) {
        if (!used) {
            problems.push({ start, end, message: 'This "resume:" comment has no "ignore:" before it.' });
        }
    }

    return { source: masked, silenced, problems: problems.sort((a, b) => a.start - b.start) };
}
