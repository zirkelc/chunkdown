/**
 * Loads the general evaluation data of Chroma's chunking study
 * (https://github.com/brandonstarxel/chunking_evaluation, MIT license, see
 * `chroma/LICENSE`): five plain-text corpora and 472 questions whose
 * references are character ranges in the corpora.
 *
 * Chroma's code chunks all corpora into one collection and queries every
 * question against it, so this loader returns one pool with all five corpora.
 * To keep the run time short, each corpus is cut after `CHROMA_MAX_CORPUS_CHARS`
 * characters (at the next line break), and only the questions whose
 * references are all inside the kept text are used.
 *
 * Usage: npx tsx datasets/chroma.ts (validates the data and prints counts)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Excerpt, Question } from '../questions';
import type { Dataset, Document } from './types';

/** Commit of brandonstarxel/chunking_evaluation that the files in `chroma/` come from */
export const CHROMA_SOURCE_COMMIT = 'e708410d1c61cb76a85cd9d433630ef89b9c6b85';

const CHROMA_DIR = join(import.meta.dirname, 'chroma');
export const CHROMA_CORPORA = ['chatlogs', 'finance', 'pubmed', 'state_of_the_union', 'wikitexts'] as const;
// Each corpus is cut after this many characters, at the next line break.
export const CHROMA_MAX_CORPUS_CHARS = 100_000;

type Reference = { content: string; start_index: number; end_index: number };

/** Parses CSV after RFC 4180: quoted fields can hold commas, quotes (doubled) and line breaks */
export const parseCsv = (text: string): Array<Array<string>> => {
  const rows: Array<Array<string>> = [];
  let row: Array<string> = [];
  let field = '';
  let quoted = false;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (quoted) {
      if (char === '"' && text[at + 1] === '"') {
        field += '"';
        at++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[at + 1] === '\n') at++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
};

type RawQuestion = { row: number; question: string; corpus: string; references: Array<Reference> };

const loadRaw = (): { corpora: Map<string, string>; questions: Array<RawQuestion> } => {
  const corpora = new Map(
    CHROMA_CORPORA.map((name) => [name, readFileSync(join(CHROMA_DIR, 'corpora', `${name}.md`), 'utf8')]),
  );
  const [header, ...rows] = parseCsv(readFileSync(join(CHROMA_DIR, 'questions_df.csv'), 'utf8'));
  const column = (name: string) => {
    const index = header.indexOf(name);
    if (index === -1) throw new Error(`questions_df.csv has no column ${name}`);
    return index;
  };
  const [questionAt, referencesAt, corpusAt] = [column('question'), column('references'), column('corpus_id')];
  const questions = rows
    .filter((row) => row.length === header.length)
    .map((row, index) => ({
      row: index,
      question: row[questionAt],
      corpus: row[corpusAt],
      references: JSON.parse(row[referencesAt]) as Array<Reference>,
    }));
  return { corpora, questions };
};

/** Cuts the corpus after `CHROMA_MAX_CORPUS_CHARS` characters, at the next line break */
const cut = (text: string): string => {
  if (text.length <= CHROMA_MAX_CORPUS_CHARS) return text;
  const lineEnd = text.indexOf('\n', CHROMA_MAX_CORPUS_CHARS);
  return lineEnd === -1 ? text : text.slice(0, lineEnd + 1);
};

/**
 * Turns the raw questions into questions with exact excerpts. Every reference
 * must select its `content` in the full corpus. Returns the problems instead
 * of throwing, so the CLI can list all of them.
 */
const build = (): {
  documents: Array<Document>;
  questions: Array<Question>;
  all: number;
  problems: Array<string>;
} => {
  const { corpora, questions: raw } = loadRaw();
  const problems: Array<string> = [];
  const questions: Array<Question> = [];
  const kept = new Map([...corpora].map(([name, text]) => [name, cut(text)]));

  for (const item of raw) {
    const source = corpora.get(item.corpus);
    const id = `chroma-${item.corpus}-${String(item.row).padStart(3, '0')}`;
    if (source === undefined) {
      problems.push(`${id}: unknown corpus ${item.corpus}`);
      continue;
    }
    const excerpts: Array<Excerpt> = [];
    for (const [index, reference] of item.references.entries()) {
      const { start_index: start, end_index: end, content } = reference;
      if (source.slice(start, end) !== content) {
        problems.push(`${id} reference ${index}: offsets ${start}..${end} do not select the content`);
        continue;
      }
      excerpts.push({ start, end, text: content });
    }
    if (excerpts.length !== item.references.length) continue;
    const limit = (kept.get(item.corpus) as string).length;
    if (excerpts.some((excerpt) => excerpt.end > limit)) continue;
    questions.push({ id, fixture: item.corpus, question: item.question, excerpts });
  }

  return {
    documents: [...kept].map(([name, text]) => ({ name, text })),
    questions,
    all: raw.length,
    problems,
  };
};

export const loadChroma = (): Dataset => {
  const { documents, questions, problems } = build();
  if (problems.length > 0) throw new Error(`Chroma data is invalid:\n${problems.join('\n')}`);
  return {
    id: 'chroma',
    label: `Chroma (${documents.length} plain-text corpora, each cut after ${CHROMA_MAX_CORPUS_CHARS.toLocaleString('en-US')} characters)`,
    documents,
    questions,
    matchSharedText: false,
    retrieveFrom: 'pool',
    // Each corpus joins many separate texts, so questions are grouped by corpus and by region of 20,000 characters.
    cluster: (question) => `${question.fixture}:${Math.floor(question.excerpts[0].start / 20_000)}`,
  };
};

if (import.meta.filename === process.argv[1]) {
  const { documents, questions, all, problems } = build();
  console.log(`source commit ${CHROMA_SOURCE_COMMIT}`);
  for (const document of documents) {
    const count = questions.filter((question) => question.fixture === document.name).length;
    console.log(`  ${document.name}: ${document.text.length} chars, ${count} questions`);
  }
  const excerpts = questions.flatMap((question) => question.excerpts);
  const lengths = excerpts.map((excerpt) => excerpt.end - excerpt.start).sort((a, b) => a - b);
  console.log(`${questions.length} of ${all} questions, ${excerpts.length} excerpts`);
  console.log(`excerpt length: min ${lengths[0]}, median ${lengths[lengths.length >> 1]}, max ${lengths.at(-1)}`);
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }
  console.log('Chroma data is valid');
}
