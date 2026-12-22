import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownSAXParser } from '../src/parser/MarkdownSAXParser.js';

describe('Parse all .mdui files', () => {
  const candidates = [
    path.resolve(__dirname, '../../../apps/demo/mdui'),
    path.resolve(__dirname, '../../../../../samples/mdui')
  ];
  const mduiDir = candidates.find(dir => fs.existsSync(dir));
  const files = mduiDir ? fs.readdirSync(mduiDir).filter(f => f.endsWith('.mdui')) : [];

  for (const file of files) {
    it(`parses ${file} without fatal errors`, () => {
      const content = fs.readFileSync(path.join(mduiDir!, file), 'utf8');
      const parser = new MarkdownSAXParser();
      const blocks = parser.parseToBlocks(content);
      expect(blocks.length).toBeGreaterThan(0);
    });
  }
});
