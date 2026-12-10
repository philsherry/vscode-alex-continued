import * as path from 'path';
import { commands, extensions, window, workspace, ExtensionContext } from 'vscode';
import {
    LanguageClient,
    LanguageClientOptions,
    ServerOptions,
    TransportKind
} from 'vscode-languageclient/node';
import { reasonProblem } from './reason';
import { CONFLICT_MESSAGE, ORIGINAL_EXTENSION_ID, isOriginalInstalled } from './conflict';

// The language client creates the diagnostic collection with this name. The
// extension must not create one as well: VS Code warns when a name is used twice.
const DIAGNOSTICS_COLLECTION_NAME = 'AlexLinter';

let client: LanguageClient;

export function activate(context: ExtensionContext) {
    // Tell the user before the clash fails with a message that does not say why
    if (isOriginalInstalled((id) => extensions.getExtension(id))) {
        const showExtension = 'Show the original extension';
        void window.showWarningMessage(CONFLICT_MESSAGE, showExtension).then((choice) => {
            if (choice === showExtension) {
                void commands.executeCommand('workbench.extensions.search', `@installed ${ORIGINAL_EXTENSION_ID}`);
            }
        });
    }

    ///////////////////////////////////////////////
    /////////////// Server + client ///////////////
    ///////////////////////////////////////////////

    // The server is implemented in node
    const serverModule = context.asAbsolutePath(path.join('server', 'out', 'server.js'));
    // If the extension is launched in debug mode then the debug server options are used
    // Otherwise the run options are used
    const serverOptions: ServerOptions = {
        run: { module: serverModule, transport: TransportKind.ipc },
        debug: {
            module: serverModule,
            transport: TransportKind.ipc,
            options: {
                execArgv: ['--nolazy', '--inspect=6009'],
                env: { "DEBUG": "vscode-alex-linter,npm-alex-linter" }
            }
        }
    };
    // Options to control the language client
    const clientOptions: LanguageClientOptions = {
        // Register the server for plain text, markdown, and latex documents
        documentSelector: [
            { scheme: 'file', language: 'plaintext' },
            { scheme: 'file', language: 'markdown' },
            { scheme: 'file', language: 'latex' }
        ],
        diagnosticCollectionName: DIAGNOSTICS_COLLECTION_NAME,
        progressOnInitialization: true,
        synchronize: {
            // Notify the server about file changes to '.clientrc files contained in the workspace
            fileEvents: workspace.createFileSystemWatcher('**/.clientrc')
        }
    };
    // Create the language client and start the client.
    client = new LanguageClient(
        'alexLinter',
        'Alex Linter',
        serverOptions,
        clientOptions
    );

    // The ignore quick fixes run this: ask why, then let the server write the comments
    context.subscriptions.push(
        commands.registerCommand('alex-linter.ignore', async (...target: unknown[]) => {
            const reason = await window.showInputBox({
                title: `Ignore "${target[3]}"`,
                prompt: 'Why ignore this?',
                ignoreFocusOut: true,
                validateInput: reasonProblem
            });
            if (reason !== undefined) {
                await commands.executeCommand('alex-linter.insertIgnore', ...target, reason);
            }
        })
    );

    // Start the client. This will also launch the server
    context.subscriptions.push(
        client.start(),
    );
}

// Stop client when extension is deactivated
export function deactivate(): Thenable<void> {
    return client.stop();
}
