import { describe, expect, it } from 'vitest';
import { CodeSplitter } from './code';

describe('CodeSplitter', () => {
  describe('Rules', () => {
    const text = `\`\`\`javascript
function example() {
  const message = "This is a long code block with multiple lines";
  console.log(message);
  return message;
}
\`\`\``;

    it('may split code blocks if rules are undefined', () => {
      const splitter = new CodeSplitter({
        chunkSize: 30,
        maxOverflowRatio: 1.0,
        rules: { code: undefined },
      });
      const chunks = splitter.splitText(text);
      expect(chunks.length).toBeGreaterThan(1);
    });

    it('should split code blocks if rules are set to allow-split', () => {
      const splitter = new CodeSplitter({
        chunkSize: 30,
        maxOverflowRatio: 1.0,
        rules: { code: { split: { rule: 'allow-split' } } },
      });
      const chunks = splitter.splitText(text);
      expect(chunks.length).toBeGreaterThan(1);
    });

    it('should not split code blocks if rules are set to never-split', () => {
      const splitter = new CodeSplitter({
        chunkSize: 30,
        maxOverflowRatio: 1.0,
        rules: { code: { split: { rule: 'never-split' } } },
      });
      const chunks = splitter.splitText(text);
      expect(chunks.length).toBe(1);
      expect(chunks[0]).toContain('function example()');
    });

    it('should split code blocks if exceeds size limit', () => {
      const splitter = new CodeSplitter({
        chunkSize: 30,
        maxOverflowRatio: 1.0,
        rules: { code: { split: { rule: 'size-split', size: 30 } } },
      });
      const chunks = splitter.splitText(text);
      expect(chunks.length).toBeGreaterThan(1);
    });

    it('should not split code blocks if does not exceed size limit', () => {
      const splitter = new CodeSplitter({
        chunkSize: 30,
        maxOverflowRatio: 1.0,
        rules: { code: { split: { rule: 'size-split', size: 500 } } },
      });
      const chunks = splitter.splitText(text);
      expect(chunks.length).toBe(1);
    });
  });

  describe('Fences', () => {
    it('should open and close the fence in every part of a split code block', () => {
      // Arrange
      const splitter = new CodeSplitter({ chunkSize: 30, maxOverflowRatio: 1.0 });
      const text = `\`\`\`javascript
function example() {
  const message = "This is a long code block with multiple lines";
  console.log(message);
  return message;
}
\`\`\``;

      // Act
      const chunks = splitter.splitText(text);

      // Assert
      expect(chunks.length > 1).toBe(true);
      expect(chunks.filter((chunk) => !chunk.startsWith('```javascript\n')).length).toBe(0);
      expect(chunks.filter((chunk) => !chunk.endsWith('\n```')).length).toBe(0);
    });

    it('should keep every fenced part within the max raw size', () => {
      // Arrange
      const maxRawSize = 40;
      const splitter = new CodeSplitter({ chunkSize: 30, maxRawSize });
      const lines = Array.from({ length: 10 }, (_, i) => `const value${i} = compute(${i});`);
      const text = `\`\`\`typescript\n${lines.join('\n')}\n\`\`\``;

      // Act
      const chunks = splitter.splitText(text);

      // Assert
      expect(chunks.length > 1).toBe(true);
      expect(chunks.filter((chunk) => chunk.length > maxRawSize)).toEqual([]);
      expect(chunks.filter((chunk) => !chunk.startsWith('```typescript\n') || !chunk.endsWith('\n```'))).toEqual([]);
    });
  });
});
