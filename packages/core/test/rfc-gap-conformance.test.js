import { describe, it, expect } from 'vitest';
import { MarkdownSAXParser, MarkdownRuleExprParser, evaluateRuleExpr, resolveRenderNode, getRenderNodeKind, MarkdownInlineHandler } from '../src/index.js';
describe('RFC.md Conformance Gap Verifications', () => {
    const parser = new MarkdownSAXParser();
    describe('RFC §7.1 & Appendix B #10: Boolean Literals as Predicates', () => {
        it('evaluates true and false bare literals as boolean constants, not field lookups', () => {
            const trueExpr = MarkdownRuleExprParser.parse('true');
            expect(evaluateRuleExpr(trueExpr, {})).toBe(true);
            const falseExpr = MarkdownRuleExprParser.parse('false');
            expect(evaluateRuleExpr(falseExpr, {})).toBe(false);
            const andExpr = MarkdownRuleExprParser.parse('isPro && true');
            expect(evaluateRuleExpr(andExpr, { isPro: true })).toBe(true);
            expect(evaluateRuleExpr(andExpr, { isPro: false })).toBe(false);
            const orExpr = MarkdownRuleExprParser.parse('isPro || false');
            expect(evaluateRuleExpr(orExpr, { isPro: true })).toBe(true);
            expect(evaluateRuleExpr(orExpr, { isPro: false })).toBe(false);
        });
        it('rejects quoted literal as left-hand operand per RFC §7.1 conformance requirement', () => {
            expect(() => {
                MarkdownRuleExprParser.parse('"admin" == role');
            }).toThrow(/left-hand operand must be a bare field identifier/i);
        });
    });
    describe('RFC §7.1: Advanced Predicate Operators', () => {
        it('evaluates cross-field comparisons =@ and !=@', () => {
            const eqExpr = MarkdownRuleExprParser.parse('password =@ confirmPassword');
            expect(evaluateRuleExpr(eqExpr, { password: 'secret', confirmPassword: 'secret' })).toBe(true);
            expect(evaluateRuleExpr(eqExpr, { password: 'secret', confirmPassword: 'other' })).toBe(false);
            const neExpr = MarkdownRuleExprParser.parse('password !=@ confirmPassword');
            expect(evaluateRuleExpr(neExpr, { password: 'secret', confirmPassword: 'other' })).toBe(true);
            expect(evaluateRuleExpr(neExpr, { password: 'secret', confirmPassword: 'secret' })).toBe(false);
        });
        it('evaluates regex match operator ~=', () => {
            const regexExpr = MarkdownRuleExprParser.parse('sku ~= /^[A-Z]{3}-\\d{3}$/');
            expect(evaluateRuleExpr(regexExpr, { sku: 'ABC-123' })).toBe(true);
            expect(evaluateRuleExpr(regexExpr, { sku: 'invalid' })).toBe(false);
        });
        it('evaluates selection count operator #', () => {
            const countGteExpr = MarkdownRuleExprParser.parse('roles # >= 2');
            expect(evaluateRuleExpr(countGteExpr, { roles: ['admin', 'editor'] })).toBe(true);
            expect(evaluateRuleExpr(countGteExpr, { roles: ['admin'] })).toBe(false);
            const countEqExpr = MarkdownRuleExprParser.parse('roles # = 1');
            expect(evaluateRuleExpr(countEqExpr, { roles: ['admin'] })).toBe(true);
            expect(evaluateRuleExpr(countEqExpr, { roles: ['admin', 'user'] })).toBe(false);
        });
        it('evaluates modulo operator %', () => {
            const modExpr = MarkdownRuleExprParser.parse('step % 2 == 0');
            expect(evaluateRuleExpr(modExpr, { step: 4 })).toBe(true);
            expect(evaluateRuleExpr(modExpr, { step: 5 })).toBe(false);
            const modNeExpr = MarkdownRuleExprParser.parse('step % 2 != 0');
            expect(evaluateRuleExpr(modNeExpr, { step: 5 })).toBe(true);
            expect(evaluateRuleExpr(modNeExpr, { step: 6 })).toBe(false);
        });
        it('evaluates "not in" set containment', () => {
            const notInExpr = MarkdownRuleExprParser.parse('role not in [guest, banned]');
            expect(evaluateRuleExpr(notInExpr, { role: 'member' })).toBe(true);
            expect(evaluateRuleExpr(notInExpr, { role: 'banned' })).toBe(false);
        });
    });
    describe('RFC §5.5.1 & Appendix B #5: Loop Nesting', () => {
        it('supports nested loops without premature termination of outer loop', () => {
            const md = `
~~~ departments as dept
# {{dept.name}}
~~~ dept.teams as team
- {{team.title}}
~~~
~~~
      `.trim();
            const blocks = parser.parseToBlocks(md);
            expect(blocks.length).toBe(1);
            const outerLoop = blocks[0];
            expect(outerLoop.kind).toBe('loop');
            expect(outerLoop.loopDataset).toBe('departments');
            expect(outerLoop.loopAlias).toBe('dept');
            // Outer loop children should contain the heading and the inner loop
            expect(outerLoop.children?.length).toBe(2);
            expect(outerLoop.children?.[0].kind).toBe('heading');
            const innerLoop = outerLoop.children?.[1];
            expect(innerLoop?.kind).toBe('loop');
            expect(innerLoop?.loopDataset).toBe('dept.teams');
            expect(innerLoop?.loopAlias).toBe('team');
            expect(innerLoop?.children?.length).toBe(1);
            expect(innerLoop?.children?.[0].kind).toBe('list');
        });
    });
    describe('RFC §6.7 & §9: Host State Precedence', () => {
        it('preserves host-supplied state when in-document @key(...) default is encountered', () => {
            const p = new MarkdownSAXParser();
            p.setVariables({ user: 'HostAdmin', role: 'SuperUser' });
            const md = `
@user("DocumentGuest")
@role("DocumentMember")
@newVar("NewlyCreated")

Hello {{user}}
      `.trim();
            p.parseToBlocks(md);
            expect(p.getVariable('user')).toBe('HostAdmin');
            expect(p.getVariable('role')).toBe('SuperUser');
            expect(p.getVariable('newVar')).toBe('NewlyCreated');
        });
    });
    describe('RFC §6.1 & Appendix C.1: Container Archetypes & Fallback', () => {
        it('supports kebab-case built-in archetypes', () => {
            const md = `
::: positive-card
Positive content
:::
::: bar-chart
Chart content
:::
      `.trim();
            const blocks = parser.parseToBlocks(md);
            expect(blocks.length).toBe(2);
            expect(blocks[0].group?.style).toBe('positive-card');
            expect(blocks[1].group?.style).toBe('bar-chart');
        });
        it('resolves unknown archetype names as custom archetype rather than resetting to plain with id', () => {
            const md = `
::: custom-dashboard-metric
Dashboard metric content
:::
      `.trim();
            const blocks = parser.parseToBlocks(md);
            expect(blocks.length).toBe(1);
            expect(blocks[0].group?.style).toBe('custom-dashboard-metric');
            expect(blocks[0].group?.isCustomStyle).toBe(true);
        });
    });
    describe('RFC §6.2: Form Input Keywords & widget: Attribute', () => {
        it('accepts widget: attribute in multi-line form input declarations', () => {
            const md = `
??? birthDate
widget: date-picker
label: Date of Birth
???
      `.trim();
            const blocks = parser.parseToBlocks(md);
            expect(blocks.length).toBe(1);
            expect(blocks[0].kind).toBe('input');
            expect(blocks[0].input?.typeOf).toBe('datepicker');
            expect(blocks[0].input?.label).toBe('Date of Birth');
        });
        it('accepts kebab-case widget keywords in single-line declarations', () => {
            const md = `
??? date-picker "Graduation Date"
??? multi-selection "Certifications"
??? single-selection "Preferred Language"
??? searchable-picker "Country"
      `.trim();
            const blocks = parser.parseToBlocks(md);
            expect(blocks.length).toBe(4);
            expect(blocks[0].input?.typeOf).toBe('datepicker');
            expect(blocks[1].input?.typeOf).toBe('selections');
            expect(blocks[2].input?.typeOf).toBe('singleSelection');
            expect(blocks[3].input?.typeOf).toBe('searchablePicker');
        });
    });
    describe('RFC §3.4: Underline Inline Sigil __text__', () => {
        it('parses __text__ as underline span', () => {
            const spans = MarkdownInlineHandler.parse('This has __underlined text__ inside.');
            const underlineSpan = spans.find(s => s.type === 'underline');
            expect(underlineSpan).toBeDefined();
            expect(underlineSpan?.content).toBe('underlined text');
        });
    });
    describe('RFC §5.4: Diagnostics Lint Pass', () => {
        it('reports unmatched closing fences as warnings per RFC §5.4', () => {
            const diags = MarkdownSAXParser.lint(':::\n|||\n~~~\n>>>\n^^^\n!!!\n???');
            expect(diags.length).toBeGreaterThan(0);
            for (const d of diags) {
                expect(d.severity).toBe('warning');
            }
        });
    });
    describe('RFC §4.1 - §4.3: Two-Layer AST Classification', () => {
        it('resolves RenderNode and BlockKind from ParsedBlock', () => {
            const md = `
# System Status
::: positive-card
All services online
:::
[Reboot Server](action:reboot){destructive}
      `.trim();
            const blocks = parser.parseToBlocks(md);
            expect(blocks.length).toBe(3);
            const renderNode0 = resolveRenderNode(blocks[0]);
            expect(getRenderNodeKind(renderNode0)).toBe('heading');
            expect(renderNode0.spacingKey?.type).toBe('headingLevel');
            const renderNode1 = resolveRenderNode(blocks[1]);
            expect(getRenderNodeKind(renderNode1)).toBe('group');
            expect(renderNode1.styleTarget).toEqual({ kind: 'container', archetype: 'positive-card' });
            const renderNode2 = resolveRenderNode(blocks[2]);
            expect(getRenderNodeKind(renderNode2)).toBe('action');
            expect(renderNode2.styleTarget).toEqual({ kind: 'button', style: 'destructive' });
        });
    });
});
//# sourceMappingURL=rfc-gap-conformance.test.js.map