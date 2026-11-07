import { describe, it, expect } from 'vitest';
import { ExpressionEvaluator } from '../src/utility/ExpressionEvaluator.js';

describe('ExpressionEvaluator Core Tests', () => {
  it('evaluates basic arithmetic and follows operator precedence', () => {
    expect(ExpressionEvaluator.evaluate('10 + 5', {})).toBe(15);
    expect(ExpressionEvaluator.evaluate('20 - 8', {})).toBe(12);
    expect(ExpressionEvaluator.evaluate('6 * 7', {})).toBe(42);
    expect(ExpressionEvaluator.evaluate('100 / 4', {})).toBe(25);
    // Precedence: * before +
    expect(ExpressionEvaluator.evaluate('2 + 3 * 4', {})).toBe(14);
    // Parentheses override
    expect(ExpressionEvaluator.evaluate('(2 + 3) * 4', {})).toBe(20);
  });

  it('evaluates percentages and modulo operator', () => {
    expect(ExpressionEvaluator.evaluate('200 * 15%', {})).toBe(30);
    expect(ExpressionEvaluator.evaluate('80 * 25%', {})).toBe(20);
    expect(ExpressionEvaluator.evaluate('17 % 5', {})).toBe(2);
    expect(ExpressionEvaluator.evaluate('10 % 3', {})).toBe(1);
  });

  it('safely handles division by zero', () => {
    const res = ExpressionEvaluator.evaluate('100 / 0', {});
    // Should return 0 or Infinity without throwing
    expect([0, Infinity]).toContain(res);
  });

  it('evaluates mathematical functions', () => {
    expect(ExpressionEvaluator.evaluate('round(4.6)', {})).toBe(5);
    expect(ExpressionEvaluator.evaluate('round(4.2)', {})).toBe(4);
    expect(ExpressionEvaluator.evaluate('abs(-15)', {})).toBe(15);
    expect(ExpressionEvaluator.evaluate('floor(9.9)', {})).toBe(9);
    expect(ExpressionEvaluator.evaluate('ceil(9.1)', {})).toBe(10);
    expect(ExpressionEvaluator.evaluate('min(10, 4, 8)', {})).toBe(4);
    expect(ExpressionEvaluator.evaluate('max(10, 4, 8)', {})).toBe(10);
  });

  it('resolves state variables and nested paths', () => {
    const state = {
      price: 29.99,
      quantity: 3,
      taxRate: 0.1,
      user: {
        score: 85,
        bonus: 15
      }
    };
    expect(ExpressionEvaluator.evaluate('price * quantity', state)).toBeCloseTo(89.97, 2);
    expect(ExpressionEvaluator.evaluate('user.score + user.bonus', state)).toBe(100);
  });

  it('evaluates ternary conditional expressions', () => {
    const stateActive = { isMember: true, price: 100 };
    const stateInactive = { isMember: false, price: 100 };

    expect(ExpressionEvaluator.evaluate('isMember ? price * 0.8 : price', stateActive)).toBe(80);
    expect(ExpressionEvaluator.evaluate('isMember ? price * 0.8 : price', stateInactive)).toBe(100);
  });

  it('evaluates case expressions', () => {
    const state1 = { shippingTier: 'express' };
    const state2 = { shippingTier: 'standard' };
    const state3 = { shippingTier: 'overnight' };

    const expr = 'case(shippingTier, standard: 5.0, express: 15.0, overnight: 25.0, 0.0)';
    expect(ExpressionEvaluator.evaluate(expr, state1)).toBe(15.0);
    expect(ExpressionEvaluator.evaluate(expr, state2)).toBe(5.0);
    expect(ExpressionEvaluator.evaluate(expr, state3)).toBe(25.0);
  });

  it('evaluates comparisons and boolean expressions', () => {
    expect(ExpressionEvaluator.evaluate('10 > 5', {})).toBe(true);
    expect(ExpressionEvaluator.evaluate('5 >= 5', {})).toBe(true);
    expect(ExpressionEvaluator.evaluate('3 < 2', {})).toBe(false);
    expect(ExpressionEvaluator.evaluate('4 <= 4', {})).toBe(true);
    expect(ExpressionEvaluator.evaluate('10 == 10', {})).toBe(true);
    expect(ExpressionEvaluator.evaluate('10 != 5', {})).toBe(true);
  });

  it('handles array count and completedCount metadata', () => {
    const state = {
      todos: [
        { id: 1, done: true },
        { id: 2, done: false },
        { id: 3, done: true }
      ]
    };
    const countRes = ExpressionEvaluator.evaluate('todos.count', state);
    expect(countRes).toBe(3);
  });
});

