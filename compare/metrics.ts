/**
 * Character-level retrieval scores after the token-level method of Chroma's
 * "Evaluating Chunking Strategies for Retrieval" (Smith and Troynikov, 2024),
 * measured in characters.
 *
 * Recall counts the evidence characters that the retrieved chunks cover in
 * the source. The retrieved size counts every character that is embedded and
 * given to a reader: the heading path, its separator and the chunk text. So a
 * heading path makes a chunk larger in the budget and in the precision and
 * IoU denominators.
 */

/** A chunk as the scores see it */
export type ScoredChunk = {
  document: string;
  /** Source offsets; `start === end` when the chunk could not be located */
  start: number;
  end: number;
  /** Characters of the chunk text: its source length, or its text length when not located */
  length: number;
  /** Characters that are embedded in front of the chunk text (heading path and separator) */
  overhead: number;
};

/** The part of a chunk that was retrieved */
export type RetrievedSpan = {
  document: string;
  start: number;
  end: number;
  /** Retrieved characters, including the heading path */
  size: number;
};

export type ExcerptTarget = {
  length: number;
  /** Every place where the excerpt counts as relevant text */
  occurrences: Array<{ document: string; start: number }>;
};

export type Target = { excerpts: Array<ExcerptTarget>; totalLength: number };

export type Scores = { recall: number; precision: number; iou: number };

export const unionLength = (intervals: Array<[number, number]>): number => {
  if (intervals.length === 0) return 0;
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [start, end] = sorted[0];
  for (const [nextStart, nextEnd] of sorted.slice(1)) {
    if (nextStart > end) {
      total += end - start;
      [start, end] = [nextStart, nextEnd];
    } else {
      end = Math.max(end, nextEnd);
    }
  }
  return total + (end - start);
};

/** The excerpt intervals (relative to each excerpt) that a span covers */
const covered = (args: { excerpt: ExcerptTarget; spans: Array<{ document: string; start: number; end: number }> }) => {
  const intervals: Array<[number, number]> = [];
  for (const span of args.spans) {
    for (const occurrence of args.excerpt.occurrences) {
      if (occurrence.document !== span.document) continue;
      const start = Math.max(span.start, occurrence.start);
      const end = Math.min(span.end, occurrence.start + args.excerpt.length);
      if (start < end) intervals.push([start - occurrence.start, end - occurrence.start]);
    }
  }
  return intervals;
};

/** Evidence characters that the spans cover; each character counts once */
export const relevantChars = (args: {
  target: Target;
  spans: Array<{ document: string; start: number; end: number }>;
}): number =>
  args.target.excerpts.reduce((sum, excerpt) => sum + unionLength(covered({ excerpt, spans: args.spans })), 0);

/**
 * Recall, precision and IoU. The precision denominator is the retrieved size
 * of all spans, also of spans from other documents, and the IoU denominator
 * adds the evidence characters that were not retrieved.
 */
export const score = (args: { target: Target; retrieved: Array<RetrievedSpan> }): Scores => {
  const relevant = relevantChars({ target: args.target, spans: args.retrieved });
  const size = args.retrieved.reduce((sum, span) => sum + span.size, 0);
  return {
    recall: relevant / args.target.totalLength,
    precision: size === 0 ? 0 : relevant / size,
    iou: relevant / (size + args.target.totalLength - relevant),
  };
};

export const toSpan = (chunk: ScoredChunk): RetrievedSpan => ({
  document: chunk.document,
  start: chunk.start,
  end: chunk.end,
  size: chunk.overhead + chunk.length,
});

/**
 * The first `budget` characters of the ranking, counted as embedded: the
 * heading path first, then the chunk text. The last chunk is cut to fit, so
 * it can contribute its path only, or its path and the start of its text.
 */
export const takeBudget = (args: { ranked: Array<ScoredChunk>; budget: number }): Array<RetrievedSpan> => {
  const spans: Array<RetrievedSpan> = [];
  let left = args.budget;
  for (const chunk of args.ranked) {
    if (left <= 0) break;
    const size = Math.min(chunk.overhead + chunk.length, left);
    const textChars = Math.max(0, size - chunk.overhead);
    const located = chunk.end > chunk.start;
    spans.push({
      document: chunk.document,
      start: chunk.start,
      end: located ? chunk.start + Math.min(textChars, chunk.end - chunk.start) : chunk.start,
      size,
    });
    left -= size;
  }
  return spans;
};

/**
 * An upper bound for a budget: the recall that a ranking which knows the
 * evidence reaches with the same chunks. The ranking is greedy: it takes the
 * chunk with the most new evidence characters per embedded character, until
 * the budget is full or no chunk adds evidence. Greedy selection is not
 * always the best selection, so the value is a close lower estimate of the
 * true upper bound.
 */
export const oracleRecall = (args: { target: Target; candidates: Array<ScoredChunk>; budget: number }): number => {
  const useful = args.candidates.filter(
    (chunk) => chunk.end > chunk.start && relevantChars({ target: args.target, spans: [chunk] }) > 0,
  );
  const chosen: Array<ScoredChunk> = [];
  let used = 0;
  let current = 0;
  const left = new Set(useful);
  while (used < args.budget && left.size > 0) {
    let best: ScoredChunk | undefined;
    let bestRatio = 0;
    let bestGain = 0;
    for (const chunk of left) {
      const gain = relevantChars({ target: args.target, spans: [...chosen, chunk] }) - current;
      const ratio = gain / (chunk.overhead + chunk.length);
      if (ratio > bestRatio) {
        best = chunk;
        bestRatio = ratio;
        bestGain = gain;
      }
    }
    if (!best) break;
    chosen.push(best);
    left.delete(best);
    current += bestGain;
    used += best.overhead + best.length;
  }
  return score({ target: args.target, retrieved: takeBudget({ ranked: chosen, budget: args.budget }) }).recall;
};
