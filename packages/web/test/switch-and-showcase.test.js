// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MarkdownView } from '../src/MarkdownView.js';
import { MarkdownConditionalView } from '../src/components/MarkdownConditionalView.js';
describe('Multi-State Switch (||| switch <variable>) & Showcase Suite', () => {
    let view;
    beforeEach(() => {
        vi.useFakeTimers();
        view = new MarkdownView();
        document.body.appendChild(view);
    });
    afterEach(() => {
        MarkdownConditionalView.clearTimers();
        vi.clearAllTimers();
        vi.useRealTimers();
        if (view && view.parentNode) {
            view.parentNode.removeChild(view);
        }
    });
    it('renders matching case branch for switch variable', () => {
        view.content = `
||| switch orderState
case prompt:
::: card
### Prompt State Header
Please confirm your order.
:::

case processing:
announce: "Authorizing order. Please wait."
::: card
### Processing State Header
Authorizing payment...
:::

case completed:
::: card
### Completed State Header
Order successful!
:::

default:
Unknown order state.
|||
`.trim();
        // Default when unset or starting with 'prompt'
        view.values = { orderState: 'prompt' };
        expect(view.textContent).toContain('Prompt State Header');
        expect(view.textContent).not.toContain('Processing State Header');
        expect(view.textContent).not.toContain('Completed State Header');
        // Switch to processing
        view.values = { orderState: 'processing' };
        expect(view.textContent).not.toContain('Prompt State Header');
        expect(view.textContent).toContain('Processing State Header');
        const switchEl = view.querySelector('.mdui-switch-block');
        expect(switchEl).not.toBeNull();
        expect(switchEl.getAttribute('aria-live')).toBe('polite');
        expect(switchEl.getAttribute('data-announced')).toBe('Authorizing order. Please wait.');
        // Switch to completed
        view.values = { orderState: 'completed' };
        expect(view.textContent).toContain('Completed State Header');
        expect(view.textContent).not.toContain('Processing State Header');
        // Switch to unknown (fallback to default)
        view.values = { orderState: 'canceled' };
        expect(view.textContent).toContain('Unknown order state.');
    });
    it('handles timed state transitions with after: <delay> -> <nextState>', async () => {
        view.content = `
||| switch agentState
case idle:
[Connect Live Agent](action:set:agentState=connecting){primary}

case connecting:
after: 2s -> waiting
Connecting to agent dispatch queue...

case waiting:
after: 3s -> connected
Specialist is joining...

case connected:
Hello! Agent Jane is online and ready.
|||
`.trim();
        // Initial state: idle
        expect(view.textContent).toContain('Connect Live Agent');
        // Click button to transition to 'connecting'
        const btn = view.querySelector('button');
        expect(btn).not.toBeNull();
        btn.click();
        expect(view.textContent).toContain('Connecting to agent dispatch queue...');
        expect(view.values.agentState).toBe('connecting');
        // Fast-forward 2 seconds -> should auto-transition to 'waiting'
        vi.advanceTimersByTime(2000);
        expect(view.values.agentState).toBe('waiting');
        expect(view.textContent).toContain('Specialist is joining...');
        // Fast-forward 3 seconds -> should auto-transition to 'connected'
        vi.advanceTimersByTime(3000);
        expect(view.values.agentState).toBe('connected');
        expect(view.textContent).toContain('Hello! Agent Jane is online and ready.');
    });
    it('correctly parses Showcase.mdui live support switch and order switch sections', () => {
        const showcaseSnippet = `
@accountTier(Pro)
@usageLimit(150)
@agentName(Sarah Chen)
@userName(Alex Rivera)
@agentState(idle)
@orderState(prompt)

::: card
||| switch agentState
case idle:
#### Need Live Assistance?
Connect with a live agent to discuss your **{{accountTier|Pro}}** workspace quota.

[Connect with Live Agent →](action:set:agentState=connecting){primary}

case connecting:
after: 2s -> waiting
#### Connecting to Support Network…
Establishing a secure session…

case waiting:
after: 3s -> connected
#### Agent Dispatch Connected ✓
Waiting for specialist…

case connected:
#### Live Session with {{agentName}}
Hello **{{userName}}**! Account tier: **{{accountTier}}**, quota: **{{usageLimit}} GB**.

default:
Session ended.
|||
:::
`.trim();
        view.content = showcaseSnippet;
        expect(view.textContent).toContain('Need Live Assistance?');
        expect(view.textContent).toContain('Connect with Live Agent →');
        const connectBtn = view.querySelector('button');
        connectBtn.click();
        expect(view.textContent).toContain('Connecting to Support Network…');
        vi.advanceTimersByTime(2000);
        expect(view.textContent).toContain('Agent Dispatch Connected ✓');
        vi.advanceTimersByTime(3000);
        expect(view.textContent).toContain('Live Session with Sarah Chen');
        expect(view.textContent).toContain('quota: 150 GB');
    });
    it('renders progress meters with capsule track and dynamic readout', () => {
        view.content = `
??? uploadProgress: progress "Artifact Upload" value:85 total:100 unit:"%" style:positive
??? storageVolume
typeOf: progress
label: Cloud Storage Quota
value: 384
total: 512
unit: "GB"
style: accent
---
384 GB of 512 GB provisioned NVMe block storage in use.
???
`.trim();
        expect(view.textContent).toContain('Artifact Upload');
        expect(view.textContent).toContain('85%');
        expect(view.textContent).toContain('Cloud Storage Quota');
        expect(view.textContent).toContain('384 / 512 GB');
        const positiveFill = view.querySelector('.mdui-progress-positive');
        expect(positiveFill).not.toBeNull();
        expect(positiveFill.style.width).toBe('85%');
        const accentFill = view.querySelector('.mdui-progress-accent');
        expect(accentFill).not.toBeNull();
        expect(accentFill.style.width).toBe('75%');
    });
    it('renders searchablePicker and supports selection updating id and id_label', () => {
        view.content = `
@clinicalSpecialties([{"id":"cardio","label":"Cardiovascular Medicine"},{"id":"neuro","label":"Neurology & Brain Sciences"}])
??? clinicalSpecialty
typeOf: searchablePicker
label: Clinical Specialty Consultation
options: clinicalSpecialties
placeholder: Search specialty or condition...
???
- **Selected Specialty Code**: {{clinicalSpecialty}}
- **Specialty Name**: {{clinicalSpecialty_label}}
`.trim();
        const trigger = view.querySelector('.mdui-searchable-picker-trigger');
        expect(trigger).not.toBeNull();
        // Trigger click opens modal
        trigger.click();
        const overlay = document.querySelector('.mdui-picker-modal-overlay');
        expect(overlay).not.toBeNull();
        const options = overlay.querySelectorAll('.mdui-picker-option-item');
        expect(options.length).toBe(2);
        expect(options[0].textContent).toContain('Cardiovascular Medicine');
        // Click first option
        options[0].click();
        expect(view.values.clinicalSpecialty).toBe('cardio');
        expect(view.values.clinicalSpecialty_label).toBe('Cardiovascular Medicine');
        expect(view.textContent).toContain('Selected Specialty Code: cardio');
        expect(view.textContent).toContain('Specialty Name: Cardiovascular Medicine');
    });
    it('does not interpolate expressions inside code blocks and inline code spans', () => {
        view.state = { clinicalSpecialty: 'cardio', clinicalSpecialty_label: 'Cardiovascular Medicine' };
        view.content = `
- **Selected Specialty Code**: \`{{clinicalSpecialty}}\`
- **Specialty Name**: \`{{clinicalSpecialty_label}}\`

\`\`\`json
{ "code": "{{clinicalSpecialty}}" }
\`\`\`
`.trim();
        const inlineCodes = view.querySelectorAll('code.mdui-inline-code');
        expect(inlineCodes.length).toBe(2);
        expect(inlineCodes[0].textContent).toBe('{{clinicalSpecialty}}');
        expect(inlineCodes[1].textContent).toBe('{{clinicalSpecialty_label}}');
        const codeBlock = view.querySelector('pre.mdui-code-block code');
        expect(codeBlock).not.toBeNull();
        expect(codeBlock.textContent).toContain('{ "code": "{{clinicalSpecialty}}" }');
    });
    it('renders segmented picker with style: chip and style: menu', () => {
        view.content = `
??? arch: segmented "Architecture" options:["SwiftUI", "Combine"] style:chip default:"SwiftUI"
??? region: segmented "Region" options:["US-East", "EU-West"] style:menu default:"US-East"
`.trim();
        const chips = view.querySelector('.mdui-segmented-chips');
        expect(chips).not.toBeNull();
        const select = view.querySelector('select.mdui-select-control');
        expect(select).not.toBeNull();
        expect(select.options.length).toBe(2);
        expect(select.value).toBe('US-East');
    });
    it('renders areachart and pointchart and synchronizes all 7 selection keys', () => {
        view.content = `
::: areachart x:region y:latency selection:selectedRegion
| Region | Latency (ms) |
| :--- | :--- |
| us-east | 24 |
| us-west | 48 |
:::

::: pointchart x:load y:efficiency
| Load (%) | Efficiency (%) |
| :--- | :--- |
| 20 | 95 |
| 40 | 92 |
:::
`.trim();
        const areaContainer = view.querySelector('.mdui-chart-areachart-container');
        expect(areaContainer).not.toBeNull();
        const pointContainer = view.querySelector('.mdui-chart-pointchart-container');
        expect(pointContainer).not.toBeNull();
        // Click first point in areachart
        const point = areaContainer.querySelector('.mdui-chart-point');
        expect(point).not.toBeNull();
        point.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(view.values.selectedRegion).toBe('us-east');
        expect(view.values.selectedKey).toBe('us-east');
        expect(view.values.selectedItem).toBe('us-east');
        expect(view.values.selectedValue).toBe(24);
        expect(view.values.selectedTotal).toBe(72);
        expect(view.values.selectedFraction).toBeCloseTo(24 / 72);
        expect(view.values.selectedPercent).toBe(33);
    });
    it('renders audio player card with title, artist, and duration metadata', () => {
        view.content = `
![audio](https://example.com/sound.mp3){title="Symphony No. 9 in D minor" artist="Ludwig van Beethoven" duration="74:00"}
`.trim();
        expect(view.textContent).toContain('Symphony No. 9 in D minor');
        expect(view.textContent).toContain('Ludwig van Beethoven');
        expect(view.textContent).toContain('74:00');
    });
    it('renders footnote definition with anchor ID matching reference', () => {
        view.content = `
Footnotes[^swift] are automatically linked.

[^swift]: Swift 6 concurrency and SwiftUI unified layout.
`.trim();
        const fn = view.querySelector('#fn-swift');
        expect(fn).not.toBeNull();
        expect(fn.textContent).toContain('[swift]:');
        expect(fn.textContent).toContain('Swift 6 concurrency and SwiftUI unified layout.');
    });
});
//# sourceMappingURL=switch-and-showcase.test.js.map