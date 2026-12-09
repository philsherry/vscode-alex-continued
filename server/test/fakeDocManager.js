'use strict';

// A stand-in for DocumentManager that records what the code asks of it.
function fakeDocManager({ upToDate }) {
    const calls = [];
    const manager = { diagnostics: [], quickFixes: {}, warnings: [] };
    const record = (name, result) => (...args) => {
        calls.push(name);
        return result === undefined ? undefined : typeof result === 'function' ? result(...args) : result;
    };
    return Object.assign(manager, {
        calls,
        getUpToDateTextDocument: () => upToDate,
        resetDiagnostics: record('resetDiagnostics', Promise.resolve()),
        getNewTaskId: record('getNewTaskId', 1),
        getDocumentSettings: record('getDocumentSettings', Promise.resolve({ profanitySureness: 'maybe' })),
        setDocLinter: record('setDocLinter'),
        setDocQuickFixes: record('setDocQuickFixes', (_uri, fixes) => { manager.quickFixes = fixes; }),
        updateDiagnostics: record('updateDiagnostics', (_uri, diagnostics) => {
            calls.diagnostics = diagnostics;
            manager.diagnostics = diagnostics;
            return Promise.resolve();
        }),
        connection: {
            sendNotification: record('sendNotification'),
            window: { showWarningMessage: (message) => { manager.warnings.push(message); return Promise.resolve(undefined); } },
            workspace: { applyEdit: record('applyEdit', Promise.resolve({ applied: true })) }
        }
    });
}

module.exports = { fakeDocManager };
