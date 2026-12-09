import type { ComparedChunk } from './splitters';

export type LocatedChunk = ComparedChunk & {
  /** Source offsets `[start, end)`, or undefined when the chunk text is not found in the source */
  range?: [number, number];
};

// Length of the start and end probes that find a chunk whose text differs from the source in the middle.
const PROBE = 40;

/**
 * Finds the source region of each chunk. A range that the library reports is
 * kept. Other chunks are searched in order: first from shortly before the end
 * of the previous chunk, then (for chunks that overlap the previous one) from
 * just after the start of the previous chunk. Each search tries the whole
 * text, then a probe of its start and a probe of its end, to allow for
 * libraries that trim or rewrite text inside a chunk.
 */
export const locateChunks = (args: { source: string; chunks: Array<ComparedChunk> }): Array<LocatedChunk> => {
  const { source, chunks } = args;
  let cursor = 0;
  let previousStart = -1;

  const search = (args: { text: string; from: number }): [number, number] | undefined => {
    const whole = source.indexOf(args.text, args.from);
    if (whole !== -1) return [whole, whole + args.text.length];
    const head = args.text.slice(0, PROBE);
    const tail = args.text.slice(-PROBE);
    const start = source.indexOf(head, args.from);
    if (start === -1) return undefined;
    const tailAt = source.indexOf(tail, start);
    return [start, tailAt === -1 ? Math.min(source.length, start + args.text.length) : tailAt + tail.length];
  };

  return chunks.map((chunk) => {
    if (chunk.range) {
      [previousStart, cursor] = chunk.range;
      return chunk;
    }
    const text = chunk.text.trim();
    // A chunk can start a little before the end of the previous one (a word or a heading marker that a library moved).
    const range =
      search({ text, from: Math.max(0, cursor - PROBE) }) ??
      (previousStart >= 0 ? search({ text, from: previousStart + 1 }) : undefined);
    if (!range) return chunk;
    [previousStart, cursor] = range;
    return { ...chunk, range };
  });
};
