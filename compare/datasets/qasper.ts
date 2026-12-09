/**
 * A sample of QASPER (Dasigi et al. 2021, https://allenai.org/data/qasper,
 * CC BY 4.0): questions about NLP papers, answered by annotators who mark the
 * paragraphs that hold the evidence.
 *
 * `build` downloads the official v0.3 train/dev release into `.cache/`, takes
 * a seeded random sample of development papers, writes each paper as a
 * Markdown document (`#` title, `##` Abstract and top-level sections, deeper
 * levels for nested section names) to `qasper/papers/`, and writes the
 * questions with the source offsets of their evidence paragraphs to
 * `qasper/questions.json`.
 *
 * Usage:
 *   npx tsx datasets/qasper.ts build   (download, sample and write the files)
 *   npx tsx datasets/qasper.ts         (validate the written files)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Question, validateQuestions } from '../questions';
import { download, shuffle } from './build';
import type { Dataset, Document } from './types';

export const QASPER_URL = 'https://qasper-dataset.s3.us-west-2.amazonaws.com/qasper-train-dev-v0.3.tgz';
const DEV_FILE = 'qasper-dev-v0.3.json';
const QASPER_DIR = join(import.meta.dirname, 'qasper');
const PAPERS_DIR = join(QASPER_DIR, 'papers');
const QUESTIONS_FILE = join(QASPER_DIR, 'questions.json');
const CACHE_DIR = join(import.meta.dirname, '..', '.cache', 'qasper');

export const QASPER_SEED = 20_210_603;
export const QASPER_PAPERS = 50;
// Evidence that points at a figure or a table starts with this marker instead of paragraph text.
const FLOAT_MARKER = 'FLOAT SELECTED';
// Separator of nested section names, for example `Experiments ::: Setup`.
const SECTION_SEPARATOR = ' ::: ';

type RawAnswer = {
  answer: { unanswerable: boolean; evidence: Array<string> };
};

type RawPaper = {
  title: string;
  abstract: string;
  full_text: Array<{ section_name: string | null; paragraphs: Array<string> }>;
  qas: Array<{ question: string; question_id: string; answers: Array<RawAnswer> }>;
};

/**
 * Writes the paper as Markdown and returns the source offsets of every
 * paragraph. Paragraph text is copied as it is. A nested section name gets a
 * heading for each part that differs from the previous section, so
 * `Experiments ::: Setup` after `Introduction` gives `## Experiments` and
 * `### Setup`.
 */
export const paperToMarkdown = (paper: RawPaper): { text: string; paragraphs: Map<string, Array<number>> } => {
  let text = `# ${paper.title.trim()}\n\n`;
  const paragraphs = new Map<string, Array<number>>();
  const addParagraph = (paragraph: string) => {
    if (!paragraph.trim()) return;
    paragraphs.set(paragraph, [...(paragraphs.get(paragraph) ?? []), text.length]);
    text += `${paragraph}\n\n`;
  };

  text += '## Abstract\n\n';
  addParagraph(paper.abstract);

  let path: Array<string> = [];
  for (const section of paper.full_text) {
    const parts = (section.section_name ?? '')
      .split(SECTION_SEPARATOR)
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      let shared = 0;
      while (shared < Math.min(parts.length, path.length) && parts[shared] === path[shared]) shared++;
      // A section with the same name as the previous one still gets its own heading.
      if (shared === parts.length) shared--;
      for (let depth = shared; depth < parts.length; depth++) {
        text += `${'#'.repeat(Math.min(depth + 2, 6))} ${parts[depth]}\n\n`;
      }
      path = parts;
    }
    for (const paragraph of section.paragraphs) addParagraph(paragraph);
  }
  return { text: `${text.trimEnd()}\n`, paragraphs };
};

/**
 * The evidence of a question is the evidence of its first annotator who
 * found it answerable, when all of that evidence is paragraph text that
 * occurs exactly once in the paper. Questions whose evidence is a figure, a
 * table, missing, or not unique are skipped.
 */
