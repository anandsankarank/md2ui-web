// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { MarkdownView } from '../src/MarkdownView.js';
describe('Two-Way Data Binding Subsystem', () => {
    describe('1. Inbound Binding (Host -> Component)', () => {
        it('initializes and updates form inputs from host values property', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
# Profile
??? username: text "Full Name"
??? age: number "Your Age"
??? newsletter: toggle "Subscribe to Newsletter"
??? plan: singleSelection "Basic" group=billingPlan style=card
??? planPro: singleSelection "Professional" group=billingPlan style=card

Hello {{username}}, you are {{age}} years old!
::: card if="billingPlan == 'planPro'"
### Pro Benefits Activated
:::
`.trim();
            // Host sets initial values
            view.values = {
                username: 'Ada Lovelace',
                age: 36,
                newsletter: true,
                billingPlan: 'planPro'
            };
            // 1. Text input reflects host value
            const usernameInput = view.querySelector('#input_username');
            expect(usernameInput).not.toBeNull();
            expect(usernameInput.value).toBe('Ada Lovelace');
            // 2. Number input reflects host value
            const ageInput = view.querySelector('#input_age');
            expect(ageInput).not.toBeNull();
            expect(ageInput.value).toBe('36');
            // 3. Toggle reflects host boolean
            const toggleInput = view.querySelector('#input_newsletter');
            expect(toggleInput).not.toBeNull();
            expect(toggleInput.checked).toBe(true);
            // 4. Radio/SingleSelection reflects host selection
            const radioPlan = view.querySelector('#input_plan');
            const radioPro = view.querySelector('#input_planPro');
            expect(radioPlan.checked).toBe(false);
            expect(radioPro.checked).toBe(true);
            // 5. Interpolation reflects host values
            expect(view.textContent).toContain('Hello Ada Lovelace, you are 36 years old!');
            // 6. Conditional container is visible
            expect(view.textContent).toContain('Pro Benefits Activated');
            // --- Now mutate host state dynamically ---
            view.values = {
                username: 'Charles Babbage',
                age: 40,
                newsletter: false,
                billingPlan: 'plan'
            };
            expect(view.querySelector('#input_username').value).toBe('Charles Babbage');
            expect(view.querySelector('#input_age').value).toBe('40');
            expect(view.querySelector('#input_newsletter').checked).toBe(false);
            const updatedRadioPlan = view.querySelector('#input_plan');
            const updatedRadioPro = view.querySelector('#input_planPro');
            expect(updatedRadioPlan.checked).toBe(true);
            expect(updatedRadioPro.checked).toBe(false);
            expect(view.textContent).toContain('Hello Charles Babbage, you are 40 years old!');
            // Conditional container for planPro is now hidden
            expect(view.textContent).not.toContain('Pro Benefits Activated');
            document.body.removeChild(view);
        });
        it('does not dispatch valuesChange when host sets view.values (prevents infinite loops)', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `??? count: number "Count"`;
            const listener = vi.fn();
            view.addEventListener('valuesChange', listener);
            view.values = { count: 10 };
            expect(listener).not.toHaveBeenCalled();
            view.values = { count: 20 };
            expect(listener).not.toHaveBeenCalled();
            document.body.removeChild(view);
        });
    });
    describe('2. Outbound Binding (Component -> Host via valuesChange)', () => {
        it('dispatches valuesChange on text and number input and updates live interpolations', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
??? city: text "City"
??? zip: number "ZIP Code"

Destination: {{city}} ({{zip}})
`.trim();
            view.values = { city: 'Seattle', zip: 98101 };
            const events = [];
            view.addEventListener('valuesChange', (e) => {
                events.push({ key: e.detail.key, value: e.detail.value, values: e.detail.values });
            });
            // User types into city
            const cityInput = view.querySelector('#input_city');
            cityInput.value = 'Portland';
            cityInput.dispatchEvent(new Event('input', { bubbles: true }));
            expect(events.length).toBe(1);
            expect(events[0].key).toBe('city');
            expect(events[0].value).toBe('Portland');
            expect(events[0].values.city).toBe('Portland');
            expect(view.values.city).toBe('Portland');
            expect(view.textContent).toContain('Destination: Portland (98101)');
            // User types into number input
            const zipInput = view.querySelector('#input_zip');
            zipInput.value = '97201';
            zipInput.dispatchEvent(new Event('input', { bubbles: true }));
            expect(events.length).toBe(2);
            expect(events[1].key).toBe('zip');
            expect(events[1].value).toBe(97201);
            expect(view.values.zip).toBe(97201);
            expect(view.textContent).toContain('Destination: Portland (97201)');
            document.body.removeChild(view);
        });
        it('dispatches valuesChange when toggle switch changes', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
??? pushAlerts: toggle "Push Alerts"
Alerts: {{pushAlerts}}
`.trim();
            view.values = { pushAlerts: false };
            let lastDetail = null;
            view.addEventListener('valuesChange', (e) => {
                lastDetail = e.detail;
            });
            const toggleInput = view.querySelector('#input_pushAlerts');
            expect(toggleInput.checked).toBe(false);
            // User toggles on
            toggleInput.checked = true;
            toggleInput.dispatchEvent(new Event('change', { bubbles: true }));
            expect(lastDetail).not.toBeNull();
            expect(lastDetail.key).toBe('pushAlerts');
            expect(lastDetail.value).toBe(true);
            expect(view.values.pushAlerts).toBe(true);
            expect(view.textContent).toContain('Alerts: true');
            document.body.removeChild(view);
        });
        it('dispatches valuesChange and switches selection when radio card is clicked', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
::: row
??? tierStandard: singleSelection "Standard" group=tier style=card
??? tierPro: singleSelection "Pro" group=tier style=card
:::
Selected Tier: {{tier}}
`.trim();
            view.values = { tier: 'tierStandard' };
            const events = [];
            view.addEventListener('valuesChange', (e) => {
                events.push(e.detail);
            });
            const proRadio = view.querySelector('#input_tierPro');
            proRadio.checked = true;
            proRadio.dispatchEvent(new Event('change', { bubbles: true }));
            expect(events.length).toBe(1);
            expect(events[0].key).toBe('tier');
            expect(events[0].value).toBe('tierPro');
            expect(view.values.tier).toBe('tierPro');
            expect(view.textContent).toContain('Selected Tier: tierPro');
            // proRadio is now checked, tierStandard is unchecked
            const updatedStandard = view.querySelector('#input_tierStandard');
            const updatedPro = view.querySelector('#input_tierPro');
            expect(updatedPro.checked).toBe(true);
            expect(updatedStandard.checked).toBe(false);
            document.body.removeChild(view);
        });
        it('dispatches valuesChange with updated array when multi-select checkbox group is clicked', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
??? optA: selections "Option A" group=tags
??? optB: selections "Option B" group=tags
??? optC: selections "Option C" group=tags
`.trim();
            view.values = { tags: ['optA'] };
            let lastDetail = null;
            view.addEventListener('valuesChange', (e) => {
                lastDetail = e.detail;
            });
            const optBCheckbox = view.querySelector('#input_optB');
            expect(optBCheckbox.checked).toBe(false);
            // User checks Option B
            optBCheckbox.checked = true;
            optBCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
            expect(lastDetail.key).toBe('tags');
            expect(lastDetail.value).toEqual(['optA', 'optB']);
            expect(view.values.tags).toEqual(['optA', 'optB']);
            // User unchecks Option A
            const optACheckbox = view.querySelector('#input_optA');
            optACheckbox.checked = false;
            optACheckbox.dispatchEvent(new Event('change', { bubbles: true }));
            expect(lastDetail.value).toEqual(['optB']);
            expect(view.values.tags).toEqual(['optB']);
            document.body.removeChild(view);
        });
        it('dispatches valuesChange when segmented control option is clicked', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `??? frequency: segmented "Billing Cycle" options="monthly,quarterly,annual" default="monthly"`;
            view.values = { frequency: 'monthly' };
            let lastDetail = null;
            view.addEventListener('valuesChange', (e) => {
                lastDetail = e.detail;
            });
            const annualBtn = view.querySelector('#segmented_frequency_annual');
            expect(annualBtn).not.toBeNull();
            annualBtn.click();
            expect(lastDetail).not.toBeNull();
            expect(lastDetail.key).toBe('frequency');
            expect(lastDetail.value).toBe('annual');
            expect(view.values.frequency).toBe('annual');
            expect(annualBtn.getAttribute('data-selected')).toBe('true');
            document.body.removeChild(view);
        });
        it('dispatches valuesChange and updates inline code spans when segmented control option is clicked', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
??? environment: segmented "Target Deployment Fleet" options="Development,Staging,Production" default="Staging"

- **Target Environment**: \`{{environment}}\`
`.trim();
            // Verify default value is automatically populated into state
            expect(view.values.environment).toBe('Staging');
            const codeSpan = view.querySelector('code');
            expect(codeSpan).not.toBeNull();
            expect(codeSpan?.textContent).toBe('Staging');
            // Click 'Production' option button
            const prodBtn = view.querySelector('#segmented_environment_Production');
            expect(prodBtn).not.toBeNull();
            prodBtn.click();
            expect(view.values.environment).toBe('Production');
            const updatedCodeSpan = view.querySelector('code');
            expect(updatedCodeSpan?.textContent).toBe('Production');
            document.body.removeChild(view);
        });
        it('dispatches valuesChange when slider is moved', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `??? volume: slider "Volume Level" min=0 max=100 step=5 default=50`;
            view.values = { volume: 50 };
            let lastDetail = null;
            view.addEventListener('valuesChange', (e) => {
                lastDetail = e.detail;
            });
            const slider = view.querySelector('#input_volume');
            slider.value = '75';
            slider.dispatchEvent(new Event('input', { bubbles: true }));
            expect(lastDetail).not.toBeNull();
            expect(lastDetail.key).toBe('volume');
            expect(lastDetail.value).toBe(75);
            expect(view.values.volume).toBe(75);
            document.body.removeChild(view);
        });
    });
    describe('3. Action-Driven Two-Way State Mutations', () => {
        it('mutates state, emits valuesChange, and updates UI on action:set: and trigger: set:', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
[Increment Counter](action:set:counter=counter+1){primary}
[Reset](action:set:counter=0){ghost}

Current Count: {{counter}}
`.trim();
            view.values = { counter: 5 };
            const events = [];
            view.addEventListener('valuesChange', (e) => {
                events.push(e.detail);
            });
            // Click increment
            const incBtn = view.querySelector('.mdui-action-btn-primary');
            incBtn.click();
            expect(events.length).toBe(1);
            expect(events[0].key).toBe('counter');
            expect(events[0].value).toBe(6);
            expect(view.values.counter).toBe(6);
            expect(view.textContent).toContain('Current Count: 6');
            // Click reset
            const resetBtn = view.querySelector('.mdui-action-btn-ghost');
            resetBtn.click();
            expect(events.length).toBe(2);
            expect(events[1].key).toBe('counter');
            expect(events[1].value).toBe(0);
            expect(view.values.counter).toBe(0);
            expect(view.textContent).toContain('Current Count: 0');
            document.body.removeChild(view);
        });
        it('mutates boolean state on action:toggle:', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
[Toggle Panel](action:toggle:isPanelOpen){secondary}
Status: {{isPanelOpen}}
`.trim();
            view.values = { isPanelOpen: false };
            const toggleBtn = view.querySelector('.mdui-action-btn-secondary');
            toggleBtn.click();
            expect(view.values.isPanelOpen).toBe(true);
            expect(view.textContent).toContain('Status: true');
            toggleBtn.click();
            expect(view.values.isPanelOpen).toBe(false);
            expect(view.textContent).toContain('Status: false');
            document.body.removeChild(view);
        });
    });
    describe('4. Nested Object & Array Index Two-Way Binding', () => {
        it('synchronizes nested dot-notation paths between host and input', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
??? user.name: text "Name"
Welcome {{user.name}}!
`.trim();
            view.values = {
                user: { name: 'Margaret Hamilton' }
            };
            const nameInput = view.querySelector('#input_user\\.name');
            expect(nameInput.value).toBe('Margaret Hamilton');
            expect(view.textContent).toContain('Welcome Margaret Hamilton!');
            // User types new name
            nameInput.value = 'Grace Hopper';
            nameInput.dispatchEvent(new Event('input', { bubbles: true }));
            expect(view.values['user.name']).toBe('Grace Hopper');
            expect(view.values.user.name).toBe('Grace Hopper');
            expect(view.textContent).toContain('Welcome Grace Hopper!');
            document.body.removeChild(view);
        });
        it('synchronizes array item mutations in loop blocks', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
~~~ items as item
??? items[{{item.id}}].done: toggle "{{item.title}}"
~~~
`.trim();
            view.values = {
                items: [
                    { id: 'task-1', title: 'Task 1', done: false },
                    { id: 'task-2', title: 'Task 2', done: true }
                ]
            };
            const checkboxes = view.querySelectorAll('input[type="checkbox"]');
            expect(checkboxes.length).toBe(2);
            expect(checkboxes[0].checked).toBe(false);
            expect(checkboxes[1].checked).toBe(true);
            // Toggle Task 1
            checkboxes[0].checked = true;
            checkboxes[0].dispatchEvent(new Event('change', { bubbles: true }));
            const items = view.values.items;
            expect(items[0].done).toBe(true);
            expect(items[1].done).toBe(true);
            document.body.removeChild(view);
        });
    });
    describe('5. Focus and Cursor Preservation During Live Updates', () => {
        it('preserves input focus and cursor selection position during live re-rendering', async () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.content = `
??? liveText: text "Type here"
Echo: {{liveText}}
`.trim();
            view.values = { liveText: 'Hel' };
            const input = view.querySelector('#input_liveText');
            input.focus();
            input.setSelectionRange(3, 3);
            // Simulate typing 'l'
            input.value = 'Hell';
            input.setSelectionRange(4, 4);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            // After re-render, focus must still be on input_liveText and selection preserved
            const reRenderedInput = view.querySelector('#input_liveText');
            expect(document.activeElement).toBe(reRenderedInput);
            expect(reRenderedInput.selectionStart).toBe(4);
            expect(reRenderedInput.selectionEnd).toBe(4);
            document.body.removeChild(view);
        });
    });
});
//# sourceMappingURL=two-way-data-binding.test.js.map