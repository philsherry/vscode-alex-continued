// The original extension (tlahmann.alex-linter) registers the same command
// and settings as this one. VS Code cannot run both: whichever starts second
// fails with "command 'alex-linter.lint' already exists".

export const ORIGINAL_EXTENSION_ID = 'tlahmann.alex-linter';

export const CONFLICT_MESSAGE =
    'Alex Linter (Continued) cannot run beside the original Alex Linter ' +
    `(${ORIGINAL_EXTENSION_ID}): both use the same command, so one of them fails to start. ` +
    'Uninstall the original, then reload VS Code.';

// True when the original extension is installed and enabled. `getExtension`
// is `vscode.extensions.getExtension`, passed in so this can be tested.
export function isOriginalInstalled(getExtension: (id: string) => unknown): boolean {
    return getExtension(ORIGINAL_EXTENSION_ID) !== undefined;
}
