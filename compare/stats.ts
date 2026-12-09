import { random } from './datasets/build';

export type Difference = {
  /** Mean of the per-question differences */
  mean: number;
  /** 95% percentile interval of the cluster bootstrap */
  low: number;
  high: number;
  /** Standard deviation of the bootstrap means */
  se: number;
  /** Two-sided p-value of a normal test with the bootstrap standard error */
  p: number;
};

/** Standard normal distribution function (Abramowitz and Stegun 7.1.26, error below 1.5e-7) */
export const normalCdf = (z: number): number => {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.327_591_1 * x);
  const poly =
    t * (0.254_829_592 + t * (-0.284_496_736 + t * (1.421_413_741 + t * (-1.453_152_027 + t * 1.061_405_429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
};

/**
 * Paired difference with a bootstrap that resamples clusters, not questions:
 * questions about the same document are drawn together, so that their
 * correlation widens the interval as it should. Each resample draws as many
 * clusters as there are, with replacement, and takes the mean over all
 * questions of the drawn clusters.
 */
export const clusteredBootstrap = (args: {
  values: Array<{ cluster: string; value: number }>;
  resamples: number;
  seed: number;
}): Difference => {
  const clusters = new Map<string, { sum: number; count: number }>();
  for (const { cluster, value } of args.values) {
    const entry = clusters.get(cluster) ?? { sum: 0, count: 0 };
    entry.sum += value;
    entry.count += 1;
    clusters.set(cluster, entry);
  }
  const entries = [...clusters.keys()].sort().map((key) => clusters.get(key) as { sum: number; count: number });
  const total = entries.reduce((sum, entry) => sum + entry.sum, 0);
  const count = entries.reduce((sum, entry) => sum + entry.count, 0);
  const mean = total / count;

  const next = random(args.seed);
  const means = new Float64Array(args.resamples);
  for (let resample = 0; resample < args.resamples; resample++) {
    let sum = 0;
    let n = 0;
    for (let draw = 0; draw < entries.length; draw++) {
      const entry = entries[Math.floor(next() * entries.length)];
      sum += entry.sum;
      n += entry.count;
    }
    means[resample] = sum / n;
  }
  means.sort();
  const at = (quantile: number) =>
    means[Math.min(means.length - 1, Math.max(0, Math.round(quantile * (means.length - 1))))];
  const average = means.reduce((sum, value) => sum + value, 0) / means.length;
  const se = Math.sqrt(means.reduce((sum, value) => sum + (value - average) ** 2, 0) / (means.length - 1));
  const p = se === 0 ? (mean === 0 ? 1 : 0) : 2 * (1 - normalCdf(Math.abs(mean) / se));
  return { mean, low: at(0.025), high: at(0.975), se, p };
};

/**
 * Holm's step-down correction. Returns, for each p-value in input order,
 * whether it is significant at `alpha` with the family-wise error rate
 * controlled over all given p-values.
 */
export const holm = (args: { pValues: Array<number>; alpha: number }): Array<boolean> => {
  const order = args.pValues.map((p, index) => ({ p, index })).sort((a, b) => a.p - b.p);
  const passed = Array.from({ length: args.pValues.length }, () => false);
  for (const [rank, { p, index }] of order.entries()) {
    if (p > args.alpha / (order.length - rank)) break;
    passed[index] = true;
  }
  return passed;
};
