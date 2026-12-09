/**
 * Helpers for the scripts that download a public dataset, take a seeded
 * sample of it and convert its documents to Markdown with exact offsets.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { type Question, validateQuestions } from '../questions';
import type { Document } from './types';

/** Downloads are kept here; the folder is not committed */
export const CACHE_ROOT = join(import.meta.dirname, '..', '.cache');

/** Small seeded generator (mulberry32), so that a sample is the same on every machine */
export const random = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
};

export const shuffle = <ITEM>(args: { items: Array<ITEM>; seed: number }): Array<ITEM> => {
  const next = random(args.seed);
  const items = [...args.items];
  for (let at = items.length - 1; at > 0; at--) {
    const other = Math.floor(next() * (at + 1));
    [items[at], items[other]] = [items[other], items[at]];
  }
  return items;
};

const COMPARE_DIR = join(import.meta.dirname, '..');
const CHECKSUMS_FILE = join(import.meta.dirname, 'checksums.json');

type Checksums = { files: Record<string, string>; samples: Record<string, string> };

export const sha256 = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');

const readChecksums = (): Checksums =>
  existsSync(CHECKSUMS_FILE)
    ? (JSON.parse(readFileSync(CHECKSUMS_FILE, 'utf8')) as Checksums)
    : { files: {}, samples: {} };

/**
 * Compares a SHA-256 checksum with the one in `checksums.json` and throws on
 * a mismatch or when no checksum is recorded. With the environment variable
 * `UPDATE_CHECKSUMS=1`, it records the checksum instead.
 */
export const verifyChecksum = (args: { kind: keyof Checksums; key: string; sha: string }): void => {
  const checksums = readChecksums();
  const expected = checksums[args.kind][args.key];
  if (process.env.UPDATE_CHECKSUMS === '1') {
    if (expected === args.sha) return;
    checksums[args.kind][args.key] = args.sha;
    const sorted = {
      files: Object.fromEntries(Object.entries(checksums.files).sort(([a], [b]) => a.localeCompare(b))),
      samples: Object.fromEntries(Object.entries(checksums.samples).sort(([a], [b]) => a.localeCompare(b))),
    };
    writeFileSync(CHECKSUMS_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
    console.error(`recorded checksum of ${args.kind} ${args.key}`);
    return;
  }
  if (expected === undefined) {
    throw new Error(`No checksum is recorded for ${args.kind} ${args.key}; run with UPDATE_CHECKSUMS=1 once`);
  }
  if (expected !== args.sha) {
    throw new Error(`Checksum mismatch for ${args.kind} ${args.key}: expected ${expected}, got ${args.sha}`);
  }
};

/**
 * Downloads `url` to `file` with curl unless the file exists, checks its
 * SHA-256 checksum, and returns the path.
 */
export const download = (args: { url: string; file: string }): string => {
  if (!existsSync(args.file)) {
    mkdirSync(dirname(args.file), { recursive: true });
    const partial = `${args.file}.partial`;
    console.error(`downloading ${args.url}`);
    execFileSync('curl', ['-sSfL', '-o', partial, args.url], { stdio: 'inherit' });
    renameSync(partial, args.file);
  }
  verifyChecksum({ kind: 'files', key: relative(COMPARE_DIR, args.file), sha: sha256(readFileSync(args.file)) });
  return args.file;
};

/**
 * A seeded sample of whole documents: the documents are shuffled and taken
 * until they hold `maxChars` characters, and only the questions about the
 * taken documents are kept. The order of documents and questions is kept.
 */
export const sampleDocuments = <QUESTION extends { fixture: string }>(args: {
  documents: Array<Document>;
  questions: Array<QUESTION>;
  maxChars: number;
  seed: number;
}): { documents: Array<Document>; questions: Array<QUESTION> } => {
  const asked = new Set(args.questions.map((question) => question.fixture));
  const order = shuffle({
    items: args.documents.filter((document) => asked.has(document.name)).map((document) => document.name),
    seed: args.seed,
  });
  const lengths = new Map(args.documents.map((document) => [document.name, document.text.length]));
  const taken = new Set<string>();
  let chars = 0;
  for (const name of order) {
    const length = lengths.get(name) as number;
    if (chars + length > args.maxChars && taken.size > 0) continue;
    taken.add(name);
    chars += length;
  }
  return {
    documents: args.documents.filter((document) => taken.has(document.name)),
    questions: args.questions.filter((question) => taken.has(question.fixture)),
  };
};

/** Decodes the HTML character references that occur in the datasets */
export const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, name: string) => {
    const lower = name.toLowerCase();
    if (lower.startsWith('#x')) return String.fromCodePoint(Number.parseInt(lower.slice(2), 16));
    if (lower.startsWith('#')) return String.fromCodePoint(Number.parseInt(lower.slice(1), 10));
    const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
    return named[lower] ?? match;
  });

