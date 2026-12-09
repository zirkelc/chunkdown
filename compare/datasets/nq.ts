/**
 * A sample of Natural Questions (Kwiatkowski et al. 2019,
 * https://ai.google.com/research/NaturalQuestions, CC BY-SA 3.0): real
 * questions from Google search, with the Wikipedia page that answers them
 * and the long answer that an annotator marked on the page.
 *
 * The data is under a share-alike license, so nothing of it is committed.
 * `build` downloads one shard of the development set from the Hugging Face
 * copy (`validation-00000-of-00007.parquet`, about 190 MB, 1,119 questions)
 * into `.cache/nq/`, and writes the converted sample to `.cache/nq/sample.json`.
 * The loader runs the build when that file is missing.
 *
 * Only questions whose long answer (of the first annotator who gave one) is a
 * paragraph (`<P>`) and whose page has at most `NQ_MAX_PAGE_CHARS` characters
 * after conversion are used. The questions are shuffled with a fixed seed and
 * taken until their pages hold `NQ_CHARS` characters. Each page is converted
 * from its HTML to Markdown: `#` page title, `##` to `######` for `<H2>` to
 * `<H6>`, a paragraph for `<P>`, `<DD>` and `<BLOCKQUOTE>`, a list item for
 * `<LI>`. Tables, infoboxes, navigation boxes, images, reference marks and
 * everything from the "References" or "External links" section on are left
 * out. Whitespace in a block is collapsed to one space.
 *
 * Usage:
 *   npx tsx datasets/nq.ts build   (download and write the sample)
 *   npx tsx datasets/nq.ts         (validate the sample)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parquetReadObjects } from 'hyparquet';
import type { Question } from '../questions';
import { CACHE_ROOT, decodeEntities, download, reportSample, sampleDocuments, shuffle } from './build';
import type { Dataset, Document } from './types';

export const NQ_REVISION = 'e8103d566bef4154c2c12b17c6095ec5275840cc';
const SHARD = 'validation-00000-of-00007.parquet';
const CACHE_DIR = join(CACHE_ROOT, 'nq');
const SAMPLE_FILE = join(CACHE_DIR, 'sample.json');

export const NQ_SEED = 20_190_801;
export const NQ_CHARS = 1_500_000;
// Longer pages are left out, so that the character limit holds more questions.
export const NQ_MAX_PAGE_CHARS = 20_000;
const BATCH_ROWS = 100;

type Sample = { documents: Array<Document>; questions: Array<Question> };

type RawRow = {
  id: bigint | string;
  document: { title: string; html: string };
  question: { text: string };
  annotations: { long_answer: Array<{ start_byte: bigint | number; end_byte: bigint | number }> };
};

const VOID = new Set([
  'AREA',
  'BR',
  'COL',
  'EMBED',
  'HR',
  'IMG',
  'INPUT',
  'LINK',
  'META',
  'PARAM',
  'SOURCE',
  'TRACK',
  'WBR',
]);
const SKIPPED_TAGS = new Set(['TABLE', 'SUP', 'STYLE', 'SCRIPT', 'NOSCRIPT', 'SVG', 'FORM', 'MATH', 'MAP', 'CAPTION']);
const SKIPPED_CLASS =
  /\b(thumb|navbox|vertical-navbox|reflist|references|mw-references-wrap|hatnote|toc|metadata|mw-editsection|noprint|infobox|gallery|reference|mwe-math-element)\b/;
const BLOCKS = new Set([
  'P',
  'DIV',
  'UL',
  'OL',
  'DL',
  'LI',
  'DT',
  'DD',
  'BLOCKQUOTE',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'PRE',
  'CENTER',
]);
const STOP_SECTIONS =
  /^(references|external links|notes|footnotes|further reading|bibliography|sources|citations|notes and references)$/i;
const TAG = /<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<(\/?)([A-Za-z][A-Za-z0-9]*)([^>]*)>/g;

type Block = { sourceStart: number; start: number; end: number; tag: string };

/**
 * Converts the article part of a Wikipedia page to Markdown and returns the
 * offsets of every block it wrote, keyed by the source offset of the block's
 * opening tag.
 */
export const pageToMarkdown = (args: { title: string; html: string }): { text: string; blocks: Array<Block> } => {
  const { html } = args;
  const contentStart = html.indexOf('id="mw-content-text"');
  const footer = html.indexOf('class="printfooter"', contentStart);
  const contentEnd = footer === -1 ? html.length : footer;

  let text = `# ${args.title.trim()}\n`;
  const blocks: Array<Block> = [];
  let buffer = '';
  let current = { tag: 'DIV', sourceStart: -1 };
  let previousTag = '';
  let stopped = false;
  let skip: { name: string; depth: number } | undefined;

  const flush = () => {
    const content = buffer.replace(/\s+/g, ' ').trim();
    buffer = '';
    if (!content || stopped) return;
    const heading = /^H([1-6])$/.exec(current.tag);
    if (heading && STOP_SECTIONS.test(content)) {
      stopped = true;
      return;
    }
    const listItem = current.tag === 'LI';
    text = listItem && previousTag === 'LI' ? `${text}` : `${text}\n`;
    let prefix = '';
    if (heading) prefix = `${'#'.repeat(Math.max(Number(heading[1]), 2))} `;
    else if (listItem) prefix = '- ';
    text += prefix;
    const start = text.length;
    text += `${content}\n`;
    blocks.push({ sourceStart: current.sourceStart, start, end: start + content.length, tag: current.tag });
    previousTag = current.tag;
  };

  TAG.lastIndex = contentStart;
  let at = html.indexOf('>', contentStart) + 1;
  for (let match = TAG.exec(html); match && match.index < contentEnd && !stopped; match = TAG.exec(html)) {
    if (!skip) buffer += decodeEntities(html.slice(at, match.index));
    at = match.index + match[0].length;
    const name = match[2]?.toUpperCase();
    if (!name) continue;
    const closing = match[1] === '/';
    if (skip) {
      if (name === skip.name && !VOID.has(name)) skip.depth += closing ? -1 : 1;
      if (skip.depth === 0) skip = undefined;
      continue;
    }
    if (!closing && !VOID.has(name)) {
      const attributes = match[3];
      const className = /class="([^"]*)"/.exec(attributes)?.[1] ?? '';
      if (SKIPPED_TAGS.has(name) || SKIPPED_CLASS.test(className) || /id="toc"/.test(attributes)) {
        skip = { name, depth: 1 };
        continue;
      }
    }
    if (name === 'BR') buffer += ' ';
    if (BLOCKS.has(name)) {
      flush();
      current = closing ? { tag: 'DIV', sourceStart: -1 } : { tag: name, sourceStart: match.index };
    }
  }
  flush();
  return { text: `${text.trimEnd()}\n`, blocks };
};

