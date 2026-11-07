// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { MarkdownView } from '../src/MarkdownView.js';

describe('Web Array Action Engine & Reactive State Mutations', () => {
  it('inserts object record with dynamic uuid() and interpolated state', () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.content = `
[Add Item](action:insert:items={id: uuid(), title: "$newItemTitle", done: false})
`.trim();

    view.values = {
      newItemTitle: 'Ship architectural conformance suite',
      items: [
        { id: 'item-1', title: 'Write unit tests', done: true }
      ]
    };

    const actionBtn = view.querySelector('button') as HTMLButtonElement;
    expect(actionBtn).not.toBeNull();
    actionBtn.click();

    const updatedItems = view.values.items as any[];
    expect(updatedItems.length).toBe(2);
    expect(updatedItems[0].id).toBe('item-1');
    expect(updatedItems[1].title).toBe('Ship architectural conformance suite');
    expect(updatedItems[1].done).toBe(false);
    expect(typeof updatedItems[1].id).toBe('string');
    expect(updatedItems[1].id.length).toBeGreaterThan(10);

    document.body.removeChild(view);
  });

  it('inserts record with dynamic now() timestamp', () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.content = `
[Log Event](action:insert:events={id: uuid(), createdAt: now(), message: "Deploy finished"})
`.trim();

    view.values = {
      events: []
    };

    const actionBtn = view.querySelector('button') as HTMLButtonElement;
    actionBtn.click();

    const updatedEvents = view.values.events as any[];
    expect(updatedEvents.length).toBe(1);
    expect(updatedEvents[0].message).toBe('Deploy finished');
    expect(typeof updatedEvents[0].createdAt).toBe('string');
    // ISO string validation (e.g. 2026-...)
    expect(new Date(updatedEvents[0].createdAt).getTime()).not.toBeNaN();

    document.body.removeChild(view);
  });

  it('removes item from array by id and by index', () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.content = `
[Remove Item 2](action:delete:tasks[task-2])
[Remove First Item](action:delete:tasks[0])
`.trim();

    view.values = {
      tasks: [
        { id: 'task-1', title: 'Task One' },
        { id: 'task-2', title: 'Task Two' },
        { id: 'task-3', title: 'Task Three' }
      ]
    };

    const buttons = view.querySelectorAll('button');
    expect(buttons.length).toBe(2);

    // 1. Remove task-2 by ID
    buttons[0].click();
    let tasks = view.values.tasks as any[];
    expect(tasks.length).toBe(2);
    expect(tasks.map(t => t.id)).toEqual(['task-1', 'task-3']);

    // 2. Remove first item by index 0
    buttons[1].click();
    tasks = view.values.tasks as any[];
    expect(tasks.length).toBe(1);
    expect(tasks[0].id).toBe('task-3');

    document.body.removeChild(view);
  });

  it('toggles array item property via bracketed path notation', () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.content = `
[Toggle Task 1](action:toggle:tasks[task-1].isDone)
`.trim();

    view.values = {
      tasks: [
        { id: 'task-1', isDone: false }
      ]
    };

    const toggleBtn = view.querySelector('button') as HTMLButtonElement;
    toggleBtn.click();

    const tasks = view.values.tasks as any[];
    expect(tasks[0].isDone).toBe(true);

    // Toggle again -> back to false
    toggleBtn.click();
    expect((view.values.tasks as any[])[0].isDone).toBe(false);

    document.body.removeChild(view);
  });

  it('executes chained compound actions (insert and set reset)', () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.content = `
[Add & Clear](action:insert:notes={id: uuid(), text: "$currentNote"}; set: currentNote="")
`.trim();

    view.values = {
      currentNote: 'Antigravity architectural parity achieved',
      notes: []
    };

    const actionBtn = view.querySelector('button') as HTMLButtonElement;
    actionBtn.click();

    const notes = view.values.notes as any[];
    expect(notes.length).toBe(1);
    expect(notes[0].text).toBe('Antigravity architectural parity achieved');
    expect(view.values.currentNote).toBe('');

    document.body.removeChild(view);
  });

  it('clears state variables with clear action trigger', () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.content = `
[Clear Search](action:clear:searchQuery)
`.trim();

    view.values = {
      searchQuery: 'Kotlin and TypeScript parity'
    };

    const actionBtn = view.querySelector('button') as HTMLButtonElement;
    actionBtn.click();

    expect(view.values.searchQuery).toBeUndefined();

    document.body.removeChild(view);
  });
});

