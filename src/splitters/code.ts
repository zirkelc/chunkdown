import type { Code, Nodes, Root } from 'mdast';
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
     * The text splitter cuts the written-out code block, so only the first
     * part has the opening fence and only the last part has the closing
     * fence. Each part becomes a code block of its own with the language and
     * the meta of the original, like the parts of a split table repeat its
     * header row. The source position of a part is the region of its code.
     * A part stays wrapped in a root, as the other parts of the text splitter.
     */
    const markdown = toMarkdown(code).trimEnd();
    const open = markdown.slice(0, markdown.indexOf('\n'));
    const close = markdown.slice(markdown.lastIndexOf('\n') + 1);
    const blocks: Array<Root> = [];
    for (const part of parts) {
      for (const node of (part as Root).children) {
        if (node.type !== 'html') continue;
        let value = node.value;
        if (value === open) value = '';
        else if (value.startsWith(`${open}\n`)) value = value.slice(open.length + 1);
        if (value === close) value = '';
        else if (value.endsWith(`\n${close}`)) value = value.slice(0, -(close.length + 1));
        if (value.length === 0) continue;
        const block: Code = { type: 'code', lang: code.lang, meta: code.meta, value, position: node.position };
        blocks.push({ type: 'root', children: [block] });
      }
    }
    return blocks;
  }
}
