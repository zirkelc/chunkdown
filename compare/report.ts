import type { Arm, ChunkingResult, Cutoff, Retriever, RetrieverId, RunResult } from './bench';
import type { ModelConfig } from './embed';
import type { Difference } from './stats';

export type Comparison = Difference & {
  /** `path`: injected minus text arm. `splitter`: chunkdown minus another configuration. `native`: native minus injected arm */
  kind: 'path' | 'splitter' | 'native';
  /** True when the comparison is in the declared family that Holm's correction covers */
  primary: boolean;
  dataset: string;
  size: number;
  retriever: RetrieverId;
  a: { config: string; arm: Arm };
  b: { config: string; arm: Arm };
  /** True when the comparison is significant after Holm's correction */
  holm: boolean;
};

export type Report = {
  metadata: {
    date: string;
    minutes: number;
    node: string;
    os: string;
    cpu: string;
    libraries: Record<string, string>;
    models: Record<string, ModelConfig>;
    retrievers: Array<Retriever>;
    sizes: Array<number>;
    budgets: Array<number>;
    primaryBudget: number;
    topK: Array<number>;
    resamples: number;
    bootstrapSeed: number;
    alpha: number;
    sources: Record<string, Record<string, string | number>>;
    checksums: { files: Record<string, string>; samples: Record<string, string> };
  };
  configs: Array<{ id: string; label: string; library: string; primary: boolean; overlap: number }>;
  datasets: Array<{
    id: string;
    label: string;
    documents: number;
    chars: number;
    questions: Array<string>;
    clusters: Array<string>;
    checksum: string;
    minutes: number;
  }>;
  chunkings: Array<ChunkingResult>;
  runs: Array<RunResult>;
  comparisons: Array<Comparison>;
};

const REFERENCE = 'chunkdown';

const percent = (value: number): string => (value * 100).toFixed(1);

const signedPercent = (value: number): string => `${value >= 0 ? '+' : '−'}${Math.abs(value * 100).toFixed(1)}`;

const interval = (comparison: Comparison | undefined): string => {
  if (!comparison) return '';
  const mark = comparison.primary ? (comparison.holm ? ' **✓**' : '') : '';
  return `${signedPercent(comparison.mean)} [${signedPercent(comparison.low)}, ${signedPercent(comparison.high)}]${mark}`;
};

