# Alex Linter example

Open this file with the extension running. The first paragraph below is
flagged, and the other cases show what is skipped or silenced.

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

Without a comment, this paragraph is flagged: disabled people wrote this
chapter.

<!--alex ignore invalid-->
With a comment before it, this one is not: disabled people wrote this
chapter, and the word is right here.

The comment only covers the paragraph after it, so this one is flagged
again: disabled people wrote this chapter.
