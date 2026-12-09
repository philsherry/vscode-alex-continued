'use strict';

// A stand-in for DocumentManager that records what the code asks of it.
function fakeDocManager({ upToDate }) {
    const calls = [];
    const record = (name, result) => (...args) => {
        calls.push(name);
        return result === undefined ? undefined : typeof result === 'function' ? result(...args) : result;
    };
    return {
        calls,
        getUpToDateTextDocument: () => upToDate,
        resetDiagnostics: record('resetDiagnostics', Promise.resolve()),
        getNewTaskId: record('getNewTaskId', 1),
        getDocumentSettings: record('getDocumentSettings', Promise.resolve({ profanitySureness: 'maybe' })),
        setDocLinter: record('setDocLinter'),
        setDocQuickFixes: record('setDocQuickFixes'),
        updateDiagnostics: record('updateDiagnostics', (_uri, diagnostics) => {
            calls.diagnostics = diagnostics;
            return Promise.resolve();
        }),
        connection: {
            sendNotification: record('sendNotification'),
            workspace: { applyEdit: record('applyEdit', Promise.resolve({ applied: true })) }
        }
    };
}

module.exports = { fakeDocManager };
