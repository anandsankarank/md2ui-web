// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MarkdownView } from '../src/MarkdownView.js';
import { MarkdownConditionalView } from '../src/components/MarkdownConditionalView.js';

describe('Web Timer Lifecycle & Timed State Transitions', () => {
  let view: MarkdownView;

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

  it('triggers timed state transition after specified milliseconds', () => {
    view.content = `
||| switch loadStep
case start:
after: 250ms -> done
::: card
### Loading Data
Please wait...
:::

case done:
::: card
### All Data Loaded
Ready to view.
:::
|||
`.trim();

    view.values = { loadStep: 'start' };
    expect(view.textContent).toContain('Loading Data');
    expect(view.textContent).not.toContain('All Data Loaded');

    // Advance 100ms: still in 'start'
    vi.advanceTimersByTime(100);
    expect(view.values.loadStep).toBe('start');
    expect(view.textContent).toContain('Loading Data');

    // Advance remaining 150ms: transitions to 'done'
    vi.advanceTimersByTime(150);
    expect(view.values.loadStep).toBe('done');
    expect(view.textContent).toContain('All Data Loaded');
  });

  it('triggers timed state transition declared in seconds (e.g. 1s -> completed)', () => {
    view.content = `
||| switch syncStatus
case syncing:
after: 1s -> synced
::: card
Syncing in progress...
:::

case synced:
::: card
Sync Completed Successfully
:::
|||
`.trim();

    view.values = { syncStatus: 'syncing' };
    expect(view.textContent).toContain('Syncing in progress...');

    vi.advanceTimersByTime(999);
    expect(view.values.syncStatus).toBe('syncing');

    vi.advanceTimersByTime(1);
    expect(view.values.syncStatus).toBe('synced');
    expect(view.textContent).toContain('Sync Completed Successfully');
  });

  it('cancels pending timer when host manually changes state before timeout fires', () => {
    view.content = `
||| switch uploadState
case uploading:
after: 500ms -> done
::: card
Uploading file...
:::

case error:
::: card
Upload cancelled by user
:::

case done:
::: card
Upload finished
:::
|||
`.trim();

    view.values = { uploadState: 'uploading' };
    expect(view.textContent).toContain('Uploading file...');

    // Host manually changes to error before 500ms
    vi.advanceTimersByTime(200);
    view.values = { uploadState: 'error' };
    expect(view.textContent).toContain('Upload cancelled by user');

    // Advance well past 500ms
    vi.advanceTimersByTime(600);
    // Should NOT transition to done!
    expect(view.values.uploadState).toBe('error');
    expect(view.textContent).toContain('Upload cancelled by user');
    expect(view.textContent).not.toContain('Upload finished');
  });

  it('clears all active timers via MarkdownConditionalView.clearTimers()', () => {
    view.content = `
||| switch phase
case phase1:
after: 300ms -> phase2
Phase 1 Active

case phase2:
Phase 2 Active
|||
`.trim();

    view.values = { phase: 'phase1' };
    expect(view.textContent).toContain('Phase 1 Active');

    // Clear timers before timeout expires
    MarkdownConditionalView.clearTimers();
    vi.advanceTimersByTime(500);

    // Remains in phase1 because timer was cleared
    expect(view.values.phase).toBe('phase1');
    expect(view.textContent).toContain('Phase 1 Active');
  });

  it('sets accessibility announce attribute and aria-live polite on timed switch branch', () => {
    view.content = `
||| switch alertState
case alert:
announce: "High latency detected on gateway"
after: 100ms -> normal
::: card
Alert Active
:::

case normal:
::: card
Normal Operation
:::
|||
`.trim();

    view.values = { alertState: 'alert' };
    const switchEl = view.querySelector('.mdui-switch-block');
    expect(switchEl).not.toBeNull();
    expect(switchEl?.getAttribute('aria-live')).toBe('polite');
    expect(switchEl?.getAttribute('data-announced')).toBe('High latency detected on gateway');
  });
});