const plain = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '');

const readRows = async (file: string): Promise<Array<RawRow>> => {
  const buffer = readFileSync(file);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const rows: Array<RawRow> = [];
  for (let rowStart = 0; ; rowStart += BATCH_ROWS) {
    const batch = (await parquetReadObjects({
      file: arrayBuffer,
      columns: ['id', 'document', 'question', 'annotations'],
      rowStart,
      rowEnd: rowStart + BATCH_ROWS,
    })) as Array<RawRow>;
    // Keep only what the build needs; the token lists of a page are large.
    for (const row of batch) {
      rows.push({
        id: String(row.id),
        document: { title: row.document.title, html: row.document.html },
        question: { text: row.question.text },
        annotations: { long_answer: row.annotations.long_answer },
      });
    }
    if (batch.length < BATCH_ROWS) break;
  }
  return rows;
};

const build = async (): Promise<Sample> => {
  const file = download({
    url: `https://huggingface.co/datasets/google-research-datasets/natural_questions/resolve/${NQ_REVISION}/default/${SHARD}`,
    file: join(CACHE_DIR, SHARD),
  });
  const rows = await readRows(file);
  const order = shuffle({ items: [...rows].sort((a, b) => String(a.id).localeCompare(String(b.id))), seed: NQ_SEED });
  const pages = new Map<string, { name: string; text: string }>();
  const questions: Array<Question> = [];
  let chars = 0;
  for (const row of order) {
    if (chars >= NQ_CHARS) break;
    const answer = row.annotations.long_answer.find((item) => Number(item.start_byte) >= 0);
    if (!answer) continue;
    const bytes = Buffer.from(row.document.html, 'utf8');
    const startByte = Number(answer.start_byte);
    const endByte = Number(answer.end_byte);
    const rawAnswer = bytes.subarray(startByte, endByte).toString('utf8');
    if (!/^<P\b/i.test(rawAnswer)) continue;
    const answerStart = bytes.subarray(0, startByte).toString('utf8').length;
    const { text, blocks } = pageToMarkdown({ title: row.document.title, html: row.document.html });
    if (text.length > NQ_MAX_PAGE_CHARS && !pages.has(row.document.title)) continue;
    const block = blocks.find((item) => item.sourceStart === answerStart && item.tag === 'P');
    if (!block) continue;
    const excerptText = text.slice(block.start, block.end);
    // The paragraph must hold the same words as the long answer without its reference marks.
    const expected = decodeEntities(rawAnswer.replace(/<SUP[\s\S]*?<\/SUP>/gi, '').replace(/<[^>]*>/g, ' '));
    if (plain(expected) !== plain(excerptText)) continue;
    if (text.indexOf(excerptText) !== text.lastIndexOf(excerptText)) continue;
    let page = pages.get(row.document.title);
    if (!page) {
      page = {
        name: row.document.title
          .replace(/[^a-z0-9]+/gi, '-')
          .replace(/^-|-$/g, '')
          .toLowerCase(),
        text,
      };
      pages.set(row.document.title, page);
      chars += text.length;
    }
    questions.push({
      id: `nq-${row.id}`,
      fixture: page.name,
      question: row.question.text.trim(),
      excerpts: [{ start: block.start, end: block.end, text: excerptText }],
    });
  }
  const documents = [...pages.values()].sort((a, b) => a.name.localeCompare(b.name));
  const sample = { documents, questions };
  writeFileSync(SAMPLE_FILE, `${JSON.stringify(sample, null, 1)}\n`);
  console.error(`wrote ${documents.length} pages and ${questions.length} questions to ${SAMPLE_FILE}`);
  return sample;
};

const loadSample = async (): Promise<Sample> =>
  existsSync(SAMPLE_FILE) ? (JSON.parse(readFileSync(SAMPLE_FILE, 'utf8')) as Sample) : build();

// The run uses a seeded sample of the built pages, so that it stays short.
export const NQ_RUN_MAX_CHARS = 500_000;

export const loadNq = async (): Promise<Dataset> => {
  const built = await loadSample();
  const { documents, questions } = sampleDocuments({ ...built, maxChars: NQ_RUN_MAX_CHARS, seed: NQ_SEED });
  return {
    id: 'nq',
    label: `Natural Questions (${documents.length} Wikipedia pages, development set)`,
    documents,
    questions,
    matchSharedText: false,
    // The questions name their subject, as in a search over many pages.
    retrieveFrom: 'pool',
    cluster: (question) => question.fixture,
  };
};

if (import.meta.filename === process.argv[1]) {
  const { documents, questions } = process.argv[2] === 'build' ? await build() : await loadSample();
  reportSample({ label: 'Natural Questions', documents, questions, unique: true });
}
