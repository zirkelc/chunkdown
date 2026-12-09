import { describe, expect, test } from 'vitest';
import { Bm25, tokenize } from './bm25';
import { headingPaths } from './headings';
import { oracleRecall, type ScoredChunk, score, type Target, takeBudget, toSpan } from './metrics';
import { fixedWindows, paragraphChunks } from './splitters';
import { clusteredBootstrap, holm, normalCdf } from './stats';

const chunk = (args: { start: number; end: number; overhead?: number; document?: string }): ScoredChunk => ({
  document: args.document ?? 'doc',
  start: args.start,
  end: args.end,
  length: args.end - args.start,
  overhead: args.overhead ?? 0,
});

/** One excerpt of `length` characters at `start` in `doc` */
const target = (args: { start: number; length: number }): Target => ({
  excerpts: [{ length: args.length, occurrences: [{ document: 'doc', start: args.start }] }],
  totalLength: args.length,
});

describe('takeBudget', () => {
  test('counts the heading path of each chunk in the budget', () => {
    // Arrange
    const ranked = [chunk({ start: 0, end: 100, overhead: 50 }), chunk({ start: 100, end: 200, overhead: 50 })];

    // Act
    const spans = takeBudget({ ranked, budget: 250 });

    // Assert
    expect(spans).toEqual([
      { document: 'doc', start: 0, end: 100, size: 150 },
      { document: 'doc', start: 100, end: 150, size: 100 },
    ]);
  });

  test('gives a chunk whose path fills the rest of the budget no source text', () => {
    // Arrange
    const ranked = [chunk({ start: 0, end: 100 }), chunk({ start: 100, end: 200, overhead: 80 })];

    // Act
    const spans = takeBudget({ ranked, budget: 150 });

    // Assert
    expect(spans[1]).toEqual({ document: 'doc', start: 100, end: 100, size: 50 });
  });
});

describe('score', () => {
  test('counts the heading path in the precision and IoU denominators', () => {
    // Arrange
    const retrieved = [toSpan(chunk({ start: 0, end: 100, overhead: 100 }))];

    // Act
    const scores = score({ target: target({ start: 0, length: 50 }), retrieved });

    // Assert
    expect(scores).toEqual({ recall: 1, precision: 0.25, iou: 0.25 });
  });

  test('counts an evidence character once when two chunks cover it', () => {
    // Arrange
    const retrieved = [toSpan(chunk({ start: 0, end: 60 })), toSpan(chunk({ start: 40, end: 100 }))];

    // Act
    const scores = score({ target: target({ start: 20, length: 60 }), retrieved });

    // Assert
    expect(scores.recall).toBe(1);
    expect(scores.precision).toBe(0.5);
  });
});

describe('oracleRecall', () => {
  test('prefers the chunk with more evidence per embedded character', () => {
    // Arrange
    const candidates = [
      chunk({ start: 0, end: 100, overhead: 300 }),
      chunk({ start: 100, end: 200 }),
      chunk({ start: 200, end: 300 }),
    ];

    // Act
    const recall = oracleRecall({ target: target({ start: 50, length: 200 }), candidates, budget: 200 });

    // Assert
    expect(recall).toBe(0.75);
  });

  test('ignores chunks without evidence', () => {
    // Arrange
    const candidates = [chunk({ start: 0, end: 100 }), chunk({ start: 0, end: 100, document: 'other' })];

    // Act
    const recall = oracleRecall({ target: target({ start: 0, length: 100 }), candidates, budget: 1_000 });

    // Assert
    expect(recall).toBe(1);
  });
});

describe('Bm25', () => {
  test('tokenizes letters and digits in lower case', () => {
    // Arrange
    const text = 'Hello, World! 2024-Report';

    // Act
    const tokens = tokenize(text);

    // Assert
    expect(tokens).toEqual(['hello', 'world', '2024', 'report']);
  });

  test('scores a passage with the rare query term above passages without it', () => {
    // Arrange
    const index = new Bm25(['the cat sat', 'the dog sat', 'the cat and the dog']);

    // Act
    const scores = index.scores('dog');

    // Assert
    expect(scores[0]).toBe(0);
    expect(scores[1] > scores[2]).toBe(true);
  });

  test('computes the BM25 score with k1 1.2 and b 0.75', () => {
    // Arrange
    const index = new Bm25(['a b', 'c d']);

    // Act
    const scores = index.scores('a');

    // Assert
    // idf = ln(1 + (2 - 1 + 0.5) / (1 + 0.5)) = ln 2; length equals the mean, so tf part = 1 * 2.2 / (1 + 1.2)
    expect(scores[0]).toBeCloseTo(Math.log(2), 10);
  });
});

