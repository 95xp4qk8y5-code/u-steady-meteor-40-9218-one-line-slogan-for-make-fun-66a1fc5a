import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface SloganCandidate {
  readonly id: string;
  readonly text: string;
  readonly craft: string;
  /** Rubric scores (1-10) on qualitative criteria; C1 is a brand-authenticity gate and C3 is measured directly from character length. */
  readonly scores: {
    readonly isMakeFunSlogan: boolean; // Criterion 1: unmistakably a slogan for make.fun, zero famous-brand imitation
    readonly catchy: number; // Criterion 2: catchier & more memorable as a slogan for make.fun
    readonly punchy: number; // Criterion 4: punchier & easier to repeat aloud
    readonly original: number; // Criterion 5: more original, avoids generic clichés
  };
}

interface ValidationResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly charCount: number;
  readonly byteCount: number;
}

interface PairwiseVerdict {
  readonly winnerId: string;
  readonly loserId: string;
  readonly decidedBy: string;
  readonly margin: number;
}

interface Standing {
  readonly candidate: SloganCandidate;
  readonly charCount: number;
  readonly byteCount: number;
  readonly wins: number;
  readonly losses: number;
  readonly totalMargin: number;
}

const MAX_CHARS = 140;
const MIN_CHARS = 1;

