import { describe, it, expect } from 'vitest';
import { TemplateInterpolator } from '../src/utility/TemplateInterpolator.js';

describe('TemplateInterpolator Core Tests', () => {
  it('interpolates simple variables and nested property paths', () => {
    const state = {
      name: 'Alice',
      user: {
        profile: {
          role: 'Administrator'
        }
      }
    };
    expect(TemplateInterpolator.interpolate('Hello, {{ name }}!', state)).toBe('Hello, Alice!');
    expect(TemplateInterpolator.interpolate('Role: {{ user.profile.role }}', state)).toBe('Role: Administrator');
  });

  it('supports fallback defaults when variable is missing or empty', () => {
    const state = {
      greeting: ''
    };
    expect(TemplateInterpolator.interpolate('Hello, {{ nickname | Guest }}!', state)).toBe('Hello, Guest!');
    expect(TemplateInterpolator.interpolate('{{ greeting | Welcome! }}', state)).toBe('Welcome!');
  });

  it('formats numbers and currencies with filters', () => {
    const state = {
      subtotal: 1249.5,
      visitors: 85240
    };
    expect(TemplateInterpolator.interpolate('{{ subtotal | currency }}', state)).toBe('$1,249.50');
    expect(TemplateInterpolator.interpolate('{{ subtotal | currency:€ }}', state)).toBe('€1,249.50');
    expect(TemplateInterpolator.interpolate('{{ visitors | number }}', state)).toBe('85,240');
  });

  it('formats percentages and string case transformations', () => {
    const state = {
      taxRate: 8.25,
      headline: 'breaking news today'
    };
    expect(TemplateInterpolator.interpolate('{{ taxRate | percent }}', state)).toBe('8.3%');
    expect(TemplateInterpolator.interpolate('{{ headline | uppercase }}', state)).toBe('BREAKING NEWS TODAY');
    expect(TemplateInterpolator.interpolate('{{ headline | capitalize }}', state)).toBe('Breaking news today');
    expect(TemplateInterpolator.interpolate('{{ "LOUD" | lowercase }}', state)).toBe('loud');
  });

  it('formats arrays with list filter', () => {
    const state = {
      tags: ['electronics', 'gadgets', 'sale']
    };
    expect(TemplateInterpolator.interpolate('Tags: {{ tags | list }}', state)).toBe('Tags: electronics, gadgets, sale');
  });

  it('evaluates arithmetic expressions directly inside template delimiters', () => {
    const state = {
      price: 19.99,
      qty: 3
    };
    expect(TemplateInterpolator.interpolate('Total: {{ price * qty | currency }}', state)).toBe('Total: $59.97');
  });

  it('handles multiple interpolations in a single document string', () => {
    const state = {
      customer: 'Bob',
      itemsCount: 4,
      total: 82.50
    };
    const template = 'Customer {{ customer }} ordered {{ itemsCount }} items for {{ total | currency }}.';
    expect(TemplateInterpolator.interpolate(template, state))
      .toBe('Customer Bob ordered 4 items for $82.50.');
  });
});

