# Research and decisions

This records what we looked into before changing this extension, what we
found, and why we chose what we did. It is here so that anyone picking
the project up, or wondering why it works as it does, can follow the
reasoning instead of guessing at it.

Facts were checked on 9 December 2026 unless a section says otherwise.
Where something was not checked, it says so. Decisions that are still
open are marked **Open**.

## Why this project exists

### The crash

The language server in `tlahmann.alex-linter` 0.6.6 crashed with
`TypeError: Cannot read properties of undefined (reading 'getText')`.

`getUpToDateTextDocument` returns `this.documents.get(uri)`, which is
`undefined` when a file has been closed, renamed, or deleted while its
lint was still queued. `executeLinter` then called `getText()` on it.
This showed up when moving and creating Markdown files quickly.

The fix is a guard in `executeLinter` and in
`applyTextDocumentEditOnWorkspace`, which looks documents up the same
way. It type-checks on TypeScript 4.4.3. There is no automated test for
it yet.

### Why continue it, not wait for a fix

We looked for an upstream fix, existing issues, and pull requests before
patching:

- The last commit to `tlahmann/vscode-alex` was on 21 September 2021,
  and 0.6.6 is the latest Marketplace release. There are no GitHub
  releases or tags.
- Three pull requests are open (#12 to #14), all for coc.nvim and all
  from 3 January 2025. None touch this bug.
- Five issues are open, and none mention the crash.
- The only other Alex extensions we found were `shinnn.alex` (2015) and
  `KaanGenc.writing-assistant` (2021), a general writing checker. Neither
  is a replacement.

Given that, we chose to continue the project as a fork whose lineage is
visible, rather than present it as new work.

### Lineage and licence

The extension began as `shinnn/vscode-alex` by Shinnosuke Watanabe
(2015). Tobias Lahmann carried it on from 2020. We keep the full git
history, so every inherited commit still carries its author. Squashing
it into one commit would have made it look like our work, and it would
have broken any later comparison with the upstream.

Neither upstream repository ever shipped a licence file. Both only say
`MIT` in `package.json`. The `LICENSE` file here is MIT with copyright
lines for Watanabe (2015), Lahmann (2020-2021) and Phil Sherry (2026).
"Tobias Lahmann" is inferred from the GitHub handle `tlahmann` and a
commit email, so it may need correcting.

Pull requests to this project are squash-merged. That tidies new work
only. The inherited history is left alone.

## Project config files (`.alexrc`, `.alexignore`)

### The problem

Upstream issue [tlahmann/vscode-alex#8](https://github.com/tlahmann/vscode-alex/issues/8), "Support AlexJS Configuration" (raised by @miffels, with a comment from Phil Sherry describing the same symptom), reports that a
project's `.alexrc.yaml` has no effect in the editor. We reproduced it
on a project whose `.alexrc.yaml` allows a list of words. The `alex`
command line respected the file, and the extension flagged every one of
those words anyway.

The cause is simple: the server calls alex's `text()` function with the
VS Code settings and never reads any config file. Alex's own command line
does that through `unified-engine`, which the `text()` function does not
use.

### What we built

On the `feat/alexrc-support` branch, which is not yet released, the
server finds the nearest config file and the nearest
`.alexignore`, starting in the folder of the file being checked and
walking up. Options from a config file override the VS Code settings.
`profanitySureness` may now be a number as well as a name, because config
files use numbers.

We tested this against a real project config (an `allow` list of about
110 rule IDs and `profanitySureness: 1`). A test sentence went from three
messages to none. A copy of one chapter of a book on accessibility went
from 17 messages to 6, and an `.alexignore` entry excluded a `drafts/`
folder and nothing else. We have not yet tested it inside VS Code, and
there is no automated test.

### Rule IDs are not the words

An `allow` list takes alex's rule IDs, and the ID is often not the word
you see highlighted. Writing `allow: [disabled]` has no effect: alex
reports "disabled" under the rule ID `invalid`. In a survey of a
321-file book (alex 9.1.0, `noBinary: true`, `profanitySureness: 1`),
the most common triggers were:

|   Count | Rule ID           | Typical words                    |
| ------: | ----------------- | -------------------------------- |
|    1203 | `he-she`          | he, she                          |
|     966 | `invalid`         | disabled, invalid                |
|     646 | `her-him`         | his, him, her                    |
|     266 | `just`            | just                             |
|     218 | `nuts`            | mental, crazy, insane            |
|     202 | `add`             | ADHD, ADD                        |
| 88 each | `easy`, `clearly` |                                  |
|      84 | `simple`          |                                  |
|      66 | `special`         | special needs, differently abled |

The `he-she` and `her-him` counts are high because alex flags single
gendered pronouns by default. The `noBinary` option makes no difference to
that: we got identical counts with and without it. What `noBinary: true`
adds is flagging paired forms such as "he or she" and "garbageman or
garbagewoman" (tested on alex 9.1.0: "He or she went home." is not flagged
by default and gets two `he-she` messages with `noBinary: true`).

The diagnostic currently carries a code such as `alexLintError-6`, which
says nothing about what to allow. **Open:** show the rule ID in the
hover (a small change), and possibly offer a quick fix that adds an
`allow` entry to the nearest config file.

### An allow list is too blunt for some writing

Writing about disability, language, or harm often has to quote the very
terms alex flags, for example as examples of what not to say. A
rule-level `allow` silences them everywhere, including where the text
uses them badly. That is why per-instance suppression matters.

We tested alex 9.1.0 with a sentence containing "disabled":

| Input                                                           | `text()`    | `markdown()`                     |
| --------------------------------------------------------------- | ----------- | -------------------------------- |
| plain                                                           | flagged     | flagged                          |
| `<!--alex ignore-->` first                                      | flagged     | not flagged                      |
| `<!--alex ignore invalid-->` first                              | flagged     | not flagged                      |
| `<!--alex disable invalid-->` then `<!--alex enable invalid-->` | all flagged | only text after `enable` flagged |

Comment suppression works with `markdown()` and not with `text()`.

### Why Markdown stopped being checked, and what we did

Before September 2021 the extension chose the alex function by the
document's language ID: `alex()` (its Markdown mode) for Markdown, and
`alex.text()` for everything else. On 21 September 2021 Tobias Lahmann's
commit `b0e49fb`, "remove explicit markdown support", took that choice out,
along with the `is-md` dependency and the `onLanguage:markdown` and
`onLanguage:latex` activation events. The message says only that Markdown
support was "currently intended to be reimplemented in the future".

**The reason is not written down anywhere.** There is no issue, pull
request, or comment about it. What the history does show is that it was one
of three commits made on the same day, after a large dependency and
TypeScript update (`1a1b4fc`) that added the `@types/alex` typings. It
looks like part of tidying the code during that upgrade, not a decision
that Markdown should not be checked. We cannot be sure.

It was also only a half-removal. The client's document selector in
`client/src/extension.ts` still says "Register the server for plain text,
markdown, and latex documents", so the server was still offered Markdown
files, but the extension was only woken up by a plain text file. Someone
who opened only Markdown files, and had no plain text file open, got no
checking at all. That may explain some of the "linter does not run"
reports on the parent repositories, such as
[tlahmann/vscode-alex#2](https://github.com/tlahmann/vscode-alex/issues/2).
We have not confirmed that.

Markdown is where much of the writing this extension exists for happens,
so we put it back. On a test document, checking the same text in each
mode with alex 9.1.1 gave:

|                                                 | `text()` | `markdown()` |
| ----------------------------------------------- | -------- | ------------ |
| Findings                                        | 7        | 2            |
| Words in fenced code                            | flagged  | skipped      |
| Words in inline code                            | flagged  | skipped      |
| Words in a link address                         | flagged  | skipped      |
| `<!--alex ignore invalid-->` before a paragraph | flagged  | not flagged  |

The two findings left in Markdown mode were ordinary prose. Fenced code,
inline code, and link addresses no longer produce noise, and suppression
comments work. Unit tests cover all of this, and a further test checks
that the manifest activates the extension for every language the client
registers, so the two cannot drift apart again.

LaTeX has no alex mode of its own, so it is still checked as plain text.

### Is alex itself still maintained?

Mirroring the command line only makes sense if the command line is a
stable target, so we checked its history (as of 9 December 2026):

- `get-alex/alex` was created in August 2015, has about 5,100 stars, is
  MIT-licensed, and is not archived.
- Releases: 8.x in 2019 and 2020, 9.x in 2020, 9.1.1 and 10.0.0 on
  20 October 2021, 11.0.0 on 4 November 2022 (which made the package
  ESM-only) and 11.0.1 on 18 August 2023, still the latest. There has been
  no release in over three years.
- The maintainer's last commit was on 18 August 2023. Since then there are
  two outside contributions: a missing dependency added on 19 July 2024
  and a link to `coc-alex` added to the integrations list on
  27 November 2024.
- There are 21 open issues and 4 open pull requests.
- `unified-engine`, which does the config discovery, published 12.0.1 on
  27 November 2026, so the ecosystem alex builds on is still active.

So alex is in maintenance mode: quiet, but not abandoned in the way the
original extension was. It makes the command line a reasonable thing to
mirror, and a poor thing to wait on for new features.

Alex 11 did not change config discovery. On its `main` branch, `cli.js`
still sets `rcName: '.alexrc'`, `packageField: 'alex'` and
`ignoreName: '.alexignore'`, and the command line still has no option to
give a config or ignore file path. Its readme documents `.alexrc`,
`.alexrc.yml`, `.alexrc.yaml` and `.alexrc.js`.

Moving this extension from alex 9.1.0 to 11 is the larger risk. Alex 11
is ESM-only, as much of the `unified` family has been since 2021. The
server is bundled by webpack into one CommonJS file, and a bundler can
usually fold ESM-only dependencies into that, so ESM alone is not
necessarily a blocker. We have not tried it. What we did find is that
the bundling tools (`webpack`, `ts-loader`, `merge-options`) are not
declared in any `package.json`, so the build cannot be run from a fresh
checkout, and the toolchain is old. That needs sorting out before an
upgrade can be tested. Alex 9 keeps working, so nothing forces the move.

### Which config file names to read

Alex 9.1.0 uses `unified-engine` 8.2.0 with `rcName: '.alexrc'`,
`packageField: 'alex'` and `ignoreName: '.alexignore'`. From
`unified-engine`'s source, the names it looks for are:

| Name                          | Alex 9 CLI | Read here today |
| ----------------------------- | ---------- | --------------- |
| `.alexrc`                     | yes        | yes             |
| `.alexrc.yml`, `.alexrc.yaml` | yes        | yes             |
| `.alexrc.js`                  | yes        | no, on purpose  |
| `.alexrc.json`                | no         | yes             |
| `package.json` `alex` field   | yes        | yes             |

Two differences from the command line need a decision, and are **Open**:

- **`.alexrc.json`** is read here and the alex 9 command line does not
  read it, so a project could behave differently in the editor and in CI.
  The readme of alex 11 does not mention it either, so we do not know
  whether any version reads it.
- **JavaScript configs** (`.alexrc.js`, and `.cjs` and `.mjs` in newer
  versions) are not loaded. Loading one runs code from the workspace. The
  plan is to skip them and write a warning to the output log, not to
  ignore them silently.

We have not checked how the command line reads an extensionless
`.alexrc`, as JSON or as YAML. The loader here accepts both.

### What other projects do

Before settling on names, we surveyed the root of 64 repositories
maintained by one author, to see what naming conventions people reach for.
This is one person's repositories, some old or forked, not evidence about
users in general.

| Shape                 | Files | Examples                                   |
| --------------------- | ----: | ------------------------------------------ |
| `<tool>.config.<ext>` |   165 | `commitlint.config.js`, `eslint.config.js` |
| `<tool>.<ext>`        |   141 | `tsconfig.json`, `pyproject.toml`          |
| `.<tool>.<ext>`       |   105 | `.markdownlint.yaml`, `.yamllint.yaml`     |
| `.<tool>rc`           |    83 | `.prettierrc`, `.shellcheckrc`             |
| `.<tool>rc.<ext>`     |    59 | `.lintstagedrc.json`, `.eslintrc.json`     |

Out of 565 tool config files, 259 (45%) start with a dot, and 142 (25%)
end in `rc`, with or without an extension.

For tools that accept more than one form, the choice was split:
Prettier (39 repositories) was `.prettierrc` 28 times, against
`prettier.config.*` 6 times. ESLint (35) was `.eslintrc.*` 19 times and
`eslint.config.*` 15 times. Tools with one documented form were used
consistently: markdownlint and yamllint always as dotted files, and
commitlint, cspell, and vite always as `*.config.*`.

Two readings, neither proven: a tool's own documentation mostly decides
the form, and where there is a choice, an older `.rc` style sits beside
a newer `*.config.*` style. We did not check commit dates. Only one
repository used an alex config at all, so this tells us nothing about
what other Alex users do.

### Options for names

1. **Mirror alex exactly.** Read the names the bundled alex reads, and
   no others. The editor and `npx alex` always agree. Recommended.
2. **Mirror alex, plus `alex.config.*` as extension-only names.** This
   matches what ESLint and Prettier users may expect, but the command
   line would ignore those files, so the two could disagree.
3. **Propose `alex.config.*` to `get-alex/alex`**, and follow if it is
   accepted. The cleanest route, but we cannot rely on it.

Whichever is chosen, the list of names lives in one constant, so a change
is one line.

### Direction so far: keep existing names, add extensioned ones

The project owner's position is that no name people already use should
be taken away, and that new default names should always carry an
extension. They prefer `*.config.(js|ts)` for application config, are
fine with a two-part system where code config is `*.(js|ts)` and
exclude-style config is `*.(txt|yaml)`, and will not impose that
preference on others. That suggests two tiers:

- **Tier 1, existing names, never removed:** `.alexrc`, `.alexrc.yml`,
  `.alexrc.yaml`, `.alexrc.json`, the `alex` field in `package.json`, and
  `.alexignore`.
- **Tier 2, new names with an extension:** `alex.config.(json|yaml|yml)`.
  A new name for the exclude file, such as `alex.ignore.txt` in
  `.gitignore` syntax, is undecided.

If a folder holds both tiers, tier 2 would win and the output log would
say which file was used.

The cost: alex's command line cannot read any tier 2 name, as it has no
option for a config path. A project using `alex.config.yaml` would get its
allow list in the editor while `npx alex` in CI ignores the file. We would
document that clearly, show an info message when only a tier 2 file
exists, and recommend tier 1 to any project that also runs the command
line.

**Open:** whether to adopt these tiers, and the name of the new exclude
file.

### Decision: no code configs

Configs written in JavaScript or TypeScript (`alex.config.(js|cjs|mjs|ts)`
and the `.alexrc.js` the command line reads) are not supported, and we do
not plan to. Supporting them means running code from the workspace, which
needs VS Code's workspace trust handling, a bundled TypeScript
transpiler, and a dynamic `import()` that the bundler must be told to
leave alone. That is a lot of machinery to maintain, and the owner does
not want to carry legacy mechanisms. Extra file names, by contrast, cost
almost nothing, because every data format goes through one YAML parser.

The extension will skip a code config it finds and write a warning to the
output log saying so, and the README will list it as unsupported.
Projects that want the same results in the editor and on the command
line can use a data format.

### Should we continue the command line too?

Alex is MIT-licensed, so a fork is allowed. The command line is small: on
`main`, `cli.js` is 4.8 KB and `index.js` is 3.3 KB. The substance is in
`retext-equality` (the rules), `retext-profanities` and `unified-engine`
(file discovery), all published by the same maintainer as alex.

Alex 11.0.1 is behind its own parts. It pins `retext-equality ~6.6.0`,
`retext-profanities ~7.2.0` and `unified-engine ^10`, and the latest
releases are `retext-equality` 7.1.0 (May 2024), `retext-profanities`
8.0.0 (September 2023) and `unified-engine` 12.0.1 (November 2026). So
moving to alex 11 would still leave us on older rules than exist.
`retext-equality` was last pushed to in May 2024 and is not archived.

Options:

1. **Don't fork; contribute upstream.** Small pull requests to
   `get-alex/alex`, such as updating the rule libraries or adding a
   config path option. It costs almost nothing, though there are already
   four open pull requests, so one may sit unanswered.
2. **Make the extension independent of the `alex` package.** Depend on
   `retext-equality`, `retext-profanities`, and the `unified` plugins
   directly, and own the roughly 100 lines of glue. This gives current
   rules, removes the alex 9 versus 11 question, and gives full control
   over config and suppression. The cost is that the editor could drift
   from `npx alex` in CI. We have not yet checked how closely alex's
   messages, ranges, and config keys could be matched.
3. **Fork the command line** as a separate package under a new name. This
   would let it read the new config names and take a config path, so the
   editor and CI agree. The cost is real: the `alex` name on npm is not
   available, users would see two tools, and it is a second thing to
   release and support. It only pays off if upstream stays unresponsive
   and people need the command line to read the new names.

The current leaning is option 1 now, option 2 as the likely second step,
and option 3 only if upstream ignores or refuses a config pull request
and someone asks for it. Until then the extension's config file names
stay tied to the command line's, so there is nothing to reconcile if a
fork happens. **Open.**

### Order of work

The plan, with stages and what counts as done for each, is in the
[roadmap](ROADMAP.md). It includes the proposal to replace `webpack`,
`ts-loader` and `merge-options`, none of which is declared as a
dependency, with esbuild.

### Settings names stay as they are

The extension's VS Code settings are `alex-linter.strategy`,
`alex-linter.noBinary` and `alex-linter.profanitySureness`. These keep
their names and meanings, so nobody's `settings.json` stops working.

## Open issues and pull requests on the parent repositories

We went through every issue and pull request on both parents, to see
which loose ends this project can tie up. The issue text is other
people's writing and is summarised here, not quoted at length.

### `tlahmann/vscode-alex`

| Issue                                                    | Raised by    | State  | What it asks                                           | Where we stand                                                                 |
| -------------------------------------------------------- | ------------ | ------ | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| [#8](https://github.com/tlahmann/vscode-alex/issues/8)   | @miffels     | open   | Support `.alexrc` / `.alexignore`                      | Done on a branch.                                                              |
| [#4](https://github.com/tlahmann/vscode-alex/issues/4)   | @etaiklein   | closed | "Allow configuration" (a link to alex's config docs)   | Closed with no reply and no change at the time. The same work as #8 covers it. |
| [#3](https://github.com/tlahmann/vscode-alex/issues/3)   | @etaiklein   | open   | Run on more file types (YAML, XML, JSON, JS, TS)       | Planned. The client registers plain text, Markdown, and LaTeX only.            |
| [#11](https://github.com/tlahmann/vscode-alex/issues/11) | @kwurst      | open   | Publish to Open VSX                                    | Planned, after a publisher ID exists.                                          |
| [#9](https://github.com/tlahmann/vscode-alex/issues/9)   | @savage-alex | open   | `master` not flagged in the editor, flagged by the CLI | Could not reproduce: see below.                                                |
| [#10](https://github.com/tlahmann/vscode-alex/issues/10) | @onsamyj     | open   | Rename the main branch to "prime"                      | This project's branch is `main`. No action.                                    |
| [#2](https://github.com/tlahmann/vscode-alex/issues/2)   | @etaiklein   | closed | Linter did not run                                     | Fixed in 0.6.1, confirmed by the reporter.                                     |

Pull requests [#12](https://github.com/tlahmann/vscode-alex/pull/12) to [#14](https://github.com/tlahmann/vscode-alex/pull/14) by @Freed-Wu (coc.nvim support, publishing the server to npm,
more alex APIs) are outside this project's scope as it stands. Merged
pull requests #5 to #7 are part of the inherited history.

**Issue [#9](https://github.com/tlahmann/vscode-alex/issues/9).** With alex 9.1.0 and this server's code, "The master
branch." gets one `master` message at each of `unlikely`, `maybe` and
`likely`, the same as the alex library with default options. We tested the
server code in Node, not inside VS Code, so this does not rule out
something in the editor, such as the file's language or the `onSave`
strategy.

### `shinnn/vscode-alex`

| Issue                                                | Raised by    | State | What it asks                                  | Where we stand                                                                                          |
| ---------------------------------------------------- | ------------ | ----- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [#1](https://github.com/shinnn/vscode-alex/issues/1) | @ramblinjan  | open  | "The bit." wrongly flagged as a word fragment | Not reproducible: alex 9.1.0 gives no message for it. The report is from 2018, against much older code. |
| [#4](https://github.com/shinnn/vscode-alex/issues/4) | @OmgImAlexis | open  | Implement quick fixes                         | Already implemented upstream in 0.6.1, per the maintainer's reply on `tlahmann` #2.                     |
| [#5](https://github.com/shinnn/vscode-alex/issues/5) | @melgu       | open  | Where is the extension on the Marketplace?    | `shinnn.alex` was unpublished. Publishing this project answers it.                                      |

Pull requests [#2](https://github.com/shinnn/vscode-alex/pull/2) (optimise an image) and [#3](https://github.com/shinnn/vscode-alex/pull/3) (use an HTTPS link to
alexjs.com), both by @coliff, were never merged. The README's `media/screencast.gif` is
7.4 MB, so #2 may still be worth doing.

## Still to decide

- **GitHub home:** a new repository, or renaming the existing fork. A
  rename keeps GitHub's "forked from" link and changes the fork's URL; a
  new repository loses the link.
- **Publisher ID** for the Visual Studio Marketplace and Open VSX. It
  must be identical on both and in `package.json`. See the
  [Marketplace publishing guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)
  and the
  [Open VSX publishing wiki](https://github.com/eclipse/openvsx/wiki/Publishing-Extensions).
  Until it is chosen, `package.json` keeps the original `name`,
  `publisher`, and repository URLs so nothing goes out under the
  original's identity.
- **Upstream pull request** for the crash fix. Not sent.

## Later, and riskier

- Upgrade alex 9.1.0 to 11.0.1. Alex 11 is ESM-only and the server is
  bundled with webpack as CommonJS, and the bundling tools are not
  declared as dependencies. Not a simple version bump. Untested, and we
  do not promise it.
- Refresh stale dev dependencies (ESLint 7, the VS Code engine `^1.47`).