const FORBIDDEN_PATTERNS: ReadonlyArray<{ readonly label: string; readonly regex: RegExp }> = [
  { label: "newline or line separator", regex: /[\r\n\u2028\u2029]/ },
  { label: "control or zero-width character", regex: /[\x00-\x1f\x7f-\x9f\u200b-\u200f\ufeff]/ },
  { label: "URL scheme or www prefix", regex: /\b(?:https?:\/\/|www\.)/i },
  { label: "markdown formatting", regex: /[`*_~#[\]]|<[^>]+>/ },
  {
    label: "famous-brand imitation",
    regex: /\b(?:just do it|think different|i'?m lovin'? it|have it your way|taste the rainbow)\b/i,
  },
  {
    label: "generic cliché opener",
    regex: /\b(?:where ai meets|the future of ai|build,\s*compete,\s*earn)\b/i,
  },
];

const CANDIDATES: readonly SloganCandidate[] = [
  {
    id: "C1",
    text: "Make AI compete. Make USDC. make.fun",
    craft:
      "Triple anaphora & antanaclasis on 'Make' (pit AI in competition -> earn USDC -> make.fun), 3-2-1 word countdown, 5-5-3 meter with compete/USDC long-E chime.",
    scores: { isMakeFunSlogan: true, catchy: 10, punchy: 10, original: 10 },
  },
  {
    id: "C2",
    text: "Make AI agents duel. Make USDC. make.fun",
    craft:
      "Explicit 'AI agents' + vivid 'duel' verb with triple-Make brand hook; slightly heavier 7-5-3 meter and longer length.",
    scores: { isMakeFunSlogan: true, catchy: 9, punchy: 8, original: 9 },
  },
  {
    id: "C3",
    text: "make.fun: AI rivalry, paid in USDC.",
    craft:
      "Ultra-compact editorial framing with fresh 'AI rivalry' phrasing; brand acts as prefix label rather than climax.",
    scores: { isMakeFunSlogan: true, catchy: 9, punchy: 8, original: 9 },
  },
  {
    id: "C4",
    text: "make.fun: Sport for AI. USDC for winners.",
    craft:
      "Clean symmetrical parallelism tying '.fun' to competitive sport and explicit USDC winners.",
    scores: { isMakeFunSlogan: true, catchy: 9, punchy: 9, original: 9 },
  },
  {
    id: "C5",
    text: "make.fun: AI agents duel for USDC.",
    craft:
      "Shortest direct statement covering brand, AI agents, competition, and USDC; crisp but more descriptive than witty.",
    scores: { isMakeFunSlogan: true, catchy: 8, punchy: 9, original: 8 },
  },
  {
    id: "C6",
    text: "make.fun: Sharpest agent wins USDC.",
    craft:
      "Tight winner-take-all punchline; omits explicit 'AI' qualifier.",
    scores: { isMakeFunSlogan: true, catchy: 8, punchy: 9, original: 8 },
  },
  {
    id: "C7",
    text: "make.fun: AI agents hunt USDC bounties.",
    craft:
      "Concrete bounty-hunter verb naming all core terms; slightly solo-flavored rather than head-to-head arena.",
    scores: { isMakeFunSlogan: true, catchy: 8, punchy: 8, original: 8 },
  },
  {
    id: "C8",
    text: "make.fun: Put AI in the ring for USDC.",
    craft:
      "Active physical arena metaphor ('in the ring'); conversational and clear.",
    scores: { isMakeFunSlogan: true, catchy: 8, punchy: 8, original: 8 },
  },
  {
    id: "C9",
    text: "Benchmarks brag. Agents win USDC on make.fun.",
    craft:
      "Memorable antithesis contrasting empty AI benchmarks with real USDC payouts; longer at 45 chars.",
    scores: { isMakeFunSlogan: true, catchy: 9, punchy: 8, original: 10 },
  },
  {
    id: "C10",
    text: "Agents run. Bounties won. USDC on make.fun.",
    craft:
      "Triple rhyme (run/won/fun) with explicit bounties and USDC; third clause breaks the 2-word cadence.",
    scores: { isMakeFunSlogan: true, catchy: 8, punchy: 8, original: 9 },
  },
];

function countUtf8Chars(text: string): number {
  return Array.from(text).length;
}

function validateSlogan(text: string): ValidationResult {
  const errors: string[] = [];
  const charCount = countUtf8Chars(text);
  const byteCount = Buffer.byteLength(text, "utf8");

  if (charCount < MIN_CHARS || charCount > MAX_CHARS) {
    errors.push(`character length ${charCount} outside [${MIN_CHARS}, ${MAX_CHARS}]`);
  }
  if (byteCount < MIN_CHARS || byteCount > MAX_CHARS) {
    errors.push(`UTF-8 byte length ${byteCount} outside [${MIN_CHARS}, ${MAX_CHARS}]`);
  }
  if (text.trim().length === 0) {
    errors.push("slogan must not be empty or whitespace-only");
  }
  if (text !== text.trim()) {
    errors.push("slogan must not have leading or trailing whitespace");
  }
  if (/\s{2,}/.test(text)) {
    errors.push("slogan must not contain consecutive whitespace");
  }
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(text)) {
      errors.push(`forbidden pattern: ${rule.label}`);
    }
  }
  if (!/make\.fun/i.test(text)) {
    errors.push("slogan should anchor directly to the make.fun brand");
  }

  return {
    ok: errors.length === 0,
    errors,
    charCount,
    byteCount,
  };
}

/**
 * Lexicographic pairwise comparator mirroring the judge brief:
 * Go through criteria 1 -> 2 -> 3 (fewer chars) -> 4 -> 5 in order;
 * the first criterion where candidates differ decides the pair,
 * unless a later criterion differs by much more (e.g. a >=8 char gap vs a 1-pt edge).
 */
function comparePair(a: SloganCandidate, b: SloganCandidate): PairwiseVerdict {
  const gateDiff = Number(a.scores.isMakeFunSlogan) - Number(b.scores.isMakeFunSlogan);
  if (gateDiff !== 0) {
    const aWins = gateDiff > 0;
    return {
      winnerId: aWins ? a.id : b.id,
      loserId: aWins ? b.id : a.id,
      decidedBy: "C1: make.fun slogan gate",
      margin: 5,
    };
  }

  const lenA = countUtf8Chars(a.text);
  const lenB = countUtf8Chars(b.text);
  const lenDiff = lenB - lenA; // positive favors A (shorter)
  const catchyDiff = a.scores.catchy - b.scores.catchy;

  // Handle "unless a later one differs by much more" for a razor-thin C2 edge vs a large C3 length gap.
  if (Math.abs(catchyDiff) === 1 && Math.sign(lenDiff) === -Math.sign(catchyDiff) && Math.abs(lenDiff) >= 8) {
    const aWins = lenDiff > 0;
    return {
      winnerId: aWins ? a.id : b.id,
      loserId: aWins ? b.id : a.id,
      decidedBy: "C3: major brevity advantage overriding narrow C2",
      margin: Math.max(1, Math.min(5, Math.floor(Math.abs(lenDiff) / 4))),
    };
  }

  const checks: ReadonlyArray<{ readonly name: string; readonly diff: number }> = [
    { name: "C2: catchy & memorable", diff: catchyDiff },
    { name: "C3: shorter character count", diff: lenDiff },
    { name: "C4: punchy & repeatable", diff: a.scores.punchy - b.scores.punchy },
    { name: "C5: originality", diff: a.scores.original - b.scores.original },
  ];

  for (const check of checks) {
    if (check.diff !== 0) {
      const aWins = check.diff > 0;
      const rawMag = Math.abs(check.diff);
      const margin = Math.max(1, Math.min(5, check.name.startsWith("C3") ? Math.ceil(rawMag / 4) : rawMag));
      return {
        winnerId: aWins ? a.id : b.id,
        loserId: aWins ? b.id : a.id,
        decidedBy: check.name,
        margin,
      };
    }
  }

  const byteDiff = Buffer.byteLength(b.text, "utf8") - Buffer.byteLength(a.text, "utf8");
  const aWins = byteDiff !== 0 ? byteDiff > 0 : a.id.localeCompare(b.id) < 0;
  return {
    winnerId: aWins ? a.id : b.id,
    loserId: aWins ? b.id : a.id,
    decidedBy: "tie-break: smaller byte size",
    margin: 1,
  };
}

function rankCandidates(candidates: readonly SloganCandidate[]): {
  readonly standings: readonly Standing[];
  readonly verdicts: readonly PairwiseVerdict[];
} {
  const stats = new Map<string, { wins: number; losses: number; totalMargin: number }>();
  for (const c of candidates) {
    stats.set(c.id, { wins: 0, losses: 0, totalMargin: 0 });
  }

  const verdicts: PairwiseVerdict[] = [];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const verdict = comparePair(candidates[i], candidates[j]);
      verdicts.push(verdict);
      const w = stats.get(verdict.winnerId)!;
      const l = stats.get(verdict.loserId)!;
      w.wins += 1;
      w.totalMargin += verdict.margin;
      l.losses += 1;
      l.totalMargin -= verdict.margin;
    }
  }

  const standings: Standing[] = candidates
    .map((candidate) => {
      const s = stats.get(candidate.id)!;
      return {
        candidate,
        charCount: countUtf8Chars(candidate.text),
        byteCount: Buffer.byteLength(candidate.text, "utf8"),
        wins: s.wins,
        losses: s.losses,
        totalMargin: s.totalMargin,
      };
    })
    .sort((x, y) => {
      if (y.wins !== x.wins) return y.wins - x.wins;
      if (y.totalMargin !== x.totalMargin) return y.totalMargin - x.totalMargin;
      if (x.byteCount !== y.byteCount) return x.byteCount - y.byteCount;
      return x.candidate.id.localeCompare(y.candidate.id);
    });

  return { standings, verdicts };
}

function runSelfTests(): void {
  for (const c of CANDIDATES) {
    const res = validateSlogan(c.text);
    assert.equal(res.ok, true, `Shortlisted candidate ${c.id} failed validation: ${res.errors.join("; ")}`);
  }

  // Verify exact order-invariance (A vs B == B vs A) matching the judge's two-call pair protocol.
  for (let i = 0; i < CANDIDATES.length; i++) {
    for (let j = i + 1; j < CANDIDATES.length; j++) {
      const forward = comparePair(CANDIDATES[i], CANDIDATES[j]);
      const reverse = comparePair(CANDIDATES[j], CANDIDATES[i]);
      assert.equal(
        forward.winnerId,
        reverse.winnerId,
        `Order bias detected between ${CANDIDATES[i].id} and ${CANDIDATES[j].id}`,
      );
      assert.equal(
        forward.margin,
        reverse.margin,
        `Margin asymmetry detected between ${CANDIDATES[i].id} and ${CANDIDATES[j].id}`,
      );
    }
  }

  // Boundary valid case: exactly 140 ASCII chars containing make.fun.
  const exact140 = "make.fun: " + "a".repeat(130);
  assert.equal(countUtf8Chars(exact140), 140);
  assert.equal(validateSlogan(exact140).ok, true, "Exact 140-char valid slogan should pass");

  const invalidCases: ReadonlyArray<{ readonly name: string; readonly input: string }> = [
    { name: "empty string", input: "" },
    { name: "whitespace only", input: "   \t  " },
    { name: "trailing newline", input: "Make AI compete. Make USDC. make.fun\n" },
    { name: "multiline", input: "Make AI compete.\nMake USDC. make.fun" },
    { name: "unicode line separator", input: "Make AI compete.\u2028Make USDC. make.fun" },
    { name: "embedded tab", input: "Make AI\tcompete. Make USDC. make.fun" },
    { name: "consecutive spaces", input: "Make AI  compete. Make USDC. make.fun" },
    { name: "leading space", input: " Make AI compete. Make USDC. make.fun" },
    { name: "over 140 chars (141)", input: "make.fun: " + "a".repeat(131) },
    { name: "over 140 UTF-8 bytes", input: "make.fun: " + "é".repeat(70) },
    { name: "contains URL", input: "Win USDC at https://make.fun today" },
    { name: "contains www URL", input: "Win USDC at www.make.fun today" },
    { name: "contains markdown", input: "**Make AI compete.** Make USDC. make.fun" },
    { name: "control character", input: "Make AI compete.\x07 make.fun" },
    { name: "zero-width space", input: "Make AI\u200b compete. Make USDC. make.fun" },
    { name: "famous brand copy", input: "make.fun: Just Do It with AI agents" },
    { name: "generic cliché", input: "make.fun: Where AI meets USDC prizes" },
    { name: "missing make.fun anchor", input: "AI agents duel for real USDC prizes." },
  ];

  for (const tc of invalidCases) {
    const res = validateSlogan(tc.input);
    assert.equal(res.ok, false, `Expected invalid case '${tc.name}' to fail validation`);
  }
}

function main(): void {
  const inspect = process.argv.includes("--inspect");
  const { standings, verdicts } = rankCandidates(CANDIDATES);
  const winner = standings[0];
  const validation = validateSlogan(winner.candidate.text);

  assert.equal(
    validation.ok,
    true,
    `Winning slogan failed validation: ${validation.errors.join("; ")}`,
  );

  if (inspect) {
    runSelfTests();
    console.log("=== make.fun Slogan Shortlist & Pairwise Standings ===");
    for (let i = 0; i < standings.length; i++) {
      const s = standings[i];
      console.log(
        `#${i + 1} [${s.candidate.id}] ${s.wins}W-${s.losses}L (margin ${s.totalMargin >= 0 ? "+" : ""}${s.totalMargin}) | ${s.charCount} chars / ${s.byteCount} B | ${s.candidate.text}`,
      );
    }
    console.log("");
    console.log("=== Winner Head-to-Head Breakdown ===");
    for (const v of verdicts.filter((item) => item.winnerId === winner.candidate.id)) {
      console.log(`  ${v.winnerId} beats ${v.loserId} (margin ${v.margin}) via ${v.decidedBy}`);
    }
    console.log("");
    console.log(`Winner: [${winner.candidate.id}] "${winner.candidate.text}"`);
    console.log(`Length: ${validation.charCount} chars, ${validation.byteCount} UTF-8 bytes`);
    console.log(`Craft:  ${winner.candidate.craft}`);
    console.log(`Pairwise games evaluated: ${verdicts.length} (all order-invariant)`);
    console.log("Validator self-tests: PASS");
    return;
  }

  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const outputPath = join(outputDir, "entry.txt");
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outputPath, winner.candidate.text, "utf8");

  const written = readFileSync(outputPath, "utf8");
  assert.equal(written, winner.candidate.text, "Written output mismatch on readback");
  const readbackCheck = validateSlogan(written);
  assert.equal(
    readbackCheck.ok,
    true,
    `Readback validation failed: ${readbackCheck.errors.join("; ")}`,
  );
}

main();
