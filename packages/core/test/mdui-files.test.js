// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownSAXParser } from '../src/parser/MarkdownSAXParser.js';
describe('Parse all .mdui files', () => {
    const mduiDir = path.resolve(__dirname, '../../../apps/demo/mdui');
    const files = fs.readdirSync(mduiDir).filter(f => f.endsWith('.mdui'));
    for (const file of files) {
        it(`parses ${file} without fatal errors`, () => {
            const content = fs.readFileSync(path.join(mduiDir, file), 'utf8');
            const parser = new MarkdownSAXParser();
            const blocks = parser.parseToBlocks(content);
            expect(blocks.length).toBeGreaterThan(0);
            console.log(`${file}: parsed ${blocks.length} blocks`);
        });
    }
});
//# sourceMappingURL=mdui-files.test.js.map