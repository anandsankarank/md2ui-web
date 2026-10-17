import { describe, it, expect } from 'vitest';
import { MarkdownRuleExprParser, evaluateRuleExpr, MarkdownInputParser, MarkdownValidationEngine } from '../src/index.js';
describe('Form Validation Engine (SYNTAX.md §Form Validation)', () => {
    describe('Rule Expression Parser & Evaluator', () => {
        it('evaluates bare empty and empty(field) for strings, arrays, and undefined', () => {
            const exprBare = MarkdownRuleExprParser.parse('empty');
            expect(evaluateRuleExpr(exprBare, { jobTitle: '' }, 'jobTitle')).toBe(true);
            expect(evaluateRuleExpr(exprBare, { jobTitle: 'Developer' }, 'jobTitle')).toBe(false);
            expect(evaluateRuleExpr(exprBare, {}, 'jobTitle')).toBe(true);
            const exprField = MarkdownRuleExprParser.parse('empty(skills)');
            expect(evaluateRuleExpr(exprField, { skills: [] })).toBe(true);
            expect(evaluateRuleExpr(exprField, { skills: ['swift'] })).toBe(false);
            expect(evaluateRuleExpr(exprField, {})).toBe(true);
            const exprNot = MarkdownRuleExprParser.parse('!empty(skills)');
            expect(evaluateRuleExpr(exprNot, { skills: ['swift'] })).toBe(true);
            expect(evaluateRuleExpr(exprNot, { skills: [] })).toBe(false);
        });
        it('evaluates string and array length comparisons (<, >, <=, >=, ==, !=)', () => {
            // Current field implicit length
            const lt3 = MarkdownRuleExprParser.parse('length < 3');
            expect(evaluateRuleExpr(lt3, { jobTitle: 'Hi' }, 'jobTitle')).toBe(true); // length 2 < 3 -> fails
            expect(evaluateRuleExpr(lt3, { jobTitle: 'Dev' }, 'jobTitle')).toBe(false); // length 3 < 3 -> false
            const gt10 = MarkdownRuleExprParser.parse('length > 10');
            expect(evaluateRuleExpr(gt10, { bio: 'A very long biography text' }, 'bio')).toBe(true);
            expect(evaluateRuleExpr(gt10, { bio: 'Short' }, 'bio')).toBe(false);
            // Explicit target field length on array
            const skillsMin2 = MarkdownRuleExprParser.parse('length(skills) < 2');
            expect(evaluateRuleExpr(skillsMin2, { skills: ['swift'] })).toBe(true);
            expect(evaluateRuleExpr(skillsMin2, { skills: ['swift', 'kotlin'] })).toBe(false);
            const skillsMax3 = MarkdownRuleExprParser.parse('length(skills) > 3');
            expect(evaluateRuleExpr(skillsMax3, { skills: ['swift', 'kotlin', 'go', 'rust'] })).toBe(true);
            expect(evaluateRuleExpr(skillsMax3, { skills: ['swift', 'kotlin', 'go'] })).toBe(false);
        });
        it('evaluates cross-field length comparison: length <= length(otherField)', () => {
            const crossLen = MarkdownRuleExprParser.parse('length <= length(jobTitle)');
            expect(evaluateRuleExpr(crossLen, { bio: 'Short', jobTitle: 'Senior Product Designer' }, 'bio')).toBe(true); // 5 <= 23 -> true (fails)
            expect(evaluateRuleExpr(crossLen, { bio: 'A long biography that exceeds job title', jobTitle: 'Designer' }, 'bio')).toBe(false); // 39 <= 8 -> false (passes)
        });
        it('evaluates regex matches and !matches', () => {
            const regexRule = MarkdownRuleExprParser.parse('!matches("^[a-zA-Z ]+$")');
            expect(evaluateRuleExpr(regexRule, { jobTitle: 'iOS Dev 123' }, 'jobTitle')).toBe(true); // contains digits -> fails
            expect(evaluateRuleExpr(regexRule, { jobTitle: 'iOS Developer' }, 'jobTitle')).toBe(false); // valid letters/spaces -> passes
        });
        it('evaluates empty-safe regex mismatch field~!=pattern', () => {
            const rule = MarkdownRuleExprParser.parse('jobTitle~!=^[a-zA-Z ]+$');
            expect(evaluateRuleExpr(rule, { jobTitle: '' }, 'jobTitle')).toBe(false); // empty field passes
            expect(evaluateRuleExpr(rule, { jobTitle: '123' }, 'jobTitle')).toBe(true); // invalid fails
            expect(evaluateRuleExpr(rule, { jobTitle: 'Valid Title' }, 'jobTitle')).toBe(false); // valid passes
        });
        it('evaluates cross-field equality and inequality: confirmPassword != password', () => {
            const matchRule = MarkdownRuleExprParser.parse('confirmPassword != password');
            expect(evaluateRuleExpr(matchRule, { password: 'secret123', confirmPassword: 'different' })).toBe(true); // mismatch -> fails
            expect(evaluateRuleExpr(matchRule, { password: 'secret123', confirmPassword: 'secret123' })).toBe(false); // matches -> passes
        });
        it('evaluates set membership: field=[a,b,c], field!=[a,b,c], and field in [a,b,c]', () => {
            const inRule = MarkdownRuleExprParser.parse('tier in [basic, pro, enterprise]');
            expect(evaluateRuleExpr(inRule, { tier: 'pro' })).toBe(true);
            expect(evaluateRuleExpr(inRule, { tier: 'free' })).toBe(false);
            const eqListRule = MarkdownRuleExprParser.parse('country=[US, CA, UK]');
            expect(evaluateRuleExpr(eqListRule, { country: 'CA' })).toBe(true);
            expect(evaluateRuleExpr(eqListRule, { country: 'DE' })).toBe(false);
            const neqListRule = MarkdownRuleExprParser.parse('country!=[US, CA, UK]');
            expect(evaluateRuleExpr(neqListRule, { country: 'DE' })).toBe(true);
            expect(evaluateRuleExpr(neqListRule, { country: 'US' })).toBe(false);
        });
        it('evaluates numeric comparisons: field < n, field > n, <=, >=', () => {
            const ltRule = MarkdownRuleExprParser.parse('age < 18');
            expect(evaluateRuleExpr(ltRule, { age: 16 })).toBe(true);
            expect(evaluateRuleExpr(ltRule, { age: 21 })).toBe(false);
            const gtRule = MarkdownRuleExprParser.parse('quantity > 100');
            expect(evaluateRuleExpr(gtRule, { quantity: 150 })).toBe(true);
            expect(evaluateRuleExpr(gtRule, { quantity: 50 })).toBe(false);
            const gteRule = MarkdownRuleExprParser.parse('score >= 50');
            expect(evaluateRuleExpr(gteRule, { score: 50 })).toBe(true);
            expect(evaluateRuleExpr(gteRule, { score: 49 })).toBe(false);
        });
        it('evaluates compound expressions: &&, ||, !', () => {
            const compoundOr = MarkdownRuleExprParser.parse('age < 18 || empty(guardian)');
            expect(evaluateRuleExpr(compoundOr, { age: 16, guardian: '' })).toBe(true);
            expect(evaluateRuleExpr(compoundOr, { age: 16, guardian: 'Jane Doe' })).toBe(true); // age < 18
            expect(evaluateRuleExpr(compoundOr, { age: 25, guardian: '' })).toBe(true); // empty guardian
            expect(evaluateRuleExpr(compoundOr, { age: 25, guardian: 'Jane Doe' })).toBe(false);
            const compoundAnd = MarkdownRuleExprParser.parse('length < 3 && !empty');
            expect(evaluateRuleExpr(compoundAnd, { code: 'ab' }, 'code')).toBe(true);
            expect(evaluateRuleExpr(compoundAnd, { code: '' }, 'code')).toBe(false); // empty -> !empty is false
            expect(evaluateRuleExpr(compoundAnd, { code: 'abcd' }, 'code')).toBe(false); // length >= 3
        });
        it('evaluates honeypot check: !empty', () => {
            const honeypot = MarkdownRuleExprParser.parse('!empty(website)');
            expect(evaluateRuleExpr(honeypot, { website: 'http://spam.com' })).toBe(true); // bot filled it -> fails
            expect(evaluateRuleExpr(honeypot, { website: '' })).toBe(false); // human left empty -> passes
        });
    });
    describe('Single-line Input Parser Attributes & Rules', () => {
        it('parses single-line input declaration with colon attributes and multiple rules', () => {
            const line = `??? swift "Swift" selections group:skills style:card rule="empty(skills) -> 'Please select at least one skill.'" rule="length(skills) < 2 -> 'Please select at least 2 skills.'" rule="length(skills) > 3 -> 'You can select at most 3 skills.'"`;
            const input = MarkdownInputParser.parseSingleLine(line);
            expect(input).not.toBeNull();
            expect(input?.id).toBe('swift');
            expect(input?.typeOf).toBe('selections');
            expect(input?.label).toBe('Swift');
            expect(input?.group).toBe('skills');
            expect(input?.style).toBe('card');
            expect(input?.rules.length).toBe(3);
            expect(input?.rules[0].message).toBe('Please select at least one skill.');
            expect(input?.rules[1].message).toBe('Please select at least 2 skills.');
            expect(input?.rules[2].message).toBe('You can select at most 3 skills.');
        });
        it('parses single-line input with required string message and placeholders', () => {
            const line = `??? fullName: text "Full Name" required="Full name is mandatory." placeholder="Jane Doe"`;
            const input = MarkdownInputParser.parseSingleLine(line);
            expect(input).not.toBeNull();
            expect(input?.id).toBe('fullName');
            expect(input?.typeOf).toBe('text');
            expect(input?.label).toBe('Full Name');
            expect(input?.required).toBe('Full name is mandatory.');
            expect(input?.placeholder).toBe('Jane Doe');
        });
        it('parses single-line input with bare required flag', () => {
            const line = `??? email: email "Email Address" required`;
            const input = MarkdownInputParser.parseSingleLine(line);
            expect(input).not.toBeNull();
            expect(input?.id).toBe('email');
            expect(input?.required).toBe(true);
        });
    });
    describe('Sequential Validation Engine (First Failing Rule Wins)', () => {
        const jobTitleInput = {
            id: 'jobTitle',
            typeOf: 'text',
            label: 'Job Title',
            required: 'Job title is required.',
            rules: [
                { expr: 'length < 3', message: 'Job title must be at least 3 characters.' },
                { expr: '!matches("^[a-zA-Z ]+$")', message: 'Job title can only contain letters and spaces.' }
            ],
            attributes: {}
        };
        it('fails on required when field is empty', () => {
            const err = MarkdownValidationEngine.validateInput(jobTitleInput, { jobTitle: '' });
            expect(err).toBe('Job title is required.');
        });
        it('fails on first failing rule when length is too short', () => {
            const err = MarkdownValidationEngine.validateInput(jobTitleInput, { jobTitle: '1' });
            // Both length < 3 and !matches are true, but first failing rule wins
            expect(err).toBe('Job title must be at least 3 characters.');
        });
        it('fails on second rule when length passes but regex fails', () => {
            const err = MarkdownValidationEngine.validateInput(jobTitleInput, { jobTitle: 'Engineer 123' });
            expect(err).toBe('Job title can only contain letters and spaces.');
        });
        it('passes when all rules succeed', () => {
            const err = MarkdownValidationEngine.validateInput(jobTitleInput, { jobTitle: 'Senior Product Designer' });
            expect(err).toBeNull();
        });
        it('generates automatic default message for bare required', () => {
            const bareInput = {
                id: 'email',
                typeOf: 'email',
                label: 'Email Address',
                required: true,
                rules: [],
                attributes: {}
            };
            const err = MarkdownValidationEngine.validateInput(bareInput, { email: '' });
            expect(err).toBe('Email Address is required.');
            const noLabelInput = {
                id: 'phone',
                typeOf: 'text',
                label: '',
                required: true,
                rules: [],
                attributes: {}
            };
            const errNoLabel = MarkdownValidationEngine.validateInput(noLabelInput, { phone: '' });
            expect(errNoLabel).toBe('phone is required.');
        });
        it('validates required boolean checkbox and toggle (must be true)', () => {
            const toggleInput = {
                id: 'agreeTerms',
                typeOf: 'toggle',
                label: 'Agree to terms',
                required: 'You must agree to the terms to proceed.',
                rules: [],
                attributes: {}
            };
            expect(MarkdownValidationEngine.validateInput(toggleInput, { agreeTerms: false })).toBe('You must agree to the terms to proceed.');
            expect(MarkdownValidationEngine.validateInput(toggleInput, { agreeTerms: true })).toBeNull();
        });
    });
    describe('Scoped Form Validation', () => {
        const inputs = [
            {
                id: 'jobTitle',
                typeOf: 'text',
                label: 'Job Title',
                required: 'Job title is required.',
                rules: [],
                attributes: {}
            },
            {
                id: 'password',
                typeOf: 'password',
                label: 'Password',
                required: 'Password is required.',
                rules: [{ expr: 'length < 8', message: 'Password must be at least 8 characters.' }],
                attributes: {}
            },
            {
                id: 'confirmPassword',
                typeOf: 'password',
                label: 'Confirm Password',
                required: 'Please confirm password.',
                rules: [{ expr: 'confirmPassword != password', message: 'Passwords do not match.' }],
                attributes: {}
            }
        ];
        it('validates only scoped fields during partial submit', () => {
            // Scoped submit: only validate jobTitle
            const res = MarkdownValidationEngine.validateForm(inputs, { jobTitle: 'Software Engineer', password: '', confirmPassword: '' }, ['jobTitle']);
            expect(res.valid).toBe(true);
            expect(Object.keys(res.errors).length).toBe(0);
        });
        it('reports errors for scoped fields that fail validation', () => {
            // Scoped submit: validate password and confirmPassword
            const res = MarkdownValidationEngine.validateForm(inputs, { jobTitle: '', password: '123', confirmPassword: 'abc' }, ['password', 'confirmPassword']);
            expect(res.valid).toBe(false);
            expect(res.errors['jobTitle']).toBeUndefined(); // skipped because out of scope
            expect(res.errors['password']).toBe('Password must be at least 8 characters.');
            expect(res.errors['confirmPassword']).toBe('Passwords do not match.');
        });
        it('validates all inputs when no scope is specified', () => {
            const res = MarkdownValidationEngine.validateForm(inputs, {
                jobTitle: '',
                password: '',
                confirmPassword: ''
            });
            expect(res.valid).toBe(false);
            expect(res.errors['jobTitle']).toBe('Job title is required.');
            expect(res.errors['password']).toBe('Password is required.');
            expect(res.errors['confirmPassword']).toBe('Please confirm password.');
        });
    });
});
//# sourceMappingURL=validation.test.js.map