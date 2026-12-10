# Contributing

Thank you for helping. Please read the [code of conduct](CODE_OF_CONDUCT.md)
and the [roadmap](../docs/ROADMAP.md) first, so your work fits the plan.
The reasoning behind past decisions is in [RESEARCH.md](../docs/RESEARCH.md).

## Before you start

- Check the roadmap and open issues. If your idea is not there, open an
  issue before writing much code.
- Small fixes can go straight to a pull request.

## Setting up

You need Node 22 or newer (the `engines` field in `package.json` is the
source of truth, and the minimum moves forward as Node versions reach end
of life).

```sh
npm ci --ignore-scripts
npm ci --prefix server
npm ci --prefix client
npm run test:unit
npm run webpack
```

## Trying your change in VS Code

1. Open the repository folder in VS Code.
2. Open Run and Debug (`Cmd+Shift+D` on macOS, `Ctrl+Shift+D` elsewhere).
3. Choose **Launch Client** and press `F5`. This builds the extension and
   opens a second window, the Extension Development Host, with
   `example.txt`, `example.md` and a sample project config open.
4. Check your change there. The window turns off `tlahmann.alex-linter`,
   the original extension, so findings do not appear twice.

To debug the language server as well, choose **Client + Server**.

To check that a Markdown file alone starts the extension, choose **Launch
Client (Markdown only)**. It opens only `example.md`.

The same steps are in the Command Palette as tasks: **Tasks: Run Build
Task**, **Tasks: Run Test Task**, and **Tasks: Run Task** for `lint` and
`package`. `package` writes a `.vsix` to `tmp/package/`. Running the tests
replaces the built server, so `F5` builds again before it launches.

## Rules for a pull request

- **Branch from `main`.** One change per pull request.
- **Every bug fix has a test** that fails without the fix.
- **Add a `CHANGELOG.md` entry** under **Unreleased**, in
  [Keep a Changelog](https://keepachangelog.com/) style.
- **Pull requests are squash-merged.** The title becomes the commit
  message: `type: lowercase description`, 72 characters or fewer, no full
  stop. Types: `feat`, `fix`, `docs`, `test`, `build`, `ci`, `refactor`,
  `chore`.
- **Checks must pass.** CI type checks, lints, runs the unit tests, and
  builds the bundles on the supported Node versions.
- **Lint and formatting:** *coming.* A formatter and a tighter lint set
  are planned for stage 1b, and will be enforced in CI.
- Do not commit generated output, `node_modules`, or personal notes.

## Language and tone

This extension is about language, so wording in the docs, messages, and
tests matters. Describe people as they describe themselves, avoid
assuming a reader's abilities, and see [ACCESSIBILITY.md](../ACCESSIBILITY.md).

## Credit

The project continues work by Shinnosuke Watanabe and Tobias Lahmann, and
their history stays in the repository. Contributors are credited in the
changelog and the release notes.

## Releasing

Releases are cut by the maintainer.
Change `version` in `package.json` and move the `[Unreleased]` entries in `CHANGELOG.md` under a new `## [x.y.z] - date` heading, in one pull request, and run `npm run release:check` first.
When that merges to `main`, the Release workflow makes a signed tag, builds the `.vsix`, and creates the GitHub release with the changelog section as its notes.
A second job then publishes the same package to the Marketplace and Open VSX, once the maintainer approves it in the `publish` environment.
