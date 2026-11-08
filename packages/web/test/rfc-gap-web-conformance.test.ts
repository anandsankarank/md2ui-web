// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import '../src/index.js';
import { MarkdownView } from '../src/MarkdownView.js';

describe('RFC.md Web Conformance Gap Verifications', () => {
  it('collects and validates form inputs declared in conditional else and switch case arms (RFC §4.5.2, §5.6.1)', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      isBusinessUser: false,
      signupMode: 'custom',
      vatNumber: '',
      customTaxId: ''
    };

    view.content = `
||| isBusinessUser
??? companyName "Company Name" required
else:
??? vatNumber "Personal VAT / ID" required
|||

||| switch signupMode
case standard:
??? standardId "Standard ID" required
case custom:
??? customTaxId "Custom Tax ID" required
default:
??? fallbackId "Fallback ID" required
|||

[Submit Registration](submit: signupForm){primary}
    `.trim();

    // Call validateForm directly
    const res = view.validateForm();
    expect(res.valid).toBe(false);

    // Inputs in else: and switch case: must be present in validation errors!
    expect(res.errors['vatNumber']).toBeDefined();
    expect(res.errors['customTaxId']).toBeDefined();

    document.body.removeChild(view);
  });

  it('aborts chained action trigger sequence on submit validation failure (RFC §8.2, Appendix B #12)', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      step: 1,
      fullName: ''
    };

    view.content = `
??? fullName "Full Name" required: "Name is required"

[Next Step](action:submit; set: step = 2){primary}
    `.trim();

    let submitDetail: any = null;
    let validationErrorDetail: any = null;
    view.addEventListener('submit', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });
    view.addEventListener('validationError', (e: Event) => {
      validationErrorDetail = (e as CustomEvent).detail;
    });

    const nextBtn = view.querySelector('button.mdui-action-btn') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();

    // Click button with invalid form
    nextBtn.click();

    expect(submitDetail).toBeNull();
    expect(validationErrorDetail).not.toBeNull();
    expect(validationErrorDetail.valid).toBe(false);
    expect(validationErrorDetail.errors['fullName']).toBeDefined();

    // Step MUST NOT have advanced to 2 because submit failed validation!
    expect(view.values['step']).toBe(1);

    // Now satisfy the input and click again
    view.values = { ...view.values, fullName: 'Alice Johnson' };
    view.content = view.content; // re-render with updated value

    const nextBtn2 = view.querySelector('button.mdui-action-btn') as HTMLButtonElement;
    nextBtn2.click();

    // Now validation succeeds, submit event fires, and step advances to 2
    expect(submitDetail).not.toBeNull();
    expect(submitDetail.valid).toBe(true);
    expect(view.values['step']).toBe(2);

    document.body.removeChild(view);
  });

  it('injects loop-metadata.* variables during loop iteration (RFC §5.5.2, §6.4)', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      items: [
        { name: 'First' },
        { name: 'Second' },
        { name: 'Third' }
      ]
    };

    view.content = `
~~~ items as item
Item {{loop-metadata.index1}} of {{loop-metadata.count}}: {{item.name}} (isFirst: {{loop-metadata.isFirst}}, isLast: {{loop-metadata.isLast}})
~~~
    `.trim();

    const text = view.textContent || '';
    expect(text).toContain('Item 1 of 3: First (isFirst: true, isLast: false)');
    expect(text).toContain('Item 2 of 3: Second (isFirst: false, isLast: false)');
    expect(text).toContain('Item 3 of 3: Third (isFirst: false, isLast: true)');

    document.body.removeChild(view);
  });
});
