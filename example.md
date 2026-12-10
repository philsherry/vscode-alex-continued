# Alex Linter example

Open this file with the extension running. The extension flags the first
paragraph below, and the other cases show what it skips or silences.

## Flagged

The novelist from my motherland excites a lot of sci-fi addicts by his crazy
storytelling.

## Skipped: code and link addresses

Inline code such as `master` and a link such as
[the guide](https://example.com/handicapped-guide) pass unchecked, and
so does a fenced block:

```js
const master = handicapped;
```

## Silenced: with a reason

Without a comment, the extension flags this paragraph: I miss my motherland.

<!--alex ignore: fatherland-motherland -- the name of a novel-->

Between the comments it does not: Motherland is the title of the novel.

<!--alex resume: fatherland-motherland-->

After them, checking carries on, so it flags this: I miss my motherland.
