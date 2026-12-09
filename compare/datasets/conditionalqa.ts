/**
 * The development set of ConditionalQA (Sun et al. 2022,
 * https://github.com/haitian-sun/ConditionalQA): questions about UK
 * government guidance pages from gov.uk, each asked with a short user
 * scenario, and answered by annotators who mark the evidence elements of the
 * page.
 *
 * The repository states no license for the questions and asks to use them
 * only for NLP research, so nothing of it is committed. `build` downloads the
 * files at a fixed commit into `.cache/conditionalqa/` and writes the
 * converted sample to `.cache/conditionalqa/sample.json`. The loader runs the
 * build when that file is missing.
 *
 * Each page is a list of HTML elements (`h1` to `h4`, `p`, `li`, `tr`). The
 * page becomes a Markdown document: `#` page title, `h1` to `h4` one level
 * deeper, `p` a paragraph, `li` a list item, `tr` a table row. Element text is
 * copied unchanged, so an evidence element maps to exact offsets.
 *
 * Usage:
 *   npx tsx datasets/conditionalqa.ts build   (download and write the sample)
 *   npx tsx datasets/conditionalqa.ts         (validate the sample)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Question } from '../questions';
import { CACHE_ROOT, decodeEntities, download, reportSample } from './build';
import type { Dataset, Document } from './types';

export const CONDITIONALQA_COMMIT = '77bd295952daf415548b3244db10880d3d55cfe0';
const BASE_URL = `https://raw.githubusercontent.com/haitian-sun/ConditionalQA/${CONDITIONALQA_COMMIT}/v1_0`;
const CACHE_DIR = join(CACHE_ROOT, 'conditionalqa');
const SAMPLE_FILE = join(CACHE_DIR, 'sample.json');

type RawDocument = { title: string; url: string; contents: Array<string> };
type RawQuestion = {
  id: string;
  url: string;
  scenario: string;
  question: string;
  not_answerable: boolean;
  evidences: Array<string>;
};

/** A question with both query forms */
type SampleQuestion = Question & { scenario: string; questionOnly: string };
type Sample = { documents: Array<Document>; questions: Array<SampleQuestion> };

const ELEMENT = /^<(h[1-6]|p|li|tr)>([\s\S]*)<\/\1>$/;

/**
 * Writes the page as Markdown and returns, for each element index, the
 * offsets of its text in the output.
 */
export const pageToMarkdown = (
  page: RawDocument,
): { text: string; elements: Array<{ start: number; end: number }> } => {
  let text = `# ${page.title.trim()}\n\n`;
  const elements: Array<{ start: number; end: number }> = [];
  let previous = '';
  for (const element of page.contents) {
    const match = ELEMENT.exec(element);
    if (!match) throw new Error(`${page.url}: unknown element ${element.slice(0, 40)}`);
    const tag = match[1];
    const content = decodeEntities(match[2]).replace(/\s+/g, ' ').trim();
    // Lists and tables continue on the next line; every other change of block starts after a blank line.
    if (text.length > 0 && !(tag === previous && (tag === 'li' || tag === 'tr'))) {
      text = `${text.trimEnd()}\n\n`;
    }
    let start: number;
    if (tag.startsWith('h')) {
      text += `${'#'.repeat(Math.min(Number(tag[1]) + 1, 6))} `;
      start = text.length;
      text += `${content}\n`;
    } else if (tag === 'li') {
      text += '- ';
      start = text.length;
      text += `${content}\n`;
    } else if (tag === 'tr') {
      const cells = content.split(' | ').length;
      text += '| ';
      start = text.length;
      text += `${content} |\n`;
      // The first row of a table is its header row.
      if (previous !== 'tr') text += `|${' --- |'.repeat(cells)}\n`;
    } else {
      start = text.length;
      text += `${content}\n`;
    }
    elements.push({ start, end: start + content.length });
    previous = tag;
  }
  return { text: `${text.trimEnd()}\n`, elements };
};

const build = (): Sample => {
  const documentsFile = download({ url: `${BASE_URL}/documents.json`, file: join(CACHE_DIR, 'documents.json') });
  const devFile = download({ url: `${BASE_URL}/dev.json`, file: join(CACHE_DIR, 'dev.json') });
  const pages = new Map(
    (JSON.parse(readFileSync(documentsFile, 'utf8')) as Array<RawDocument>).map((page) => [page.url, page]),
  );
  const raw = JSON.parse(readFileSync(devFile, 'utf8')) as Array<RawQuestion>;

  const converted = new Map<string, { name: string; text: string; elements: Array<{ start: number; end: number }> }>();
  const questions: Array<SampleQuestion> = [];
  for (const item of raw) {
    if (item.not_answerable || item.evidences.length === 0) continue;
    const page = pages.get(item.url);
    if (!page) continue;
    // An evidence element is identified by its HTML; skip the question when that HTML occurs more than once on the page.
    const indexes = [...new Set(item.evidences)].map((evidence) => {
      const found = page.contents.flatMap((element, index) => (element === evidence ? [index] : []));
      return found.length === 1 ? found[0] : undefined;
    });
    if (indexes.some((index) => index === undefined)) continue;
    let document = converted.get(item.url);
    if (!document) {
      document = {
        name: item.url.replace(/^https:\/\/www\.gov\.uk\//, '').replace(/[^a-z0-9-]+/gi, '_'),
        ...pageToMarkdown(page),
      };
      converted.set(item.url, document);
    }
    const { text, elements } = document;
    const excerpts = (indexes as Array<number>)
      .map((index) => elements[index])
      .filter((range) => range.end > range.start)
      .sort((a, b) => a.start - b.start)
      .map((range) => ({ ...range, text: text.slice(range.start, range.end) }));
    if (excerpts.length === 0) continue;
    questions.push({
      id: `conditionalqa-${item.id}`,
      fixture: document.name,
      question: `${item.scenario.trim()}\n${item.question.trim()}`,
      scenario: item.scenario.trim(),
      questionOnly: item.question.trim(),
      excerpts,
    });
  }
  const used = new Set(questions.map((question) => question.fixture));
  const documents = [...converted.values()]
    .filter((document) => used.has(document.name))
    .map(({ name, text }) => ({ name, text }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const sample = { documents, questions };
  writeFileSync(SAMPLE_FILE, `${JSON.stringify(sample, null, 1)}\n`);
  console.error(`wrote ${documents.length} pages and ${questions.length} questions to ${SAMPLE_FILE}`);
  return sample;
};

const loadSample = (): Sample =>
  existsSync(SAMPLE_FILE) ? (JSON.parse(readFileSync(SAMPLE_FILE, 'utf8')) as Sample) : build();

/** The query is the user scenario and the question, as the dataset asks them together */
export const loadConditionalQa = (): Dataset => {
  const { documents, questions } = loadSample();
  return {
    id: 'conditionalqa',
    label: `ConditionalQA (${documents.length} gov.uk pages, development set)`,
    documents,
    questions: questions.map(({ scenario: _scenario, questionOnly: _questionOnly, ...question }) => question),
    matchSharedText: false,
    retrieveFrom: 'pool',
    cluster: (question) => question.fixture,
  };
};

if (import.meta.filename === process.argv[1]) {
  const { documents, questions } = process.argv[2] === 'build' ? build() : loadSample();
  // Evidence is identified by element position, and short list items can repeat as text.
  reportSample({ label: 'ConditionalQA', documents, questions, unique: false });
}
