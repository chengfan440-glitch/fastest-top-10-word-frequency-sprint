# Fastest Top-10 Word Frequency Sprint in Node

Find the ten most frequent words of a text and write them with their counts.

## Run

```
node main.ts
```

`main.ts` is one line — `import './main.mjs';` — the program is `main.mjs`.
It reads the only file in `/input` (`/input/<id>.in`) and writes its answer
to `/output/<id>.out`. Node.js standard library only; no network.

## Task

- The input is ASCII text: lowercase words of the letters `a` to `z`,
  separated by whitespace (space, tab, LF, CR). A word is a run of `a`–`z`.
- The answer is the ten words with the highest counts, one per line as
  `word count`. Highest count first; ties in ascending lexicographic order
  (byte order, a word that begins another coming first). With fewer than
  ten distinct words, all of them are written.

## Design

- **FNV-1a open-addressing hash table** (2^18 slots, linear probing).
  Words are referenced by `(start, length)` into the input buffer, which
  stays alive for the whole run — no substring is ever built per
  occurrence, so repeated words cost no allocation.
- **Compact inner/outer scan.** The outer loop skips separators; the inner
  loop hashes one word (FNV-1a, one `Math.imul` per byte) and finds its
  end in the same pass.
- **Full word comparison on hash match.** Hidden tests hold words whose
  FNV-1a hashes are equal, so a hash match alone never counts as the same
  word — the bytes are always compared before a count is incremented.
  (A plain `{}` counter would also miscount the word `constructor`.)
- **Bounded top-10.** After the scan, the distinct words are selected
  into a sorted top-10 by (count desc, word asc); candidates below the
  10th place are rejected on the count alone, without a word comparison.

## License

MIT — see `LICENSE`.
