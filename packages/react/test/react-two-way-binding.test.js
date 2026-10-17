// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect } from 'vitest';
import { useMarkdownState } from '../src/useMarkdownState.js';
describe('React Two-Way Data Binding', () => {
    it('useMarkdownState initializes and updates values reactively', async () => {
        let hookResult = null;
        function TestComponent() {
            hookResult = useMarkdownState({ qty: 2, plan: 'starter' });
            return <div>Test</div>;
        }
        const container = document.createElement('div');
        document.body.appendChild(container);
        const root = createRoot(container);
        await act(async () => {
            root.render(<TestComponent />);
        });
        expect(hookResult.values.qty).toBe(2);
        expect(hookResult.values.plan).toBe('starter');
        await act(async () => {
            hookResult.handleValuesChange({ qty: 5, plan: 'pro' }, 'qty', 5);
        });
        expect(hookResult.values.qty).toBe(5);
        expect(hookResult.values.plan).toBe('pro');
        document.body.removeChild(container);
    });
    it('useMarkdownState handles action triggers like set', async () => {
        let hookResult = null;
        function TestComponent() {
            hookResult = useMarkdownState({ counter: 0 });
            return <div>Test</div>;
        }
        const container = document.createElement('div');
        document.body.appendChild(container);
        const root = createRoot(container);
        await act(async () => {
            root.render(<TestComponent />);
        });
        await act(async () => {
            hookResult.handleAction({
                id: 'inc',
                label: 'Increment',
                trigger: {
                    type: 'set',
                    payload: 'counter=10',
                    assignments: { counter: '10' }
                },
                attributes: {}
            });
        });
        expect(hookResult.values.counter).toBe(10);
        document.body.removeChild(container);
    });
    it('MarkdownView component forwards markdownPadding prop to web component', async () => {
        const { MarkdownView } = await import('../src/MarkdownView.js');
        const container = document.createElement('div');
        document.body.appendChild(container);
        const root = createRoot(container);
        await act(async () => {
            root.render(<MarkdownView content="# Hello" markdownPadding={20}/>);
        });
        const el = (container.querySelector('a-mdui') || container.querySelector('markdown-view'));
        expect(el).not.toBeNull();
        expect(el.style.padding).toBe('20px');
        expect(el.classList.contains('mdui-padded')).toBe(true);
        document.body.removeChild(container);
    });
});
//# sourceMappingURL=react-two-way-binding.test.js.map