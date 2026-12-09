/**
 * The retrieval benchmark. One run chunks every published dataset with every
 * splitter configuration at every target size, retrieves for every question
 * with every retriever, and writes `results/results.json`,
 * `results/results.md` and the results part of `README.md`.
 *
 * The protocol (the primary configuration, metric and comparisons) is in
 * `README.md`.
 *
 * Usage: pnpm bench [--dataset id,id] [--retrievers bge-small,bge-base,bm25] [--sizes 250,500,1000] [--report]
 * A run with `--dataset` or another option writes `results/dev-*` files and
 * does not change `README.md`.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { arch, cpus, platform, release, totalmem } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { Bm25 } from './bm25';
import { calibrate } from './calibrate';
import { CHROMA_MAX_CORPUS_CHARS, CHROMA_SOURCE_COMMIT } from './datasets/chroma';
import { CONDITIONALQA_COMMIT } from './datasets/conditionalqa';
import { DOC2DIAL_MAX_CHARS, DOC2DIAL_SEED, DOC2DIAL_URL } from './datasets/doc2dial';
import { type Dataset, DATASET_IDS, type DatasetId, loadDataset, PUBLISHED_IDS } from './datasets/index';
import { NQ_MAX_PAGE_CHARS, NQ_REVISION, NQ_RUN_MAX_CHARS, NQ_SEED } from './datasets/nq';
import { Embedder, type ModelConfig } from './embed';
import { headingPaths } from './headings';
import { locateChunks } from './locate';
import {
  type ExcerptTarget,
  oracleRecall,
  type ScoredChunk,
  type Scores,
  score,
  type Target,
  takeBudget,
  toSpan,
} from './metrics';
import { buildReport, type Comparison, type Report } from './report';
import { CONFIGS, REFERENCE, type SplitterConfig } from './splitters';
import { clusteredBootstrap, holm } from './stats';

export const SIZES = [250, 500, 1_000];
export const BUDGETS = [2_000, 4_000] as const;
export const TOP_K = [5, 10] as const;
export const PRIMARY_BUDGET = 2_000;
export const RESAMPLES = 2_000;
export const BOOTSTRAP_SEED = 20_261_208;
export const ALPHA = 0.05;

export type Arm = 'text' | 'native' | 'injected';
export type Cutoff = `k${(typeof TOP_K)[number]}` | `b${(typeof BUDGETS)[number]}`;
const CUTOFFS: Array<Cutoff> = [...TOP_K.map((k) => `k${k}` as const), ...BUDGETS.map((b) => `b${b}` as const)];

const QUERY_PREFIX = 'Represent this sentence for searching relevant passages: ';

export const MODELS: Record<string, ModelConfig> = {
  'bge-small': {
    id: 'Xenova/bge-small-en-v1.5',
    revision: 'ea104dacec62c0de699686887e3f920caeb4f3e3',
    dtype: 'fp32',
    pooling: 'cls',
    queryPrefix: QUERY_PREFIX,
    passagePrefix: '',
    maxTokens: 512,
  },
  'bge-base': {
    id: 'Xenova/bge-base-en-v1.5',
    revision: '4d6cd88e18e51a5e020c2c305726d76ada9c03cf',
    dtype: 'fp32',
    pooling: 'cls',
    queryPrefix: QUERY_PREFIX,
    passagePrefix: '',
    maxTokens: 512,
  },
};

export type RetrieverId = 'bge-small' | 'bge-base' | 'bm25';

export type Retriever = {
  id: RetrieverId;
  label: string;
  /** `primary`: only the primary configurations with the text and injected arms */
  scope: 'all' | 'primary';
};

export const RETRIEVERS: Array<Retriever> = [
  { id: 'bge-small', label: 'bge-small-en-v1.5 (fp32)', scope: 'all' },
  { id: 'bge-base', label: 'bge-base-en-v1.5 (fp32)', scope: 'primary' },
  { id: 'bm25', label: 'BM25', scope: 'all' },
];

const COMPARE_DIR = import.meta.dirname;
const CACHE_DIR = join(COMPARE_DIR, '.cache');
const RESULTS_DIR = join(COMPARE_DIR, 'results');
const README = join(COMPARE_DIR, 'README.md');

/** A located chunk with both heading paths */
type IndexedChunk = ScoredChunk & { text: string; native: Array<string>; injected: Array<string> };

