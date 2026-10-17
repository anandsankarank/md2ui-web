import { describe, it, expect } from 'vitest';
import { MarkdownRuleExprParser, evaluateRuleExpr, MarkdownInputParser, MarkdownValidationEngine } from '../src/index.js';
describe('SYNTAX.md §Form Validation & Input Specification Test Suite', () => {
    // =========================================================================
    // SECTION 1: Input-Level Validation Rules & Shorthands (§Form Validation)
    // =========================================================================
    describe('1. Input-Level Validation Rules & Shorthands', () => {
        it('SYNTAX.md statement: required: "Error message" fails when the field is empty, null, or undefined', () => {
            const input = {
                id: 'jobTitle',
                typeOf: 'text',
                label: 'Job Title',
                required: 'Job title is required.',
                rules: [],
                attributes: {}
            };
            // Fails on empty string
            expect(MarkdownValidationEngine.validateInput(input, { jobTitle: '' })).toBe('Job title is required.');
            // Fails on null
            expect(MarkdownValidationEngine.validateInput(input, { jobTitle: null })).toBe('Job title is required.');
            // Fails on undefined / missing key
            expect(MarkdownValidationEngine.validateInput(input, {})).toBe('Job title is required.');
            // Passes on valid non-empty string
            expect(MarkdownValidationEngine.validateInput(input, { jobTitle: 'Designer' })).toBeNull();
        });
        it('SYNTAX.md statement: Bare required automatically generates "<label or id> is required."', () => {
            // With label
            const withLabel = {
                id: 'fullName',
                typeOf: 'text',
                label: 'Full Name',
                required: true,
                rules: [],
                attributes: {}
            };
            expect(MarkdownValidationEngine.validateInput(withLabel, { fullName: '' })).toBe('Full Name is required.');
            // Without label (falls back to id)
            const withoutLabel = {
                id: 'user_phone',
                typeOf: 'text',
                label: '',
                required: true,
                rules: [],
                attributes: {}
            };
            expect(MarkdownValidationEngine.validateInput(withoutLabel, { user_phone: '' })).toBe('user_phone is required.');
        });
        it('SYNTAX.md statement: required on boolean toggle / checkbox fails if false or unchecked', () => {
            const toggleInput = {
                id: 'termsAccepted',
                typeOf: 'toggle',
                label: 'Terms of Service',
                required: 'You must accept the terms.',
                rules: [],
                attributes: {}
            };
            expect(MarkdownValidationEngine.validateInput(toggleInput, { termsAccepted: false })).toBe('You must accept the terms.');
            expect(MarkdownValidationEngine.validateInput(toggleInput, {})).toBe('You must accept the terms.');
            expect(MarkdownValidationEngine.validateInput(toggleInput, { termsAccepted: true })).toBeNull();
            const checkboxInput = {
                id: 'consent',
                typeOf: 'checkbox',
                label: 'Consent',
                required: true,
                rules: [],
                attributes: {}
            };
            expect(MarkdownValidationEngine.validateInput(checkboxInput, { consent: false })).toBe('Consent is required.');
            expect(MarkdownValidationEngine.validateInput(checkboxInput, { consent: true })).toBeNull();
        });
        it('SYNTAX.md statement: required on selection groups fails if array is empty', () => {
            const groupInput = {
                id: 'swift',
                typeOf: 'selections',
                group: 'skills',
                label: 'Swift',
                required: 'Please select at least one skill.',
                rules: [],
                attributes: {}
            };
            expect(MarkdownValidationEngine.validateInput(groupInput, { skills: [] })).toBe('Please select at least one skill.');
            expect(MarkdownValidationEngine.validateInput(groupInput, {})).toBe('Please select at least one skill.');
            expect(MarkdownValidationEngine.validateInput(groupInput, { skills: ['swift'] })).toBeNull();
        });
        it('SYNTAX.md statement: Sequential Evaluation ("First Failing Rule Wins") - rules evaluated in declaration order', () => {
            const multiRuleInput = {
                id: 'password',
                typeOf: 'password',
                label: 'Password',
                required: 'Password is required.',
                rules: [
                    { expr: 'length < 8', message: 'Password must be at least 8 characters.' },
                    { expr: '!matches(".*[A-Z].*")', message: 'Must contain an uppercase letter.' },
                    { expr: '!matches(".*[0-9].*")', message: 'Must contain a number.' }
                ],
                attributes: {}
            };
            // 1. Empty field: 'required' wins, skipping remaining rules
            expect(MarkdownValidationEngine.validateInput(multiRuleInput, { password: '' })).toBe('Password is required.');
            // 2. Too short: length < 8 fails, skipping uppercase and number checks
            expect(MarkdownValidationEngine.validateInput(multiRuleInput, { password: 'abc' })).toBe('Password must be at least 8 characters.');
            // 3. Length passes (8 chars), but no uppercase: rule 2 fails
            expect(MarkdownValidationEngine.validateInput(multiRuleInput, { password: 'abcdefgh' })).toBe('Must contain an uppercase letter.');
            // 4. Length and uppercase pass, but no number: rule 3 fails
            expect(MarkdownValidationEngine.validateInput(multiRuleInput, { password: 'Abcdefgh' })).toBe('Must contain a number.');
            // 5. All pass
            expect(MarkdownValidationEngine.validateInput(multiRuleInput, { password: 'Abcdefg1' })).toBeNull();
        });
    });
    // =========================================================================
    // SECTION 2: Validation Expression Language Syntax Table
    // =========================================================================
    describe('2. Validation Expression Language Syntax Table', () => {
        it('SYNTAX.md: empty - resolves to current field in context: rule: empty -> "Required"', () => {
            const expr = MarkdownRuleExprParser.parse('empty');
            expect(evaluateRuleExpr(expr, { bio: '' }, 'bio')).toBe(true);
            expect(evaluateRuleExpr(expr, { bio: null }, 'bio')).toBe(true);
            expect(evaluateRuleExpr(expr, {}, 'bio')).toBe(true);
            expect(evaluateRuleExpr(expr, { bio: 'A software engineer' }, 'bio')).toBe(false);
        });
        it('SYNTAX.md: !empty - fails if non-empty (honeypot or mutual-exclusivity check)', () => {
            const expr = MarkdownRuleExprParser.parse('!empty');
            // If honeypot is filled with spam, rule fails (evaluates to true)
            expect(evaluateRuleExpr(expr, { websiteHoneypot: 'http://spam.org' }, 'websiteHoneypot')).toBe(true);
            // If untouched empty string, passes (evaluates to false)
            expect(evaluateRuleExpr(expr, { websiteHoneypot: '' }, 'websiteHoneypot')).toBe(false);
            expect(evaluateRuleExpr(expr, {}, 'websiteHoneypot')).toBe(false);
        });
        it('SYNTAX.md: empty(field) - fails if target field is empty', () => {
            const expr = MarkdownRuleExprParser.parse('empty(skills)');
            expect(evaluateRuleExpr(expr, { skills: [] })).toBe(true);
            expect(evaluateRuleExpr(expr, { skills: ['rust'] })).toBe(false);
            expect(evaluateRuleExpr(expr, {})).toBe(true);
        });
        it('SYNTAX.md: !empty(field) - fails if target field is non-empty', () => {
            const expr = MarkdownRuleExprParser.parse('!empty(spamTrap)');
            expect(evaluateRuleExpr(expr, { spamTrap: 'bot' })).toBe(true);
            expect(evaluateRuleExpr(expr, { spamTrap: '' })).toBe(false);
        });
        it('SYNTAX.md: length < n / length > n - universal character length and item count checks', () => {
            // String character length (implicit field)
            const minLength = MarkdownRuleExprParser.parse('length < 5');
            expect(evaluateRuleExpr(minLength, { code: '1234' }, 'code')).toBe(true); // length 4 < 5 -> fails
            expect(evaluateRuleExpr(minLength, { code: '12345' }, 'code')).toBe(false); // length 5 < 5 -> false
            const maxLength = MarkdownRuleExprParser.parse('length > 10');
            expect(evaluateRuleExpr(maxLength, { code: '12345678901' }, 'code')).toBe(true); // length 11 > 10 -> fails
            expect(evaluateRuleExpr(maxLength, { code: '12345' }, 'code')).toBe(false);
            // Array item count (explicit target field)
            const minItems = MarkdownRuleExprParser.parse('length(features) < 2');
            expect(evaluateRuleExpr(minItems, { features: ['dark_mode'] })).toBe(true);
            expect(evaluateRuleExpr(minItems, { features: ['dark_mode', 'sync'] })).toBe(false);
            const maxItems = MarkdownRuleExprParser.parse('length(features) > 3');
            expect(evaluateRuleExpr(maxItems, { features: ['a', 'b', 'c', 'd'] })).toBe(true);
            expect(evaluateRuleExpr(maxItems, { features: ['a', 'b', 'c'] })).toBe(false);
            // Other operators: <=, >=, ==, !=
            const eqItems = MarkdownRuleExprParser.parse('length == 2');
            expect(evaluateRuleExpr(eqItems, { tags: ['a', 'b'] }, 'tags')).toBe(true);
            expect(evaluateRuleExpr(eqItems, { tags: ['a'] }, 'tags')).toBe(false);
            const neqItems = MarkdownRuleExprParser.parse('length != 2');
            expect(evaluateRuleExpr(neqItems, { tags: ['a'] }, 'tags')).toBe(true);
            expect(evaluateRuleExpr(neqItems, { tags: ['a', 'b'] }, 'tags')).toBe(false);
        });
        it('SYNTAX.md: length <= length(otherField) - cross-field length comparison', () => {
            const rule = MarkdownRuleExprParser.parse('length <= length(jobTitle)');
            // bio (5 chars) <= jobTitle (10 chars) -> true (fails)
            expect(evaluateRuleExpr(rule, { bio: 'Short', jobTitle: '1234567890' }, 'bio')).toBe(true);
            // bio (15 chars) <= jobTitle (10 chars) -> false (passes)
            expect(evaluateRuleExpr(rule, { bio: 'A sufficiently long bio', jobTitle: '1234567890' }, 'bio')).toBe(false);
        });
        it('SYNTAX.md: matches("pattern") and matches(field, "pattern")', () => {
            // Current field implicit
            const phoneDigits = MarkdownRuleExprParser.parse('matches("^[0-9]+$")');
            expect(evaluateRuleExpr(phoneDigits, { pin: '1234' }, 'pin')).toBe(true); // matches regex -> true
            expect(evaluateRuleExpr(phoneDigits, { pin: 'abcd' }, 'pin')).toBe(false);
            // Explicit target field
            const explicitPhone = MarkdownRuleExprParser.parse('matches(pinCode, "^[0-9]{4}$")');
            expect(evaluateRuleExpr(explicitPhone, { pinCode: '1234' })).toBe(true);
            expect(evaluateRuleExpr(explicitPhone, { pinCode: '12' })).toBe(false);
        });
        it('SYNTAX.md: !matches("pattern") has no empty-field exemption and fails on empty string', () => {
            // rule: !matches("^[a-zA-Z ]+$") -> "Letters only"
            const rule = MarkdownRuleExprParser.parse('!matches("^[a-zA-Z ]+$")');
            // Untouched empty string fails because !matches("") is true!
            expect(evaluateRuleExpr(rule, { name: '' }, 'name')).toBe(true);
            // Digits fail
            expect(evaluateRuleExpr(rule, { name: 'John123' }, 'name')).toBe(true);
            // Valid letters pass
            expect(evaluateRuleExpr(rule, { name: 'John Doe' }, 'name')).toBe(false);
        });
        it('SYNTAX.md: field~!=pattern - regex mismatch, empty-safe (empty field passes, deferring to required)', () => {
            const rule = MarkdownRuleExprParser.parse('jobTitle~!=^[a-zA-Z ]+$');
            // Untouched empty string passes!
            expect(evaluateRuleExpr(rule, { jobTitle: '' }, 'jobTitle')).toBe(false);
            // Null / undefined passes!
            expect(evaluateRuleExpr(rule, {}, 'jobTitle')).toBe(false);
            // Non-empty mismatch fails!
            expect(evaluateRuleExpr(rule, { jobTitle: 'Designer 123' }, 'jobTitle')).toBe(true);
            // Valid non-empty string passes!
            expect(evaluateRuleExpr(rule, { jobTitle: 'Senior Product Designer' }, 'jobTitle')).toBe(false);
        });
        it('SYNTAX.md: field != otherField and field == otherField - cross-field equality / inequality', () => {
            const mismatchRule = MarkdownRuleExprParser.parse('confirmPassword != password');
            expect(evaluateRuleExpr(mismatchRule, { password: 'pass', confirmPassword: 'different' })).toBe(true);
            expect(evaluateRuleExpr(mismatchRule, { password: 'pass', confirmPassword: 'pass' })).toBe(false);
            const matchRule = MarkdownRuleExprParser.parse('confirmEmail == email');
            expect(evaluateRuleExpr(matchRule, { email: 'a@b.com', confirmEmail: 'a@b.com' })).toBe(true);
            expect(evaluateRuleExpr(matchRule, { email: 'a@b.com', confirmEmail: 'x@y.com' })).toBe(false);
        });
        it('SYNTAX.md: field=[a,b,c] / field!=[a,b,c] / field in [a,b,c] - set membership', () => {
            // Value in set: country=[US, CA, UK]
            const eqList = MarkdownRuleExprParser.parse('country=[US, CA, UK]');
            expect(evaluateRuleExpr(eqList, { country: 'CA' })).toBe(true);
            expect(evaluateRuleExpr(eqList, { country: 'DE' })).toBe(false);
            // Value not in set: country!=[US, CA, UK]
            const neqList = MarkdownRuleExprParser.parse('country!=[US, CA, UK]');
            expect(evaluateRuleExpr(neqList, { country: 'DE' })).toBe(true);
            expect(evaluateRuleExpr(neqList, { country: 'US' })).toBe(false);
            // Explicit in keyword: tier in [basic, pro, enterprise]
            const inList = MarkdownRuleExprParser.parse('tier in [basic, pro, enterprise]');
            expect(evaluateRuleExpr(inList, { tier: 'pro' })).toBe(true);
            expect(evaluateRuleExpr(inList, { tier: 'free' })).toBe(false);
        });
        it('SYNTAX.md: field < n / field > n - numeric comparisons', () => {
            const ltRule = MarkdownRuleExprParser.parse('age < 18');
            expect(evaluateRuleExpr(ltRule, { age: 16 })).toBe(true);
            expect(evaluateRuleExpr(ltRule, { age: 18 })).toBe(false);
            expect(evaluateRuleExpr(ltRule, { age: 25 })).toBe(false);
            const gtRule = MarkdownRuleExprParser.parse('quantity > 100');
            expect(evaluateRuleExpr(gtRule, { quantity: 150 })).toBe(true);
            expect(evaluateRuleExpr(gtRule, { quantity: 100 })).toBe(false);
            expect(evaluateRuleExpr(gtRule, { quantity: 50 })).toBe(false);
            const gteRule = MarkdownRuleExprParser.parse('score >= 50');
            expect(evaluateRuleExpr(gteRule, { score: 50 })).toBe(true);
            expect(evaluateRuleExpr(gteRule, { score: 49 })).toBe(false);
            const lteRule = MarkdownRuleExprParser.parse('score <= 10');
            expect(evaluateRuleExpr(lteRule, { score: 10 })).toBe(true);
            expect(evaluateRuleExpr(lteRule, { score: 11 })).toBe(false);
        });
        it('SYNTAX.md: Compound expressions combining predicates using &&, ||, and !', () => {
            // rule: age < 18 || empty(guardian)
            const compOr = MarkdownRuleExprParser.parse('age < 18 || empty(guardian)');
            expect(evaluateRuleExpr(compOr, { age: 16, guardian: 'Mom' })).toBe(true); // age < 18
            expect(evaluateRuleExpr(compOr, { age: 25, guardian: '' })).toBe(true); // empty guardian
            expect(evaluateRuleExpr(compOr, { age: 25, guardian: 'Mom' })).toBe(false);
            // rule: length < 3 && !empty
            const compAnd = MarkdownRuleExprParser.parse('length < 3 && !empty');
            expect(evaluateRuleExpr(compAnd, { code: 'ab' }, 'code')).toBe(true); // length 2 < 3 and not empty
            expect(evaluateRuleExpr(compAnd, { code: '' }, 'code')).toBe(false); // empty -> !empty is false
            expect(evaluateRuleExpr(compAnd, { code: 'abcd' }, 'code')).toBe(false); // length >= 3
        });
        it('SYNTAX.md: Unknown variable in expression safely evaluates to false', () => {
            const expr = MarkdownRuleExprParser.parse('nonExistentKey == "test"');
            expect(evaluateRuleExpr(expr, {})).toBe(false);
            const numericExpr = MarkdownRuleExprParser.parse('missingNum > 10');
            expect(evaluateRuleExpr(numericExpr, {})).toBe(false);
        });
    });
    // =========================================================================
    // SECTION 3: Single-Line Input Declarations (Author Shorthand)
    // =========================================================================
    describe('3. Single-Line Input Declarations (§Single-Line Input Declarations)', () => {
        it('SYNTAX.md: Identifier resolution priority 1: Explicit id=customId key-value', () => {
            const line = `??? id=custom_pass password "Security PIN" secure`;
            const input = MarkdownInputParser.parseSingleLine(line);
            expect(input).not.toBeNull();
            expect(input?.id).toBe('custom_pass');
            expect(input?.typeOf).toBe('password');
            expect(input?.label).toBe('Security PIN');
            expect(input?.secure).toBe(true);
        });
        it('SYNTAX.md: Identifier resolution priority 2: Leading token with trailing colon', () => {
            const line = `??? userEmail: email "Work Email"`;
            const input = MarkdownInputParser.parseSingleLine(line);
            expect(input).not.toBeNull();
            expect(input?.id).toBe('userEmail');
            expect(input?.typeOf).toBe('email');
            expect(input?.label).toBe('Work Email');
        });
        it('SYNTAX.md: Identifier resolution priority 3: First positional token if not known widget keyword', () => {
            const line = `??? customField text "Custom Field Label"`;
            const input = MarkdownInputParser.parseSingleLine(line);
            expect(input).not.toBeNull();
            expect(input?.id).toBe('customField');
            expect(input?.typeOf).toBe('text');
            expect(input?.label).toBe('Custom Field Label');
        });
        it('SYNTAX.md: Identifier resolution priority 4: Auto-generated snake_case from label string', () => {
            const line = `??? text "Full Name" placeholder="Jane Doe"`;
            const input = MarkdownInputParser.parseSingleLine(line);
            expect(input).not.toBeNull();
            expect(input?.id).toBe('full_name');
            expect(input?.typeOf).toBe('text');
            expect(input?.label).toBe('Full Name');
            expect(input?.placeholder).toBe('Jane Doe');
        });
        it('SYNTAX.md: Modifiers and flags: secure, required, required="msg", rule="expr -> msg", disabled, disabled:<expr>', () => {
            // secure flag
            const pass = MarkdownInputParser.parseSingleLine(`??? password "Password" secure`);
            expect(pass?.secure).toBe(true);
            // bare required
            const reqBare = MarkdownInputParser.parseSingleLine(`??? email "Work Email" required`);
            expect(reqBare?.required).toBe(true);
            // required with custom message
            const reqCustom = MarkdownInputParser.parseSingleLine(`??? text "Bio" required="Please write a bio."`);
            expect(reqCustom?.required).toBe('Please write a bio.');
            // rule with expression and message
            const withRule = MarkdownInputParser.parseSingleLine(`??? jobTitle "Job Title" rule="length < 3 -> 'Must be at least 3 characters.'"`);
            expect(withRule?.rules.length).toBe(1);
            expect(withRule?.rules[0].expr).toBe('length < 3');
            expect(withRule?.rules[0].message).toBe('Must be at least 3 characters.');
            // static disabled
            const dis = MarkdownInputParser.parseSingleLine(`??? text "Static" disabled`);
            expect(dis?.disabled).toBe(true);
            // dynamic disabled:<expr>
            const disExpr = MarkdownInputParser.parseSingleLine(`??? licenseNumber "Enter License" disabled:!hasLicense`);
            expect(disExpr?.disabledExpr).toBe('!hasLicense');
            // reusable helper notes via panel reference (notes=>>>passwordRules)
            const withNotesPanel = MarkdownInputParser.parseSingleLine(`??? password "Create Password" secure notes=>>>passwordRules`);
            expect(withNotesPanel?.notesPanelId).toBe('passwordRules');
        });
        it('SYNTAX.md: All single-line input types: number, phone, date, toggle, slider, textarea, datepicker, selections, singleSelection, segmented, progress, searchablePicker', () => {
            // number with min, max, step, default
            const num = MarkdownInputParser.parseSingleLine(`??? number "Quantity" min=1 max=99 step=1 default=1`);
            expect(num?.typeOf).toBe('number');
            expect(num?.min).toBe(1);
            expect(num?.max).toBe(99);
            expect(num?.step).toBe(1);
            expect(num?.defaultValue).toBe(1);
            // phone with placeholder
            const phone = MarkdownInputParser.parseSingleLine(`??? phone "Mobile Phone" placeholder="(555) 123-4567"`);
            expect(phone?.typeOf).toBe('phone');
            expect(phone?.placeholder).toBe('(555) 123-4567');
            // toggle with default=true
            const toggle = MarkdownInputParser.parseSingleLine(`??? toggle "Enable Notifications" default=true`);
            expect(toggle?.typeOf).toBe('toggle');
            expect(toggle?.defaultValue).toBe(true);
            // slider with min, max, step, default
            const slider = MarkdownInputParser.parseSingleLine(`??? slider "Volume" min=0 max=100 step=5 default=50`);
            expect(slider?.typeOf).toBe('slider');
            expect(slider?.min).toBe(0);
            expect(slider?.max).toBe(100);
            expect(slider?.step).toBe(5);
            expect(slider?.defaultValue).toBe(50);
            // textarea with lines
            const textarea = MarkdownInputParser.parseSingleLine(`??? textarea "Comments" lines=4 placeholder="Enter feedback"`);
            expect(textarea?.typeOf).toBe('textarea');
            expect(textarea?.lines).toBe(4);
            // selections with group and style
            const selections = MarkdownInputParser.parseSingleLine(`??? selections "Interests" group=interests style=checkbox`);
            expect(selections?.typeOf).toBe('selections');
            expect(selections?.group).toBe('interests');
            expect(selections?.style).toBe('checkbox');
            // singleSelection with group and style
            const singleSel = MarkdownInputParser.parseSingleLine(`??? singleSelection "Shipping Method" group=shipping style=radio`);
            expect(singleSel?.typeOf).toBe('singleSelection');
            expect(singleSel?.group).toBe('shipping');
            expect(singleSel?.style).toBe('radio');
            // segmented with options and default
            const seg = MarkdownInputParser.parseSingleLine(`??? segmented "Billing Cycle" options=["Monthly", "Annually"] default="Monthly"`);
            expect(seg?.typeOf).toBe('segmented');
            expect(seg?.options).toEqual(['Monthly', 'Annually']);
            expect(seg?.defaultValue).toBe('Monthly');
            // searchablePicker with options datasetKey
            const searchPicker = MarkdownInputParser.parseSingleLine(`??? reason: searchablePicker "Reason for Visit" options=appointmentReasons placeholder="Search..." required`);
            expect(searchPicker?.typeOf).toBe('searchablePicker');
            expect(searchPicker?.attributes['options'] || searchPicker?.options).toBeTruthy();
            expect(searchPicker?.required).toBe(true);
        });
    });
    // =========================================================================
    // SECTION 4: Type Inference (§Type Inference)
    // =========================================================================
    describe('4. Type Inference (§Type Inference)', () => {
        it('SYNTAX.md: When typeOf: is omitted, inferred from type: attribute according to specification table', () => {
            expect(MarkdownInputParser.inferTypeOf('string')).toBe('text');
            expect(MarkdownInputParser.inferTypeOf('email')).toBe('text');
            expect(MarkdownInputParser.inferTypeOf('phone')).toBe('text');
            expect(MarkdownInputParser.inferTypeOf('number')).toBe('text');
            expect(MarkdownInputParser.inferTypeOf('decimal')).toBe('text');
            expect(MarkdownInputParser.inferTypeOf('multiline')).toBe('textarea');
            expect(MarkdownInputParser.inferTypeOf('date')).toBe('datepicker');
            expect(MarkdownInputParser.inferTypeOf('boolean')).toBe('toggle');
            expect(MarkdownInputParser.inferTypeOf('bool')).toBe('toggle');
            expect(MarkdownInputParser.inferTypeOf('toggle')).toBe('toggle');
            expect(MarkdownInputParser.inferTypeOf('switch')).toBe('toggle');
            expect(MarkdownInputParser.inferTypeOf('slider')).toBe('slider');
            expect(MarkdownInputParser.inferTypeOf('range')).toBe('slider');
            expect(MarkdownInputParser.inferTypeOf('segmented')).toBe('segmented');
            expect(MarkdownInputParser.inferTypeOf('progress')).toBe('progress');
            expect(MarkdownInputParser.inferTypeOf('meter')).toBe('progress');
            expect(MarkdownInputParser.inferTypeOf('progressbar')).toBe('progress');
            expect(MarkdownInputParser.inferTypeOf('selections')).toBe('selections');
            expect(MarkdownInputParser.inferTypeOf('multiselect')).toBe('selections');
            expect(MarkdownInputParser.inferTypeOf('singleselection')).toBe('singleSelection');
            expect(MarkdownInputParser.inferTypeOf('select')).toBe('singleSelection');
            expect(MarkdownInputParser.inferTypeOf('radio')).toBe('singleSelection');
        });
    });
    // =========================================================================
    // SECTION 5: Form Submit Scoping (§Form Submit Scoping)
    // =========================================================================
    describe('5. Form Submit Scoping (§Form Submit Scoping)', () => {
        const formInputs = [
            { id: 'fName', typeOf: 'text', label: 'First Name', required: true, rules: [], attributes: {} },
            { id: 'email', typeOf: 'email', label: 'Email', required: 'Email required.', rules: [], attributes: {} },
            { id: 'step2Card', typeOf: 'text', label: 'Card Number', required: 'Card required.', rules: [], attributes: {} }
        ];
        it('SYNTAX.md: 1. Full Form Submit (submit or submit:formId) validates all inputs present in document', () => {
            const res = MarkdownValidationEngine.validateForm(formInputs, { fName: '', email: '', step2Card: '' });
            expect(res.valid).toBe(false);
            expect(res.errors['fName']).toBe('First Name is required.');
            expect(res.errors['email']).toBe('Email required.');
            expect(res.errors['step2Card']).toBe('Card required.');
        });
        it('SYNTAX.md: 2. Scoped Field Submit validates only specified fields, skipping other fields (multi-step wizard)', () => {
            // Wizard Step 1: validate only fName and email
            const step1Res = MarkdownValidationEngine.validateForm(formInputs, { fName: 'John', email: 'john@example.com', step2Card: '' }, ['fName', 'email']);
            // step2Card is empty, but outside scope -> validation PASSES for Step 1
            expect(step1Res.valid).toBe(true);
            expect(Object.keys(step1Res.errors).length).toBe(0);
            // If one of the scoped fields fails:
            const step1Fail = MarkdownValidationEngine.validateForm(formInputs, { fName: '', email: 'john@example.com', step2Card: '' }, ['fName', 'email']);
            expect(step1Fail.valid).toBe(false);
            expect(step1Fail.errors['fName']).toBe('First Name is required.');
            expect(step1Fail.errors['step2Card']).toBeUndefined(); // skipped
        });
    });
});
//# sourceMappingURL=validation-syntax-spec.test.js.map