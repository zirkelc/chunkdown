import type { Code, Nodes, Parent } from 'mdast';
import { fromMarkdown, toMarkdown } from '../markdown';
import type { SplitterOptions } from '../types';
import { AbstractNodeSplitter } from './base';
import { TextSplitter } from './text';

/**
 * Code block splitter
 */
export class CodeSplitter extends AbstractNodeSplitter<Code> {
  private textSplitter: TextSplitter;

  constructor(options: SplitterOptions) {
    super(options);
    this.textSplitter = new TextSplitter(options);
  }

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

    // TODO implement language-specific splitting
    // code.lang can be used to determine the language of the code block

    /**
     * Delegate to text splitter for splitting code content
     */
    const markdown = toMarkdown(code).trimEnd();
    const open = markdown.slice(0, markdown.indexOf('\n'));
    const close = markdown.slice(markdown.lastIndexOf('\n') + 1);

    /**
     * The size of a part counts only the code, but the max raw size counts
     * the fence lines too. With a max raw size, the code of a part gets only
     * the space that the fence lines leave, so that the part with its fences
     * is not cut again. When the fence lines alone do not fit, the parts stay
     * without the missing fences.
     */
    const fencesSize = open.length + close.length + 2;
    const codeSize = this.maxRawSize === undefined ? Infinity : this.maxRawSize - fencesSize;
    const parts = this.textSplitterFor(codeSize).splitNode(code);
    if (parts.length <= 1 || codeSize < 1) return parts;

    /**
     * The text splitter cuts the written-out code block, fences included, so
     * only the first part has the opening fence and only the last part has
     * the closing fence. Every part gets the missing fence lines, so that
     * each one is a complete code block with its language. The source
     * position of a part stays the region of its own text.
     */
    for (const part of parts) {
      for (const node of (part as Parent).children ?? []) {
        if (node.type !== 'html') continue;
        if (!node.value.startsWith(`${open}\n`)) node.value = `${open}\n${node.value}`;
        if (!node.value.endsWith(`\n${close}`)) node.value = `${node.value}\n${close}`;
      }
    }
    return parts;
  }

  /**
   * The text splitter for parts with at most `codeSize` characters of code.
   * It is the shared one when the allowed size of a part already fits.
   */
  private textSplitterFor(codeSize: number): TextSplitter {
    if (codeSize < 1 || this.maxAllowedSize <= codeSize) return this.textSplitter;
    const chunkSize = Math.min(this.chunkSize, codeSize);
    return new TextSplitter({ ...this.options, chunkSize, maxOverflowRatio: codeSize / chunkSize });
  }
}