/** The scores of one run: per cutoff, the mean of each metric, and the per-question recall at the primary budget */
export type RunResult = {
  dataset: string;
  size: number;
  config: string;
  retriever: RetrieverId;
  arm: Arm;
  /** Set when the arm embeds the same text as another arm, so its scores are that arm's scores */
  sameAs?: Arm;
  means: Record<Cutoff, Scores>;
  /** Recall at the primary budget, in question order */
  recall: Array<number>;
};

export type ChunkingResult = {
  dataset: string;
  size: number;
  config: string;
  parameter: number;
  meanChars: number;
  within: boolean;
  chunks: number;
  unlocated: number;
  /** Chunks whose injected passage has more tokens than the small model reads */
  truncated: number;
  /** Mean characters of the injected heading path and its separator */
  meanPathChars: number;
  /** Oracle recall at each budget, by arm */
  oracle: Partial<Record<Arm, Record<(typeof BUDGETS)[number], number>>>;
};

const pathText = (headings: Array<string>): string =>
  headings.map((heading, depth) => `${'#'.repeat(Math.min(depth + 1, 6))} ${heading}`).join('\n');

/** The passage that is embedded for an arm: the heading path, a blank line, then the chunk text */
export const passage = (args: { text: string; headings: Array<string> }): string =>
  args.headings.length === 0 ? args.text : `${pathText(args.headings)}\n\n${args.text}`;

const headingsOf = (args: { chunk: IndexedChunk; arm: Arm }): Array<string> =>
  args.arm === 'text' ? [] : args.arm === 'native' ? args.chunk.native : args.chunk.injected;

const withOverhead = (args: { chunks: Array<IndexedChunk>; arm: Arm }): Array<IndexedChunk> =>
  args.chunks.map((chunk) => {
    const headings = headingsOf({ chunk, arm: args.arm });
    return { ...chunk, overhead: passage({ text: chunk.text, headings }).length - chunk.text.length };
  });

const findAll = (args: { haystack: string; needle: string }): Array<number> => {
  const found: Array<number> = [];
  let at = args.haystack.indexOf(args.needle);
  while (at !== -1) {
    found.push(at);
    at = args.haystack.indexOf(args.needle, at + 1);
  }
  return found;
};

const buildTargets = (dataset: Dataset): Array<Target> =>
  dataset.questions.map((question) => {
    const excerpts: Array<ExcerptTarget> = question.excerpts.map((excerpt) => {
      const occurrences = [{ document: question.fixture, start: excerpt.start }];
      if (dataset.matchSharedText) {
        for (const document of dataset.documents) {
          if (document.name === question.fixture) continue;
          for (const start of findAll({ haystack: document.text, needle: excerpt.text })) {
            occurrences.push({ document: document.name, start });
          }
        }
      }
      return { length: excerpt.end - excerpt.start, occurrences };
    });
    return { excerpts, totalLength: excerpts.reduce((sum, excerpt) => sum + excerpt.length, 0) };
  });

const indexChunks = async (args: {
  dataset: Dataset;
  split: Array<Array<{ text: string; headings: Array<string>; range?: [number, number] }>>;
}): Promise<Array<IndexedChunk>> => {
  const chunks: Array<IndexedChunk> = [];
  args.dataset.documents.forEach((document, index) => {
    const pathAt = headingPaths(document.text);
    for (const chunk of locateChunks({ source: document.text, chunks: args.split[index] })) {
      const [start, end] = chunk.range ?? [0, 0];
      chunks.push({
        document: document.name,
        start,
        end,
        length: chunk.range ? end - start : chunk.text.length,
        overhead: 0,
        text: chunk.text,
        native: chunk.headings,
        injected: chunk.range ? pathAt(start) : [],
      });
    }
  });
  return chunks;
};

/** Candidate chunk indexes for each question */
const candidatesFor = (args: { dataset: Dataset; chunks: Array<IndexedChunk> }): Array<Array<number>> => {
  const all = args.chunks.map((_, index) => index);
  if (args.dataset.retrieveFrom === 'pool') return args.dataset.questions.map(() => all);
  const byDocument = new Map<string, Array<number>>();
  args.chunks.forEach((chunk, index) => {
    byDocument.set(chunk.document, [...(byDocument.get(chunk.document) ?? []), index]);
  });
  return args.dataset.questions.map((question) => byDocument.get(question.fixture) ?? []);
};

