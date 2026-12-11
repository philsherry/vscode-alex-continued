// The comments that silence findings:
//
//   <!--alex ignore: fatherland-motherland -- it is the name of a novel-->
//   ...
//   <!--alex resume: fatherland-motherland-->
//
// alex has comments of its own (ignore, disable and enable). They are switched
// off, so there is one way to do this and it always says why.

export interface Problem {
	end: number;
	message: string;
	start: number;
}
export interface Silenced {
	end: number;
	name: string;
	start: number;
}
export interface Suppressions {
	problems: Problem[];
	silenced: Silenced[];
	// The source with every alex comment blanked, so alex obeys none of them.
	// Every other character keeps its position.
	source: string;
}

const blank = (text: string) => text.replaceAll(/[^\r\n]/g, ' ');

// One expression, because the closing fence has to match the opening one
const fenced =
	// eslint-disable-next-line sonarjs/regex-complexity -- splitting it would scan the text twice
	/^ {0,3}(`{3,}(?!`)|~{3,}(?!~))[^\n]*(?:\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))|(?![\s\S]))/gm;
const inlineCode = /(?<!`)(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])+?(?<!`)\1(?!`)/g;

type Ignore = {
	end: number;
	names: string[];
	reasoned: boolean;
	start: number;
};

type Resume = { end: number; names: string[]; start: number; used: boolean };

export function parseSuppressions(source: string, tool: string): Suppressions {
	const { ignores, masked, problems, resumes } = readDirectives(source, tool);

	const silenced: Silenced[] = [];
	for (const ignore of ignores) {
		const unclosed: string[] = [];
		for (const name of ignore.names) {
			const resume = resumes.find(
				(r) => r.start >= ignore.end && r.names.includes(name)
			);
			if (!resume) {
				unclosed.push(name);
				continue;
			}
			resume.used = true;
			if (ignore.reasoned) {
				silenced.push({ end: resume.start, name, start: ignore.end });
			}
		}
		const { end, start } = ignore;
		if (!ignore.reasoned) {
			problems.push({
				end,
				message:
					'This "ignore:" comment does nothing. Say why, after -- and before the end of the comment.',
				start,
			});
		} else if (unclosed.length > 0) {
			problems.push({
				end,
				message: `This "ignore:" comment does nothing for "${unclosed.join(' ')}". Add <!--${tool} resume: ${unclosed.join(' ')}--> where checking should start again.`,
				start,
			});
		}
	}
	for (const { end, start, used } of resumes) {
		if (!used) {
			problems.push({
				end,
				message: 'This "resume:" comment has no "ignore:" before it.',
				start,
			});
		}
	}

	return {
		problems: problems.toSorted((a, b) => a.start - b.start),
		silenced,
		source: masked,
	};
}

// Four spaces or a tab start a code block, except inside a list or footnote.
function maskIndentedCode(text: string): string {
	let isStartsBlock = true;
	let isInList = false;
	return text
		.split('\n')
		.map((line) => {
			if (!line.trim()) {
				isStartsBlock = true;
				return line;
			}
			if (isStartsBlock && !isInList && /^(?: {4}| {0,3}\t)/.test(line)) {
				return blank(line);
			}
			const isHeading = /^ {0,3}#/.test(line);
			if (/^\s*(?:[-*+]|\d+[.)]|\[\^[^\]]+\]:)\s/.test(line)) {
				isInList = true;
			} else if (isHeading || (isStartsBlock && /^\S/.test(line))) {
				isInList = false;
			}
			isStartsBlock = isHeading;
			return line;
		})
		.join('\n');
}

// Finds the comments, and blanks them so that they are not checked themselves
function readDirectives(source: string, tool: string) {
	// Used only to tell whether a comment is shown as code
	const code = maskIndentedCode(
		source.replaceAll(fenced, (found) => blank(found))
	).replaceAll(inlineCode, (found) => blank(found));
	const directive = new RegExp(
		String.raw`^<!--\s*${tool}\s+(ignore|resume|disable|enable)\b(:?)([\s\S]*?)-->$`
	);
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
			problems.push({
				end,
				message: `This comment does nothing. Use <!--${tool} ignore: name--> and <!--${tool} resume: name-->, with the reason after -- in the first.`,
				start,
			});
		} else if (names.length === 0) {
			problems.push({
				end,
				message: `This "${keyword}:" comment does nothing. Say what it covers.`,
				start,
			});
		} else if (keyword === 'ignore') {
			ignores.push({ end, names, reasoned: why.join('').trim() !== '', start });
		} else {
			resumes.push({ end, names, start, used: false });
		}
	}

	return { ignores, masked, problems, resumes };
}
