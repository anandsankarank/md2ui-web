// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import '../src/index.js';
import { MarkdownView } from '../src/MarkdownView.js';

describe('MarkdownView Form Validation Integration', () => {
  it('validates nested inputs inside cards and rows upon submit', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      jobTitle: '',
      password: '',
      confirmPassword: ''
    };

    view.content = `
::: card
#### Account Registration

??? jobTitle
typeOf: text
label: Job Title
required: "Job title is required."
rule: length < 3 -> "Job title must be at least 3 characters."
???

??? password
typeOf: password
label: Password
required: "Password is required."
rule: length < 8 -> "Password must be at least 8 characters."
???

??? confirmPassword
typeOf: password
label: Confirm Password
required: "Please confirm your password."
rule: confirmPassword != password -> "Passwords do not match."
???

::: row
!!! submitRegistration
trigger: submit: registrationForm
style: primary
---
Create Account
!!!
:::
:::
    `.trim();

    let submitDetail: any = null;
    view.addEventListener('submit', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });
    view.addEventListener('validationError', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });

    // Find and click the submit button
    const submitBtn = view.querySelector('button.mdui-action-btn') as HTMLButtonElement;
    expect(submitBtn).not.toBeNull();
    submitBtn.click();

    // Verify submit event payload
    expect(submitDetail).not.toBeNull();
    expect(submitDetail.valid).toBe(false);
    expect(submitDetail.errors['jobTitle']).toBe('Job title is required.');
    expect(submitDetail.errors['password']).toBe('Password is required.');
    expect(submitDetail.errors['confirmPassword']).toBe('Please confirm your password.');

    // Verify DOM error elements and invalid border classes
    const jobTitleWrapper = view.querySelector('#wrapper_jobTitle') as HTMLElement;
    const jobTitleInput = jobTitleWrapper.querySelector('.mdui-input-control') as HTMLInputElement;
    const jobTitleError = jobTitleWrapper.querySelector('.mdui-input-error') as HTMLElement;

    expect(jobTitleInput.classList.contains('mdui-input-invalid')).toBe(true);
    expect(jobTitleError).not.toBeNull();
    expect(jobTitleError.textContent).toBe('Job title is required.');

    // Simulate typing a valid jobTitle: should clear its error
    jobTitleInput.value = 'Senior iOS Engineer';
    jobTitleInput.dispatchEvent(new Event('input', { bubbles: true }));

    // Verify error was cleared on jobTitle
    expect(jobTitleInput.classList.contains('mdui-input-invalid')).toBe(false);

    document.body.removeChild(view);
  });

  it('supports scoped submit action: only validates specified variables', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      jobTitle: '',
      password: '',
      confirmPassword: ''
    };

    view.content = `
::: card
??? jobTitle
typeOf: text
label: Job Title
required: "Job title is required."
???

??? password
typeOf: password
label: Password
required: "Password is required."
???

!!! submitJobOnly
trigger: submit: registrationForm(jobTitle)
style: secondary
---
Validate Job Title Only
!!!
:::
    `.trim();

    let submitDetail: any = null;
    view.addEventListener('submit', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });
    view.addEventListener('validationError', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });

    const submitBtn = view.querySelector('button.mdui-action-btn') as HTMLButtonElement;
    submitBtn.click();

    expect(submitDetail).not.toBeNull();
    expect(submitDetail.valid).toBe(false);
    expect(submitDetail.errors['jobTitle']).toBe('Job title is required.');
    expect(submitDetail.errors['password']).toBeUndefined(); // password was outside scoped submit!

    document.body.removeChild(view);
  });

  it('validates multi-container group selections (min 2, max 3)', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      skills: ['swift'] // Only 1 skill selected
    };

    view.content = `
::: card
??? swift "Swift" selections group:skills style:card rule="empty(skills) -> 'Please select at least one skill.'" rule="length(skills) < 2 -> 'Please select at least 2 skills.'" rule="length(skills) > 3 -> 'You can select at most 3 skills.'"
??? kotlin "Kotlin" selections group:skills style:card
??? go "Go" selections group:skills style:card
??? rust "Rust" selections group:skills style:card

[Save Selected Skills](submit:skillsForm(skills)){primary}
:::
    `.trim();

    let submitDetail: any = null;
    view.addEventListener('submit', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });
    view.addEventListener('validationError', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });

    const actionLink = view.querySelector('.mdui-action-btn-primary') as HTMLElement;
    actionLink.click();

    expect(submitDetail).not.toBeNull();
    expect(submitDetail.valid).toBe(false);
    expect(submitDetail.errors['swift']).toBe('Please select at least 2 skills.');

    // Now select 2 skills: ['swift', 'kotlin']
    view.values = { skills: ['swift', 'kotlin'] };
    actionLink.click();

    expect(submitDetail.valid).toBe(true);
    expect(Object.keys(submitDetail.errors).length).toBe(0);

    // Now select 4 skills: ['swift', 'kotlin', 'go', 'rust']
    view.values = { skills: ['swift', 'kotlin', 'go', 'rust'] };
    actionLink.click();

    expect(submitDetail.valid).toBe(false);
    expect(submitDetail.errors['swift']).toBe('You can select at most 3 skills.');

    document.body.removeChild(view);
  });

  it('validates cross-field relative length (e.g. bio longer than job title)', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      jobTitle: 'Principal Systems Architect',
      bio: 'Short bio'
    };

    view.content = `
::: card
??? jobTitle: text "Job Title" required
??? bio
typeOf: textarea
label: Professional Bio
required: "Bio is required."
rule: length <= length(jobTitle) -> "Bio must be longer than your job title."
???

!!! saveProfile
trigger: submit: profileForm
---
Save Profile
!!!
:::
    `.trim();

    let submitDetail: any = null;
    view.addEventListener('submit', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });
    view.addEventListener('validationError', (e: Event) => {
      submitDetail = (e as CustomEvent).detail;
    });

    const submitBtn = view.querySelector('button.mdui-action-btn') as HTMLButtonElement;
    submitBtn.click();

    expect(submitDetail.valid).toBe(false);
    expect(submitDetail.errors['bio']).toBe('Bio must be longer than your job title.');

    // Now update bio to be longer than job title
    view.values = {
      jobTitle: 'Principal Systems Architect',
      bio: 'I am an experienced principal systems architect with over 15 years in distributed systems.'
    };
    submitBtn.click();

    expect(submitDetail.valid).toBe(true);
    expect(Object.keys(submitDetail.errors).length).toBe(0);

    document.body.removeChild(view);
  });

  it('validates required agreement toggle and programmatic validateForm API', async () => {
    const view = new MarkdownView();
    document.body.appendChild(view);

    view.values = {
      termsAccepted: false
    };

    view.content = `
??? termsAccepted: toggle "I agree to Terms & Conditions" required="You must accept the terms to continue."
    `.trim();

    // Call public validateForm API directly
    const res1 = view.validateForm();
    expect(res1.valid).toBe(false);
    expect(res1.errors['termsAccepted']).toBe('You must accept the terms to continue.');

    // Check DOM error display
    const wrapper = view.querySelector('#wrapper_termsAccepted') as HTMLElement;
    expect(wrapper).not.toBeNull();
    const errorEl = wrapper.querySelector('.mdui-input-error') as HTMLElement;
    expect(errorEl).not.toBeNull();
    expect(errorEl.textContent).toBe('You must accept the terms to continue.');

    // Accept terms
    view.values = { termsAccepted: true };
    const res2 = view.validateForm();
    expect(res2.valid).toBe(true);
    expect(Object.keys(res2.errors).length).toBe(0);

    document.body.removeChild(view);
  });
});
