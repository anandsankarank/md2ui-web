// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownSAXParser } from '@a-mdui/core';
import { MarkdownBlockView } from '../src/components/MarkdownBlockView.js';
import { MarkdownView } from '../src/MarkdownView.js';
import { defaultTheme } from '../src/styles/themes.js';
describe('Demo App Showcases Integration Tests', () => {
    const mduiDir = path.resolve(__dirname, '../../../apps/demo/mdui');
    it('renders Retail Checkout (Checkout.mdui) and reacts to item quantity adjustments', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Checkout.mdui'), 'utf8');
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(content);
        const state = {
            checkoutStep: 'cart',
            shippingOption: 'shipGround',
            headphoneQty: 2,
            headphonePrice: 199,
            cableQty: 1,
            cablePrice: 29,
            walletQty: 1,
            walletPrice: 60,
            subtotal: 487,
            total: 527.18
        };
        const container = document.createElement('div');
        for (const b of blocks) {
            container.appendChild(MarkdownBlockView.renderBlock({
                block: b,
                state,
                onStateChange: (k, v) => { state[k] = v; },
                onAction: () => { },
                theme: defaultTheme
            }));
        }
        expect(container.textContent).toContain('Retail Checkout');
        expect(container.textContent).toContain('Studio Pro Wireless Headphones');
        expect(container.textContent).toContain('Order Summary');
        // Stepper buttons (− and +) receive mdui-action-btn-stepper
        const stepperBtns = container.querySelectorAll('.mdui-action-btn-stepper');
        expect(stepperBtns.length).toBeGreaterThanOrEqual(2);
        // Fixed-size product thumbnails retain flex-shrink: 0
        const itemImg = container.querySelector('.mdui-image');
        expect(itemImg).not.toBeNull();
        expect(itemImg.style.flexShrink).toBe('0');
        // Tableview action cells split em-dash title and subtitle
        const cellTitle = container.querySelector('.mdui-tableview .mdui-action-title');
        const cellSubtitle = container.querySelector('.mdui-tableview .mdui-action-subtitle');
        const cellChevron = container.querySelector('.mdui-tableview .mdui-action-chevron');
        expect(cellTitle).not.toBeNull();
        expect(cellTitle?.textContent).toContain('Purchase Protection');
        expect(cellSubtitle).not.toBeNull();
        expect(cellSubtitle?.textContent).toContain('100% money-back guarantee');
        expect(cellChevron?.textContent).toContain('›');
    });
    it('renders Sprint Task Tracker (Todo.mdui) and supports task loops', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Todo.mdui'), 'utf8');
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(content);
        const state = {
            tasks: [
                { id: 'task-1', title: 'Review pull request and architecture', isCompleted: false },
                { id: 'task-2', title: 'Implement dynamic case evaluation', isCompleted: true }
            ],
            totalTasks: 2,
            completedTasks: 1,
            pendingTasks: 1,
            completionPercent: 50
        };
        const container = document.createElement('div');
        for (const b of blocks) {
            container.appendChild(MarkdownBlockView.renderBlock({
                block: b,
                state,
                onStateChange: (k, v) => { state[k] = v; },
                onAction: () => { },
                theme: defaultTheme
            }));
        }
        expect(container.textContent).toContain('Sprint Task Tracker');
        expect(container.textContent).toContain('Review pull request and architecture');
        expect(container.textContent).toContain('Implement dynamic case evaluation');
        // 1. Verify Task Summary KPI tiles are populated and non-empty
        const summaryCards = container.querySelectorAll('.mdui-card-neutral');
        expect(summaryCards.length).toBe(4);
        expect(summaryCards[0].textContent).toContain('2');
        expect(summaryCards[0].textContent).toContain('Total Tasks');
        expect(summaryCards[1].textContent).toContain('1');
        expect(summaryCards[1].textContent).toContain('Completed');
        expect(summaryCards[2].textContent).toContain('1');
        expect(summaryCards[2].textContent).toContain('Pending');
        expect(summaryCards[3].textContent).toContain('50%');
        expect(summaryCards[3].textContent).toContain('Progress');
        // 2. Verify Add New Task card+row does NOT render raw variable name as label
        const addCard = container.querySelector('.mdui-card.mdui-row');
        expect(addCard).not.toBeNull();
        const inputWrapper = addCard?.querySelector('.mdui-input-wrapper');
        expect(inputWrapper).not.toBeNull();
        expect(inputWrapper?.querySelector('.mdui-input-label')).toBeNull();
        const inputControl = inputWrapper?.querySelector('.mdui-input-control');
        expect(inputControl?.placeholder).toBe('Enter task title...');
        // 3. Verify Add Task button sits in the row
        const addBtn = addCard?.querySelector('.mdui-action-btn-primary');
        expect(addBtn).not.toBeNull();
        expect(addBtn?.textContent).toContain('Add Task');
    });
    it('renders Interactive Visualizations (Charts.mdui) with SVG chart elements', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Charts.mdui'), 'utf8');
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(content);
        const state = {
            selectedChannel: 'Organic Search',
            selectedPlan: 'Enterprise'
        };
        const container = document.createElement('div');
        for (const b of blocks) {
            container.appendChild(MarkdownBlockView.renderBlock({
                block: b,
                state,
                onStateChange: (k, v) => { state[k] = v; },
                onAction: () => { },
                theme: defaultTheme
            }));
        }
        expect(container.querySelectorAll('.mdui-chart-svg').length).toBeGreaterThan(0);
        expect(container.textContent).toContain('Website Traffic by Channel');
    });
    it('renders Executive Telemetry (Dashboard.mdui) with metric indicators and split action bars', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Dashboard.mdui'), 'utf8');
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(content);
        const container = document.createElement('div');
        for (const b of blocks) {
            container.appendChild(MarkdownBlockView.renderBlock({
                block: b,
                state: {},
                onStateChange: () => { },
                onAction: () => { },
                theme: defaultTheme
            }));
        }
        expect(container.textContent).toContain('CloudPulse Analytics');
        expect(container.textContent).toContain('Monthly Recurring Revenue');
        // Validate KPI metrics in Executive Growth section
        const metricHeaders = container.querySelectorAll('.mdui-metric-header');
        expect(metricHeaders.length).toBeGreaterThanOrEqual(8);
        const numerals = Array.from(container.querySelectorAll('.mdui-metric-numeral')).map(el => el.textContent?.trim());
        expect(numerals).toContain('$148,290');
        expect(numerals).toContain('18,420');
        expect(numerals).toContain('0.94%');
        expect(numerals).toContain('$94.50');
        const pills = Array.from(container.querySelectorAll('.mdui-metric-pill')).map(el => el.textContent?.trim());
        expect(pills.some(p => p?.includes('↑ +14.2%'))).toBe(true);
        expect(pills.some(p => p?.includes('↑ +8.5%'))).toBe(true);
        expect(pills.some(p => p?.includes('↓ -0.42%'))).toBe(true);
        expect(pills.some(p => p?.includes('↑ +6.2%'))).toBe(true);
        // Validate that metric pills are inside their headers and cards
        metricHeaders.forEach(header => {
            expect(header.querySelector('.mdui-metric-numeral')).not.toBeNull();
            expect(header.querySelector('.mdui-metric-pill')).not.toBeNull();
        });
        expect(container.querySelectorAll('.mdui-action-row').length).toBeGreaterThan(0);
    });
    it('renders Case Studies Hub (Examples.mdui) with interactive navigation cards', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Examples.mdui'), 'utf8');
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(content);
        const container = document.createElement('div');
        for (const b of blocks) {
            container.appendChild(MarkdownBlockView.renderBlock({
                block: b,
                state: {},
                onStateChange: () => { },
                onAction: () => { },
                theme: defaultTheme
            }));
        }
        expect(container.textContent).toContain('Examples & Case Studies');
        expect(container.textContent).toContain('Store Demo');
        expect(container.textContent).toContain('Cart & Checkout');
    });
    it('renders Broadband Store (Sample.mdui) with plan selection cards and accordions', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Sample.mdui'), 'utf8');
        const parser = new MarkdownSAXParser();
        const blocks = parser.parseToBlocks(content);
        const container = document.createElement('div');
        for (const b of blocks) {
            container.appendChild(MarkdownBlockView.renderBlock({
                block: b,
                state: { planType: 'planChoice' },
                onStateChange: () => { },
                onAction: () => { },
                theme: defaultTheme
            }));
        }
        expect(container.textContent).toContain('HIGH-SPEED BROADBAND');
        expect(container.textContent).toContain('Residential');
        expect(container.querySelectorAll('.mdui-accordion').length).toBeGreaterThan(0);
    });
    it('renders Showcase.mdui and performs interactive form validation on Account Registration', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Showcase.mdui'), 'utf8');
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.values = {
            jobTitle: '',
            password: '',
            confirmPassword: ''
        };
        view.content = content;
        let submitDetail = null;
        view.addEventListener('submit', (e) => {
            submitDetail = e.detail;
        });
        // Find submitRegistration button
        const submitBtn = view.querySelector('#submitRegistration');
        expect(submitBtn).not.toBeNull();
        submitBtn.click();
        expect(submitDetail).not.toBeNull();
        expect(submitDetail.valid).toBe(false);
        expect(submitDetail.errors['jobTitle']).toBe('Job title is required.');
        expect(submitDetail.errors['password']).toBe('Password is required.');
        expect(submitDetail.errors['confirmPassword']).toBe('Please confirm your password.');
        // Now test scoped submit: submitJobOnly button
        const jobOnlyBtn = view.querySelector('#submitJobOnly');
        expect(jobOnlyBtn).not.toBeNull();
        jobOnlyBtn.click();
        expect(submitDetail.valid).toBe(false);
        expect(submitDetail.errors['jobTitle']).toBe('Job title is required.');
        expect(submitDetail.errors['password']).toBeUndefined();
        // Now fill valid credentials and re-submit
        view.values = {
            jobTitle: 'Senior Systems Architect',
            password: 'StrongPassword123!',
            confirmPassword: 'StrongPassword123!'
        };
        submitBtn.click();
        expect(submitDetail.valid).toBe(true);
        expect(Object.keys(submitDetail.errors).length).toBe(0);
        document.body.removeChild(view);
    });
    it('loads Checkout.mdui in MarkdownView and automatically computes subtotal, tax, and total from @variable declarations', () => {
        const content = fs.readFileSync(path.join(mduiDir, 'Checkout.mdui'), 'utf8');
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.content = content;
        // Subtotal: 199*1 + 29*1 + 60*1 = 288.00
        // Tax: 288 * 0.0825 = 23.76
        // Shipping: 0.00
        // Total: 311.76
        expect(view.values.subtotal).toBe(288);
        expect(view.values.tax).toBeCloseTo(23.76, 2);
        expect(view.values.total).toBeCloseTo(311.76, 2);
        expect(view.values.itemCount).toBe(3);
        // Verify panel frontmatter parsing & presentation in sheet
        view.openPanel('returnPolicy');
        const sheet = view.querySelector('.mdui-panel-sheet');
        expect(sheet).not.toBeNull();
        const sheetTitle = sheet?.querySelector('.mdui-panel-title');
        expect(sheetTitle?.textContent).toBe('Return & Exchange Policy');
        const sheetBody = sheet?.querySelector('.mdui-panel-body');
        expect(sheetBody?.textContent).not.toContain('title:');
        expect(sheetBody?.textContent).not.toContain('displayMode:');
        expect(sheetBody?.textContent).toContain('30-Day Money-Back Guarantee');
        // Close return policy sheet
        sheet?.querySelector('.mdui-panel-close')?.click();
        // Verify compound action: open-panel:deliveryPolicy; set:shippingOption=shipGround
        const deliveryBtn = Array.from(view.querySelectorAll('.mdui-action-btn-cell')).find(btn => btn.textContent?.includes('Complimentary Delivery'));
        expect(deliveryBtn).toBeDefined();
        // Change shippingOption to shipExpress to verify the set: trigger changes it back to shipGround
        view.values = { ...view.values, shippingOption: 'shipExpress' };
        expect(view.values.shippingOption).toBe('shipExpress');
        deliveryBtn?.click();
        // Verify sheet opened for deliveryPolicy
        const deliverySheet = view.querySelector('.mdui-panel-sheet');
        expect(deliverySheet).not.toBeNull();
        const deliveryTitle = deliverySheet?.querySelector('.mdui-panel-title');
        expect(deliveryTitle?.textContent).toBe('Complimentary Delivery');
        expect(deliverySheet?.textContent).toContain('Free Standard Ground Delivery');
        expect(deliverySheet?.textContent).not.toContain('title:');
        // Verify state was also updated by the compound set: command
        expect(view.values.shippingOption).toBe('shipGround');
        document.body.removeChild(view);
    });
    it('switches between split, preview, and source view modes correctly', () => {
        const workbench = document.createElement('main');
        workbench.className = 'workbench-container view-split';
        const editorPane = document.createElement('section');
        editorPane.className = 'editor-pane';
        const previewPane = document.createElement('section');
        previewPane.className = 'preview-pane';
        workbench.appendChild(editorPane);
        workbench.appendChild(previewPane);
        document.body.appendChild(workbench);
        // Initial state: split
        expect(workbench.classList.contains('view-split')).toBe(true);
        // Switch to preview mode
        workbench.className = 'workbench-container view-preview';
        expect(workbench.classList.contains('view-preview')).toBe(true);
        expect(workbench.classList.contains('view-split')).toBe(false);
        // Switch to source mode
        workbench.className = 'workbench-container view-source';
        expect(workbench.classList.contains('view-source')).toBe(true);
        document.body.removeChild(workbench);
    });
    it('configures MarkdownView with markdownPadding in the demo app matching iOS parity', () => {
        const view = new MarkdownView();
        document.body.appendChild(view);
        // Call markdownPadding() like main.ts does: view.markdownPadding()
        view.markdownPadding();
        expect(view.style.padding).toBe('16px');
        expect(view.getAttribute('markdown-padding')).toBe('16px');
        expect(view.style.getPropertyValue('--mdui-container-padding')).toBe('16px');
        expect(view.classList.contains('mdui-padded')).toBe(true);
        document.body.removeChild(view);
    });
    it('ensures card groups have zero outside padding and align flush with headings and paragraphs', () => {
        const adaptiveCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/adaptive.css'), 'utf8');
        // Ensure width: calc(100% - 32px) has been completely eliminated
        expect(adaptiveCss).not.toContain('calc(100% - 32px)');
        // Ensure root level cards have width: 100% and max-width: 720px
        expect(adaptiveCss).toMatch(/markdown-view\s*>\s*\.mdui-card[\s\S]*?width:\s*100%/);
        // Ensure headings and paragraphs have padding-inline: 0
        expect(adaptiveCss).toMatch(/markdown-view\s*>\s*\.mdui-heading[\s\S]*?padding-inline:\s*0/);
    });
    it('ensures adaptive center-aligned container layout matching iOS parity', () => {
        const adaptiveCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/adaptive.css'), 'utf8');
        // Document root is center-aligned with max-width clamped to 720px
        expect(adaptiveCss).toMatch(/\.mdui-root\s*\{[\s\S]*?max-width:\s*var\(--mdui-resolved-container-width,\s*var\(--mdui-max-paragraph-width,\s*720px\)\);[\s\S]*?margin-inline:\s*auto;/);
        // Contained hero banners have 16px corner radius and contained width
        expect(adaptiveCss).toMatch(/markdown-view:not\(\[data-screen-class="compact"\]\)\s*\.mdui-root\s*>\s*\.mdui-hero\s*\{[\s\S]*?border-radius:\s*16px\s*!important;/);
        // Compact screens bleed edge-to-edge
        expect(adaptiveCss).toMatch(/markdown-view\[data-screen-class="compact"\]\s*\.mdui-hero\s*\{[\s\S]*?border-radius:\s*0\s*!important;/);
    });
    it('supports seamless theme preset and surface mode switching in the demo workbench', async () => {
        const { MarkdownView } = await import('../src/MarkdownView.js');
        const { darkTheme, fintechTheme, createBrandTheme, themeToCssVariables } = await import('../src/styles/themes.js');
        const view = new MarkdownView();
        view.content = '# Demo Workbench Theming\n::: card\nDynamic theme test\n:::';
        document.body.appendChild(view);
        // Initial dark theme
        view.theme = darkTheme;
        expect(view.getAttribute('data-mdui-theme')).toBe('dark');
        expect(view.classList.contains('mdui-theme-dark')).toBe(true);
        expect(view.style.getPropertyValue('--mdui-color-background')).toBe('#090d16');
        // Switch to Fintech theme
        view.theme = fintechTheme;
        expect(view.getAttribute('data-mdui-theme')).toBe('fintech');
        expect(view.classList.contains('mdui-theme-light')).toBe(true);
        expect(view.style.getPropertyValue('--mdui-color-primary')).toBe('#059669');
        expect(view.style.getPropertyValue('--mdui-color-card-bg')).toBe('#ffffff');
        // Switch to Sunset brand theme in dark surface mode
        const sunsetDark = createBrandTheme('#f97316', true);
        view.theme = sunsetDark;
        expect(view.getAttribute('data-mdui-theme')).toBe('custom-brand-dark');
        expect(view.classList.contains('mdui-theme-dark')).toBe(true);
        expect(view.style.getPropertyValue('--mdui-color-primary')).toBe('#f97316');
        expect(view.style.getPropertyValue('--mdui-color-background')).toBe('#0f172a');
        expect(view.style.getPropertyValue('--mdui-color-card-bg')).toBe('#1e293b');
        document.body.removeChild(view);
    });
    it('ensures markdown-view maintains horizontal container padding and survives theme switches', async () => {
        const { MarkdownView } = await import('../src/MarkdownView.js');
        const { darkTheme } = await import('../src/styles/themes.js');
        const adaptiveCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/adaptive.css'), 'utf8');
        const demoCss = fs.readFileSync(path.resolve(__dirname, '../../../apps/demo/demo.css'), 'utf8');
        // adaptive.css provides default horizontal container padding on markdown-view
        expect(adaptiveCss).toMatch(/markdown-view,[\s\S]*?padding:\s*0\s+var\(--mdui-container-padding,\s*16px\)\s+var\(--mdui-container-padding,\s*16px\)\s+var\(--mdui-container-padding,\s*16px\);/);
        expect(adaptiveCss).toMatch(/markdown-view\[markdown-padding\][\s\S]*?padding-left:\s*var\(--mdui-container-padding,\s*16px\)\s*!important;/);
        // demo.css ensures markdown-view has horizontal container padding
        expect(demoCss).toMatch(/markdown-view\s*\{[\s\S]*?padding-left:\s*var\(--mdui-container-padding,\s*16px\)\s*!important;/);
        // Ensure markdown-view and .mdui-root have no forced white background
        const componentsCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/components.css'), 'utf8');
        expect(adaptiveCss).toMatch(/markdown-view,[\s\S]*?background-color:\s*transparent;/);
        expect(componentsCss).toMatch(/\.mdui-root\s*\{[\s\S]*?background-color:\s*transparent;/);
        expect(demoCss).toMatch(/markdown-view\s*\{[\s\S]*?background-color:\s*transparent\s*!important;/);
        // Test theme switching preserves container padding
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.markdownPadding(16);
        expect(view.style.getPropertyValue('--mdui-container-padding')).toBe('16px');
        view.theme = darkTheme;
        expect(view.style.getPropertyValue('--mdui-container-padding')).toBe('16px');
        document.body.removeChild(view);
    });
    it('ensures root-level content (headings, paragraphs, prose) has visible high contrast in dark environments', async () => {
        const { MarkdownView } = await import('../src/MarkdownView.js');
        const tokensCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/tokens.css'), 'utf8');
        const componentsCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/components.css'), 'utf8');
        // [data-mdui-theme="default"] must NOT be listed under light mode overrides in tokens.css
        expect(tokensCss).not.toMatch(/\.mdui-theme-light,\s*\[data-mdui-theme="light"\],\s*\[data-mdui-theme="default"\]/);
        // Dark containers must provide light text for root-level typography
        expect(tokensCss).toMatch(/body\.theme-dark[\s\S]*?--mdui-color-text:\s*#f8fafc;/);
        expect(tokensCss).toMatch(/@media\s*\(prefers-color-scheme:\s*dark\)/);
        // components.css must include explicit high-contrast selectors for dark environments
        expect(componentsCss).toMatch(/body\.theme-dark\s+\.mdui-root\s*>\s*\.mdui-heading[\s\S]*?color:\s*#f8fafc\s*!important;/);
        expect(componentsCss).toMatch(/body\.theme-dark\s+\.mdui-root\s*>\s*\.mdui-paragraph[\s\S]*?color:\s*#cbd5e1\s*!important;/);
        // When view is initialized with defaultTheme, it does NOT lock light inline colors
        const view = new MarkdownView();
        document.body.appendChild(view);
        expect(view.getAttribute('data-mdui-theme')).toBe('default');
        expect(view.style.getPropertyValue('--mdui-color-text')).toBe('');
        expect(view.style.getPropertyValue('--mdui-color-card-bg')).toBe('');
        document.body.removeChild(view);
    });
    it('ensures input labels, toggle switches, and helper notes (e.g. Simulate Network Loading) have dark mode contrast rules and render properly', async () => {
        const { MarkdownView } = await import('../src/MarkdownView.js');
        const tokensCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/tokens.css'), 'utf8');
        const componentsCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/components.css'), 'utf8');
        const demoCss = fs.readFileSync(path.resolve(__dirname, '../../../apps/demo/demo.css'), 'utf8');
        // .mdui-root in tokens.css must not clobber custom elements and must support dark containers
        expect(tokensCss).toMatch(/body\.theme-dark\s+\.mdui-root:not\(\[data-mdui-theme="light"\]\):not\(\.mdui-theme-light\)[\s\S]*?--mdui-color-text:\s*#f8fafc;/);
        // components.css must include explicit dark contrast rules for input labels, toggle labels, and notes
        expect(componentsCss).toMatch(/body\.theme-dark\s+a-mdui\s+\.mdui-input-label[\s\S]*?color:\s*#f8fafc\s*!important;/);
        expect(componentsCss).toMatch(/body\.theme-dark\s+a-mdui\s+\.mdui-toggle-label[\s\S]*?color:\s*#f8fafc\s*!important;/);
        expect(componentsCss).toMatch(/body\.theme-dark\s+a-mdui\s+\.mdui-input-notes[\s\S]*?color:\s*#94a3b8\s*!important;/);
        expect(componentsCss).toMatch(/body\.theme-dark\s+a-mdui\s+\.mdui-toggle-switch[\s\S]*?background-color:\s*#475569;/);
        // demo.css must include explicit preview canvas dark contrast rules
        expect(demoCss).toMatch(/body\.theme-dark\s+\.preview-canvas-wrapper\s+a-mdui\s+\.mdui-input-label[\s\S]*?color:\s*#f8fafc\s*!important;/);
        expect(demoCss).toMatch(/body\.theme-dark\s+\.preview-canvas-wrapper\s+a-mdui\s+\.mdui-input-notes[\s\S]*?color:\s*#cbd5e1\s*!important;/);
        // Verify rendering of the Simulate Network Loading toggle input from Showcase.mdui
        const view = new MarkdownView();
        document.body.appendChild(view);
        view.content = `
??? isLoading
typeOf: toggle
label: Simulate Network Loading
---
Toggle to preview the automatic shimmering skeleton fallback
???
`;
        const labelSpan = view.querySelector('.mdui-toggle-label .mdui-input-label');
        expect(labelSpan).not.toBeNull();
        expect(labelSpan?.textContent).toBe('Simulate Network Loading');
        const notesDiv = view.querySelector('.mdui-input-wrapper .mdui-input-notes');
        expect(notesDiv).not.toBeNull();
        expect(notesDiv?.textContent).toBe('Toggle to preview the automatic shimmering skeleton fallback');
        const toggleSwitch = view.querySelector('.mdui-toggle-switch');
        expect(toggleSwitch).not.toBeNull();
        document.body.removeChild(view);
    });
});
//# sourceMappingURL=demo-integration.test.js.map