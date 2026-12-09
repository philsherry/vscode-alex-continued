# Alex Linter example

Open this file with the extension running. The extension flags the first
paragraph below, and the other cases show what it skips or silences.

## Flagged

The novelist from my motherland excites a lot of sci-fi addicts by his crazy
storytelling.

## Skipped: code and link addresses

Inline code such as `master` and a link such as
[the guide](https://example.com/handicapped-guide) are not checked, and
neither is a fenced block:

```js
const master = handicapped;
```

## Silenced: one paragraph at a time

Without a comment, the extension flags this paragraph: disabled people
wrote this chapter.

<!--alex ignore invalid-->
With a comment before it, this one is not: disabled people wrote this
chapter, and the word is right here.

The comment covers the paragraph after it and no more, so the extension
flags this one again: disabled people wrote this chapter.
