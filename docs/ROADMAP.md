# Roadmap

This is what we are aiming for and the order we will do it in. It is
written for anyone who wants to use the extension or help with it. The
reasoning behind the choices is in [RESEARCH.md](RESEARCH.md).

Where a choice has not been made yet, the roadmap gives a suggested
answer and marks it **Proposed**.

## Why this exists

The extension checks your writing with [alex](https://alexjs.com/) and
marks phrasing that may be insensitive or inconsiderate. The original
stopped being updated in 2021, and its language server crashes when a file
is closed while it is waiting to be checked. See the [README](../README.md#credit)
for where it came from.

I write a lot about accessibility, and so about disabled people. Alex
flags "disabled" as possibly insensitive, which is a hard thing to live
with in a book about disability. Writing about disability, language, or harm
often has to use, or quote, the very words alex flags. That is where
most of the wishlist comes from: config files so a project can say what it
allows, a way to suppress a single instance, and diagnostics that name the
rule so you know what to change.

## What this is, and is not

It is a VS Code extension that runs alex over your writing and stays close
to what alex does. It aims to make alex's results fit real writing,
including writing about the subjects alex flags.

It is not a new linter, a new rule set, or a general writing checker. We
do not change what alex considers insensitive. We make it easier to say
"not here" or "not in this project".

## Aims

1. **Get the crash fix to people.** A fix exists and nobody can install it.
2. **Take on what people asked for.** Absorb the relevant issues from both
   original repositories, starting with config file support.
3. **Bring the dependencies up to date**, as far as is sensible, so the
   project is easy to keep going.
4. **Stay small.** We would rather do fewer things properly than carry old
   mechanisms nobody wants to maintain. See [What we are not doing](#what-we-are-not-doing).

## How we will work

- **One stage at a time.** A stage is finished when its "done when" list
  is true. The next one does not start before then.
- **Small pull requests, squash-merged.** One change is one commit on
  `main`.
- **Everyone meets the same standard.** Type checks, lint, formatting, and
  tests run in continuous integration on every pull request, and must pass
  to merge. See [stage 1b](#stage-1b-ground-rules-for-contributors).
- **One release per piece of user-visible work.** Stage 1 is a release.
  Each part of stage 2 is its own release, so a bug in one does not hold up
  the others. Stage 3 is released when it is done.
- **Every bug fix gets a test** that fails without the fix.

### Releases

- Versions follow [semantic versioning](https://semver.org/).
- Below 1.0.0, a breaking change or a new feature is a new minor version, and a fix is a patch. A breaking change is marked **Breaking** in `CHANGELOG.md`, with what to do about it.
- 1.0.0 is a deliberate step, not an automatic one. We take it when the things people depend on (comment syntax, setting names, and command IDs) are settled, new features have had real use, and we are willing to keep them.
- From 1.0.0, a breaking change is a new major version, a new feature is a minor version, and a fix is a patch.
- Changes are listed in `CHANGELOG.md`, with a heading for each release.
- Each release is a git tag, such as `v0.6.7`.
- To start with, the owner publishes by hand using `vsce` and `ovsx`.
  Automating it comes in stage 4.

### Testing

- Logic in the language server has unit tests, run with Node's built-in
  test runner on the compiled code. There is no framework to maintain.
- Fixtures come from real writing wherever possible.
- Before a release, the packaged extension is installed in VS Code and
  tried by hand. The existing end-to-end script (`npm test`) has not been
  run on this project yet, and getting it working is part of stage 4.

### What we support

The rule is a **lower bound that moves up, with no list of versions and
no upper bound**. We never write `20 || 22 || 24`, because then every
new release of Node or VS Code waits for us to add it. Instead we test
for new versions automatically and find out when something breaks.

- **Node (for people building the project):** the oldest release that
  we want to support, written as `>=24` today. Node 22 reaches end of
  life in April 2027, so it is dropped now. When the oldest supported release
  reaches end of life, the bound moves up in an ordinary pull request. Extension users are not affected,
  because VS Code ships its own Node.
- **VS Code:** the engine is `^1.123.0`, the first release that ships Node 24. The oldest release we support is never more than twelve months old,
  and never ships a Node that has reached end of life. Newer VS Code
  releases need nothing from us, as the engine is a lower bound.
- **New versions arrive without us:** continuous integration builds and
  tests on the oldest supported Node, the current long-term release, and
  the newest release, and a weekly scheduled run uses the newest one so a
  breakage is spotted before a user reports it. Nobody has to edit a
  version list for a new Node to be supported.
- **Dependencies:** security fixes are always taken. Updates come as
  automatic pull requests (Dependabot or Renovate) so they do not wait for
  a person to remember. A major version upgrade is its own pull request
  and can be rejected if it is not worth the cost.

### Build tooling

The extension ships as two files, `client/out/extension.js` and
`server/out/server.js`, and `.vscodeignore` leaves out `node_modules`. That
only works because a bundler folds the code and its dependencies into
those files. Without one, the package would have to carry `node_modules`,
which makes it larger and slower to activate. VS Code's guidance on
extensions recommends bundling for those reasons, so some bundling step is
justified.

The current bundler, webpack, is the weak part. Its config has a Microsoft
copyright header, which suggests it was copied from a VS Code language
server sample, and it relied on `ts-loader` and `merge-options`, which no
`package.json` declared. That is part of why the project stopped building
from a fresh checkout.

The plan, **Proposed**:

- **Stage 1 keeps webpack.** We declare the tools it already uses, and
  that is what gets the crash fix out.
- **Stage 3 replaces it with esbuild.** One dependency replaces five
  (`webpack`, `webpack-cli`, `ts-loader`, `merge-options`, and `rimraf`).
  The config is a short script that bundles the client and the server as
  two entry points, with `vscode` marked external. It is much faster, and
  it bundles ESM-only packages, which matters if we ever move to alex 11.
  The `clean` step can use Node's built-in `fs.rm`.
- **Type checking stays separate.** esbuild removes types without
  checking them, so `tsc --noEmit` remains a step of its own, in
  continuous integration and before a release.

We have not tried esbuild on this project. In particular we do not know
whether anything in the server needs special handling when bundled. It
will be tried on its own branch first.

**Open:** whether to pull this forward into stage 1 and skip declaring the
old tools. It would save a throwaway step, but it makes the first release
depend on a build change nobody has tested.

## Stage 0: decisions only the owner can make

Nothing can be released until these are settled. All four were decided
on 9 December 2026, accepting the suggested answers.

| Decision                                                    | Why it blocks                                                                                                    | Decided                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where the project lives on GitHub                           | Everything outward-facing needs a home, and upstream pull requests need a fork.                                  | **Rename the existing fork** `philsherry/vscode-alex` to `vscode-alex-continued`. It keeps GitHub's "forked from" link, so pull requests to the original still work, and GitHub redirects the old URL. A new repository loses both.                                                                                                                                                                                                  |
| Publisher ID, on the Visual Studio Marketplace and Open VSX | It must be identical on both and in `package.json`. Until then nothing may go out under the original's identity. | **`philsherry`**, so it can be reused for other extensions. On 9 December 2026 neither registry showed a publisher or namespace with that name: the Marketplace publisher page and the Open VSX namespace both returned "not found", where known publishers returned a page. That is a public lookup, not a reservation, and the Marketplace may not list a publisher that has no extensions yet. The sign-up form is the real test. |
| Package and display name                                    | Users need to tell it apart from the original.                                                                   | Package `alex-linter-continued`, display name "Alex Linter (Continued)". The ID `philsherry.alex-linter-continued` cannot be confused with `tlahmann.alex-linter`.                                                                                                                                                                                                                                                                   |
| Starting version                                            | The last upstream release is 0.6.6.                                                                              | **0.6.7**: a fix-only release, continuing from the last one.                                                                                                                                                                                                                                                                                                                                                                         |

Because the extension ID changes, the README will tell people to uninstall
the original first.

**Done when:** all four are decided and written down. Done. Applying
them to `package.json`, the README, and the changelog is the first
Stage 1 item still open.

## Stage 1: release the crash fix

The smallest useful release. It contains the crash fix and what is needed
to ship it, and nothing else. The new config file names are not part of
it.

- [x] Guard against a missing document in `executeLinter` and
      `applyTextDocumentEditOnWorkspace` (already on `main`).
- [x] Make the build work from a fresh checkout. It uses `webpack`,
      `ts-loader`, `merge-options`, and `rimraf`, which no `package.json`
      declares. In stage 1 we only declare them. Replacing them comes in
      stage 3 (see [Build tooling](#build-tooling)).
- [x] Add a regression test for the crash, and check it fails without the
      fix.
- [x] Drop the old Node versions straight away: `engines.node` is
      `>=22`, and the `vscode` engine was set to `^1.52.0`, which is
      what `vscode-languageclient` 7 needs (it has since moved up). The old `^1.47.0` promised versions
      that could not run the extension. The server's `"node": "*"` was
      removed. There is no `.nvmrc` or `.node-version` file: `engines` is
      the contract and continuous integration tests the range, so no minor
      or patch version is written down anywhere. Version managers read
      different files (nvm reads `.nvmrc`, nodenv reads `.node-version`,
      asdf and mise only if told to), and a bare major version breaks asdf
      unless it is configured for it.
- [x] Check Markdown properly again. The extension was only activated by
      plain text files, although it registered for Markdown and LaTeX as
      well, and it never used alex's Markdown mode. It now activates for
      all three, and checks Markdown with `markdown()`, which skips code
      and link addresses and honoured `<!--alex ignore-->` comments until 0.7.0. See
      [Why Markdown stopped being checked](RESEARCH.md#why-markdown-stopped-being-checked-and-what-we-did).
      This goes into the first release because Markdown is where much of
      the writing happens.
- [x] Add continuous integration that type-checks, lints, tests, and
      builds on the oldest supported Node, the current long-term release,
      and the newest release, with a weekly run so a new Node release that
      breaks things is noticed. Only the oldest version is a number.
- [x] Update `package.json`, README, and changelog to the new name,
      publisher, and repository (after stage 0).
- [x] Package only what the extension needs. A whitelist `.vscodeignore`
      takes the package from 2,115 files to 10, and a `vscode:prepublish`
      script builds the bundles first so stale output cannot ship.
- [x] Update dependencies with known vulnerabilities (`npm audit fix`), and
      move the server and client lockfiles to the current format. Nine
      findings remain in the server's production dependencies, all through
      alex 9. They are fixed by the alex upgrade in stage 3. Until then
      `npm ci` also prints deprecation warnings from those old
      dependencies and from ESLint 7, which stage 1b replaces.
- [x] Package the extension, install it, and open then close a file while
      a check is queued, to confirm the crash is gone.
- [x] Publish to the Marketplace and to Open VSX, and tag the release.

Covers: the crash; [tlahmann/vscode-alex#11](https://github.com/tlahmann/vscode-alex/issues/11)
(publish to Open VSX); [shinnn/vscode-alex#5](https://github.com/shinnn/vscode-alex/issues/5)
(where is the extension?).

**Done when:** the extension installs from both registries, and the crash
cannot be reproduced.

## Stage 1c: a new icon

**Done 9 December 2026, and brought forward.** The Marketplace refused the
first upload with "The extension icon is too similar to an existing icon",
because it was the original extension's icon.

- [x] Redraw it as an SVG (`media/icon.svg`, the source) with a 256 px PNG
      export (`media/icon.png`) for the Marketplace, which needs PNG.
- [x] Make it distinguishable from the original: a lowercase "a" with a
      squiggle under it, like a linter's underline, then three dots for
      "continued".
- [x] Colours from the maintainer's accessibility champion dark palette:
      background `#15101e`, text `#f2e5cf` (15:1 on the background),
      accent rose `#c57dad` (6:1), gold `#caa34e` for the dots.
- [x] Do not copy the alex wordmark. It is the alex project's logo,
      MIT licensed with no separate trademark notice, and this extension is
      not made by that project.
- [x] Remove `icon.ai`. It is still in the git history.

To re-export the PNG: `rsvg-convert -w 256 -h 256 media/icon.svg -o
media/icon.png`.

## Stage 1b: ground rules for contributors

Done straight after stage 1 and before any feature work, because the
formatting change touches every file and would conflict with work already
in progress. The aim is that anyone contributing meets the same standard,
and that the standard is checked by machines, not argued about in reviews.

Everything here is **Proposed** until the owner confirms it.

**What is there today:** ESLint 10 with typescript-eslint 8 and TypeScript
6.0, configured in `eslint.config.mjs`. The rules are the two recommended
sets and `semi`, with `no-unused-vars` and `no-explicit-any` switched off.
There is no formatter, no `.editorconfig`, and no check on commit messages.
The code mixes 4-space indents in the source with tabs in the build config.
The tests are not linted, as lint only covers `src`.

**The toolchain comes first, in this order,** because each step needs the
one before it:

1. **TypeScript 4.4 to the newest 6.0 release.** Done. typescript-eslint 8
   needs TypeScript 4.8.4 or newer, and it supports versions below 6.1, so
   TypeScript 7 is not an option for it yet. The `tsconfig` files may need
   changes, as options that were fine in 4.4 are deprecated now.
2. **`@types/node` to match the Node floor.** Done. Its current types do not
   parse with TypeScript 4.4, so this waits for step 1.
3. Done. **ESLint 7 to 10 and typescript-eslint 4 to 8, with an
   `eslint.config.mjs`** (the "flat" format) in place of `.eslintrc.js`.
   That skips two major versions, so it follows ESLint's migration guides
   for 8, 9, and 10. ESLint 10 needs Node `^20.19`, `^22.13` or `>=24`, and
   our floor is now `>=24`.

Each step is its own pull request, and the checks must pass after each.
The rules below build on a current ESLint and are not started before it.

- [ ] **A formatter** so layout is never a review comment. The suggestion
      is Prettier, which covers TypeScript, JavaScript, JSON, Markdown, and
      YAML. **Open:** tabs or spaces, and the width. Spaces at 4 keeps the
      diff smallest. Tabs let each reader choose their own width, which is
      an accessibility argument as well as a preference.
- [ ] **`.editorconfig`**, so editors agree on indent, line endings, and
      trailing whitespace before the formatter runs.
- [ ] **A tighter ESLint set.** Keep the recommended rules, lint the
      tests and config files too, and review each rule that is switched off
      today: turn it on, or record why it stays off.
- [ ] **Commit and pull request titles** as `type: lowercase description`,
      72 characters or fewer. Pull requests are squash-merged, so the title
      is the commit message, and CI checks the title.
- [ ] **Markdown and YAML checks** for the docs and workflows
      (markdownlint, yamllint), and a spelling check set to British
      English.
- [ ] **Check our own writing with alex.** This is a writing checker, so
      its documentation should pass it. Anything flagged on purpose uses a
      suppression comment or an allow entry, with a reason.
- [ ] **One command to fix, one to check.** `npm run format` and
      `npm run lint:fix` change files; the checks fail without changing
      anything, so CI and contributors run the same thing.
- [ ] **Enforce it in CI.** The checks run on every pull request and must
      pass to merge. A pre-commit hook is a convenience for people who want
      one, and is never the gate.
- [ ] **A `CONTRIBUTING.md`** that states these rules in a few lines and
      shows the two commands.
- [ ] **Reformat everything once**, in a single commit that does nothing
      else, and list it in `.git-blame-ignore-revs`. This matters here:
      without it, `git blame` would credit every reformatted line to the
      reformat and hide who wrote the original code. GitHub honours the
      file, so the history that credits Shinnosuke Watanabe and Tobias
      Lahmann stays visible.

**Done when:** a fresh clone passes the checks, a pull request that breaks
them cannot merge, and `git blame` still shows the original authors.

## Stage 2: what people asked for

Each part is a release. They are kept independent of which version of alex
is bundled, so the stage 3 upgrade does not mean redoing them.

### 2a: show the rule ID

- [x] Show the rule ID in the hover instead of `alexLintError-6`, so people
      know what to put in an `allow` list.

**Done when:** a diagnostic shows its alex rule ID, with a test.

### 2b: config files

Much of this is already written on the `feat/alexrc-support` branch.

- [x] Read `.alexrc`, `.alexrc.yml`, `.alexrc.yaml`, `.alexrc.json`, an
      `alex` field in `package.json`, and `.alexignore`.
- [ ] Decide the names of the new extensioned forms. This is decided here,
      once the fixes are out, and not before.
- [x] Tell people when a file that looks like config is skipped, such as a
      JavaScript one.
- [x] Fix the README, which says the extension reads "the same files as
      the command line" while it reads more.

Covers: [tlahmann/vscode-alex#8](https://github.com/tlahmann/vscode-alex/issues/8)
and [#4](https://github.com/tlahmann/vscode-alex/issues/4).

**Done when:** a project's `.alexrc.yaml` and `.alexignore` take effect in
the editor, tested against real project config.

### 2c: suppression comments and languages

- [x] Check Markdown with alex's `markdown()` function, so
      alex's comments are read. Done in stage 1, and replaced by `ignore:` and `resume:` in 0.7.0.
- [ ] Add a setting for which languages are checked.
- [ ] Look into the reports we could not reproduce and either fix them or
      ask the reporters for more detail.

Covers: [tlahmann/vscode-alex#3](https://github.com/tlahmann/vscode-alex/issues/3)
(more file types);
[#9](https://github.com/tlahmann/vscode-alex/issues/9) (`master` not
flagged); [shinnn/vscode-alex#1](https://github.com/shinnn/vscode-alex/issues/1)
("The bit." flagged).

**Done when:** each item works and is tested, or has an explanation
recorded in the issue it came from.

## Stage 3: bring dependencies up to date

Each of these is a separate pull request.

- [ ] Replace webpack with esbuild, as set out under
      [Build tooling](#build-tooling): two entry points, `vscode` external,
      `tsc --noEmit` as a separate step, and `fs.rm` instead of `rimraf`.
      Try it on its own branch first and check the packaged extension
      still works.
- [x] TypeScript, `@types/node`, ESLint, and typescript-eslint, moved to
      [stage 1b](#stage-1b-ground-rules-for-contributors) because the lint
      rules depend on them.
- [x] Raise the VS Code engine.
- [ ] Update the language server libraries.
- [ ] Trial alex 11, or dropping the `alex` package and using its rule
      libraries directly. Alex 11 is ESM-only and sits on older rule
      libraries than exist, so the trial may reject it. The options are in
      [RESEARCH.md](RESEARCH.md#should-we-continue-the-command-line-too).
- [ ] Turn on automatic dependency update pull requests.
- [ ] Remove anything that is no longer used.

**Done when:** `npm audit` shows nothing we can fix, the build and tests
pass on current tools, and the behaviour from stage 2 is unchanged.

## Stage 4: keeping it going

- [ ] Get the end-to-end script working.
- [x] Publish from CI, if the registries support it, instead of by hand.
- [ ] Quick fixes that change every occurrence, in one file or all of them.
- [x] Quick fixes that ignore one finding, or all of them.
- [x] A short contributing guide.
- [ ] Send the crash fix and other relevant changes upstream to
      `tlahmann/vscode-alex` and `get-alex/alex` as pull requests, in case
      they are useful to the original projects.

## What we are not doing

These were looked at and left out on purpose.

- **Config files written in JavaScript or TypeScript.** They run code from
  the workspace and need a lot of machinery to support. Data formats are
  supported instead.
- **A separate fork of the `alex` command line.** Revisited only if
  upstream will not take a config pull request and people need one.
- **Vim and Neovim support** ([tlahmann/vscode-alex#14](https://github.com/tlahmann/vscode-alex/pull/14)),
  **publishing the server to npm** ([#12](https://github.com/tlahmann/vscode-alex/pull/12)) and
  **more alex APIs** ([#13](https://github.com/tlahmann/vscode-alex/pull/13)).
  These are outside what the extension is for. They could return if
  someone wants to maintain them.
- **Changing what alex flags.** That belongs to alex and its rule
  libraries.
- **Renaming the main branch to "prime"**
  ([tlahmann/vscode-alex#10](https://github.com/tlahmann/vscode-alex/issues/10)).
  This project's branch is `main`.

## Where each parent issue goes

| Issue                                                                                                                           | Stage                          |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| [tlahmann #11](https://github.com/tlahmann/vscode-alex/issues/11): Open VSX                                                     | 1                              |
| [shinnn #5](https://github.com/shinnn/vscode-alex/issues/5): where is the extension?                                            | 1                              |
| [tlahmann #8](https://github.com/tlahmann/vscode-alex/issues/8), [#4](https://github.com/tlahmann/vscode-alex/issues/4): config | 2b                             |
| [tlahmann #3](https://github.com/tlahmann/vscode-alex/issues/3): more file types                                                | 2c                             |
| [tlahmann #9](https://github.com/tlahmann/vscode-alex/issues/9): `master` not flagged                                           | 2c (investigate)               |
| [shinnn #1](https://github.com/shinnn/vscode-alex/issues/1): "The bit." flagged                                                 | 2c (investigate)               |
| [tlahmann #2](https://github.com/tlahmann/vscode-alex/issues/2): linter did not run                                             | Already fixed upstream         |
| [shinnn #4](https://github.com/shinnn/vscode-alex/issues/4): quick fixes                                                        | Already done upstream in 0.6.1 |
| [tlahmann #10](https://github.com/tlahmann/vscode-alex/issues/10): rename to "prime"                                            | Not doing                      |
