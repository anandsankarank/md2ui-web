// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MarkdownView } from '../src/MarkdownView.js';
describe('Computed Expressions (@variable) & Retail Checkout / Todo Suite', () => {
    let view;
    beforeEach(() => {
        view = new MarkdownView();
        document.body.appendChild(view);
    });
    afterEach(() => {
        if (view && view.parentNode) {
            view.parentNode.removeChild(view);
        }
    });
    it('evaluates multi-variable math, case(), percentages, and totals from Checkout.mdui', () => {
        const checkoutSnippet = `
@checkoutStep(cart)
@shippingOption(shipGround)
@headphoneQty(1)
@headphonePrice(199.00)
@cableQty(1)
@cablePrice(29.00)
@walletQty(1)
@walletPrice(60.00)
@subtotal(headphonePrice * headphoneQty + cablePrice * cableQty + walletPrice * walletQty)
@shippingFee(case(shippingOption, shipExpress: 15.00, shipSameDay: 25.00, 0.00))
@tax(subtotal * 8.25%)
@total(subtotal + tax + shippingFee)
@itemCount(headphoneQty + cableQty + walletQty)
@shippingMethodName(case(shippingOption, shipExpress: 'Express Courier', shipSameDay: 'Same-Day Priority', 'Standard Ground'))

## Shopping Bag ({{itemCount}} items)
Subtotal: {{subtotal | currency}}
Shipping: {{shippingFee | currency}}
Tax: {{tax | currency}}
Total: {{total | currency}}
Method: {{shippingMethodName}}

### {{ total | currency }} {neutral}

[−](action:set:headphoneQty=headphoneQty - 1){ghost disabled="headphoneQty <= 1"}
[+](action:set:headphoneQty=headphoneQty + 1){ghost}
[Express](action:set:shippingOption='shipExpress'){ghost}
`.trim();
        view.content = checkoutSnippet;
        // Initial assertions
        // Subtotal: 199*1 + 29*1 + 60*1 = 288.00
        // Tax: 288 * 0.0825 = 23.76
        // Shipping: 0.00 (shipGround)
        // Total: 288 + 23.76 + 0 = 311.76
        // Item Count: 3
        expect(view.values.subtotal).toBe(288);
        expect(view.values.shippingFee).toBe(0);
        expect(view.values.tax).toBeCloseTo(23.76, 2);
        expect(view.values.total).toBeCloseTo(311.76, 2);
        expect(view.values.itemCount).toBe(3);
        expect(view.values.shippingMethodName).toBe('Standard Ground');
        expect(view.textContent).toContain('Shopping Bag (3 items)');
        expect(view.textContent).toContain('Subtotal: $288.00');
        expect(view.textContent).toContain('Shipping: $0.00');
        expect(view.textContent).toContain('Tax: $23.76');
        expect(view.textContent).toContain('Total: $311.76');
        expect(view.textContent).toContain('Method: Standard Ground');
        expect(view.querySelector('.mdui-metric-numeral')?.textContent).toBe('$311.76');
        // Decrement button should be disabled because headphoneQty <= 1
        const minusBtn = view.querySelector('button[data-disabled="true"], button:disabled');
        expect(minusBtn).not.toBeNull();
        expect(minusBtn.disabled).toBe(true);
        // Find and click the increment [+] button
        const buttons = Array.from(view.querySelectorAll('button'));
        const plusBtn = buttons.find(b => b.textContent?.trim() === '+');
        expect(plusBtn).not.toBeNull();
        plusBtn.click();
        // After incrementing headphoneQty:
        // headphoneQty: 2
        // subtotal: 199*2 + 29*1 + 60*1 = 487.00
        // tax: 487 * 0.0825 = 40.1775
        // shipping: 0.00
        // total: 487 + 40.1775 = 527.1775
        // itemCount: 4
        expect(view.values.headphoneQty).toBe(2);
        expect(view.values.subtotal).toBe(487);
        expect(view.values.tax).toBeCloseTo(40.1775, 2);
        expect(view.values.total).toBeCloseTo(527.1775, 2);
        expect(view.values.itemCount).toBe(4);
        expect(view.textContent).toContain('Shopping Bag (4 items)');
        expect(view.textContent).toContain('Subtotal: $487.00');
        expect(view.textContent).toContain('Tax: $40.18');
        expect(view.textContent).toContain('Total: $527.18');
        expect(view.querySelector('.mdui-metric-numeral')?.textContent).toBe('$527.18');
        // Decrement button should now be enabled because headphoneQty == 2 (> 1)
        const updatedMinusBtn = Array.from(view.querySelectorAll('button')).find(b => b.textContent?.trim() === '−');
        expect(updatedMinusBtn.disabled).toBe(false);
        // Switch shipping to Express
        const expressBtn = Array.from(view.querySelectorAll('button')).find(b => b.textContent?.includes('Express'));
        expressBtn.click();
        // shippingFee: 15.00
        // total: 487 + 40.1775 + 15 = 542.1775
        expect(view.values.shippingOption).toBe('shipExpress');
        expect(view.values.shippingFee).toBe(15);
        expect(view.values.total).toBeCloseTo(542.1775, 2);
        expect(view.values.shippingMethodName).toBe('Express Courier');
        expect(view.textContent).toContain('Shipping: $15.00');
        expect(view.textContent).toContain('Total: $542.18');
        expect(view.textContent).toContain('Method: Express Courier');
        expect(view.querySelector('.mdui-metric-numeral')?.textContent).toBe('$542.18');
    });
    it('evaluates ternary expressions, round(), and array count properties from Todo.mdui', () => {
        const todoSnippet = `
@tasks([
  { "id": "task-1", "title": "Implement multi-state switch", "isCompleted": true },
  { "id": "task-2", "title": "Implement computed variables", "isCompleted": false },
  { "id": "task-3", "title": "Verify comprehensive tests", "isCompleted": false }
])
@totalTasks(tasks.count)
@completedTasks(tasks.completedCount)
@pendingTasks(tasks.pendingCount)
@completionPercent(totalTasks > 0 ? round((completedTasks * 100) / totalTasks) : 0)

### {{ completedTasks }} / {{ totalTasks }} Tasks Done ({{ completionPercent }}%)
`.trim();
        view.content = todoSnippet;
        expect(view.values.totalTasks).toBe(3);
        expect(view.values.completedTasks).toBe(1);
        expect(view.values.pendingTasks).toBe(2);
        // 1 / 3 = 33.333% -> round -> 33
        expect(view.values.completionPercent).toBe(33);
        expect(view.textContent).toContain('1 / 3 Tasks Done (33%)');
        // Mutate task-2 to completed
        view.values = {
            ...view.values,
            tasks: [
                { id: 'task-1', title: 'Implement multi-state switch', isCompleted: true },
                { id: 'task-2', title: 'Implement computed variables', isCompleted: true },
                { id: 'task-3', title: 'Verify comprehensive tests', isCompleted: false }
            ]
        };
        // 2 / 3 = 66.666% -> round -> 67
        expect(view.values.completedTasks).toBe(2);
        expect(view.values.pendingTasks).toBe(1);
        expect(view.values.completionPercent).toBe(67);
        expect(view.textContent).toContain('2 / 3 Tasks Done (67%)');
    });
});
//# sourceMappingURL=checkout-computed.test.js.map