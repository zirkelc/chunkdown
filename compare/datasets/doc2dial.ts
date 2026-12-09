/**
 * The first question of each validation dialogue of doc2dial (Feng et al.
 * 2020, https://doc2dial.github.io, CC BY 3.0): a user asks about a page of a
 * US government site (Social Security, Veterans Affairs, Student Aid, New
 * York DMV), and the agent answers from marked spans of the page.
 *
 * Only the first user turn of a dialogue is used, because later turns depend
 * on the turns before them. A first turn is kept when the agent answers it
 * directly (dialogue act `respond_solution`); the spans that the agent
 * references are the evidence. When the agent asks a question back, the
 * dialogue is skipped.
 *
 * `build` downloads the v1.0.1 release into `.cache/doc2dial/` and writes the
 * pages as Markdown to `doc2dial/documents/` and the questions to
 * `doc2dial/questions.json`. The text of a page is a sequence of spans; a span
 * with a heading tag becomes a Markdown heading (the highest heading tag of
 * the page is `#`), and the spans of one section of the source form one
 * paragraph. Span text is copied unchanged.
 *
 * Usage:
 *   npx tsx datasets/doc2dial.ts build   (download and write the files)
 *   npx tsx datasets/doc2dial.ts         (validate the written files)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Question } from '../questions';
import { CACHE_ROOT, download, MappedText, reportSample, sampleDocuments, trimRange } from './build';
import type { Dataset, Document } from './types';

export const DOC2DIAL_URL = 'https://doc2dial.github.io/file/doc2dial_v1.0.1.zip';
const CACHE_DIR = join(CACHE_ROOT, 'doc2dial');
const DOC2DIAL_DIR = join(import.meta.dirname, 'doc2dial');
const DOCUMENTS_DIR = join(DOC2DIAL_DIR, 'documents');
const QUESTIONS_FILE = join(DOC2DIAL_DIR, 'questions.json');
const DOCUMENT_FILE = 'doc2dial_doc.json';
const DIALOGUE_FILE = 'doc2dial_dial_validation.json';

type RawSpan = { id_sp: string; tag: string; start_sp: number; end_sp: number; id_sec: string };
type RawDocument = { doc_id: string; title: string; domain: string; doc_text: string; spans: Record<string, RawSpan> };
type RawTurn = { role: 'user' | 'agent'; da: string; utterance: string; references: Array<{ sp_id: string }> };
type RawDialogue = { dial_id: string; doc_id: string; turns: Array<RawTurn> };

const HEADING = /^h([1-6])$/;

/**
 * Writes the page as Markdown. Returns the text and the mapping, so that
 * span offsets of the source text can be moved to the Markdown text.
 */
export const pageToMarkdown = (page: RawDocument): MappedText => {
  const spans = Object.values(page.spans).sort((a, b) => a.start_sp - b.start_sp);
  const headingTags = [...new Set(spans.map((span) => HEADING.exec(span.tag)?.[1]).filter(Boolean))].sort();
  const output = new MappedText(page.doc_text);
  const block = (args: { start: number; end: number; prefix: string }) => {
    const range = trimRange({ text: page.doc_text, ...args });
    if (range.end <= range.start) return;
    if (output.text.length > 0) output.insert('\n\n');
    output.insert(args.prefix);
    output.copy(range);
  };
  let at = 0;
  while (at < spans.length) {
    const span = spans[at];
    const level = HEADING.exec(span.tag)?.[1];
    if (level) {
      block({ start: span.start_sp, end: span.end_sp, prefix: `${'#'.repeat(headingTags.indexOf(level) + 1)} ` });
      at++;
      continue;
    }
    // The spans of one source section are contiguous and form one paragraph.
    let last = at;
    while (last + 1 < spans.length && spans[last + 1].id_sec === span.id_sec && !HEADING.test(spans[last + 1].tag)) {
      last++;
    }
    block({ start: span.start_sp, end: spans[last].end_sp, prefix: '' });
    at = last + 1;
  }
  output.insert('\n');
  return output;
};

const documentName = (page: RawDocument): string =>
  `${page.domain}-${page.doc_id
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()}`;

const extract = (): string => {
  const archive = download({ url: DOC2DIAL_URL, file: join(CACHE_DIR, 'doc2dial_v1.0.1.zip') });
  if (!existsSync(join(CACHE_DIR, DIALOGUE_FILE))) {
    execFileSync('unzip', ['-o', '-q', archive, DOCUMENT_FILE, DIALOGUE_FILE, '-d', CACHE_DIR]);
  }
  return CACHE_DIR;
};

