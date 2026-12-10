# Accessibility

This project exists partly because of accessibility work. Its maintainer
writes about accessibility and disabled people, and found that the
checker flagged ordinary, respectful uses of words such as "disabled".
Many roadmap items come from that.

![A line of Markdown in VS Code reading "Why do disabled people even need to be able to do that?", with a squiggle under "disabled". A hover on the squiggle reads: "disabled" may be insensitive, from alexLinter, rule invalid. The end of the line repeats the same message.](media/screenshot-disabled-flagged.png)

This sentence uses the word respectfully, as the plain name of a group of
people, and alex flags it anyway.

This page covers two things: how accessible the extension is, and how it
treats the words it checks.

## The extension itself

The extension has no interface of its own. Everything appears through
VS Code, so it inherits VS Code's accessibility features.

- The extension reports findings as standard VS Code diagnostics. They appear in
  the Problems panel, as squiggles in the editor and in hover text, and
  screen readers announce them through VS Code.
- Findings do not rely on colour alone. The Problems panel gives the
  position and the message as text.
- Nothing flashes or moves, and nothing needs a mouse.
- Every finding ends with a full stop. In the Problems panel, VoiceOver ran straight from the message into the line and column numbers, as if they were one sentence. The full stop makes it pause.
- Lists use the Oxford comma ("disability, language, or harm"), which gives a screen reader a pause between the last two items.
- Messages put words in quotation marks, not backticks, which a screen reader may read aloud.

**Tested so far:** VoiceOver on macOS reading the Problems panel, on 10 December 2026. It pauses between each message and its line number.

It works with VoiceOver and NVDA.

**Not yet verified:** I have not tested hover text, quick fixes, or moving between findings with a screen reader. Treat the points above about those as design intent, not tested fact. Fuller testing is a roadmap item for a later stage, and reports from people who use assistive technology are welcome.

## The comments that silence a finding

alex has `ignore`, `disable`, and `enable` comments. `disable invalid` is a real example: `invalid` is the name of the rule that flags "disabled".

This extension uses its own pair, `ignore:` and `resume:`. It isn't that we think "disabled" is a bad word, far from it. We avoid `disable` and `enable` because they can cause confusion, and so add cognitive overload: the reader has to work out what the comment switches off.

What we don't use:

```markdown
<!--alex disable invalid-->
<!--alex enable invalid-->
```

A reader can take `disable invalid` as an instruction about disabled people, in a tool for writing about people with care. There was also a third comment, `ignore`, that did nearly the same job.

What we use:

```markdown
<!--alex ignore: fatherland-motherland -- the name of a novel-->
Motherland is the title of the novel.
<!--alex resume: fatherland-motherland-->
```

You have one way to do it, each comment says what happens next, and the reason stays in the file for whoever reads it later.

## The words it checks

The extension uses [alex](https://github.com/get-alex/alex), which flags
wording that may be insensitive or profane. A flag is a prompt to
consider the word, not a verdict. Context decides: "disabled" is fine in
a book about disabled people, and swearing is fine in writing that means
it.

You stay in control:

- **Per project:** a config file can turn rules on or off.
- **Per passage:** a pair of comments, with a reason, silences a rule in part of a Markdown file.
- **Profanity:** the sureness setting controls how much swearing alex
  flags.

## Reporting a barrier

If something about the extension or these docs is hard to use, open an
issue and say what got in the way. You do not need to know how to fix it.
