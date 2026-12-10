// What is wrong with a reason typed into the box, if anything
export function reasonProblem(reason: string): string | undefined {
    if (!reason.trim()) {
        return 'Say why, or press Escape to cancel.';
    }
    return reason.includes('-->') ? 'Leave out "-->", which ends the comment.' : undefined;
}
