# Alex Linter (Continued)

![Alex Linter (Continued): catch insensitive, inconsiderate writing. A VS Code extension, using alex. The words motherland, addicts, his and crazy are each underlined with a squiggle.](media/social-preview.png)

> **This continues other people's work.** It picks up [tlahmann/vscode-alex](https://github.com/tlahmann/vscode-alex), which began as [shinnn/vscode-alex](https://github.com/shinnn/vscode-alex) and hasn't changed since September 2021. Uninstall the original before you install this, because the two can't run together. See [Credit](#credit).

A [Visual Studio Code](https://code.visualstudio.com/) extension to find unequal phrasing in your text with [alex](https://alexjs.com/):

> Catch insensitive, inconsiderate writing.

![The example Markdown file open in VS Code. Under "Flagged", the words motherland, addicts, his and crazy are underlined. Under "Skipped: code and link addresses", the inline code, the link address and the fenced code block have no underlines. Under "Silenced: one paragraph at a time", the word disabled is underlined in the first paragraph, not underlined in the paragraph after an alex ignore comment, and underlined again in the paragraph after that. A message at the end of each flagged line reads, for example, `disabled` may be insensitive.](media/screenshot-markdown.png)

The extension flags words in your prose, skips code and link addresses in Markdown, and a comment such as `<!--alex ignore invalid-->` silences the paragraph after it, and only that one.

## Credit

This is a continuation of [tlahmann/vscode-alex](https://github.com/tlahmann/vscode-alex), which hasn't had a change since September 2021.
It began as [shinnn/vscode-alex](https://github.com/shinnn/vscode-alex) by Shinnosuke Watanabe (2015), and Tobias Lahmann took it on from 2020.
Nearly all of the code is theirs.
The checking itself is done by [alex](https://alexjs.com/), by Titus Wormer and contributors. This extension is not made by the alex project.
Their full history is kept here, and both are named in the [licence](LICENSE).

I'm carrying it on to fix bugs and add things people have asked for, starting with the language server crash when a file is closed while it's waiting to be checked, and support for `.alexrc` and `.alexignore` files, which [miffels asked for in tlahmann/vscode-alex#8](https://github.com/tlahmann/vscode-alex/issues/8).

I've gone through the issues on both original repositories, and what I found, with links to each one, is in [docs/RESEARCH.md](docs/RESEARCH.md).

What I'm aiming for, and the order I'll do it in, is in the [roadmap](docs/ROADMAP.md).

## Installation

- Run [`Install Extension`](https://code.visualstudio.com/docs/editor/extension-gallery#_install-an-extension) command from [Command Palette](https://code.visualstudio.com/Docs/editor/codebasics#_command-palette).
- Search for `Alex Linter (Continued)` and choose the one by `philsherry` ([Marketplace](https://marketplace.visualstudio.com/items?itemName=philsherry.alex-linter-continued), [Open VSX](https://open-vsx.org/extension/philsherry/alex-linter-continued)).

**If you have the original `AlexJS Linter` (`tlahmann.alex-linter`) installed, uninstall it first.** Both use the same commands and settings, so they will clash. Your `alex-linter.*` settings carry over unchanged.

See the [extension installation guide](https://code.visualstudio.com/docs/editor/extension-gallery) for details.

## Usage

The extension should be enabled by default, you can verify this in the VS Code [settings](https://code.visualstudio.com/docs/getstarted/settings).

It automatically checks plain text, Markdown and LaTeX files.
In Markdown files, code blocks, inline code and link addresses are skipped.
The extension offers quick-fixes to easily replace words with suggestions from `alex`.

If you encounter any issues, feel free to open a ticket on [github](https://github.com/philsherry/vscode-alex-continued/issues).

### Extension Settings

| Parameter                      | Description                                                                           | Default |
| ------------------------------ | ------------------------------------------------------------------------------------- | ------- |
| `alex-linter.strategy`          | Run the linter on save (onSave), on type (onType) or on user initiation (user)        | onSave  |
| `alex-linter.noBinary`          | Check if pairs like 'he or she' or 'garbageman or garbagewoman' are considered errors | false   |
| `alex-linter.profanitySureness` | Set the level of profanity check. Possible values are 'likely', 'maybe' and 'unlikely'. If set to 'maybe' words like 'addict' and 'asshat' are considered profanity. If set to 'likely' the word 'addict is not marked with a warning. | maybe   |

### Ignoring a word in Markdown

Put a comment before the paragraph. It applies to that paragraph only:

```markdown
<!--alex ignore invalid-->
Disabled people wrote this chapter, and the word is right here.
```

- `<!--alex ignore-->` ignores everything in the next paragraph.
- `<!--alex ignore invalid-->` ignores one rule. The rule ID is not always
  the word itself: "disabled" is reported under `invalid`.
- `<!--alex disable invalid-->` and `<!--alex enable invalid-->` switch a
  rule off and on across a longer stretch.

These comments only work in Markdown files, not in plain text.

### Project config files

The extension reads project config files in the same style as the `alex` command line, so most projects behave the same in the editor and in `alex`.
It looks for the nearest one, starting in the folder of the file being checked and walking up:

- `.alexrc`, `.alexrc.json`, `.alexrc.yml` or `.alexrc.yaml`
- an `alex` key in `package.json`
- `.alexignore`, which lists files to skip, written like a `.gitignore`

Options in a config file (`allow`, `noBinary`, `profanitySureness`) win over the VS Code settings above. In a config file `profanitySureness` is a number:
0 is 'unlikely', 1 is 'maybe' and 2 is 'likely'.

`allow` takes rule IDs, which are not always the word itself. Each finding shows its rule ID in the Problems panel and on hover, next to the message. For example, "disabled" is reported under the rule ID `invalid`, so you would allow
`invalid`. `.alexrc.js` is not supported, because loading it would run code from the workspace, so a project that relies on one will differ from the command line. When the extension finds a `.alexrc.js`, `.alexrc.cjs` or `.alexrc.mjs`, it says so once and ignores it. The extension also reads `.alexrc.json`, which the command line does not.

A small working project is in [`examples/project-config`](examples/project-config):
an `.alexrc.yaml`, an `.alexignore`, and files to open and see the effect.

## Future features

- Quick-Fix extension 
  - Implement a 'change all occurrences' and 'change in all files' feature
  - Implement an 'ignore this'/'ignore all' functionality
- Extend the filetypes to check

## License

Copyright (c) 2015 [Shinnosuke Watanabe](https://github.com/shinnn)

Copyright (c) 2020 [Tobias Lahmann](https://github.com/tlahmann)

Licensed under [the MIT License](./LICENSE).

## Contributing and support

Read the [contributing guide](.github/CONTRIBUTING.md) and the [code of conduct](.github/CODE_OF_CONDUCT.md) before opening a pull request.
For help, see [SUPPORT.md](.github/SUPPORT.md). For the extension's accessibility and how it treats the words it flags, see [ACCESSIBILITY.md](ACCESSIBILITY.md).
