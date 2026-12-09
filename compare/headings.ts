import type { Nodes } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';

type Heading = { start: number; depth: number; text: string };

const textOf = (node: Nodes): string => {
  if ('value' in node && typeof node.value === 'string') return node.type === 'html' ? '' : node.value;
  if ('children' in node) return node.children.map((child) => textOf(child as Nodes)).join('');
  return '';
};

/** The headings of a Markdown text in document order, with their source offsets */
export const parseHeadings = (text: string): Array<Heading> => {
  const tree = fromMarkdown(text, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
  const headings: Array<Heading> = [];
  const visit = (node: Nodes) => {
    if (node.type === 'heading') {
      const value = textOf(node).replace(/\s+/g, ' ').trim();
      if (value && node.position)
        headings.push({ start: node.position.start.offset as number, depth: node.depth, text: value });
      return;
    }
    if ('children' in node) for (const child of node.children) visit(child as Nodes);
  };
  visit(tree);
  return headings;
};

/**
 * Returns a function that gives the heading path in effect at a source
 * offset: the nearest heading of each level that starts before the offset,
 * where a heading ends the path of all deeper levels. A heading that starts
 * at the offset itself is not part of the path, because it is in the chunk
 * text. Every splitter gets its path from this one function, so that the
 * heading path is the same for all of them.
 */
export const headingPaths = (text: string): ((offset: number) => Array<string>) => {
  const headings = parseHeadings(text);
  // `paths[i]` is the path that is in effect after heading i.
  const paths: Array<Array<string>> = [];
  const stack: Array<Heading> = [];
  for (const heading of headings) {
    while (stack.length > 0 && (stack.at(-1) as Heading).depth >= heading.depth) stack.pop();
    stack.push(heading);
    paths.push(stack.map((item) => item.text));
  }
  return (offset) => {
    let low = 0;
    let high = headings.length - 1;
    let found = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (headings[middle].start < offset) {
        found = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return found === -1 ? [] : paths[found];
  };
};