type Segment = { source: number; output: number; length: number };

/**
 * Builds a Markdown text from pieces of a source text and inserted Markdown
 * syntax, and remembers where each copied source character went, so that a
 * source range can be moved to the output.
 */
export class MappedText {
  text = '';
  private readonly segments: Array<Segment> = [];

  constructor(private readonly source: string) {}

  /** Appends the source characters from `start` to `end` unchanged */
  copy(args: { start: number; end: number }): void {
    if (args.end <= args.start) return;
    const last = this.segments.at(-1);
    if (last && last.source + last.length === args.start && last.output + last.length === this.text.length) {
      last.length += args.end - args.start;
    } else {
      this.segments.push({ source: args.start, output: this.text.length, length: args.end - args.start });
    }
    this.text += this.source.slice(args.start, args.end);
  }

  /** Appends text that is not in the source */
  insert(text: string): void {
    this.text += text;
  }

  /**
   * Moves the source range to the output: from the first copied character at
   * or after `start` to the last copied character before `end`. Returns
   * undefined when no character of the range was copied.
   */
  toOutput(args: { start: number; end: number }): { start: number; end: number } | undefined {
    let first: number | undefined;
    let last: number | undefined;
    for (const segment of this.segments) {
      const from = Math.max(args.start, segment.source);
      const to = Math.min(args.end, segment.source + segment.length);
      if (from >= to) continue;
      first ??= segment.output + (from - segment.source);
      last = segment.output + (to - segment.source);
    }
    return first === undefined || last === undefined ? undefined : { start: first, end: last };
  }
}

/** Moves the range inwards until it neither starts nor ends with whitespace */
export const trimRange = (args: { text: string; start: number; end: number }): { start: number; end: number } => {
  let { start, end } = args;
  while (start < end && /\s/.test(args.text[start])) start++;
  while (end > start && /\s/.test(args.text[end - 1])) end--;
  return { start, end };
};

/**
 * Validates a built sample with the checks of `questions.ts` and prints
 * counts. `unique: false` skips the check that an excerpt text occurs once,
 * for datasets whose evidence is given by position and not by text.
 * Exits with code 1 when a check fails.
 */
export const reportSample = (args: {
  label: string;
  documents: Array<Document>;
  questions: Array<Question>;
  unique: boolean;
}): void => {
  const problems = validateQuestions({
    questions: args.questions,
    fixtures: new Map(args.documents.map((document) => [document.name, document.text])),
    unique: args.unique,
  });
  const chars = args.documents.reduce((sum, document) => sum + document.text.length, 0);
  const excerpts = args.questions.flatMap((question) => question.excerpts);
  const lengths = excerpts.map((excerpt) => excerpt.end - excerpt.start).sort((a, b) => a - b);
  const documentLengths = args.documents.map((document) => document.text.length).sort((a, b) => a - b);
  console.log(
    `${args.documents.length} documents, ${chars} chars (median ${documentLengths[documentLengths.length >> 1]}), ${args.questions.length} questions, ${excerpts.length} excerpts`,
  );
  console.log(`excerpt length: min ${lengths[0]}, median ${lengths[lengths.length >> 1]}, max ${lengths.at(-1)}`);
  console.log(
    `questions with more than one excerpt: ${args.questions.filter((question) => question.excerpts.length > 1).length}`,
  );
  if (problems.length > 0) {
    for (const problem of problems.slice(0, 50)) console.error(problem);
    console.error(`${problems.length} problems`);
    process.exit(1);
  }
  console.log(`${args.label} sample is valid`);
};
