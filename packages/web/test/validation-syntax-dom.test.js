// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import '../src/index.js';
import { MarkdownView } from '../src/MarkdownView.js';
describe('SYNTAX.md DOM & UI Form Validation Specification Test Suite', () => {
    // =========================================================================
    // 1. Error Display Behavior (§Error Display Behavior, lines 3872-3878)
    // =========================================================================
    describe('1. Error Display Behavior', () => {
        it('SYNTAX.md: On submit failure, .mdui-input-invalid is added to control, .mdui-input-error displays first failing rule message, and submit is blocked (valid=false)', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = {
                fullName: '',
                age: 15
            };
            view.content = `
::: card
??? fullName: text "Full Name" required="Full name is required."
??? age
typeOf: number
label: Age
required: "Age is required."
rule: age < 18 -> "Must be at least 18 years old to register."
rule: age > 120 -> "Please enter a valid age."
???

!!! registerBtn
trigger: submit: registrationForm
style: primary
---
Register
!!!
:::
      `.trim();
            let submitDetail = null;
            view.addEventListener('submit', (e) => {
                submitDetail = e.detail;
            });
            const submitBtn = view.querySelector('button.mdui-action-btn');
            expect(submitBtn).not.toBeNull();
            submitBtn.click();
            // Submit blocked with valid=false and error map
            expect(submitDetail).not.toBeNull();
            expect(submitDetail.valid).toBe(false);
            expect(submitDetail.errors['fullName']).toBe('Full name is required.');
            expect(submitDetail.errors['age']).toBe('Must be at least 18 years old to register.');
            // Check fullName DOM elements: input has .mdui-input-invalid, error element exists with message
            const nameWrapper = view.querySelector('#wrapper_fullName');
            expect(nameWrapper).not.toBeNull();
            const nameInput = nameWrapper.querySelector('.mdui-input-control');
            expect(nameInput.classList.contains('mdui-input-invalid')).toBe(true);
            const nameError = nameWrapper.querySelector('.mdui-input-error');
            expect(nameError).not.toBeNull();
            expect(nameError.textContent).toBe('Full name is required.');
            expect(nameError.style.display).not.toBe('none');
            // Check age DOM elements: failing rule 1 error is displayed ("Must be at least 18...")
            const ageWrapper = view.querySelector('#wrapper_age');
            const ageInput = ageWrapper.querySelector('.mdui-input-control');
            expect(ageInput.classList.contains('mdui-input-invalid')).toBe(true);
            const ageError = ageWrapper.querySelector('.mdui-input-error');
            expect(ageError.textContent).toBe('Must be at least 18 years old to register.');
            document.body.removeChild(view);
        });
        it('SYNTAX.md: On successful validation, submit fires with valid=true and errors empty', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = {
                fullName: 'Jane Doe',
                age: 25
            };
            view.content = `
::: card
??? fullName: text "Full Name" required="Full name is required."
??? age: number "Age" rule="age < 18 -> 'Must be at least 18.'"
!!! registerBtn
trigger: submit: registrationForm
---
Register
!!!
:::
      `.trim();
            let submitDetail = null;
            view.addEventListener('submit', (e) => {
                submitDetail = e.detail;
            });
            const submitBtn = view.querySelector('button.mdui-action-btn');
            submitBtn.click();
            expect(submitDetail.valid).toBe(true);
            expect(Object.keys(submitDetail.errors).length).toBe(0);
            expect(view.querySelector('.mdui-input-invalid')).toBeNull();
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 2. Live Clearing on User Interaction (SYNTAX.md lines 3423 & 3878)
    // =========================================================================
    describe('2. Live Error Clearing on User Interaction', () => {
        it('SYNTAX.md: When the user interacts with or modifies a field, errors clear automatically', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = {
                email: ''
            };
            view.content = `
??? email: email "Email Address" required="Email is mandatory."
!!! submitBtn
trigger: submit: testForm
---
Submit
!!!
      `.trim();
            const submitBtn = view.querySelector('button.mdui-action-btn');
            submitBtn.click();
            const wrapper = view.querySelector('#wrapper_email');
            const control = wrapper.querySelector('.mdui-input-control');
            const error = wrapper.querySelector('.mdui-input-error');
            expect(control.classList.contains('mdui-input-invalid')).toBe(true);
            expect(error.textContent).toBe('Email is mandatory.');
            // User types into the input field
            control.value = 'user@example.com';
            control.dispatchEvent(new Event('input', { bubbles: true }));
            // Invalid class and error text are cleared immediately
            expect(control.classList.contains('mdui-input-invalid')).toBe(false);
            expect(error.textContent).toBe('');
            expect(error.style.display).toBe('none');
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 3. Form Submit Scoping (§Form Submit Scoping, lines 3845-3870)
    // =========================================================================
    describe('3. Form Submit Scoping', () => {
        it('SYNTAX.md: Scoped Field Submit submit:formId(field1, field2) only validates specified fields; other fields skipped', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = {
                step1Name: '',
                step1Email: '',
                step2CreditCard: '' // step 2 field is empty, but outside scope
            };
            view.content = `
::: card
#### Step 1: Personal Details
??? step1Name: text "Full Name" required="Name required."
??? step1Email: email "Email Address" required="Email required."
??? step2CreditCard: text "Card Number" required="Card required."

!!! nextStepBtn
trigger: submit: wizardStep1(step1Name, step1Email)
style: primary
---
Next Step →
!!!
:::
      `.trim();
            let submitDetail = null;
            view.addEventListener('submit', (e) => {
                submitDetail = e.detail;
            });
            const nextBtn = view.querySelector('button.mdui-action-btn');
            nextBtn.click();
            // Only step1 fields should be in errors
            expect(submitDetail.valid).toBe(false);
            expect(submitDetail.errors['step1Name']).toBe('Name required.');
            expect(submitDetail.errors['step1Email']).toBe('Email required.');
            expect(submitDetail.errors['step2CreditCard']).toBeUndefined();
            // step2 field DOM control must NOT have .mdui-input-invalid
            const step2Wrapper = view.querySelector('#wrapper_step2CreditCard');
            const step2Control = step2Wrapper.querySelector('.mdui-input-control');
            expect(step2Control.classList.contains('mdui-input-invalid')).toBe(false);
            // Now fill step 1 fields:
            view.values = {
                step1Name: 'Alice Smith',
                step1Email: 'alice@example.com',
                step2CreditCard: ''
            };
            nextBtn.click();
            // Step 1 scoped submit is now completely valid!
            expect(submitDetail.valid).toBe(true);
            expect(Object.keys(submitDetail.errors).length).toBe(0);
            document.body.removeChild(view);
        });
        it('SYNTAX.md: Scoped Field Submit via variables: field1, field2 attribute on action button', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = {
                title: '',
                summary: ''
            };
            view.content = `
??? title: text "Article Title" required="Title is required."
??? summary: textarea "Summary" required="Summary is required."

!!! saveTitleOnly
trigger: submit: draftForm
variables: title
---
Save Title Only
!!!
      `.trim();
            let submitDetail = null;
            view.addEventListener('submit', (e) => {
                submitDetail = e.detail;
            });
            const btn = view.querySelector('button.mdui-action-btn');
            btn.click();
            expect(submitDetail.valid).toBe(false);
            expect(submitDetail.errors['title']).toBe('Title is required.');
            expect(submitDetail.errors['summary']).toBeUndefined(); // summary was not in variables
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 4. Nested Input Collection across Layout Groups
    // =========================================================================
    describe('4. Nested Layout Input Collection', () => {
        it('SYNTAX.md: Recursively collects and validates inputs inside cards, rows, columns, and auto groups', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = {
                cardInput: '',
                rowInput1: '',
                rowInput2: ''
            };
            view.content = `
::: card
#### Nested Layout Container
??? cardInput: text "Card Input" required="Card input required."

::: row
??? rowInput1: text "Row 1" required="Row 1 required."
??? rowInput2: text "Row 2" required="Row 2 required."
:::

!!! submitAll
trigger: submit: nestedForm
---
Submit All
!!!
:::
      `.trim();
            let submitDetail = null;
            view.addEventListener('submit', (e) => {
                submitDetail = e.detail;
            });
            const btn = view.querySelector('button.mdui-action-btn');
            btn.click();
            expect(submitDetail.valid).toBe(false);
            expect(submitDetail.errors['cardInput']).toBe('Card input required.');
            expect(submitDetail.errors['rowInput1']).toBe('Row 1 required.');
            expect(submitDetail.errors['rowInput2']).toBe('Row 2 required.');
            expect(view.querySelector('#wrapper_cardInput .mdui-input-control')?.classList.contains('mdui-input-invalid')).toBe(true);
            expect(view.querySelector('#wrapper_rowInput1 .mdui-input-control')?.classList.contains('mdui-input-invalid')).toBe(true);
            expect(view.querySelector('#wrapper_rowInput2 .mdui-input-control')?.classList.contains('mdui-input-invalid')).toBe(true);
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 5. Notes Block Presentation (SYNTAX.md lines 3460-3486)
    // =========================================================================
    describe('5. Notes Block Presentation', () => {
        it('SYNTAX.md: Notes block content renders below the field without interfering with error elements', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            view.values = {
                secretCode: ''
            };
            view.content = `
??? secretCode
typeOf: text
label: Secret Code
required: "Secret code is required."
---
Enter the 6-character code printed on your voucher.
???

!!! checkBtn
trigger: submit: voucherForm
---
Check Voucher
!!!
      `.trim();
            const wrapper = view.querySelector('#wrapper_secretCode');
            expect(wrapper).not.toBeNull();
            const notesEl = wrapper.querySelector('.mdui-input-notes');
            expect(notesEl).not.toBeNull();
            expect(notesEl.textContent).toContain('Enter the 6-character code printed on your voucher.');
            // Click submit to trigger validation error
            const btn = view.querySelector('button.mdui-action-btn');
            btn.click();
            // Error element exists alongside notes element
            const errorEl = wrapper.querySelector('.mdui-input-error');
            expect(errorEl).not.toBeNull();
            expect(errorEl.textContent).toBe('Secret code is required.');
            expect(notesEl.textContent).toContain('Enter the 6-character code printed on your voucher.');
            document.body.removeChild(view);
        });
    });
    // =========================================================================
    // 6. Dynamic Conditional Disabled State (SYNTAX.md lines 2733-2751)
    // =========================================================================
    describe('6. Dynamic Conditional Disabled State (disabled:<expr>)', () => {
        it('SYNTAX.md: disabled:<expr> dynamically disables field when expression evaluates to true', () => {
            const view = new MarkdownView();
            document.body.appendChild(view);
            // Initially hasLicense is false -> licenseNumber should be disabled
            view.values = {
                hasLicense: false,
                licenseNumber: ''
            };
            view.content = `
??? hasLicense: toggle "Do you have a driving license?" default=false
??? licenseNumber: text "License Number" disabled:!hasLicense
      `.trim();
            let licenseInput = view.querySelector('#wrapper_licenseNumber input');
            expect(licenseInput.disabled).toBe(true);
            // User turns on license toggle
            view.values = {
                hasLicense: true,
                licenseNumber: ''
            };
            licenseInput = view.querySelector('#wrapper_licenseNumber input');
            expect(licenseInput.disabled).toBe(false);
            document.body.removeChild(view);
        });
    });
});
//# sourceMappingURL=validation-syntax-dom.test.js.map