/** Scores of one ranking per question; `similarity` gives the score of each chunk for question `index` */
const evaluate = (args: {
  chunks: Array<IndexedChunk>;
  targets: Array<Target>;
  candidates: Array<Array<number>>;
  similarity: (index: number) => ArrayLike<number>;
}): { means: Record<Cutoff, Scores>; recall: Array<number> } => {
  const sums = Object.fromEntries(CUTOFFS.map((cutoff) => [cutoff, { recall: 0, precision: 0, iou: 0 }])) as Record<
    Cutoff,
    Scores
  >;
  const recall: Array<number> = [];
  args.targets.forEach((target, index) => {
    const similarity = args.similarity(index);
    // Ties keep the chunk order, so the ranking does not depend on the sort algorithm.
    const ranked = [...args.candidates[index]]
      .sort((a, b) => similarity[b] - similarity[a] || a - b)
      .map((at) => args.chunks[at]);
    for (const cutoff of CUTOFFS) {
      const amount = Number(cutoff.slice(1));
      const retrieved =
        cutoff[0] === 'k' ? ranked.slice(0, amount).map(toSpan) : takeBudget({ ranked, budget: amount });
      const scores = score({ target, retrieved });
      sums[cutoff].recall += scores.recall;
      sums[cutoff].precision += scores.precision;
      sums[cutoff].iou += scores.iou;
      if (cutoff === `b${PRIMARY_BUDGET}`) recall.push(scores.recall);
    }
  });
  for (const cutoff of CUTOFFS) {
    sums[cutoff].recall /= args.targets.length;
    sums[cutoff].precision /= args.targets.length;
    sums[cutoff].iou /= args.targets.length;
  }
  return { means: sums, recall };
};

const dot = (a: Float32Array, b: Float32Array): number => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

/** The arms that a configuration runs with a retriever */
const armsFor = (args: { config: SplitterConfig; retriever: Retriever; hasNative: boolean }): Array<Arm> => {
  if (!args.config.primary) return args.retriever.scope === 'primary' ? [] : ['injected'];
  if (args.retriever.scope === 'primary') return ['text', 'injected'];
  return args.hasNative ? ['text', 'injected', 'native'] : ['text', 'injected'];
};

const libraryVersion = (name: string): string =>
  (JSON.parse(readFileSync(join(COMPARE_DIR, 'node_modules', name, 'package.json'), 'utf8')) as { version: string })
    .version;

/** Writes the Markdown results of a report, and the results part of `README.md` for the published run */
const writeReport = (args: { report: Report; published: boolean; slug: string }): void => {
  const { full, readme } = buildReport(args.report);
  writeFileSync(join(RESULTS_DIR, `${args.slug}.md`), full);
  if (!args.published) return;
  const current = readFileSync(README, 'utf8');
  const start = '<!-- results:start -->';
  const end = '<!-- results:end -->';
  if (current.indexOf(start) === -1 || current.indexOf(end) === -1) throw new Error('README.md has no results markers');
  const before = current.slice(0, current.indexOf(start) + start.length);
  const after = current.slice(current.indexOf(end));
  writeFileSync(README, `${before}\n\n${readme}\n\n${after}`);
};