const build = (): void => {
  const dir = extract();
  const pages = (
    JSON.parse(readFileSync(join(dir, DOCUMENT_FILE), 'utf8')) as {
      doc_data: Record<string, Record<string, RawDocument>>;
    }
  ).doc_data;
  const dialogues = (
    JSON.parse(readFileSync(join(dir, DIALOGUE_FILE), 'utf8')) as {
      dial_data: Record<string, Record<string, Array<RawDialogue>>>;
    }
  ).dial_data;

  const converted = new Map<string, { name: string; output: MappedText }>();
  const questions: Array<Question> = [];
  for (const domain of Object.keys(dialogues).sort()) {
    for (const docId of Object.keys(dialogues[domain]).sort()) {
      const page = pages[domain][docId];
      for (const dialogue of dialogues[domain][docId]) {
        const [first, answer] = dialogue.turns;
        if (first?.role !== 'user' || answer?.role !== 'agent' || !answer.da.startsWith('respond_solution')) continue;
        if (answer.references.length === 0) continue;
        let document = converted.get(docId);
        if (!document) {
          document = { name: documentName(page), output: pageToMarkdown(page) };
          converted.set(docId, document);
        }
        const { output } = document;
        // Referenced spans with consecutive ids are neighbours in the text and form one excerpt.
        const ids = [...new Set(answer.references.map((reference) => Number(reference.sp_id)))].sort((a, b) => a - b);
        const runs: Array<[number, number]> = [];
        for (const id of ids) {
          const run = runs.at(-1);
          if (run && run[1] === id - 1) run[1] = id;
          else runs.push([id, id]);
        }
        const excerpts = runs.flatMap(([from, to]) => {
          const moved = output.toOutput({ start: page.spans[from].start_sp, end: page.spans[to].end_sp });
          if (!moved) return [];
          const range = trimRange({ text: output.text, ...moved });
          return range.end > range.start ? [{ ...range, text: output.text.slice(range.start, range.end) }] : [];
        });
        if (excerpts.length === 0) continue;
        questions.push({
          id: `doc2dial-${dialogue.dial_id}`,
          fixture: document.name,
          question: first.utterance.trim(),
          excerpts,
        });
      }
    }
  }
  const documents = [...converted.values()].map(({ name, output }) => ({ name, text: output.text }));
  if (new Set(documents.map((document) => document.name)).size !== documents.length) {
    throw new Error('two pages have the same document name');
  }

  mkdirSync(DOCUMENTS_DIR, { recursive: true });
  for (const file of readdirSync(DOCUMENTS_DIR)) {
    if (!documents.some((document) => `${document.name}.md` === file)) {
      throw new Error(`${file} in ${DOCUMENTS_DIR} is not part of the sample; remove it before a build`);
    }
  }
  for (const document of documents) writeFileSync(join(DOCUMENTS_DIR, `${document.name}.md`), document.text);
  writeFileSync(QUESTIONS_FILE, `${JSON.stringify(questions, null, 1)}\n`);
  console.log(`wrote ${documents.length} pages and ${questions.length} questions`);
};

const loadFiles = (): { documents: Array<Document>; questions: Array<Question> } => {
  const documents = readdirSync(DOCUMENTS_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => ({ name: file.replace(/\.md$/, ''), text: readFileSync(join(DOCUMENTS_DIR, file), 'utf8') }));
  const questions = JSON.parse(readFileSync(QUESTIONS_FILE, 'utf8')) as Array<Question>;
  return { documents, questions };
};

export const DOC2DIAL_SEED = 20_201_116;
export const DOC2DIAL_MAX_CHARS = 500_000;

/**
 * Keeps one question for each target: several dialogues start on the same
 * page with the same referenced spans, and such questions are not
 * independent samples. The question with the smallest id is kept.
 */
export const dedupeTargets = (questions: Array<Question>): Array<Question> => {
  const seen = new Set<string>();
  return [...questions]
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((question) => {
      const key = `${question.fixture}:${question.excerpts.map((excerpt) => `${excerpt.start}-${excerpt.end}`).join(',')}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

export const loadDoc2dial = (): Dataset => {
  const files = loadFiles();
  const { documents, questions } = sampleDocuments({
    documents: files.documents,
    questions: dedupeTargets(files.questions),
    maxChars: DOC2DIAL_MAX_CHARS,
    seed: DOC2DIAL_SEED,
  });
  return {
    id: 'doc2dial',
    label: `doc2dial (${documents.length} pages, first user turns of the validation dialogues)`,
    documents,
    questions,
    matchSharedText: false,
    // The questions name their topic, and the pages are short, so they compete in one pool.
    retrieveFrom: 'pool',
    cluster: (question) => question.fixture,
  };
};

if (import.meta.filename === process.argv[1]) {
  if (process.argv[2] === 'build') build();
  const { documents, questions } = loadFiles();
  // Evidence is given by span position; short spans can repeat as text.
  reportSample({ label: 'doc2dial', documents, questions, unique: false });
}
