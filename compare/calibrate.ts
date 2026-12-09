import type { Document } from './datasets/types';
import type { ComparedChunk, SplitterConfig } from './splitters';

export type Calibration = {
  /** The size parameter that was used */
  parameter: number;
  /** Mean characters of chunk text with that parameter */
  meanChars: number;
  /** True when the mean is within `TOLERANCE` of the target */
  within: boolean;
  /** Parameters that were tried, with their mean */
  tried: Array<[number, number]>;
  /** The chunks of each document with that parameter, in document order */
  split: Array<Array<ComparedChunk>>;
};

export const TOLERANCE = 0.1;
// The search stops early when the mean is this close to the target.
const GOOD_ENOUGH = 0.03;
const MAX_STEPS = 10;

const splitAll = async (args: { config: SplitterConfig; documents: Array<Document>; parameter: number }) => {
  const split: Array<Array<ComparedChunk>> = [];
  for (const document of args.documents) {
    const chunks = await args.config.split({ text: document.text, parameter: args.parameter });
    split.push(chunks.filter((chunk) => chunk.text.trim().length > 0));
  }
  const all = split.flat();
  const meanChars = all.reduce((sum, chunk) => sum + chunk.text.length, 0) / Math.max(1, all.length);
  return { split, meanChars };
};

/**
 * Searches the size parameter of a configuration so that the mean length of
 * its chunk text on these documents is close to `target`. Libraries count
 * size in different ways (visible text, raw characters, tokens, a maximum or
 * a goal), so the same parameter gives chunks of different length; this
 * makes the compared chunks the same length on average instead. Each step
 * scales the parameter by `target / mean`. The parameter with the mean
 * closest to the target is used, also when no parameter reaches the
 * tolerance (for example when a library never merges sections, so its mean
 * cannot grow).
 */
export const calibrate = async (args: {
  config: SplitterConfig;
  documents: Array<Document>;
  target: number;
}): Promise<Calibration> => {
  const tried: Array<[number, number]> = [];
  let best: { parameter: number; meanChars: number; split: Array<Array<ComparedChunk>> } | undefined;
  let parameter = args.target;
  for (let step = 0; step < MAX_STEPS; step++) {
    if (tried.some(([value]) => value === parameter)) break;
    const { split, meanChars } = await splitAll({ config: args.config, documents: args.documents, parameter });
    tried.push([parameter, meanChars]);
    if (!best || Math.abs(meanChars - args.target) < Math.abs(best.meanChars - args.target)) {
      best = { parameter, meanChars, split };
    }
    if (Math.abs(meanChars / args.target - 1) <= GOOD_ENOUGH) break;
    const next = Math.round((parameter * args.target) / Math.max(1, meanChars));
    parameter = Math.min(args.target * 20, Math.max(16, next));
  }
  const result = best as NonNullable<typeof best>;
  return { ...result, within: Math.abs(result.meanChars / args.target - 1) <= TOLERANCE, tried };
};
