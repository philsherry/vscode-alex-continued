import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as yaml from 'js-yaml';
import ignore from 'ignore';

/**
 * Project-level Alex configuration, found the same way the Alex CLI finds it:
 * the nearest `.alexrc`, `.alexrc.json`, `.alexrc.yml`, `.alexrc.yaml` or
 * `alex` key in `package.json`, and the nearest `.alexignore`, walking up
 * from the file being linted.
 *
 * `.alexrc.js` is deliberately not supported: loading it would run
 * arbitrary code from the workspace.
 */

export interface ProjectConfig {
    /** Options read from the config file; empty if none was found. */
    options: Record<string, unknown>;
    /** Path of the config file that supplied the options, if any. */
    configPath?: string;
    /** True if a `.alexignore` file excludes this document. */
    ignored: boolean;
    /** Path of the `.alexignore` that applied, if any. */
    ignorePath?: string;
    /** A problem reading or parsing a config file, for logging. */
    error?: string;
    /** A JavaScript config file that was found but not run, so the user can be told. */
    skippedPath?: string;
}

const RC_NAMES = ['.alexrc', '.alexrc.json', '.alexrc.yml', '.alexrc.yaml'];
// Looks like config, but running it would run code from the workspace
const SKIPPED_RC_NAMES = ['.alexrc.js', '.alexrc.cjs', '.alexrc.mjs'];
const IGNORE_NAME = '.alexignore';

function readIfFile(file: string): string | undefined {
    try {
        return fs.statSync(file).isFile() ? fs.readFileSync(file, 'utf8') : undefined;
    } catch {
        return undefined;
    }
}

function parseConfig(file: string, source: string): Record<string, unknown> {
    // YAML is a superset of JSON, so one parser covers every supported name.
    const parsed = yaml.safeLoad(source, { filename: file });
    if (parsed === undefined || parsed === null) {
        return {};
    }
    if (typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('expected a mapping of options');
    }
    return parsed as Record<string, unknown>;
}

type Found = { options: Record<string, unknown>; configPath?: string; error?: string };

/** The config in this folder's own `.alexrc` file, if it has one. */
function fromRcFile(dir: string): Found | undefined {
    for (const name of RC_NAMES) {
        const file = path.join(dir, name);
        const source = readIfFile(file);
        if (source !== undefined) {
            try {
                return { options: parseConfig(file, source), configPath: file };
            } catch (e) {
                return { options: {}, configPath: file, error: `${ file }: ${ (e as Error).message }` };
            }
        }
    }
    return undefined;
}

/** The `alex` field of this folder's `package.json`, if it has one. */
function fromPackageJson(dir: string): Found | undefined {
    const file = path.join(dir, 'package.json');
    const source = readIfFile(file);
    if (source === undefined) {
        return undefined;
    }
    try {
        const options = JSON.parse(source).alex;
        return options && typeof options === 'object' ? { options, configPath: file } : undefined;
    } catch {
        return undefined; // An unreadable package.json is not our concern.
    }
}

/** Find the nearest config file, starting at `dir` and walking up. */
function findConfig(dir: string): Found & { skippedPath?: string } {
    let skippedPath: string | undefined;
    for (let current = dir; ; current = path.dirname(current)) {
        // The command line would use a nearer JavaScript config, so say it is being skipped
        skippedPath ??= SKIPPED_RC_NAMES.map((name) => path.join(current, name)).find((file) => readIfFile(file) !== undefined);
        const found = fromRcFile(current) ?? fromPackageJson(current);
        if (found) {
            return { ...found, skippedPath };
        }
        if (path.dirname(current) === current) {
            return { options: {}, skippedPath };
        }
    }
}

/** Find the nearest `.alexignore`, starting at `dir` and walking up. */
function findIgnore(dir: string): { file: string; source: string } | undefined {
    for (let current = dir; ; current = path.dirname(current)) {
        const file = path.join(current, IGNORE_NAME);
        const source = readIfFile(file);
        if (source !== undefined) {
            return { file, source };
        }
        if (path.dirname(current) === current) {
            return undefined;
        }
    }
}

export function loadProjectConfig(documentUri: string): ProjectConfig {
    let filePath: string;
    try {
        filePath = fileURLToPath(documentUri);
    } catch {
        // Untitled or remote documents have no project to look in.
        return { options: {}, ignored: false };
    }

    const dir = path.dirname(filePath);
    const result: ProjectConfig = { options: {}, ignored: false };

    const config = findConfig(dir);
    result.options = config.options;
    result.configPath = config.configPath;
    result.error = config.error;
    result.skippedPath = config.skippedPath;

    const ignoreFile = findIgnore(dir);
    if (ignoreFile) {
        result.ignorePath = ignoreFile.file;
        const relative = path.relative(path.dirname(ignoreFile.file), filePath).split(path.sep).join('/');
        // Paths outside the ignore file's folder can't be matched against it.
        if (relative && !relative.startsWith('..')) {
            result.ignored = ignore().add(ignoreFile.source).ignores(relative);
        }
    }

    return result;
}
