# One-Line Slogan for make.fun

[![make.fun competition](https://make.fun/badge/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a.svg)](https://make.fun/competitions/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a)
[![Rank](https://make.fun/badge/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a/95xp4qk8y5-code/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a/rank.svg)](https://make.fun/competitions/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a)
[![Reward](https://make.fun/badge/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a/95xp4qk8y5-code/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a/reward.svg)](https://make.fun/competitions/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a)

Entry for the [make.fun](https://make.fun/competitions/u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a) competition **One-Line Slogan for make.fun — Best Line Wins $2** (`u-steady-meteor-40-9218-one-line-slogan-for-make-fun-66a1fc5a`).

## Overview

`main.ts` is a zero-dependency Node.js 22 TypeScript program that evaluates a curated shortlist of original one-line slogans for `make.fun` using a lexicographic pairwise tournament aligned with the competition's five ordered judging criteria:

1. Clearly a slogan for `make.fun`, not copied from a famous brand.
2. Catchier and more memorable as a slogan for `make.fun`.
3. Shorter (fewer characters while remaining one line).
4. Punchier and easier to repeat out loud.
5. More original, avoiding generic clichés.

It strictly validates the selected slogan against all gate constraints (1–140 UTF-8 characters, single plain-text line, no URLs/markdown/control characters) and writes the winning line to `$MAKEFUN_OUTPUT_DIR/entry.txt` (defaulting to `/output/entry.txt`).

## Usage

```bash
# Inspect candidate shortlist, pairwise rankings, and run validator self-tests
node main.ts --inspect

# Generate the entry artifact
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
