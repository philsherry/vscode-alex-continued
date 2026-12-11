# Alex Linter (Continued)

![Alex Linter (Continued): catch insensitive, inconsiderate writing. A VS Code extension, using alex. The words motherland, addicts, his, and crazy are each underlined with a squiggle.](media/social-preview.png)

A [Visual Studio Code](https://code.visualstudio.com/) extension to find unequal phrasing in your text and catch insensitive, inconsiderate writing, with [alex](https://alexjs.com/).

> **This continues other people's work.** It picks up [tlahmann/vscode-alex](https://github.com/tlahmann/vscode-alex), which began as [shinnn/vscode-alex](https://github.com/shinnn/vscode-alex) and hasn't changed since September 2021. Uninstall the original before you install this, because the two can't run together. See [Credit](#credit).

## What's new since the original

- A project can choose what alex flags, with `.alexrc` and `.alexignore` files.
- The extension skips Markdown code and link addresses, and you can silence a finding with a comment that gives a reason, which a quick fix can write for you.
- The extension checks Markdown and LaTeX files again, and closing a file no longer crashes the checker.
- Each finding shows alex's rule ID, so you know what to put in an `allow` list.
- It warns you if the original is still installed, or if it skips a JavaScript config.

## Installation

Search the Extensions view for `Alex Linter (Continued)` and choose the one by `philsherry` ([Marketplace](https://marketplace.visualstudio.com/items?itemName=philsherry.alex-linter-continued), [Open VSX](https://open-vsx.org/extension/philsherry/alex-linter-continued)).

**If you have the original `AlexJS Linter` (`tlahmann.alex-linter`) installed, uninstall it first.** Both use the same commands and settings, so they will clash. Your `alex-linter.*` settings carry over unchanged.

See the [extension installation guide](https://code.visualstudio.com/docs/editor/extension-gallery) for details.

## Use

The extension checks plain text, Markdown, and LaTeX files, when you save by default. In Markdown files, it skips code blocks, inline code, and link addresses.

![The example Markdown file open in VS Code. Under "Flagged", alex underlines the words motherland, addicts, his, and crazy. Under "Skipped: code and link addresses", the inline code, the link address, and the fenced code block have no underlines. Under "Silenced: with a reason", the word motherland has an underline in the first paragraph, none in the paragraph between an alex ignore comment, which gives a reason, and an alex resume comment, and an underline again in the paragraph after them. A message at the end of each flagged line reads, for example, "motherland" may be insensitive.](media/screenshot-markdown.png)

Every finding is also listed in the Problems panel as text, with its rule ID, line, and column:

![The Problems panel listing eight findings in two files, seven in example.md and one in notes.md, each with a warning icon, a message, a rule ID, and a position. The first reads "motherland" may be insensitive. alexLinter(fatherland-motherland), line 8, column 22. The others are for addicts (twice, once as possibly profane), his, crazy, and motherland (twice more), and in notes.md for master.](media/screenshot-problems.png)

Where alex suggests another word, a quick fix puts it in for you:

![A quick fix menu open on the word "his", offering Change to "their", Change to "theirs", and Change to "them".](media/screenshot-quick-fix.png)

## Settings

| Parameter                       | Description                                                                                                                                                                                                                 | Default |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `alex-linter.strategy`          | Run the linter on save (onSave), on type (onType) or on user initiation (user)                                                                                                                                              | onSave  |
| `alex-linter.noBinary`          | Report pairs like 'he or she' or 'garbageman or garbagewoman' as errors                                                                                                                                                     | false   |
| `alex-linter.profanitySureness` | Set the level of profanity check. Possible values are 'likely', 'maybe', and 'unlikely'. If set to 'maybe' alex treats words like 'addict' and 'asshat' as profanity. If set to 'likely' the word 'addict' gets no warning. | maybe   |

### Project config files

The extension reads project config files in the same style as the `alex` command line, so most projects behave the same in the editor and in `alex`. It looks for the nearest one, starting in the folder of the file in question and walking up:

- `.alexrc`, `.alexrc.json`, `.alexrc.yml` or `.alexrc.yaml`
- an `alex` key in `package.json`
- `.alexignore`, which lists files to skip, written like a `.gitignore`

Options in a config file (`allow`, `noBinary`, `profanitySureness`) win over the VS Code settings above. In a config file, `profanitySureness` takes a number:
0 is 'unlikely', 1 is 'maybe', and 2 is 'likely'.

`allow` takes rule IDs, which are not always the word itself. Each finding shows its rule ID in the Problems panel and on hover, next to the message. For example, alex reports "motherland" under the rule ID `fatherland-motherland`, so you would allow `fatherland-motherland`. The extension does not support `.alexrc.js`, because loading it would run code from the workspace, so a project that relies on one will differ from the command line. When the extension finds a `.alexrc.js`, `.alexrc.cjs` or `.alexrc.mjs`, it says so once and ignores it. The extension also reads `.alexrc.json`, which the command line does not.

A small working project is in [`examples/project-config`](examples/project-config):
an `.alexrc.yaml`, an `.alexignore`, and files to open and see the effect.

## What the results mean

A finding is a prompt to look again, not a verdict. alex matches words, so it can't tell when you are writing about disability, language, or harm and the word is the right one. Change it, or keep it and silence the finding.

### Silencing a finding in Markdown

Put the text between two comments, and say why after `--`. Give each comment its own line:

```markdown
<!--alex ignore: fatherland-motherland -- the name of a novel-->
Motherland is the title of the novel.
<!--alex resume: fatherland-motherland-->
```

- The comments name rule IDs, which are not always the word itself: alex reports "motherland" under `fatherland-motherland`. To name more than one, separate them with spaces or commas.
- A comment with no reason, no rule ID, or no matching `resume:` silences nothing, and the extension reports it on its line.
- These comments only work in Markdown files. The `alex` command line doesn't know them, so it still reports what they silence.

A quick fix can write the comments for you. Open the quick fixes on a finding (<kbd>Ctrl</kbd>+<kbd>.</kbd>, or <kbd>Cmd</kbd>+<kbd>.</kbd> on macOS), choose **Ignore … here** for the paragraph, list, or table, or **Ignore … in this file**, and type why. <kbd>Esc</kbd> changes nothing. The extension doesn't offer a quick fix where the new comments would overlap a pair for the same rule.

**Upgrading from 0.6:** alex's own `ignore`, `disable`, and `enable` comments no longer silence anything. The extension reports each one, so you can find and replace them. [ACCESSIBILITY.md](ACCESSIBILITY.md#the-comments-that-silence-a-finding) says why.

## Another continued extension

<img src="https://raw.githubusercontent.com/philsherry/vscode-gender-decoder-continued/main/media/icon.png" width="48" height="48" alt="">

[Gender Decoder (Continued)](https://github.com/philsherry/vscode-gender-decoder-continued) shows masculine-coded and feminine-coded words, and which way a whole piece leans. Alex points at particular words and phrases, while Gender Decoder looks at the balance of the wording. You can run both.

## Credit

This is a continuation of [tlahmann/vscode-alex](https://github.com/tlahmann/vscode-alex), which hasn't had a change since September 2021. It began as [shinnn/vscode-alex](https://github.com/shinnn/vscode-alex) by Shinnosuke Watanabe (2015), and Tobias Lahmann took it on from 2020. Nearly all the code is theirs. [alex](https://alexjs.com/), by Titus Wormer and contributors, does the checking itself. The alex project does not make this extension. This repository keeps their full history, and the [licence](LICENSE) names both authors.

I'm carrying it on to fix bugs and add things people have asked for, starting with the language server crash when you close a file that is still waiting for its check, and support for `.alexrc` and `.alexignore` files, which [miffels asked for in tlahmann/vscode-alex#8](https://github.com/tlahmann/vscode-alex/issues/8).

## Contributing and support

Read the [contributing guide](.github/CONTRIBUTING.md) and the [code of conduct](.github/CODE_OF_CONDUCT.md) before opening a pull request. For help, see [SUPPORT.md](.github/SUPPORT.md). For the extension's accessibility and how it treats the words it flags, see [ACCESSIBILITY.md](ACCESSIBILITY.md). The [roadmap](docs/ROADMAP.md) shows my plans, and what I found in the original repositories' issues is in [RESEARCH.md](docs/RESEARCH.md).

## Licence

Copyright (c) 2015 [Shinnosuke Watanabe](https://github.com/shinnn)

Copyright (c) 2020 [Tobias Lahmann](https://github.com/tlahmann)

Licensed under [the MIT License](./LICENSE).
