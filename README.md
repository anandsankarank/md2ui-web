# A-MarkdownUI for Web (`a-mdui`)

A high-performance, streaming, autonomous layout UI library built in pure TypeScript according to the [A-MDUI Specification (RFC.md)](https://github.com/anandsankarank/MD2UI/blob/main/spec/RFC.md), [Syntax Guide (Syntax.md)](https://github.com/anandsankarank/MD2UI/blob/main/spec/Syntax.md), and [ARCHITECTURE.md](ARCHITECTURE.md).

**A-MarkdownUI** (short form: **a-mdui**) empowers developers to create rich, reactive interfaces—including form controls, KPI metric trend cards, action rows, auto-flex layouts, responsive grids, and accordions—using clean, readable Markdown without hardcoding pixels or breakpoints.

---

## 🎨 Complete Style & Brand Customization

Every single visual aspect and UI element in **A-MarkdownUI** (`a-mdui`) is completely customizable and overridable by the consuming application to fit its brand identity.

**A-MarkdownUI** provides **4 complementary levels of customization**:

### 1. CSS Custom Properties (`--mdui-*`)
Every component reads directly from cascading CSS custom properties. Consuming apps can override them globally in `:root`, within scoped container classes, or directly on `<a-mdui>`:

```css
:root {
  /* Brand Colors */
  --mdui-color-primary: #7c3aed;          /* Your primary brand hue */
  --mdui-color-primary-hover: #6d28d9;
  --mdui-color-primary-text: #ffffff;
  --mdui-color-background: #0f172a;        /* Surface background */
  --mdui-color-card-bg: #1e293b;
  --mdui-color-border: #334155;

  /* Typography */
  --mdui-font-family: 'Inter', sans-serif;
  --mdui-font-mono: 'JetBrains Mono', monospace;

  /* Sizing & Reading Ergonomics */
  --mdui-max-paragraph-width: 720px;       /* Ergonomic 65-75 chars */
  --mdui-max-input-width: 540px;           /* Form sheet measure */
  --mdui-spacing: 20px;

  /* Radii & Shapes */
  --mdui-radius-card: 16px;
  --mdui-radius-button: 9999px;            /* Pill buttons */
  --mdui-radius-input: 10px;

  /* Element-Specific Overrides */
  --mdui-action-padding: 12px 24px;
  --mdui-metric-numeral-size: 2.5rem;
  --mdui-table-cell-padding: 14px 18px;
}
```

### 2. Programmatic Theme Objects (`MarkdownTheme`)
Consuming applications can configure themes directly in TypeScript/JavaScript or switch themes dynamically:

```typescript
import { MarkdownTheme, createBrandTheme, fintechTheme, darkTheme } from '@a-mdui/web';

// 1. Generate brand theme from any color
const brandTheme = createBrandTheme('#059669', /* isDark */ false);

// 2. Or define custom token dictionary
const customTheme: MarkdownTheme = {
  name: 'enterprise-brand',
  colors: {
    primary: '#0ea5e9',
    background: '#ffffff',
    text: '#0f172a'
  },
  radii: {
    card: '20px',
    button: '12px'
  }
};

// Apply to <a-mdui>
const view = document.querySelector('a-mdui');
view.theme = customTheme;
```

### 3. Custom Class Name Mapping (`classNames`)
If your application uses utility frameworks (such as Bootstrap, custom BEM classes, or design system tokens), you can inject custom CSS classes onto individual element kinds:

```typescript
view.classNames = {
  card: 'my-brand-card shadow-lg',
  actionPrimary: 'btn btn-primary btn-lg',
  actionGhost: 'btn btn-outline-secondary',
  input: 'form-control',
  table: 'table table-hover',
  metric: 'kpi-stat-card'
};
```

### 4. Custom Component Registry (`MarkdownCustomStyleRegistry`)
Consuming applications can register custom render functions for domain archetypes (`::: app:statCard`, `[Action](action:...){app:badge}`) or override the default DOM renderer for any built-in block:

```typescript
import { globalCustomStyleRegistry } from '@a-mdui/web';

// Register custom archetype
globalCustomStyleRegistry.register('app:statCard', (context) => {
  const div = document.createElement('div');
  div.className = 'custom-financial-kpi';
  div.textContent = `Live Value: ${context.state.currentValue}`;
  return div;
});

// Override built-in card renderer
globalCustomStyleRegistry.override('card', (context) => {
  const section = document.createElement('section');
  section.className = 'my-custom-card-wrapper';
  for (const child of context.renderChildren()) {
    section.appendChild(child);
  }
  return section;
});
```

---

## 📦 Monorepo Architecture

```
packages/
├── core/         @a-mdui/core (Zero-dependency pure TypeScript streaming parser)
│   ├── parser/   20 priority-ordered handlers & SAX streaming engine
│   ├── entity/   AST models: Variable, RuleExpr, MetricDelta, Action, Input, Group
│   └── utility/  DateParser, MarkdownCustomBody, TemplateInterpolator
│
├── web/          @a-mdui/web (Universal Web Components & Adaptive Layout Engine)
│   ├── MarkdownView.ts  Custom Element <a-mdui> (and backwards compatible <markdown-view>)
│   ├── adaptive/        Container Query layouts & 70% auto-flex rule
│   ├── components/      MetricView, ActionView, InputView, AccordionView, TableView
│   └── styles/          tokens.css, adaptive.css, components.css, themes.ts
│
└── react/        @a-mdui/react (Thin idiomatic React component wrapper)
    ├── MarkdownView.tsx <MarkdownView content="..." values={...} onValuesChange={...} />
    └── useMarkdownState.ts React hook for two-way state binding
```

---

## 🚀 Quick Start

### Install (Public Beta)

```bash
# Web Component (<a-mdui>) + Core parser
npm install @a-mdui/web@beta

# React wrapper + hooks
npm install @a-mdui/react@beta @a-mdui/web@beta
```

### Vanilla Web Components (`<a-mdui>`)

```html
<script type="module" src="@a-mdui/web"></script>
<link rel="stylesheet" href="@a-mdui/web/styles/tokens.css">
<link rel="stylesheet" href="@a-mdui/web/styles/adaptive.css">
<link rel="stylesheet" href="@a-mdui/web/styles/components.css">

<a-mdui id="doc"></a-mdui>

<script type="module">
  const view = document.getElementById('doc');
  view.content = `
# Executive Summary
::: card
### $128,450 {+14.2%}
**Monthly Recurring Revenue**
period="vs previous 30 days"

??? qty "Order Quantity" number default=3
Total: {{qty * 49.99 | currency}}

[Cancel](action:cancel){ghost} ... [Proceed](action:order){primary}
:::
  `;

  view.addEventListener('action', (e) => {
    console.log('Action triggered:', e.detail);
  });

  view.addEventListener('valuesChange', (e) => {
    console.log('State updated:', e.detail.values);
  });
</script>
```

### React / Next.js

```tsx
import { MarkdownView, useMarkdownState } from '@a-mdui/react';
import '@a-mdui/web/styles/tokens.css';
import '@a-mdui/web/styles/adaptive.css';
import '@a-mdui/web/styles/components.css';

export function Dashboard() {
  const { values, handleValuesChange, handleAction } = useMarkdownState({ qty: 2 });

  return (
    <MarkdownView
      content={markdownString}
      values={values}
      onValuesChange={handleValuesChange}
      onAction={handleAction}
      theme={{ colors: { primary: '#2563eb' } }}
    />
  );
}
```

---

## 🛠️ Development & Testing

```bash
# Install dependencies
npm install

# Run Vitest unit & integration test suites
npm test

# Build all packages (dist/ + .d.ts)
npm run build

# Start interactive local development showcase & live style customizer
npm run dev
```
Navigate to `http://localhost:5173/` to interact with the live workbench, test sample dashboards and forms, and customize brand styling in real time!
