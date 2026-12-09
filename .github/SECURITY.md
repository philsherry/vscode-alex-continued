# Security policy

> **Proposed.** The maintainer has not yet confirmed this policy.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Use GitHub's private vulnerability reporting: go to the **Security** tab
of this repository and choose **Report a vulnerability**. Only the
maintainer can see the report.

You can expect an acknowledgement within 7 days. This is a one-person
project, so there is no fixed fix time, but a confirmed vulnerability
takes priority over everything else on the [roadmap](../docs/ROADMAP.md).

## Supported versions

Only the latest release is supported. Fixes are released as a new
version, not backported.

## What counts

The extension reads the text of the files you open and sends it to a
local language server. The extension's own source code makes no network requests (checked
by searching it; the bundled dependencies have not been audited). Reports about the
extension reading or writing files it should not, running code from a
workspace, or the bundled dependencies are in scope. Reports about alex
itself belong to the [alex project](https://github.com/get-alex/alex).
