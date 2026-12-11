# Changelog

This file lists all notable changes to this extension. It follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
uses [semantic versioning](https://semver.org/).

The original authors released versions up to 0.6.6, so this file does not
list them. You can find their history in the git log, and in
[tlahmann/vscode-alex](https://github.com/tlahmann/vscode-alex).

## [Unreleased]

### Changed

- **Breaking:** the extension now needs VS Code 1.123 or newer, the first release to ship Node.js 24. If your VS Code is older, you stay on 0.8.0. Update VS Code to get newer releases.
- Added keywords, so the extension is easier to find.
- Building the project needs Node 24 or newer.

### Fixed

- The language server no longer exits if your editor refuses to register it for settings changes or saves. It logs the error and carries on.
- Formatting a file while a check is running no longer clears the findings for a moment.
- The descriptions of the `onSave` and `onType` options for `alex-linter.strategy` were the wrong way round.
- The `alex-linter.profanitySureness` descriptions now say "warning", not "waring".

## [0.8.0] - 2026-12-10

### Added

- Quick fixes that ignore a finding, in one block or in the whole file. They ask why, then write the comments for you. Markdown files only.

## [0.7.0] - 2026-12-10

### Added

- Comments that silence a rule in part of a Markdown file, with a required reason. A comment that does nothing is reported, and says why.

### Changed

- **Breaking:** alex's `ignore`, `disable`, and `enable` comments no longer silence anything. Replace them with `<!--alex ignore: rule -- why-->` and `<!--alex resume: rule-->`. Each old comment is reported where it is.
- Findings and quick fixes put words in quotation marks rather than backticks, which a screen reader may read aloud.
- Each finding ends with a full stop, so VoiceOver pauses before the line and column numbers.
- The command is listed as "Alex Linter (Continued)" in the Command Palette, so you can tell it from the original's.
- The README lists what is new since the original, and points to Gender Decoder (Continued).

## [0.6.8] - 2026-12-09

### Added

- A warning when the original Alex Linter (`tlahmann.alex-linter`) is also
  installed. Both extensions use the same command, so one of them failed to
  start with "command 'alex-linter.lint' already exists". The warning says to
  uninstall the original and reload, and has a button that shows it.
- A warning, shown once per file, when a JavaScript config (`.alexrc.js`, `.alexrc.cjs` or `.alexrc.mjs`) is found. The extension never runs it, and used to skip it without saying so.

### Changed

- Each finding now shows alex's rule ID (such as `invalid` or `he-she`) in
  place of `alexLintError-6`, so you know what to put in an `allow` list.
  Quick fixes are matched to their finding by position as well, so they stay
  with the right one when a rule fires more than once.
- The README opens with a note that this continues the original extension,
  names its authors, and says to uninstall the original first.
- The README screenshot is new, in place of the original screencast, which
  showed the old name and messages.

## [0.6.7] - 2026-12-09

### Added

- Project config files are read, so a project can decide what is flagged
  without every contributor changing their VS Code settings. The extension
  looks for the nearest `.alexrc`, `.alexrc.json`, `.alexrc.yml`,
  `.alexrc.yaml` or `alex` field in `package.json`, walking up from the file
  being checked, and for an `.alexignore` that lists files to skip. Options in
  a config file win over the VS Code settings. `.alexrc.js` is not loaded,
  because it would run code from the workspace. Requested in
  [tlahmann/vscode-alex#8](https://github.com/tlahmann/vscode-alex/issues/8)
  and [#4](https://github.com/tlahmann/vscode-alex/issues/4).
- `profanitySureness` in a config file accepts a number (0 to 2) as well as
  the names the VS Code setting uses.
- Comments such as `<!--alex ignore invalid-->` silence a paragraph in
  Markdown files.

### Fixed

- The language server no longer crashes with
  `Cannot read properties of undefined (reading 'getText')` when a file is closed, renamed or deleted
  while it is waiting to be checked. This is the crash that stops the
  extension working until VS Code is restarted.
- Markdown and LaTeX files are checked again. The extension was only
  activated by plain text files, so someone working only in Markdown got no
  checking at all. See the
  [research notes](docs/RESEARCH.md#why-markdown-stopped-being-checked-and-what-we-did).
- VS Code no longer logs the warning "DiagnosticCollection with name
  'AlexLinter' does already exist" when the extension starts. The
  extension and the language client each created one.
- The command palette entry was misspelt "AlexLiner". The command and the
  settings page now use the name "Alex Linter".

### Changed

- New icon, drawn as an SVG, so it is different from the original
  extension's. The Marketplace refused the old one as too similar.
- Markdown files are checked with alex's Markdown mode. Code blocks, inline
  code and link addresses are no longer flagged, and
  `<!--alex ignore invalid-->` comments can silence a single paragraph.

- The extension is now **Alex Linter (Continued)**, published as
  `philsherry.alex-linter-continued`, with the version continuing from the
  original's 0.6.6. Uninstall the original `tlahmann.alex-linter` first, as
  both use the same commands and settings. The `alex-linter.*` settings are
  unchanged.
- The minimum VS Code version is now 1.52.0. The manifest said 1.47.0, but
  the language client the extension uses needs 1.52.0, so the older value
  promised versions it could not run on.

### Development

- The extension can be built from a fresh checkout again. The build tools
  were used by the scripts but never listed as dependencies.
- Added unit tests for the crash fix, Markdown checking and reading project
  config files, run with `npm run test:unit`.
- Added `examples/project-config`, a sample project with an `.alexrc.yaml`
  and an `.alexignore`, checked by a test so it stays accurate.
- `F5` on **Launch Client** now builds first and turns off the original
  extension in the test window. Added build, test, lint and package tasks.
  `npm test` now runs the unit tests, and the dead end-to-end launch entry
  and `tslint` setting are gone.
- Added a `.markdownlint.yaml`, the same as the maintainer's other
  projects, and fixed the Markdown it flagged.
- Added continuous integration. It type-checks, lints, tests and builds on
  the oldest supported Node, the current long-term release and the newest
  release.
- The package is now built from a list of what to include, so it holds only
  the bundled client and server, the licence notices, the README and this
  changelog. A new folder can no longer end up in it by accident.
- Building the project needs Node 22 or newer.
