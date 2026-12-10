import type { Code, Nodes, Root } from 'mdast';
import { fromMarkdown, toMarkdown } from '../markdown';
import { alignText, toSourceRange } from '../utils/source-offsets';
import { AbstractNodeSplitter } from './base';

/**
 * Weights of the line ends where a code block can be cut. Higher weight =
 * stronger boundary = preferred cut. The weights only depend on blank lines
 * and indentation, so they work for any language.
 */
const LINE_WEIGHTS = {
  // A blank line, mostly between functions, classes or other blocks
  BLANK: 4,
  // The next line starts at the smallest indentation of the block: a new top-level statement
  TOP_LEVEL: 3,
  // The next line has less indentation than this one: a nested block ends
  DEDENT: 2,
  // Any other line end
  LINE: 1,
} as const;

// A line that only closes a block (`}`, `)`, `]`, `end`) belongs to the lines before it
const CLOSING_LINE = /^\s*([}\])]|end\b)/;

// A part of the code: `[start, end)` in the value of the code node
type CodePart = { start: number; end: number };

/**
 * Cut one line into parts of at most `maxSize` characters. Each cut is at
 * the last space before the limit, or at the limit when there is no space.
 * The spaces at a cut are in no part.
 */
const splitLine = (line: string, maxSize: number): Array<CodePart> => {
  const parts: Array<CodePart> = [];
  let start = 0;
  while (start < line.length) {
    while (line[start] === ' ' || line[start] === '\t') start++;
    if (start >= line.length) break;
    if (line.length - start <= maxSize) {
      parts.push({ start, end: line.length });
      break;
    }
    let end = start + Math.max(1, maxSize);
    const space = Math.max(line.lastIndexOf(' ', end), line.lastIndexOf('\t', end));
    if (space > start) end = space;
    parts.push({ start, end });
    start = end;
  }
  return parts;
};

/**
 * Code block splitter
 *
 * A code block is cut only at line ends, preferably at blank lines and where
 * the indentation goes back, so that functions and blocks stay whole. Only a
 * line that alone is larger than the allowed size is cut inside, at spaces.
 * Each part is a code block of its own with the language and the meta of the
 * original, like the parts of a split table repeat its header row.
 */
export class CodeSplitter extends AbstractNodeSplitter<Code> {
  splitText(text: string): Array<string> {
    const tree = fromMarkdown(text);
    const code = tree.children[0];
    if (code.type !== 'code') {
      throw new Error('Text is not a code block');
    }
    const chunks = this.splitNode(code);
    return chunks.map((chunk) => toMarkdown(chunk).trim());
  }

  splitNode(code: Code): Array<Nodes> {
    /**
     * If code block cannot be split, yield it as-is
     */
    if (!this.canSplitNode(code)) {
      return [code];
    }

    const parts = this.splitLines(code.value);
    if (parts.length <= 1) return [code];

    const positions = this.partPositions(code, parts);

    /**
     * Each part stays wrapped in a root, as the parts of the other splitters.
     * Only offsets are set. Lines and columns are 0, because they are
     * computed from the offsets when the chunk is created.
     */
    return parts.map((part, index): Root => {
      const block: Code = {
        type: 'code',
        lang: code.lang,
        meta: code.meta,
        value: code.value.slice(part.start, part.end),
      };
      const position = positions[index];
      if (position) {
        block.position = {
          start: { line: 0, column: 0, offset: position[0] },
          end: { line: 0, column: 0, offset: position[1] },
        };
      }
      return { type: 'root', children: [block] };
    });
  }

