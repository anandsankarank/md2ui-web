// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { defaultTheme } from '../src/styles/themes.js';
describe('AlbumSample.mdui Member Filter Flow Layout', () => {
    it('renders member filter inside flow layout properly', () => {
        const filePath = path.resolve(__dirname, '../../../apps/demo/mdui/AlbumSample.mdui');
        const content = fs.readFileSync(filePath, 'utf8');
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(content);
        const state = {
            members: [
                { id: 'filterJohn', name: 'John' },
                { id: 'filterJane', name: 'Jane' },
                { id: 'filterAlex', name: 'Alex' },
                { id: 'filterSam', name: 'Sam' }
            ],
            albumFilter: ['filterJohn', 'filterJane', 'filterAlex', 'filterSam']
        };
        const container = document.createElement('div');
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
        const flowContainer = container.querySelector('.mdui-flow');
        expect(flowContainer).not.toBeNull();
        // Verify "All" button
        const allBtn = flowContainer?.querySelector('#allAction');
        expect(allBtn).not.toBeNull();
        expect(allBtn?.textContent).toContain('All');
        // Verify 4 member selection cards rendered inside loop container
        const memberCards = flowContainer?.querySelectorAll('.mdui-selection-card');
        expect(memberCards?.length).toBe(4);
        // Verify interpolated wrapper IDs
        expect(flowContainer?.querySelector('#wrapper_filterJohn')).not.toBeNull();
        expect(flowContainer?.querySelector('#wrapper_filterJane')).not.toBeNull();
        expect(flowContainer?.querySelector('#wrapper_filterAlex')).not.toBeNull();
        expect(flowContainer?.querySelector('#wrapper_filterSam')).not.toBeNull();
        // Verify labels
        expect(memberCards?.[0].textContent).toContain('John');
        expect(memberCards?.[1].textContent).toContain('Jane');
        expect(memberCards?.[2].textContent).toContain('Alex');
        expect(memberCards?.[3].textContent).toContain('Sam');
        // Verify checked states
        const checkboxes = flowContainer?.querySelectorAll('.mdui-selection-checkbox');
        expect(checkboxes?.length).toBe(4);
        expect(checkboxes?.[0].checked).toBe(true);
        expect(checkboxes?.[1].checked).toBe(true);
        expect(checkboxes?.[2].checked).toBe(true);
        expect(checkboxes?.[3].checked).toBe(true);
    });
});
//# sourceMappingURL=album-sample-flow.test.js.map