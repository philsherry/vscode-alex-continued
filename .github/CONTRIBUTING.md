# Contributing

> **Proposed.** The maintainer has not yet confirmed these rules. Items
> marked *coming* depend on [stage 1b of the roadmap](../docs/ROADMAP.md#stage-1b-ground-rules-for-contributors).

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

## Rules for a pull request

- **Branch from `main`.** One change per pull request.
- **Every bug fix has a test** that fails without the fix.
- **Add a `CHANGELOG.md` entry** under **Unreleased**, in
  [Keep a Changelog](https://keepachangelog.com/) style.
- **Pull requests are squash-merged.** The title becomes the commit
  message: `type: lowercase description`, 72 characters or fewer, no full
  stop. Types: `feat`, `fix`, `docs`, `test`, `build`, `ci`, `refactor`,
  `chore`.
- **Checks must pass.** CI type checks, lints, runs the unit tests and
  builds the bundles on the supported Node versions.
- **Lint and formatting:** *coming.* A formatter and a tighter lint set
  are planned for stage 1b, and will be enforced in CI.
- Do not commit generated output, `node_modules`, or personal notes.

## Language and tone

This extension is about language, so wording in the docs, messages and
tests matters. Describe people as they describe themselves, avoid
assuming a reader's abilities, and see [ACCESSIBILITY.md](../ACCESSIBILITY.md).

## Credit

The project continues work by Shinnosuke Watanabe and Tobias Lahmann, and
their history stays in the repository. Contributors are credited in the
changelog and the release notes.
