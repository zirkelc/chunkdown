import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AutoTokenizer, type PreTrainedTokenizer, pipeline } from '@huggingface/transformers';

export type ModelConfig = {
  id: string;
  /** Hugging Face commit of the model repository */
  revision: string;
  dtype: 'fp32';
  pooling: 'cls' | 'mean';
  /** Text put in front of each question before it is embedded */
  queryPrefix: string;
  /** Text put in front of each passage before it is embedded */
  passagePrefix: string;
  /** Tokens that the model reads; longer passages are cut */
  maxTokens: number;
};

const HASH_BYTES = 16;

/**
 * Embeds texts with a local model and caches each vector on disk, keyed by a
 * hash of the model settings and the exact input text. The cache file is a
 * sequence of records: hash, then the vector as float32.
 */
export class Embedder {
  private readonly vectors = new Map<string, Float32Array>();
  private readonly file: string;
  private dimension = 0;
  private extractor: Awaited<ReturnType<typeof pipeline>> | undefined;
  private tokenizer: PreTrainedTokenizer | undefined;

  constructor(private readonly args: { model: ModelConfig; cacheDir: string; batchSize: number }) {
    const { id, revision, dtype, pooling } = args.model;
    const slug = `${id}-${revision.slice(0, 8)}-${dtype}-${pooling}`.replace(/[^a-zA-Z0-9.-]+/g, '_');
    mkdirSync(args.cacheDir, { recursive: true });
    this.file = join(args.cacheDir, `embeddings-${slug}.bin`);
    this.load();
  }

  private key(text: string): string {
    const { id, revision, dtype, pooling } = this.args.model;
    return createHash('sha256')
      .update(`${id}\0${revision}\0${dtype}\0${pooling}\0${text}`)
      .digest('hex')
      .slice(0, HASH_BYTES * 2);
  }

  private load(): void {
    if (!existsSync(this.file)) return;
    const buffer = readFileSync(this.file);
    if (buffer.length < 4) return;
    this.dimension = buffer.readUInt32LE(0);
    const record = HASH_BYTES + this.dimension * 4;
    // An interrupted run can leave a partial record at the end; drop it so new records stay aligned.
    const complete = 4 + Math.floor((buffer.length - 4) / record) * record;
    if (complete < buffer.length) truncateSync(this.file, complete);
    for (let offset = 4; offset + record <= complete; offset += record) {
      const hash = buffer.subarray(offset, offset + HASH_BYTES).toString('hex');
      const bytes = buffer.subarray(offset + HASH_BYTES, offset + record);
      this.vectors.set(hash, new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));
    }
  }

  private append(entries: Array<[string, Float32Array]>): void {
    if (!existsSync(this.file)) {
      const header = Buffer.alloc(4);
      header.writeUInt32LE(this.dimension, 0);
      writeFileSync(this.file, header);
    }
    const parts = entries.flatMap(([hash, vector]) => [
      Buffer.from(hash, 'hex'),
      Buffer.from(vector.buffer, vector.byteOffset, vector.byteLength),
    ]);
    appendFileSync(this.file, Buffer.concat(parts));
  }

  /** True when the text has more tokens than the model reads, so the model cuts it */
  async isTruncated(text: string): Promise<boolean> {
    this.tokenizer ??= await AutoTokenizer.from_pretrained(this.args.model.id, { revision: this.args.model.revision });
    return this.tokenizer.encode(text).length > this.args.model.maxTokens;
  }

  async embed(texts: Array<string>): Promise<Array<Float32Array>> {
    const keys = texts.map((text) => this.key(text));
    const missing = new Map<string, string>();
    keys.forEach((key, index) => {
      if (!this.vectors.has(key)) missing.set(key, texts[index]);
    });

    if (missing.size > 0) {
      this.extractor ??= await pipeline('feature-extraction', this.args.model.id, {
        dtype: this.args.model.dtype,
        revision: this.args.model.revision,
      });
      // Batches of similar length need less padding.
      const queue = [...missing].sort((a, b) => a[1].length - b[1].length);
      for (let at = 0; at < queue.length; at += this.args.batchSize) {
        const batch = queue.slice(at, at + this.args.batchSize);
        const output = await (
          this.extractor as (
            texts: Array<string>,
            options: { pooling: 'cls' | 'mean'; normalize: boolean },
          ) => Promise<{ data: Float32Array; dims: Array<number> }>
        )(
          batch.map(([, text]) => text),
          { pooling: this.args.model.pooling, normalize: true },
        );
        const dimension = output.dims[1];
        if (this.dimension === 0) this.dimension = dimension;
        if (dimension !== this.dimension) {
          throw new Error(`Embedding size ${dimension} does not match cache ${this.dimension}`);
        }
        const entries: Array<[string, Float32Array]> = batch.map(([key], index) => {
          const vector = output.data.slice(index * dimension, (index + 1) * dimension);
          this.vectors.set(key, vector);
          return [key, vector];
        });
        this.append(entries);
      }
    }

    return keys.map((key) => this.vectors.get(key) as Float32Array);
  }
}