const main = async () => {
  const started = performance.now();
  const { values } = parseArgs({
    options: {
      dataset: { type: 'string' },
      retrievers: { type: 'string' },
      sizes: { type: 'string' },
      batch: { type: 'string', default: '32' },
      // Builds the Markdown results from `results/results.json` without a new run.
      report: { type: 'boolean', default: false },
    },
  });
  if (values.report) {
    const report = JSON.parse(readFileSync(join(RESULTS_DIR, 'results.json'), 'utf8')) as Report;
    writeReport({ report, published: true, slug: 'results' });
    return;
  }
  const published = !values.dataset && !values.retrievers && !values.sizes;
  const datasetIds = (values.dataset?.split(',') ?? PUBLISHED_IDS) as Array<DatasetId>;
  for (const id of datasetIds) {
    if (!DATASET_IDS.includes(id)) throw new Error(`Unknown dataset ${id}; use one of ${DATASET_IDS.join(', ')}`);
  }
  const retrievers = RETRIEVERS.filter(
    (retriever) => !values.retrievers || values.retrievers.split(',').includes(retriever.id),
  );
  const sizes = values.sizes ? values.sizes.split(',').map(Number) : SIZES;
  const embedders = new Map(
    retrievers
      .filter((retriever) => retriever.id !== 'bm25')
      .map((retriever) => [
        retriever.id,
        new Embedder({ model: MODELS[retriever.id], cacheDir: CACHE_DIR, batchSize: Number(values.batch) }),
      ]),
  );
  // Truncation is counted with the tokenizer of the small model; both models use the same vocabulary.
  const counter = new Embedder({ model: MODELS['bge-small'], cacheDir: CACHE_DIR, batchSize: 1 });

  const runs: Array<RunResult> = [];
  const chunkings: Array<ChunkingResult> = [];
  const datasets: Report['datasets'] = [];

  for (const datasetId of datasetIds) {
    const datasetStarted = performance.now();
    const { dataset, checksum } = await loadDataset(datasetId);
    const targets = buildTargets(dataset);
    const chars = dataset.documents.reduce((sum, document) => sum + document.text.length, 0);
    console.error(
      `${dataset.id}: ${dataset.documents.length} documents, ${chars} chars, ${dataset.questions.length} questions`,
    );
    const queryVectors = new Map<RetrieverId, Array<Float32Array>>();
    for (const [id, embedder] of embedders) {
      queryVectors.set(
        id,
        await embedder.embed(dataset.questions.map((question) => `${MODELS[id].queryPrefix}${question.question}`)),
      );
    }

    for (const size of sizes) {
      for (const config of CONFIGS) {
        const configStarted = performance.now();
        const calibration = await calibrate({ config, documents: dataset.documents, target: size });
        const chunks = await indexChunks({ dataset, split: calibration.split });
        const candidates = candidatesFor({ dataset, chunks });
        const hasNative = chunks.some((chunk) => chunk.native.length > 0);
        const nativeIsInjected = chunks.every((chunk) => chunk.native.join('\n') === chunk.injected.join('\n'));
        const textIsInjected = chunks.every((chunk) => chunk.injected.length === 0);

        let truncated = 0;
        for (const chunk of chunks) {
          const text = passage({ text: chunk.text, headings: chunk.injected });
          // A passage of fewer than 900 characters cannot have more than 512 tokens with this vocabulary in practice.
          if (text.length > 900 && (await counter.isTruncated(text))) truncated++;
        }
        const pathChars = chunks.map((chunk) => withOverhead({ chunks: [chunk], arm: 'injected' })[0].overhead);

        // The oracle only needs the chunks that overlap the evidence of a question.
        const byDocument = new Map<string, Array<number>>();
        chunks.forEach((chunk, index) =>
          byDocument.set(chunk.document, [...(byDocument.get(chunk.document) ?? []), index]),
        );
        const allowed = candidates.map((list) => new Set(list));
        const useful = targets.map((target, index) =>
          [
            ...new Set(
              target.excerpts.flatMap((excerpt) => excerpt.occurrences.map((occurrence) => occurrence.document)),
            ),
          ]
            .flatMap((document) => byDocument.get(document) ?? [])
            .filter((at) => allowed[index].has(at)),
        );
        const oracle: ChunkingResult['oracle'] = {};
        const oracleArms: Array<Arm> = config.primary
          ? hasNative
            ? ['text', 'injected', 'native']
            : ['text', 'injected']
          : ['injected'];
        for (const arm of oracleArms) {
          const armChunks = withOverhead({ chunks, arm });
          oracle[arm] = Object.fromEntries(
            BUDGETS.map((budget) => [
              budget,
              targets.reduce(
                (sum, target, index) =>
                  sum + oracleRecall({ target, candidates: useful[index].map((at) => armChunks[at]), budget }),
                0,
              ) / targets.length,
            ]),
          ) as Record<(typeof BUDGETS)[number], number>;
        }
        chunkings.push({
          dataset: dataset.id,
          size,
          config: config.id,
          parameter: calibration.parameter,
          meanChars: calibration.meanChars,
          within: calibration.within,
          chunks: chunks.length,
          unlocated: chunks.filter((chunk) => chunk.end <= chunk.start).length,
          truncated,
          meanPathChars: pathChars.reduce((sum, value) => sum + value, 0) / Math.max(1, pathChars.length),
          oracle,
        });

        for (const retriever of retrievers) {
          const arms = armsFor({ config, retriever, hasNative });
          const done = new Map<Arm, RunResult>();
          for (const arm of arms) {
            // An arm that embeds the same passages as an arm before it gets that arm's scores.
            const same: Arm | undefined =
              arm === 'injected' && textIsInjected && done.has('text')
                ? 'text'
                : arm === 'native' && nativeIsInjected && done.has('injected')
                  ? 'injected'
                  : undefined;
            if (same) {
              const result = { ...(done.get(same) as RunResult), arm, sameAs: same };
              runs.push(result);
              done.set(arm, result);
              continue;
            }
            const armChunks = withOverhead({ chunks, arm });
            const passages = chunks.map((chunk) => passage({ text: chunk.text, headings: headingsOf({ chunk, arm }) }));
            let similarity: (index: number) => ArrayLike<number>;
            if (retriever.id === 'bm25') {
              const index = new Bm25(passages);
              similarity = (at) => index.scores(dataset.questions[at].question);
            } else {
              const model = MODELS[retriever.id];
              const embedder = embedders.get(retriever.id) as Embedder;
              const vectors = await embedder.embed(passages.map((text) => `${model.passagePrefix}${text}`));
              const queries = queryVectors.get(retriever.id) as Array<Float32Array>;
              similarity = (at) => {
                const values = new Float32Array(vectors.length);
                for (const candidate of candidates[at]) values[candidate] = dot(vectors[candidate], queries[at]);
                return values;
              };
            }
            const { means, recall } = evaluate({ chunks: armChunks, targets, candidates, similarity });
            const result: RunResult = {
              dataset: dataset.id,
              size,
              config: config.id,
              retriever: retriever.id,
              arm,
              means,
              recall,
            };
            runs.push(result);
            done.set(arm, result);
          }
        }
        console.error(
          `  @${size} ${config.id}: parameter ${calibration.parameter}, mean ${Math.round(calibration.meanChars)}, ${chunks.length} chunks, ${((performance.now() - configStarted) / 1_000).toFixed(0)} s`,
        );
      }
    }
    datasets.push({
      id: dataset.id,
      label: dataset.label,
      documents: dataset.documents.length,
      chars,
      questions: dataset.questions.map((question) => question.id),
      clusters: dataset.questions.map((question) => dataset.cluster(question)),
      checksum,
      minutes: (performance.now() - datasetStarted) / 60_000,
    });
  }

  // Paired comparisons on the per-question recall at the primary budget, with a bootstrap over clusters.
  const comparisons: Array<Comparison> = [];
  const find = (args: { dataset: string; size: number; config: string; retriever: RetrieverId; arm: Arm }) =>
    runs.find(
      (run) =>
        run.dataset === args.dataset &&
        run.size === args.size &&
        run.config === args.config &&
        run.retriever === args.retriever &&
        run.arm === args.arm,
    );
  const compare = (args: {
    kind: Comparison['kind'];
    primary: boolean;
    a: RunResult;
    b: RunResult;
    clusters: Array<string>;
  }): Comparison => ({
    kind: args.kind,
    primary: args.primary,
    dataset: args.a.dataset,
    size: args.a.size,
    retriever: args.a.retriever,
    a: { config: args.a.config, arm: args.a.arm },
    b: { config: args.b.config, arm: args.b.arm },
    ...clusteredBootstrap({
      values: args.a.recall.map((value, index) => ({
        cluster: args.clusters[index],
        value: value - args.b.recall[index],
      })),
      resamples: RESAMPLES,
      seed: BOOTSTRAP_SEED,
    }),
    holm: false,
  });
  // A comparison of two arms that embed the same passages as another comparison is reported, but tested once.
  const copies: Array<{ copy: Comparison; of: Comparison }> = [];
  for (const dataset of datasets) {
    for (const size of sizes) {
      for (const retriever of retrievers) {
        for (const config of CONFIGS) {
          const key = { dataset: dataset.id, size, retriever: retriever.id };
          const injected = find({ ...key, config: config.id, arm: 'injected' });
          if (config.primary) {
            const text = find({ ...key, config: config.id, arm: 'text' });
            // Without any heading path, both arms embed the same passages and the difference is zero by construction.
            if (text && injected && !injected.sameAs) {
              comparisons.push(
                compare({ kind: 'path', primary: true, a: injected, b: text, clusters: dataset.clusters }),
              );
            }
            const native = find({ ...key, config: config.id, arm: 'native' });
            if (native && injected && !native.sameAs) {
              comparisons.push(
                compare({ kind: 'native', primary: false, a: native, b: injected, clusters: dataset.clusters }),
              );
            }
          }
          if (config.id === REFERENCE) continue;
          const referenceInjected = find({ ...key, config: REFERENCE, arm: 'injected' });
          if (!referenceInjected || !injected) continue;
          const inInjected = compare({
            kind: 'splitter',
            primary: config.primary,
            a: referenceInjected,
            b: injected,
            clusters: dataset.clusters,
          });
          comparisons.push(inInjected);
          if (!config.primary) continue;
          const referenceText = find({ ...key, config: REFERENCE, arm: 'text' });
          const text = find({ ...key, config: config.id, arm: 'text' });
          if (!referenceText || !text) continue;
          const inText = compare({
            kind: 'splitter',
            primary: true,
            a: referenceText,
            b: text,
            clusters: dataset.clusters,
          });
          comparisons.push(inText);
          if (referenceInjected.sameAs === 'text' && injected.sameAs === 'text')
            copies.push({ copy: inText, of: inInjected });
        }
      }
    }
  }
  // Holm's correction over the primary comparisons of each retriever.
  const copied = new Set(copies.map(({ copy }) => copy));
  for (const retriever of retrievers) {
    const family = comparisons.filter(
      (comparison) => comparison.primary && comparison.retriever === retriever.id && !copied.has(comparison),
    );
    holm({ pValues: family.map((comparison) => comparison.p), alpha: ALPHA }).forEach((passed, index) => {
      family[index].holm = passed;
    });
  }
  for (const { copy, of } of copies) copy.holm = of.holm;

  const minutes = (performance.now() - started) / 60_000;
  const libraries = [
    'chunkdown',
    '@langchain/textsplitters',
    '@llamaindex/core',
    '@mastra/rag',
    '@chonkiejs/core',
    '@huggingface/transformers',
  ];
  const metadata: Report['metadata'] = {
    date: new Date().toISOString(),
    minutes,
    node: process.version,
    os: `${platform()} ${release()} ${arch()}`,
    cpu: `${cpus()[0]?.model ?? 'unknown'} (${cpus().length} cores), ${Math.round(totalmem() / 1_073_741_824)} GB`,
    libraries: Object.fromEntries(libraries.map((name) => [name, libraryVersion(name)])),
    models: Object.fromEntries(
      retrievers
        .filter((retriever) => retriever.id !== 'bm25')
        .map((retriever) => [retriever.id, MODELS[retriever.id]]),
    ),
    retrievers,
    sizes,
    budgets: [...BUDGETS],
    primaryBudget: PRIMARY_BUDGET,
    topK: [...TOP_K],
    resamples: RESAMPLES,
    bootstrapSeed: BOOTSTRAP_SEED,
    alpha: ALPHA,
    sources: {
      chroma: { commit: CHROMA_SOURCE_COMMIT, maxCorpusChars: CHROMA_MAX_CORPUS_CHARS },
      conditionalqa: { commit: CONDITIONALQA_COMMIT },
      doc2dial: { url: DOC2DIAL_URL, maxChars: DOC2DIAL_MAX_CHARS, seed: DOC2DIAL_SEED },
      nq: { revision: NQ_REVISION, maxPageChars: NQ_MAX_PAGE_CHARS, maxChars: NQ_RUN_MAX_CHARS, seed: NQ_SEED },
    },
    checksums: JSON.parse(readFileSync(join(COMPARE_DIR, 'datasets', 'checksums.json'), 'utf8')),
  };
  const report: Report = {
    metadata,
    configs: CONFIGS.map(({ id, label, library, primary, overlap }) => ({ id, label, library, primary, overlap })),
    datasets,
    chunkings,
    runs,
    comparisons,
  };

  mkdirSync(RESULTS_DIR, { recursive: true });
  const slug = published ? 'results' : `dev-${datasetIds.join('-')}`;
  writeFileSync(
    join(RESULTS_DIR, `${slug}.json`),
    `${JSON.stringify(report, (_, value) => (typeof value === 'number' ? Math.round(value * 1e5) / 1e5 : value))}\n`,
  );
  writeReport({ report, published, slug });
  console.error(`run time: ${minutes.toFixed(1)} min`);
};

if (import.meta.filename === process.argv[1]) await main();
