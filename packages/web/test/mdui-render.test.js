// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { defaultTheme } from '../src/styles/themes.js';
describe('Render all .mdui files to DOM', () => {
    const mduiDir = path.resolve(__dirname, '../../../apps/demo/mdui');
    const files = fs.readdirSync(mduiDir).filter(f => f.endsWith('.mdui'));
    for (const file of files) {
        it(`renders ${file} to DOM without errors`, () => {
            const content = fs.readFileSync(path.join(mduiDir, file), 'utf8');
            const parser = new MarkdownSAXParser();
            const blocks = parser.parseToBlocks(content);
            const container = document.createElement('div');
            const state = {};
            for (const block of blocks) {
                const el = MarkdownBlockView.renderBlock({
                    block,
                    state,
                    onStateChange: (k, v) => { state[k] = v; },
                    onAction: () => { },
                    theme: defaultTheme
                });
                container.appendChild(el);
            }
            expect(container.childNodes.length).toBeGreaterThan(0);
            console.log(`${file}: rendered DOM with ${container.querySelectorAll('*').length} nodes`);
        });
    }
});
//# sourceMappingURL=mdui-render.test.js.map