const table = (args: { header: Array<string>; rows: Array<Array<string>> }): string => {
  const align = args.header.map((_, index) => (index === 0 ? '---' : '---:'));
  return [args.header, align, ...args.rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
};

const uniqueClusters = (dataset: Report['datasets'][number]): number => new Set(dataset.clusters).size;

/** W, T or L for one comparison of chunkdown with another configuration, after Holm's correction */
const outcome = (comparison: Comparison | undefined): string => {
  if (!comparison) return '';
  if (!comparison.holm) return 'T';
  return comparison.mean > 0 ? 'W' : 'L';
};

/** +, 0 or − for one effect of the heading path, after Holm's correction */
const effect = (comparison: Comparison | undefined): string => {
  if (!comparison) return '';
  if (!comparison.holm) return '0';
  return comparison.mean > 0 ? '+' : '−';
};

export const buildReport = (report: Report): { full: string; readme: string } => {
  const { metadata, configs, datasets, chunkings, runs, comparisons } = report;
  const primary = configs.filter((config) => config.primary);
  const others = primary.filter((config) => config.id !== REFERENCE);
  const sizes = metadata.sizes;
  const retrievers = metadata.retrievers;
  const budget = `b${metadata.primaryBudget}` as Cutoff;

  const run = (args: { dataset: string; size: number; config: string; retriever: RetrieverId; arm: Arm }) =>
    runs.find(
      (item) =>
        item.dataset === args.dataset &&
        item.size === args.size &&
        item.config === args.config &&
        item.retriever === args.retriever &&
        item.arm === args.arm,
    );
  const chunking = (args: { dataset: string; size: number; config: string }) =>
    chunkings.find((item) => item.dataset === args.dataset && item.size === args.size && item.config === args.config);
  const comparison = (args: {
    kind: Comparison['kind'];
    dataset: string;
    size: number;
    retriever: RetrieverId;
    config: string;
    arm: Arm;
  }) =>
    comparisons.find(
      (item) =>
        item.kind === args.kind &&
        item.dataset === args.dataset &&
        item.size === args.size &&
        item.retriever === args.retriever &&
        (args.kind === 'splitter'
          ? item.b.config === args.config && item.a.arm === args.arm
          : item.a.config === args.config),
    );

  const recallOf = (args: Parameters<typeof run>[0]) => {
    const result = run(args);
    return result ? percent(result.means[budget].recall) : '';
  };

  // Run facts
  const facts = table({
    header: ['item', 'value'],
    rows: [
      ['date', metadata.date],
      [
        'run time',
        `${metadata.minutes.toFixed(1)} min (${datasets.map((dataset) => `${dataset.id} ${dataset.minutes.toFixed(1)}`).join(', ')})`,
      ],
      ['machine', `${metadata.cpu}, ${metadata.os}, Node ${metadata.node}`],
      [
        'libraries',
        Object.entries(metadata.libraries)
          .map(([name, version]) => `${name} ${version}`)
          .join(', '),
      ],
      [
        'models',
        Object.values(metadata.models)
          .map((model) => `${model.id}@${model.revision.slice(0, 8)} (${model.dtype}, ${model.pooling} pooling)`)
          .join(', '),
      ],
      [
        'statistics',
        `cluster bootstrap, ${metadata.resamples.toLocaleString('en-US')} resamples, seed ${metadata.bootstrapSeed}, Holm at α = ${metadata.alpha} per retriever`,
      ],
    ],
  });
  const datasetTable = table({
    header: ['dataset', 'documents', 'characters', 'questions', 'clusters', 'sample checksum'],
    rows: datasets.map((dataset) => [
      dataset.id,
      String(dataset.documents),
      dataset.chars.toLocaleString('en-US'),
      String(dataset.questions.length),
      String(uniqueClusters(dataset)),
      `\`${dataset.checksum.slice(0, 12)}\``,
    ]),
  });

  // Summary
  const summaryFor = (retriever: Retriever, level: string): string => {
    const splitterTable = (arm: Arm) =>
      table({
        header: [`chunkdown vs (${arm} arm)`, ...datasets.map((dataset) => dataset.id), 'total W / T / L'],
        rows: others.map((config) => {
          const cells = datasets.map((dataset) =>
            sizes
              .map((size) =>
                outcome(
                  comparison({
                    kind: 'splitter',
                    dataset: dataset.id,
                    size,
                    retriever: retriever.id,
                    config: config.id,
                    arm,
                  }),
                ),
              )
              .join(' '),
          );
          const all = cells.join(' ').split(' ').filter(Boolean);
          const count = (letter: string) => all.filter((item) => item === letter).length;
          return [config.id, ...cells, `${count('W')} / ${count('T')} / ${count('L')}`];
        }),
      });
    const pathTable = table({
      header: ['heading path effect (injected − text)', ...datasets.map((dataset) => dataset.id), 'total + / 0 / −'],
      rows: primary.map((config) => {
        const cells = datasets.map((dataset) =>
          sizes
            .map((size) =>
              run({ dataset: dataset.id, size, config: config.id, retriever: retriever.id, arm: 'injected' })
                ?.sameAs === 'text'
                ? 'n'
                : effect(
                    comparison({
                      kind: 'path',
                      dataset: dataset.id,
                      size,
                      retriever: retriever.id,
                      config: config.id,
                      arm: 'injected',
                    }),
                  ),
            )
            .join(' '),
        );
        const all = cells.join(' ').split(' ').filter(Boolean);
        const count = (letter: string) => all.filter((item) => item === letter).length;
        return [config.id, ...cells, `${count('+')} / ${count('0')} / ${count('−')}`];
      }),
    });
    return `${level} ${retriever.label}\n\n${splitterTable('injected')}\n\n${splitterTable('text')}\n\n${pathTable}`;
  };
  const summary = (level: string) =>
    `Each cell has one letter for each size (${sizes.join(', ')}). W: chunkdown has a higher recall at the ${metadata.primaryBudget.toLocaleString('en-US')} character budget, significant after Holm's correction. L: chunkdown has a lower recall, significant. T: no significant difference. For the heading path, +, − and 0 have the same meaning for the injected arm compared with the text arm, and n means that the documents have no headings, so both arms embed the same text. On such a dataset, the text arm comparison is the injected arm comparison and is tested once.\n\n${retrievers.map((retriever) => summaryFor(retriever, level)).join('\n\n')}`;

  // Primary tables per dataset and retriever
  const primaryTable = (args: { dataset: Report['datasets'][number]; size: number; retriever: Retriever }) => {
    const { dataset, size, retriever } = args;
    const key = { dataset: dataset.id, size, retriever: retriever.id };
    return table({
      header: [
        'config',
        'mean chars',
        'chunks',
        'R@2k text',
        'R@2k injected',
        'Δ path (injected − text)',
        'Δ chunkdown − config, injected',
        'Δ chunkdown − config, text',
        'oracle R@2k injected',
      ],
      rows: primary.map((config) => {
        const info = chunking({ dataset: dataset.id, size, config: config.id });
        return [
          config.id,
          info ? `${Math.round(info.meanChars)}${info.within ? '' : ' ⚠'}` : '',
          info ? String(info.chunks) : '',
          recallOf({ ...key, config: config.id, arm: 'text' }),
          recallOf({ ...key, config: config.id, arm: 'injected' }),
          run({ ...key, config: config.id, arm: 'injected' })?.sameAs === 'text'
            ? 'no heading path'
            : interval(comparison({ kind: 'path', ...key, config: config.id, arm: 'injected' })),
          config.id === REFERENCE
            ? ''
            : interval(comparison({ kind: 'splitter', ...key, config: config.id, arm: 'injected' })),
          config.id === REFERENCE
            ? ''
            : interval(comparison({ kind: 'splitter', ...key, config: config.id, arm: 'text' })),
          info?.oracle.injected ? percent(info.oracle.injected[metadata.primaryBudget as 2_000]) : '',
        ];
      }),
    });
  };
  const datasetSection = (args: { dataset: Report['datasets'][number]; retriever: Retriever }) =>
    `### ${args.dataset.label}: ${args.dataset.questions.length} questions, ${uniqueClusters(args.dataset)} clusters\n\n${sizes
      .map((size) => `#### Size ${size}\n\n${primaryTable({ ...args, size })}`)
      .join('\n\n')}`;

  // Secondary configurations
  const secondary = (retriever: Retriever) =>
    datasets
      .map(
        (dataset) =>
          `#### ${dataset.id}\n\n${table({
            header: [
              'config',
              ...sizes.flatMap((size) => [`mean chars @${size}`, `R@2k @${size}`, `Δ chunkdown − config @${size}`]),
            ],
            rows: configs.map((config) => [
              config.id,
              ...sizes.flatMap((size) => {
                const info = chunking({ dataset: dataset.id, size, config: config.id });
                return [
                  info ? `${Math.round(info.meanChars)}${info.within ? '' : ' ⚠'}` : '',
                  recallOf({ dataset: dataset.id, size, config: config.id, retriever: retriever.id, arm: 'injected' }),
                  config.id === REFERENCE
                    ? ''
                    : interval(
                        comparison({
                          kind: 'splitter',
                          dataset: dataset.id,
                          size,
                          retriever: retriever.id,
                          config: config.id,
                          arm: 'injected',
                        }),
                      ),
                ];
              }),
            ]),
          })}`,
      )
      .join('\n\n');

  // Native heading paths
  const nativeRows = datasets.flatMap((dataset) =>
    primary.flatMap((config) =>
      sizes.flatMap((size) => {
        const native = run({ dataset: dataset.id, size, config: config.id, retriever: 'bge-small', arm: 'native' });
        if (!native) return [];
        const injected = run({ dataset: dataset.id, size, config: config.id, retriever: 'bge-small', arm: 'injected' });
        return [
          [
            `${dataset.id} ${config.id} @${size}`,
            injected ? percent(injected.means[budget].recall) : '',
            percent(native.means[budget].recall),
            native.sameAs
              ? `same passages as ${native.sameAs}`
              : interval(
                  comparison({
                    kind: 'native',
                    dataset: dataset.id,
                    size,
                    retriever: 'bge-small',
                    config: config.id,
                    arm: 'native',
                  }),
                ),
          ],
        ];
      }),
    ),
  );
  const nativeSection =
    nativeRows.length > 0
      ? table({
          header: ['dataset, config, size', 'R@2k injected', 'R@2k native', 'Δ native − injected'],
          rows: nativeRows,
        })
      : 'No configuration reports its own heading path.';

  // Chroma's metrics
  const chromaMetrics = (retriever: Retriever) =>
    datasets
      .map(
        (dataset) =>
          `#### ${dataset.id}\n\n${table({
            header: ['config', ...sizes.flatMap((size) => [`R@5 @${size}`, `IoU@5 @${size}`, `R@4k @${size}`])],
            rows: primary.map((config) => [
              config.id,
              ...sizes.flatMap((size) => {
                const result = run({
                  dataset: dataset.id,
                  size,
                  config: config.id,
                  retriever: retriever.id,
                  arm: 'injected',
                });
                return result
                  ? [percent(result.means.k5.recall), percent(result.means.k5.iou), percent(result.means.b4000.recall)]
                  : ['', '', ''];
              }),
            ]),
          })}`,
      )
      .join('\n\n');

  // Chunk sizes
  const sizeTable = (dataset: Report['datasets'][number]) =>
    table({
      header: [
        'config',
        ...sizes.map((size) => `@${size}: parameter → mean chars`),
        'path chars @500',
        'not located',
        'truncated',
      ],
      rows: configs.map((config) => {
        const infos = sizes.map((size) => chunking({ dataset: dataset.id, size, config: config.id }));
        return [
          config.id,
          ...infos.map((info) =>
            info ? `${info.parameter} → ${Math.round(info.meanChars)}${info.within ? '' : ' ⚠'}` : '',
          ),
          (() => {
            const info = chunking({ dataset: dataset.id, size: 500, config: config.id });
            return info ? String(Math.round(info.meanPathChars)) : '';
          })(),
          String(infos.reduce((sum, info) => sum + (info?.unlocated ?? 0), 0)),
          String(infos.reduce((sum, info) => sum + (info?.truncated ?? 0), 0)),
        ];
      }),
    });
  const sizes2 = datasets.map((dataset) => `#### ${dataset.id}\n\n${sizeTable(dataset)}`).join('\n\n');

  const legend = `Recall (R) is the share of evidence characters that the retrieved text covers, in percent. R@2k fills a budget of 2,000 characters, counting the heading path of each chunk; R@5 takes the top 5 chunks. Δ is a difference in percentage points, with the 95% interval of a bootstrap over clusters (documents). **✓** marks a difference that is significant after Holm's correction over the primary comparisons of the retriever. ⚠ marks a mean chunk length that is more than 10% from the target size. The oracle is the recall that a greedy selection with knowledge of the evidence reaches with the same chunks.`;

  const small = retrievers.find((retriever) => retriever.id === 'bge-small') ?? retrievers[0];
  const full = [
    '# Benchmark results',
    '## Run',
    facts,
    datasetTable,
    '## Summary',
    summary('###'),
    '## Primary tables',
    legend,
    ...retrievers.flatMap((retriever) => [
      `## ${retriever.label}`,
      ...datasets.map((dataset) => datasetSection({ dataset, retriever })),
    ]),
    `## Secondary configurations (${small.label}, injected arm)`,
    'These comparisons are exploratory: they are not in the Holm family, so their intervals are not corrected for multiple comparisons.',
    secondary(small),
    `## Heading paths that the libraries report (${small.label})`,
    nativeSection,
    `## Chroma's metrics (${small.label}, injected arm)`,
    chromaMetrics(small),
    '## Chunk sizes',
    'The parameter is the size setting that the calibration chose for the configuration. "path chars" is the mean length of the injected heading path and its separator at size 500. "truncated" counts injected passages that are longer than the 512 tokens that the models read, over all sizes.',
    sizes2,
  ].join('\n\n');

  const readme = [
    '### Run',
    facts,
    datasetTable,
    '### Summary',
    summary('####'),
    `### Primary tables (${small.label})`,
    legend,
    ...datasets.map((dataset) =>
      datasetSection({ dataset, retriever: small })
        .replace(/^### /, '#### ')
        .replace(/\n#### Size/g, '\n##### Size'),
    ),
    '### Chunk sizes',
    sizes2.replace(/^#### /gm, '#### Sizes: '),
    "The tables for the other retrievers, the secondary configurations, the heading paths that the libraries report and Chroma's metrics are in [results/results.md](results/results.md).",
  ].join('\n\n');

  return { full: `${full}\n`, readme };
};
