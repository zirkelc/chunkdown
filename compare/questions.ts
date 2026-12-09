import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadFixtures } from '../benchmarks/dataset';

export type Excerpt = {
  /** Source offset of the first character */
  start: number;
  /** Source offset after the last character */
  end: number;
  /** The source text between `start` and `end`, stored for review */
  text: string;
};

export type Question = {
  id: string;
  /** Fixture name without extension */
  fixture: string;
  question: string;
  /** The minimal source regions that answer the question */
  excerpts: Array<Excerpt>;
};

export const QUESTIONS_FILE = join(import.meta.dirname, 'questions.json');

export const loadQuestions = (): Array<Question> => JSON.parse(readFileSync(QUESTIONS_FILE, 'utf8'));

const countOccurrences = (args: { haystack: string; needle: string }): number => {
  let count = 0;
  let at = args.haystack.indexOf(args.needle);
  while (at !== -1) {
    count++;
    at = args.haystack.indexOf(args.needle, at + 1);
  }
  return count;
};

/**
 * Checks every question against the fixtures: the fixture exists, the offsets
 * select exactly the stored excerpt text, and the excerpt text occurs only
 * once in its own fixture. `unique: false` skips the last check, for evidence
 * that a dataset gives by position. Returns one message per problem.
 */
export const validateQuestions = (args: {
  questions: Array<Question>;
  fixtures: Map<string, string>;
  unique?: boolean;
}): Array<string> => {
  const problems: Array<string> = [];
  const ids = new Set<string>();
  for (const question of args.questions) {
    if (ids.has(question.id)) problems.push(`${question.id}: duplicate id`);
    ids.add(question.id);
    const source = args.fixtures.get(question.fixture);
    if (source === undefined) {
      problems.push(`${question.id}: unknown fixture ${question.fixture}`);
      continue;
    }
    if (!question.question.trim()) problems.push(`${question.id}: empty question`);
    if (question.excerpts.length === 0) problems.push(`${question.id}: no excerpts`);
    for (const [index, excerpt] of question.excerpts.entries()) {
      const label = `${question.id} excerpt ${index}`;
      if (!(excerpt.start >= 0 && excerpt.end > excerpt.start && excerpt.end <= source.length)) {
        problems.push(`${label}: invalid offsets ${excerpt.start}..${excerpt.end}`);
        continue;
      }
      if (source.slice(excerpt.start, excerpt.end) !== excerpt.text) {
        problems.push(`${label}: offsets do not select the stored text`);
      }
      if (args.unique === false) continue;
      const count = countOccurrences({ haystack: source, needle: excerpt.text });
      if (count !== 1) problems.push(`${label}: text occurs ${count} times in the fixture`);
    }
  }
  return problems;
};

if (import.meta.filename === process.argv[1]) {
  const questions = loadQuestions();
  const fixtures = new Map(loadFixtures().map((fixture) => [fixture.name, fixture.text]));
  const problems = validateQuestions({ questions, fixtures });

  const perFixture = new Map<string, number>();
  for (const question of questions) perFixture.set(question.fixture, (perFixture.get(question.fixture) ?? 0) + 1);
  const excerpts = questions.flatMap((question) => question.excerpts);
  const lengths = excerpts.map((excerpt) => excerpt.end - excerpt.start).sort((a, b) => a - b);
  // Excerpts that also occur in another fixture (the two spec files and the two flat files share text).
  const shared = excerpts.filter(
    (excerpt) => [...fixtures.values()].filter((text) => text.includes(excerpt.text)).length > 1,
  ).length;

  console.log(`${questions.length} questions, ${excerpts.length} excerpts`);
  for (const [fixture, count] of perFixture) console.log(`  ${fixture}: ${count}`);
  console.log(`excerpt length: min ${lengths[0]}, median ${lengths[lengths.length >> 1]}, max ${lengths.at(-1)}`);
  console.log(`excerpts that also occur in another fixture: ${shared}`);

  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }
  console.log('questions.json is valid');
}