describe('clusteredBootstrap', () => {
  test('gives the mean of all values and an interval around it', () => {
    // Arrange
    const values = [
      { cluster: 'a', value: 0.1 },
      { cluster: 'a', value: 0.3 },
      { cluster: 'b', value: 0.2 },
      { cluster: 'c', value: 0.4 },
    ];

    // Act
    const result = clusteredBootstrap({ values, resamples: 2_000, seed: 1 });

    // Assert
    expect(result.mean).toBeCloseTo(0.25, 10);
    expect(result.low <= result.mean && result.mean <= result.high).toBe(true);
  });

  test('gives a wider interval when equal values share one cluster', () => {
    // Arrange
    const spread = Array.from({ length: 40 }, (_, index) => ({ cluster: String(index), value: index % 2 }));
    const grouped = Array.from({ length: 40 }, (_, index) => ({ cluster: String(index % 2), value: index % 2 }));

    // Act
    const independent = clusteredBootstrap({ values: spread, resamples: 2_000, seed: 1 });
    const clustered = clusteredBootstrap({ values: grouped, resamples: 2_000, seed: 1 });

    // Assert
    expect(clustered.se > independent.se * 2).toBe(true);
  });

  test('gives the same result with the same seed', () => {
    // Arrange
    const values = Array.from({ length: 30 }, (_, index) => ({ cluster: String(index % 7), value: Math.sin(index) }));

    // Act
    const first = clusteredBootstrap({ values, resamples: 500, seed: 42 });
    const second = clusteredBootstrap({ values, resamples: 500, seed: 42 });

    // Assert
    expect(second).toEqual(first);
  });
});

describe('holm', () => {
  test('compares the smallest p-value with alpha divided by the family size', () => {
    // Arrange
    const pValues = [0.04, 0.01, 0.03];

    // Act
    const passed = holm({ pValues, alpha: 0.05 });

    // Assert
    expect(passed).toEqual([false, true, false]);
  });

  test('stops at the first p-value that fails', () => {
    // Arrange
    const pValues = [0.001, 0.02, 0.012];

    // Act
    const passed = holm({ pValues, alpha: 0.05 });

    // Assert
    expect(passed).toEqual([true, true, true]);
  });
});

describe('normalCdf', () => {
  test('gives the known value at 1.96', () => {
    // Arrange
    const z = 1.96;

    // Act
    const value = normalCdf(z);

    // Assert
    expect(value).toBeCloseTo(0.975, 4);
  });
});

describe('headingPaths', () => {
  test('gives the headings before the offset, without the heading at the offset', () => {
    // Arrange
    const text = '# A\n\nintro\n\n## B\n\nbody\n\n## C\n\nmore';
    const pathAt = headingPaths(text);

    // Act
    const inB = pathAt(text.indexOf('body'));
    const atC = pathAt(text.indexOf('## C'));

    // Assert
    expect(inB).toEqual(['A', 'B']);
    expect(atC).toEqual(['A', 'B']);
  });
});

describe('baselines', () => {
  test('fixed windows overlap by the given share', () => {
    // Arrange
    const text = 'a'.repeat(250);

    // Act
    const chunks = fixedWindows({ text, size: 100, overlap: 0.2 });

    // Assert
    expect(chunks.map((item) => item.range)).toEqual([
      [0, 100],
      [80, 180],
      [160, 250],
    ]);
  });

  test('paragraph chunks merge paragraphs up to the size', () => {
    // Arrange
    const text = 'aaaa\n\nbbbb\n\ncccccccccc';

    // Act
    const chunks = paragraphChunks({ text, size: 10 });

    // Assert
    expect(chunks.map((item) => item.text)).toEqual(['aaaa\n\nbbbb', 'cccccccccc']);
  });
});
