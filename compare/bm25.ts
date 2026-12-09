/**
 * Okapi BM25 with k1 = 1.2 and b = 0.75. Text is lower-cased and split into
 * runs of letters and digits; there is no stemming and no stop word list.
 * The inverse document frequency is `ln(1 + (N - df + 0.5) / (df + 0.5))`,
 * which is never negative.
 */
const K1 = 1.2;
const B = 0.75;

export const tokenize = (text: string): Array<string> => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

export class Bm25 {
  private readonly postings = new Map<string, Array<[number, number]>>();
  private readonly lengths: Array<number>;
  private readonly averageLength: number;

  constructor(passages: Array<string>) {
    this.lengths = passages.map((passage, index) => {
      const counts = new Map<string, number>();
      const tokens = tokenize(passage);
      for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
      for (const [token, count] of counts) {
        const list = this.postings.get(token);
        if (list) list.push([index, count]);
        else this.postings.set(token, [[index, count]]);
      }
      return tokens.length;
    });
    this.averageLength = this.lengths.reduce((sum, length) => sum + length, 0) / Math.max(1, this.lengths.length);
  }

  /** The score of every passage for the query, by passage index */
  scores(query: string): Float64Array {
    const total = this.lengths.length;
    const result = new Float64Array(total);
    for (const token of new Set(tokenize(query))) {
      const list = this.postings.get(token);
      if (!list) continue;
      const idf = Math.log(1 + (total - list.length + 0.5) / (list.length + 0.5));
      for (const [index, count] of list) {
        const norm = K1 * (1 - B + (B * this.lengths[index]) / this.averageLength);
        result[index] += (idf * (count * (K1 + 1))) / (count + norm);
      }
    }
    return result;
  }
}
