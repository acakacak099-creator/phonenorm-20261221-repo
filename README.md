# Fastest Phone Normalizer

[![make.fun · u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/acakacak099-creator/phonenorm-20261221-repo/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/acakacak099-creator/phonenorm-20261221-repo/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

A Node 22 program that normalizes messy international phone numbers to
E.164, or writes INVALID, following the bounty's seven steps and its
46-calling-code table exactly.

Design for speed: one pass over the input bytes with no per-line strings.
Digits are collected into a reused buffer while noise characters are
dropped and an extension tail, when present, is validated in place. The
calling code is resolved through a 1000-slot lookup indexed by the first
three digits (no code in the table begins with another, so one- and
two-digit codes simply fill their slot ranges), which also carries the
trunk-prefix flag, the allowed national-length mask, and the Italy and
North American special cases. Answers are written into a single growing
output buffer. The logic lives in `fast.mjs` behind a one-line `main.ts`
so Node's type stripping at startup stays cheap.

It reads the sole file in `/input` (or `MAKEFUN_INPUT_DIR`) and writes the
matching `.out` file to `/output` (or `MAKEFUN_OUTPUT_DIR`), one answer
per input line.

Verified against the kit's public examples: all four cases byte-identical
to the reference outputs, including the 52,000-line practice test, and
the kit's local grader scores 4/4 cases, 100 points.