  /**
   * Cut the code into parts of whole lines. Each part is filled up to the
   * chunk size, and the cut is the strongest line end in its second half. A
   * part goes past the chunk size, up to the allowed size, only for a
   * stronger line end. Blank lines at the ends of a part are left out.
   */
  private splitLines(value: string): Array<CodePart> {
    const lines = value.split('\n');
    const starts: Array<number> = [];
    let offset = 0;
    for (const line of lines) {
      starts.push(offset);
      offset += line.length + 1;
    }

    const isBlank = lines.map((line) => line.trim().length === 0);
    const indents = lines.map((line, i) => (isBlank[i] ? Infinity : line.length - line.trimStart().length));
    const minIndent = Math.min(...indents);

    // The size of the lines `[from, to)` without the final line ending
    const size = (from: number, to: number): number => starts[to - 1] + lines[to - 1].length - starts[from];

    // The weight of the line end before line `at`
    const weight = (at: number): number => {
      if (isBlank[at - 1] || isBlank[at]) return LINE_WEIGHTS.BLANK;
      if (CLOSING_LINE.test(lines[at])) return LINE_WEIGHTS.LINE;
      if (indents[at] === minIndent) return LINE_WEIGHTS.TOP_LEVEL;
      if (indents[at] < indents[at - 1]) return LINE_WEIGHTS.DEDENT;
      return LINE_WEIGHTS.LINE;
    };

    const parts: Array<CodePart> = [];
    const push = (from: number, to: number): void => {
      while (from < to && isBlank[from]) from++;
      while (to > from && isBlank[to - 1]) to--;
      if (to > from) parts.push({ start: starts[from], end: starts[to - 1] + lines[to - 1].length });
    };

    let from = 0;
    while (from < lines.length) {
      if (size(from, lines.length) <= this.maxAllowedSize) {
        push(from, lines.length);
        break;
      }

      /**
       * A line that alone is larger than the allowed size is cut inside, at
       * spaces.
       */
      if (size(from, from + 1) > this.maxAllowedSize) {
        for (const { start, end } of splitLine(lines[from], this.maxAllowedSize)) {
          parts.push({ start: starts[from] + start, end: starts[from] + end });
        }
        from++;
        continue;
      }

      /**
       * The best cut up to the chunk size, and the best cut up to the
       * allowed size. A cut in the first half of the chunk size counts only
       * when no other cut is possible. Ties go to the later cut.
       */
      const minSize = this.chunkSize / 2;
      let withinChunk: number | undefined;
      let withinAllowed: number | undefined;
      let fallback: number | undefined;
      for (let to = from + 1; to < lines.length && size(from, to) <= this.maxAllowedSize; to++) {
        const cut = weight(to);
        fallback = fallback === undefined || cut >= weight(fallback) ? to : fallback;
        if (size(from, to) < minSize) continue;
        if (size(from, to) <= this.chunkSize && (withinChunk === undefined || cut >= weight(withinChunk))) {
          withinChunk = to;
        }
        if (withinAllowed === undefined || cut >= weight(withinAllowed)) withinAllowed = to;
      }

      let to = withinChunk ?? withinAllowed ?? fallback ?? from + 1;
      if (withinChunk !== undefined && withinAllowed !== undefined && weight(withinAllowed) > weight(withinChunk)) {
        to = withinAllowed;
      }
      push(from, to);
      from = to;
    }

    return parts;
  }

  /**
   * The source offsets of the parts, each undefined when it cannot be found.
   *
   * The written-out code block differs from its source text only in syntax
   * (the fences, the indentation and the blockquote markers of its lines), so
   * the two texts are aligned, and each part maps through that alignment. The
   * first part includes the opening fence and the last part the closing fence.
   */
  private partPositions(code: Code, parts: Array<CodePart>): Array<[number, number] | undefined> {
    const { document } = this.options;
    const nodeStart = code.position?.start?.offset;
    const nodeEnd = code.position?.end?.offset;
    const none = parts.map(() => undefined);
    if (document === undefined || nodeStart === undefined || nodeEnd === undefined) return none;

    const text = toMarkdown(code).trimEnd();
    const valueStart = text.indexOf('\n') + 1;
    if (text.slice(valueStart, valueStart + code.value.length) !== code.value) return none;

    const alignment = alignText(document, nodeStart, nodeEnd, text);
    if (alignment === undefined) return none;

    return parts.map((part, index) => {
      const start = index === 0 ? 0 : valueStart + part.start;
      const end = index === parts.length - 1 ? text.length : valueStart + part.end;
      return toSourceRange(alignment, document, start, end);
    });
  }
}
