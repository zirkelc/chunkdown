import { RecursiveChunker } from '@chonkiejs/core';
import { MarkdownTextSplitter, RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { MarkdownNodeParser, SentenceSplitter } from '@llamaindex/core/node-parser';
import { Document } from '@llamaindex/core/schema';
import { MDocument } from '@mastra/rag';
import { chunkdown } from 'chunkdown';

/**
 * A chunk in the shape that every comparison uses: the text to embed and the
 * heading path that the library gives for it (empty when the library has none).
 */
export type ComparedChunk = {
  text: string;
  headings: Array<string>;
  /** Source offsets `[start, end)` when the library reports them */
  range?: [number, number];
};

export type SplitterConfig = {
  /** Stable identifier for result files */
  id: string;
  /** Library and splitter name for reports */
  label: string;
  library: string;
  /** True for the one configuration of each library that the primary comparisons use */
  primary: boolean;
  /** Overlap as a share of the size parameter; 0 when the configuration has no overlap */
  overlap: number;
  /**
   * Splits a document. `parameter` is the size setting of the library. The
   * benchmark searches the parameter so that the mean chunk length is close
   * to the target size.
   */
  split: (args: { text: string; parameter: number }) => Promise<Array<ComparedChunk>>;
};

const OVERLAP = 0.15;

/**
 * A tokenizer for LlamaIndex that counts characters, so that its size
 * parameter has the same unit as the other libraries.
 */
const characterTokenizer = {
  encode: (text: string) => Uint32Array.from(text, (char) => char.codePointAt(0) as number),
  decode: (tokens: Uint32Array) => String.fromCodePoint(...tokens),
};

const plain = (texts: Array<string>): Array<ComparedChunk> => texts.map((text) => ({ text, headings: [] }));

const chunkdownConfig = (args: {
  id: string;
  label: string;
  primary: boolean;
  maxOverflowRatio?: number;
}): SplitterConfig => ({
  id: args.id,
  label: args.label,
  library: 'chunkdown',
  primary: args.primary,
  overlap: 0,
  split: async ({ text, parameter }) => {
    // All other options keep their defaults.
    const splitter = chunkdown({
      chunkSize: parameter,
      ...(args.maxOverflowRatio === undefined ? {} : { maxOverflowRatio: args.maxOverflowRatio }),
    });
    return splitter.split(text).chunks.map((chunk) => ({
      text: chunk.text,
      headings: chunk.breadcrumbs.map((crumb) => crumb.text),
      range: chunk.source ? [chunk.source.position.start.offset, chunk.source.position.end.offset] : undefined,
    }));
  },
});

const langchainConfig = (args: { markdown: boolean; overlap: number; primary: boolean }): SplitterConfig => {
  const name = args.markdown ? 'MarkdownTextSplitter' : 'RecursiveCharacterTextSplitter';
  return {
    id: `langchain-${args.markdown ? 'markdown' : 'recursive'}${args.overlap > 0 ? '-overlap' : ''}`,
    label: `LangChain ${name}${args.overlap > 0 ? ', 15% overlap' : ''}`,
    library: 'LangChain',
    primary: args.primary,
    overlap: args.overlap,
    split: async ({ text, parameter }) => {
      const options = { chunkSize: parameter, chunkOverlap: Math.round(parameter * args.overlap) };
      const splitter = args.markdown ? new MarkdownTextSplitter(options) : new RecursiveCharacterTextSplitter(options);
      return plain(await splitter.splitText(text));
    },
  };
};

const llamaindexConfig = (args: { markdown: boolean; overlap: number; primary: boolean }): SplitterConfig => ({
  id: `llamaindex-${args.markdown ? 'markdown' : 'sentence'}${args.overlap > 0 ? '-overlap' : ''}`,
  label: `LlamaIndex ${args.markdown ? 'MarkdownNodeParser + SentenceSplitter' : 'SentenceSplitter'}${args.overlap > 0 ? ', 15% overlap' : ''}`,
  library: 'LlamaIndex',
  primary: args.primary,
  overlap: args.overlap,
  split: async ({ text, parameter }) => {
    const sentence = new SentenceSplitter({
      chunkSize: parameter,
      chunkOverlap: Math.round(parameter * args.overlap),
      tokenizer: characterTokenizer,
    });
    if (!args.markdown) return plain(sentence.splitText(text));
    const sections = new MarkdownNodeParser().getNodesFromDocuments([new Document({ text })]);
    const chunks: Array<ComparedChunk> = [];
    for (const section of sections) {
      // The TypeScript port stores `Header_1` to `Header_6`, including the section's own heading, which is also the first line of the section text.
      const path = [1, 2, 3, 4, 5, 6]
        .map((level) => section.metadata[`Header_${level}`])
        .filter((heading): heading is string => typeof heading === 'string');
      sentence.splitText(section.getText()).forEach((part, index) => {
        // Only the first part contains the section's own heading; the later parts get it as their nearest ancestor.
        chunks.push({ text: part, headings: index === 0 ? path.slice(0, -1) : path });
      });
    }
    return chunks;
  },
});

const mastraConfig = (args: { overlap: number; primary: boolean }): SplitterConfig => ({
  id: `mastra-markdown${args.overlap > 0 ? '-overlap' : ''}`,
  label: `Mastra MDocument markdown${args.overlap > 0 ? ', 15% overlap' : ''}`,
  library: 'Mastra',
  primary: args.primary,
  overlap: args.overlap,
  split: async ({ text, parameter }) => {
    const doc = MDocument.fromMarkdown(text);
    // With `headers`, Mastra returns heading metadata but does not apply `maxSize`, so the heading path is not requested.
    const chunks = await doc.chunk({
      strategy: 'markdown',
      maxSize: parameter,
      overlap: Math.round(parameter * args.overlap),
    });
    return plain(chunks.map((chunk) => chunk.text));
  },
});

/** Windows of `size` characters, each starting `size * (1 - overlap)` characters after the one before */
export const fixedWindows = (args: { text: string; size: number; overlap: number }): Array<ComparedChunk> => {
  const step = Math.max(1, Math.round(args.size * (1 - args.overlap)));
  const chunks: Array<ComparedChunk> = [];
  for (let start = 0; start < args.text.length; start += step) {
    const end = Math.min(args.text.length, start + args.size);
    chunks.push({ text: args.text.slice(start, end), headings: [], range: [start, end] });
    if (end === args.text.length) break;
  }
  return chunks;
};

/**
 * Paragraphs (text between blank lines), merged in order while the merged
 * text stays within `size` characters. A paragraph that is longer than
 * `size` is one chunk.
 */
export const paragraphChunks = (args: { text: string; size: number }): Array<ComparedChunk> => {
  const paragraphs: Array<[number, number]> = [];
  const pattern = /\S[\s\S]*?(?=\n[ \t]*\n|$)/g;
  for (let match = pattern.exec(args.text); match; match = pattern.exec(args.text)) {
    paragraphs.push([match.index, match.index + match[0].trimEnd().length]);
  }
  const chunks: Array<ComparedChunk> = [];
  let current: [number, number] | undefined;
  for (const paragraph of paragraphs) {
    if (current && paragraph[1] - current[0] <= args.size) {
      current = [current[0], paragraph[1]];
      continue;
    }
    if (current) chunks.push({ text: args.text.slice(...current), headings: [], range: current });
    current = paragraph;
  }
  if (current) chunks.push({ text: args.text.slice(...current), headings: [], range: current });
  return chunks;
};

export const CONFIGS: Array<SplitterConfig> = [
  chunkdownConfig({ id: 'chunkdown', label: 'chunkdown (defaults)', primary: true }),
  chunkdownConfig({
    id: 'chunkdown-overflow',
    label: 'chunkdown (maxOverflowRatio 1.5)',
    primary: false,
    maxOverflowRatio: 1.5,
  }),
  langchainConfig({ markdown: true, overlap: 0, primary: true }),
  langchainConfig({ markdown: true, overlap: OVERLAP, primary: false }),
  langchainConfig({ markdown: false, overlap: 0, primary: false }),
  llamaindexConfig({ markdown: true, overlap: 0, primary: true }),
  llamaindexConfig({ markdown: true, overlap: OVERLAP, primary: false }),
  llamaindexConfig({ markdown: false, overlap: 0, primary: false }),
  mastraConfig({ overlap: 0, primary: true }),
  mastraConfig({ overlap: OVERLAP, primary: false }),
  {
    id: 'chonkie-recursive',
    label: 'Chonkie RecursiveChunker',
    library: 'Chonkie',
    primary: true,
    overlap: 0,
    split: async ({ text, parameter }) => {
      const chunker = await RecursiveChunker.create({ chunkSize: parameter });
      return plain((await chunker.chunk(text)).map((chunk) => chunk.text));
    },
  },
  {
    id: 'fixed',
    label: 'Baseline: fixed character windows',
    library: 'baseline',
    primary: true,
    overlap: 0,
    split: async ({ text, parameter }) => fixedWindows({ text, size: parameter, overlap: 0 }),
  },
  {
    id: 'fixed-overlap',
    label: 'Baseline: fixed character windows, 15% overlap',
    library: 'baseline',
    primary: false,
    overlap: OVERLAP,
    split: async ({ text, parameter }) => fixedWindows({ text, size: parameter, overlap: OVERLAP }),
  },
  {
    id: 'paragraph',
    label: 'Baseline: paragraphs merged up to the size',
    library: 'baseline',
    primary: true,
    overlap: 0,
    split: async ({ text, parameter }) => paragraphChunks({ text, size: parameter }),
  },
];

/** The configuration that every comparison is made against */
export const REFERENCE = 'chunkdown';