const questionFor = (args: {
  paperId: string;
  qa: RawPaper['qas'][number];
  text: string;
  paragraphs: Map<string, Array<number>>;
}): Question | undefined => {
  const answer = args.qa.answers.find((item) => !item.answer.unanswerable && item.answer.evidence.length > 0);
  if (!answer) return undefined;
  const evidence = [...new Set(answer.answer.evidence)];
  if (evidence.some((paragraph) => paragraph.startsWith(FLOAT_MARKER))) return undefined;
  const excerpts = evidence.map((paragraph) => {
    const offsets = args.paragraphs.get(paragraph);
    if (offsets?.length !== 1) return undefined;
    return { start: offsets[0], end: offsets[0] + paragraph.length, text: paragraph };
  });
  if (excerpts.some((excerpt) => excerpt === undefined)) return undefined;
  return {
    id: `qasper-${args.paperId}-${args.qa.question_id.slice(0, 8)}`,
    fixture: args.paperId,
    question: args.qa.question.trim(),
    excerpts: (excerpts as Array<Question['excerpts'][number]>).sort((a, b) => a.start - b.start),
  };
};

const downloadDev = (): string => {
  const file = join(CACHE_DIR, DEV_FILE);
  const archive = download({ url: QASPER_URL, file: join(CACHE_DIR, 'qasper-train-dev-v0.3.tgz') });
  if (!existsSync(file)) execFileSync('tar', ['-xzf', archive, '-C', CACHE_DIR, DEV_FILE]);
  return file;
};

const build = (): void => {
  const papers = JSON.parse(readFileSync(downloadDev(), 'utf8')) as Record<string, RawPaper>;
  const order = shuffle({ items: Object.keys(papers).sort(), seed: QASPER_SEED });
  const documents: Array<Document> = [];
  const questions: Array<Question> = [];
  for (const paperId of order) {
    if (documents.length === QASPER_PAPERS) break;
    const paper = papers[paperId];
    const { text, paragraphs } = paperToMarkdown(paper);
    const found = paper.qas
      .map((qa) => questionFor({ paperId, qa, text, paragraphs }))
      .filter((question): question is Question => question !== undefined);
    if (found.length === 0) continue;
    documents.push({ name: paperId, text });
    questions.push(...found);
  }

  mkdirSync(PAPERS_DIR, { recursive: true });
  for (const file of readdirSync(PAPERS_DIR)) {
    if (!documents.some((document) => `${document.name}.md` === file)) {
      throw new Error(`${file} in ${PAPERS_DIR} is not part of the sample; remove it before a build`);
    }
  }
  for (const document of documents) writeFileSync(join(PAPERS_DIR, `${document.name}.md`), document.text);
  writeFileSync(QUESTIONS_FILE, `${JSON.stringify(questions, null, 1)}\n`);
  console.log(`wrote ${documents.length} papers and ${questions.length} questions`);
};

const loadFiles = (): { documents: Array<Document>; questions: Array<Question> } => {
  const documents = readdirSync(PAPERS_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => ({ name: file.replace(/\.md$/, ''), text: readFileSync(join(PAPERS_DIR, file), 'utf8') }));
  const questions = JSON.parse(readFileSync(QUESTIONS_FILE, 'utf8')) as Array<Question>;
  return { documents, questions };
};

export const loadQasper = (): Dataset => {
  const { documents, questions } = loadFiles();
  return {
    id: 'qasper',
    label: `QASPER (${documents.length} development papers)`,
    documents,
    questions,
    matchSharedText: false,
    retrieveFrom: 'document',
    cluster: (question) => question.fixture,
  };
};

if (import.meta.filename === process.argv[1]) {
  if (process.argv[2] === 'build') build();
  const { documents, questions } = loadFiles();
  const problems = validateQuestions({
    questions,
    fixtures: new Map(documents.map((document) => [document.name, document.text])),
  });
  const chars = documents.reduce((sum, document) => sum + document.text.length, 0);
  const excerpts = questions.flatMap((question) => question.excerpts);
  const lengths = excerpts.map((excerpt) => excerpt.end - excerpt.start).sort((a, b) => a - b);
  console.log(`${documents.length} papers, ${chars} chars, ${questions.length} questions, ${excerpts.length} excerpts`);
  console.log(`excerpt length: min ${lengths[0]}, median ${lengths[lengths.length >> 1]}, max ${lengths.at(-1)}`);
  console.log(
    `questions with more than one excerpt: ${questions.filter((question) => question.excerpts.length > 1).length}`,
  );
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }
  console.log('QASPER sample is valid');
}
