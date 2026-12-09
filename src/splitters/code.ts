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
    const parts = this.textSplitter.splitNode(code);
    if (parts.length <= 1) return parts;

    /**
     * The text splitter cuts the written-out code block, fences included, so
     * only the first part has the opening fence and only the last part has
     * the closing fence. Every part gets the missing fence lines, so that
     * each one is a complete code block with its language. The source
     * position of a part stays the region of its own text.
     */
    const markdown = toMarkdown(code).trimEnd();
    const open = markdown.slice(0, markdown.indexOf('\n'));
    const close = markdown.slice(markdown.lastIndexOf('\n') + 1);
    for (const part of parts) {
      for (const node of (part as Parent).children ?? []) {
        if (node.type !== 'html') continue;
        if (!node.value.startsWith(`${open}\n`)) node.value = `${open}\n${node.value}`;
        if (!node.value.endsWith(`\n${close}`)) node.value = `${node.value}\n${close}`;
      }
    }
    return parts;
  }
}
