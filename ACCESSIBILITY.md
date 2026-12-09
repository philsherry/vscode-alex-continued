# Accessibility

This project exists partly because of accessibility work. Its maintainer
writes about accessibility and disabled people, and found that the
checker flagged ordinary, respectful uses of words such as "disabled".
Many roadmap items come from that.

![A line of Markdown in VS Code reading "Why do disabled people even need to be able to do that?", with a squiggle under "disabled". A hover on the squiggle reads: `disabled` may be insensitive, from alexLinter. The same message is repeated at the end of the line.](media/screenshot-disabled-flagged.png)

Here the word is used respectfully, as the plain name of a group of
people, and it is flagged anyway.

This page covers two things: how accessible the extension is, and how it
treats the words it checks.

## The extension itself

The extension has no interface of its own. Everything appears through
VS Code, so it inherits VS Code's accessibility features.

- Findings are reported as standard VS Code diagnostics. They appear in
  the Problems panel, as squiggles in the editor and in hover text, and
  screen readers announce them through VS Code.
- Findings do not rely on colour alone. The Problems panel gives the
  position and the message as text.
- Nothing flashes or moves, and nothing needs a mouse.

**Not yet verified:** I have not tested the extension with a screen
reader. Until that is done, treat the points above as design intent, not
tested fact. Testing with NVDA and VoiceOver is a roadmap item for a
later stage, and reports from people who use assistive technology are
very welcome.

## The words it checks

The extension uses [alex](https://github.com/get-alex/alex), which flags
wording that may be insensitive or profane. A flag is a prompt to
consider the word, not a verdict. Context decides: "disabled" is fine in
a book about disabled people, and swearing is fine in writing that means
it.

You stay in control:

- **Per project:** a config file can turn rules on or off. This is being
  added in stage 2 of the [roadmap](docs/ROADMAP.md).
- **Per instance:** a way to mark a single occurrence as acceptable is
  also planned, as turning a rule off for a whole book is too blunt.
- **Profanity:** the sureness setting controls how much swearing is
  flagged.

## Reporting a barrier

If something about the extension or these docs is hard to use, open an
issue and say what got in the way. You do not need to know how to fix it.
