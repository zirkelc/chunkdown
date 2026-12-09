import type { Root, Yaml } from 'mdast';
import type { Options as ToMarkdownOptions } from 'mdast-util-to-markdown';

/**
 * Support for YAML frontmatter at the start of a document.
 *
 * The rest of chunkdown uses frontmatter only through this interface: the
 * parser calls `parse`, and the serializer gets `toMarkdown` as an
 * extension. Another implementation (for example one based on the micromark
 * frontmatter extension) can take its place without other changes, as long
 * as it gives the frontmatter as a `yaml` node with source positions.
 */
export type Frontmatter = {
  /**
   * Parses a document whose start can be frontmatter. `parse` is the parser
   * for Markdown without frontmatter.
   */
  parse: (args: { value: string; parse: (value: string) => Root }) => Root;
  /** Serializer extension that writes a `yaml` node back as frontmatter */
  toMarkdown: ToMarkdownOptions;
};

/**
 * An opening `---` line at the very start of the document (after an optional
 * byte order mark), then the YAML, then a closing `---` or `...` line. Both
 * lines end a YAML document, and the first closing line ends the frontmatter.
 */
const FRONTMATTER = /^(﻿?)---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?=\r?\n|$)/;

// A line with a YAML key. A block without such a line is not frontmatter (for example a paragraph between two thematic breaks).
const YAML_KEY = /^[A-Za-z0-9_"'-][^:\n]*:(?:[ \t]|$)/m;

/**
 * Finds the frontmatter with a regular expression and parses the rest of the
 * document as Markdown.
 *
 * The frontmatter is replaced by spaces of the same length before the rest is
 * parsed, so all offsets and lines in the tree stay those of the source. A
 * line of spaces is a blank line, so it does not change how the rest parses.
 */
export const frontmatter: Frontmatter = {
  parse: ({ value, parse }) => {
    const match = FRONTMATTER.exec(value);
    if (!match || !YAML_KEY.test(match[2])) return parse(value);

    const [block, bom, yaml] = match;
    const blank = bom + block.slice(bom.length).replace(/[^\r\n]/g, ' ');
    const root = parse(blank + value.slice(block.length));

    // The offsets of the parsed tree do not count a byte order mark.
    const node: Yaml = {
      type: 'yaml',
      value: yaml,
      position: {
        start: { line: 1, column: 1, offset: 0 },
        end: {
          line: block.split('\n').length,
          column: block.length - block.lastIndexOf('\n'),
          offset: block.length - bom.length,
        },
      },
    };
    root.children.unshift(node);
    return root;
  },
  toMarkdown: {
    handlers: {
      // Written with the standard fences, whatever line closed it in the source.
      yaml: (node: Yaml) => `---\n${node.value}\n---`,
    },
  },
};
