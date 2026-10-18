# A-MarkdownUI (`a-mdui`) Web Architecture & Design Decisions

This document provides a comprehensive overview of the internal architecture, design principles, subsystem pipelines, and Architecture Decision Records (ADRs) for engineers maintaining and extending **A-MarkdownUI** (short form: **`a-mdui`**) on Web and TypeScript platforms.

- For the normative language specification, AST schema, and parser conformance rules, refer to [**RFC.md**](https://github.com/anandsankarank/MD2UI/blob/main/spec/RFC.md).
- For document authoring syntax, cheatsheets, and grammar reference, refer to [**Syntax.md**](https://github.com/anandsankarank/MD2UI/blob/main/spec/Syntax.md).
- For quick-start guides and integration examples, refer to [**README.md**](README.md).

---

## 1. Architectural Principles & Goals

1. **High-Performance Streaming Pipeline**: Markdown is processed via a streaming SAX-style line parser in pure TypeScript (`@a-mdui/core`) rather than constructing heavy monolithic syntax trees. This delivers low latency, predictable memory usage, and direct event piping into reactive DOM and Web Component renderers.
2. **Autonomous Ergonomics (Zero Layout Parameters in Markdown)**: Content authors write clean markdown without hardcoding pixel widths, column spans, or breakpoint triggers. The layout engine autonomously measures container width (via CSS Container Queries and `ResizeObserver`) and applies ergonomic reading and form standards.
3. **Pure Semantic Parity**: Structural groupings (`:::`) use canonical semantic names (`row`, `column`, `grid`, `flow`, `carousel`, `auto`, `card`, `hero`, `plain`, `spacer`) with zero shorthand aliases (`col`, `vertical`, `horizontal` were intentionally pruned to guarantee cross-platform predictability with iOS/macOS).
4. **Environment-Driven Cascading Styling**: All visual representations (typography, colors, backgrounds, borders, card styles, input controls, accordions) are decoupled from the parser and resolved through standard **CSS Custom Properties (Variables)** cascading naturally through the DOM tree (`--mdui-*`).
5. **Universal Framework Agnosticism**: Built on modern web standards (Custom Elements / Web Components `<a-mdui>`), allowing 100% native consumption across **Angular**, **React / Next.js**, **Vue**, **Svelte**, and plain HTML.
6. **Strict Test Isolation & Concurrency Safety**: Handlers, registry instances, and parser state are architected for isolation, ensuring parallel test execution (`vitest`) without cross-test race conditions or mutable global state pollution.

---

## 2. High-Level Architecture Overview

```mermaid
graph TD
    A["Raw .amdui / .mdui String"] --> B["MarkdownSAXParser (@a-mdui/core)"]
    B --> C["MarkdownHandlerRegistry (20 Priority Handlers)"]
    C --> D["Streaming SAX Events (MarkdownTag)"]
    D --> E["MarkdownUIAccumulator"]
    E --> F["ParsedBlock Intermediate Representation"]
    F --> G["<a-mdui> (MarkdownView Custom Element)"]
    G --> H["Adaptive Layout Engine (Flex / Grid / Flow / Vertical)"]
    H --> I["CSS Custom Properties (--mdui-*) & Reactive DOM"]
```

The rendering lifecycle is divided into five distinct phases:
1. **Lexing & Line Handling**: `MarkdownSAXParser` steps through lines and delegates to the first `MarkdownLineHandler` in `MarkdownHandlerRegistry` that claims the line syntax.
2. **Inline Processing**: Inline handlers identify and emit character ranges (bold, italic, code, links, interpolation, footnotes, custom styles).
3. **SAX Event Emission**: The parser notifies its delegate (`MarkdownSAXParserDelegate`) of opening/closing tags and character text.
4. **Block Accumulation**: `MarkdownUIAccumulator` structures SAX events into an intermediate representation (`ParsedBlock[]`).
5. **Adaptive Layout & Rendering**: `<a-mdui>` presents blocks within an adaptive container where layout traits resolve dynamic content widths, clamping, and full-bleed banners.

---

## 3. Parser & Handler Subsystem (`packages/core/src/parser/`)

### 3.1 Streaming SAX Parser (`MarkdownSAXParser`)
Unlike traditional AST-based parsers that construct deep recursive tree hierarchies for an entire document before processing, `MarkdownSAXParser` processes the document line-by-line in a single forward pass:
* **Context Interface (`MarkdownParserContext`)**: Handlers interact with the parser through `MarkdownParserContext`, abstracting document state, rule registration, variable stores, and tag emission.
* **Stateless Delegation**: Emits `startElement(tag: MarkdownTag)`, `endElement(tag: MarkdownTag)`, and `characters(text: string)` to `MarkdownSAXParserDelegate`.

```typescript
export interface MarkdownSAXParserDelegate {
  startElement(tag: MarkdownTag): void;
  endElement(tag: MarkdownTag): void;
  characters(text: string): void;
}

export interface MarkdownParserContext {
  emitTag(tag: MarkdownTag): void;
  closeImplicitBlocks(excluding?: MarkdownLineHandler): void;
  getVariable(key: string): MarkdownVariable | undefined;
  setVariable(key: string, value: MarkdownVariable): void;
  readonly lineNumber: number;
}
```

### 3.2 Handler Registry (`MarkdownHandlerRegistry`)
The parser delegates line matching to a chain of responsibility governed by `MarkdownHandlerRegistry`. Handlers are evaluated in a strict, deterministic priority order:

| Order | Handler Type | Trigger / Syntax | Responsibility |
| :---: | :--- | :--- | :--- |
| **1** | `MarkdownPanelHandler` | `>>> sheet`, `>>> page` | Top priority to intercept raw content inside modals/sheets before inner handlers execute. |
| **2** | `LoopHandler` | `~~~ items as item` | Consumes template loops and records iterations. |
| **3** | `DataVariableHandler` | `@dataset([ ... ])` | Pre-parses JSON arrays/objects into structured data variables. |
| **4** | `RuleDefinitionHandler` | `/// field: rule` | Compiles declarative validation rules into the rule registry. |
| **5** | `MarkdownInputHandler` | `??? id: text` | Interactive form inputs (multi-line blocks and single-line shorthands). |
| **6** | `AccordionHandler` | `^^^ id: title` | Collapsible disclosure sections. |
| **7** | `ConditionalHandler` | `||| condition` | State-driven conditional view blocks. |
| **8** | `ActionHandler` | `!!! button` | Multi-line action buttons and event triggers. |
| **9** | `CodeBlockHandler` | ```` ```code ```` | Fenced code blocks with optional language specifier. |
| **10** | `EmptyLineHandler` | Empty / whitespace | Closes pending soft-breaks and unconstrained blocks. |
| **11** | `BlockquoteHandler` | `> quote` | Quotation blocks. |
| **12** | `GroupHandler` | `::: style` | Semantic container layout blocks (direct archetypes and anonymous containers). |
| **13** | `ListHandler` | `- `, `* `, `1. ` | Unordered and ordered lists with nested depth tracking. |
| **14** | `TableRowHandler` | `| A | B |` | Pipe table rows with column alignment. |
| **15** | `FootnoteDefinitionHandler` | `[^id]: note` | Footnote definitions collected for document footer. |
| **16** | `HeaderHandler` | `# H1` .. `###### H6` | Headings and KPI metric cards with delta indicators (`### $100 {+5%}`). |
| **17** | `ImageHandler` | `![alt](url)` | Standalone block images. |
| **18** | `ActionLinkHandler` | `[Label](action:...){...}`, `... [Action]` | Standalone action links and single-line action rows with spacers (`...`) and equal split (`=`). |
| **19** | `DividerHandler` | `---`, `===` | Standard and full-bleed dividers. |
| **20** | `ParagraphHandler` | Any prose line | Fallback handler for all standard text lines. |

### 3.3 Implicit Close Handshake
Markdown blocks like tables and lists do not have closing tokens (like `:::`); they close implicitly when a new, mutually exclusive block begins or when a blank line occurs.
* Handlers conforming to `MarkdownImplicitCloseHandler` implement `close(): MarkdownTag[]`.
* When a new block starts (e.g. `CodeBlockHandler` or `ListHandler`), it calls `context.closeImplicitBlocks(this)`.
* This cleanly terminates open tables or lists without requiring AST lookahead or backtracking.

---

## 4. Adaptive Layout Engine (`packages/web/src/adaptive/`)

A core innovation of **A-MarkdownUI** is its **container-aware layout engine**, implemented on the web via CSS Container Queries (`@container`), CSS Grid, CSS Flexbox, and `ResizeObserver`.

```
Available Container Width (e.g. 1024px Desktop Viewport)
│
├─ Full-Bleed Banner (::: hero / ===) ──────────────────────────────────> Spans 100% (1024px)
│
├─ Content Reading Measure (Paragraphs / Headings) ────> Clamped to 720px
│
├─ Form Controls (::: auto or vertical ???) ───────────> Clamped to 540px (Modal Form Measure)
│
└─ Container-Following (Tables / Dividers / Buttons) ──> Matches 540px / 720px (No dead space)
```

### 4.1 Inner Width Resolution Algorithm
Rather than forcing child views to stretch unconstrained to the window edge or requiring hardcoded frames:
1. **Trait Identification**:
   - Elements marked with `bleed` (heroes, `===` dividers) break out of container padding to span 100% full-bleed.
   - Elements marked with `ignoreInContainerSizing` (dividers, tables, carousels) conform to the resolved content measure.
2. **Content-Driving Measures**:
   - Headings and paragraphs clamp to `--mdui-max-paragraph-width: 720px` (65–75 characters per line).
   - Form inputs clamp to `--mdui-max-input-width: 540px` (modal form sheet measure).
3. **Dynamic Clamping**:
   - `targetWidth = min(containerWidth, maxContentWidth)`.
   - On wide desktop displays, content centers gracefully without awkward 1400px line lengths. On mobile, it fluidly fills 100% of available width.

### 4.2 Layout Group Archetypes
- **`AdaptiveVerticalLayout` (`::: column`, `::: plain`, root document)**: Vertical stack applying automatic content width clamping, rhythm spacing, and container-following traits.
- **`AdaptiveFlexLayout` (`::: auto`)**: Dynamically partitions elements using the **70% rule**; items $\le 70\%$ share rows with equal flex-grow (`flex: 1 1 0%`), while items $> 70\%$ claim dedicated full-width rows (`flex: 1 1 100%`).
- **`AdaptiveGridLayout` (`::: grid`)**: Computes responsive column counts using autonomous minmax auto-fill. On compact mobile screens (`< 720px`), guarantees a 2-column tile layout at standard font sizes with adaptive compact gap (12px) and card padding (12px 14px), and automatically reflows to 1 column when Dynamic Type or user font scaling expands. On wide desktop screens, scales fluidly across multiple columns with equal row heights.
- **`AdaptiveFlowLayout` (`::: flow`)**: Horizontal wrapping flex container ideal for chip groups, tags, and badge ribbons.

---

## 5. Reactive State, Data Binding & Evaluation (`packages/core/src/`)

### 5.1 Scoped Template Loops (`LoopHandler`)
Template loops (`~~~ items as item`) expand body lines against each record in the dataset:
* **Iteration Aliasing**: Maps `item.property` to the current iteration's record values.
* **Primitive Array Support**: Supports primitive string/number arrays (e.g. `~~~ tags as tag`), exposing `{{tag}}` and `{{tag.value}}`.
* **Built-in Loop Variables**: Automatically injects `$loop.index` (0-based), `$loop.index1` (1-based), `$loop.count` (total records), `$loop.first`, `$loop.last`, `$loop.even`, and `$loop.odd`.
* **Live Reactive Updates**: Whenever array values in host state change, `<a-mdui>` detects the mutation and automatically re-expands the loop on screen without disrupting focus on input fields.

### 5.2 Unified Rule AST & Validation Engine (`MarkdownRuleExpr` & `MarkdownValidationEngine`)
Validation rules (`/// field: rule`) and conditional blocks (`||| condition`) share one expression language, compiled by `MarkdownRuleExprParser` into a unified AST type `MarkdownRuleExpr`:
* Evaluates comparison operators (`==`, `!=`, `<`, `>`, `<=`, `>=`), set inclusion (`in [a, b]`), pattern matches (`matches /regex/`), and logical combinators (`&&`, `||`, `!`).
* `MarkdownValidationEngine` checks input field constraints upon value modification, attaching localized error messages to form fields and firing validation lifecycle events.

### 5.3 Bi-Directional State Synchronization (`effectiveValues`)
State management follows a unified, bi-directional architecture:
* **Controlled Mode**: Passing `values` and listening to `valuesChange` (or React `onValuesChange` / Angular `[(values)]`) directly connects to the host's state. Any mutation from user typing, checkboxes, or `action:set:` emits updates in real time.
* **Uncontrolled Mode**: `<a-mdui>` maintains an internal reactive state store if no external values are provided.
* **Safe Default Merging**: When documents contain `@key(...)` defaults or form input initial values, host-provided state takes precedence. Uninitialized keys in host state are populated with document defaults.

---

## 6. Web Component Architecture & Visual Customization (`packages/web/src/`)

### 6.1 Custom Element Registration (`<a-mdui>`)
The primary Web Component is registered as `<a-mdui>` (with `<markdown-view>` registered as an alias for backwards compatibility):

```typescript
// Custom element usage
const element = document.createElement('a-mdui');
element.content = '# Hello A-MarkdownUI';
element.values = { user: 'Alice' };
element.addEventListener('valuesChange', (e) => console.log(e.detail.values));
element.addEventListener('action', (e) => console.log(e.detail.action));
```

### 6.2 CSS Custom Property Cascading Hierarchy
Styles and themes flow naturally through the DOM using CSS Custom Properties (`--mdui-*`):

```
Default System Tokens (--mdui-*) in tokens.css
  └─ Host Application Global Styles (:root { --mdui-color-primary: #007aff; })
      └─ Container-Level Theme Modifiers (.custom-theme { --mdui-spacing: 24px; })
          └─ Document Inline Attributes (::: card bg: brand)
```

Core tokens include:
- `--mdui-color-primary`, `--mdui-color-secondary`, `--mdui-color-destructive`, `--mdui-color-background`
- `--mdui-max-paragraph-width: 720px`
- `--mdui-max-input-width: 540px`
- `--mdui-spacing: 16px`
- `--mdui-radius-card: 16px`, `--mdui-radius-button: 10px`

### 6.3 Specialized Component Views
- **`MarkdownBlockView`**: Master dispatcher that routes parsed blocks to dedicated visual component views.
- **`MarkdownMetricView`**: Renders KPI cards with large numerals, trend delta pills (`+14.2%`), sentiment colors (green/red/neutral), and subtitle periods.
- **`MarkdownActionView`**: Renders primary, secondary, destructive, and ghost buttons with full whole-row hit testing and disabled state evaluation.
- **`MarkdownInputView`**: Renders accessible inputs (text, number, date, select, switch, checkbox, radio) with live validation error feedback.
- **`MarkdownAccordionView`**: Renders animated, accessible disclosures (`^^^`) with whole-row hit testing.
- **`MarkdownTableView`**: Renders pipe tables with sticky headers, column alignment, and horizontal scrolling on compact screens.
- **`MarkdownCarouselView`**: Renders horizontal snap-scrolling card carousels.
- **`MarkdownChartView`**: Renders native SVG data visualizations (bar, sparkline, donut) parsed from `::: chart` blocks.
- **`MarkdownSkeletonView`**: Renders shimmer skeleton loading placeholders for asynchronous data blocks.

---

## 7. Architecture Decision Records (ADRs)

### ADR 001: Streaming SAX-Style Parser over Monolithic Tree AST
* **Status**: Accepted
* **Context**: Traditional Markdown parsers build an in-memory Abstract Syntax Tree (AST) before rendering. For interactive, reactive UI with large datasets and forms, full AST reconstruction creates high memory churn and input latency.
* **Decision**: Adopt a streaming SAX-style line parser emitting events through a protocol context in pure TypeScript (`@a-mdui/core`).
* **Consequences**: Fast single-pass parsing, streaming token support, low memory footprint.

### ADR 002: Elimination of Layout Shorthands (`col`, `horizontal`, etc.)
* **Status**: Accepted
* **Context**: Early iterations supported aliases like `::: col`, `::: vertical`, `::: horizontal`, and `::: row`. Differing aliases caused confusion across multi-platform client teams and documentation redundancy.
* **Decision**: Prune all aliases and standardize on 10 canonical semantic styles: `row`, `column`, `grid`, `flow`, `carousel`, `auto`, `card`, `hero`, `plain`, `spacer`.
* **Consequences**: Exact 1:1 parity between documentation, parser, and runtime rendering across iOS/macOS, Android, and Web.

### ADR 003: Container-Following Layout Traits (`data-layout-follow`)
* **Status**: Accepted
* **Context**: Dividers (`---`), tables, and carousels naturally want to stretch to whatever width is proposed. In custom vertical stacks, querying these elements' ideal width caused containers to blow out to the device edge, leaving awkward empty space.
* **Decision**: Mark container-following elements. Omit these elements from the container's inner content width calculation so they conform tightly to reading and form measures.
* **Consequences**: Vertical containers tightly fit the reading and form measures of their content. Dividers and tables stretch cleanly to the resolved container width.

### ADR 004: Auto-Flex 70% Threshold Rule + Option B (Flex-Grow)
* **Status**: Accepted
* **Context**: Authors need elements to sit side-by-side when space permits, but wrap to full rows when content is substantial, without embedding CSS media queries in markdown.
* **Decision**: Implement a 70% threshold: items $> 70\%$ width claim full rows; items $\le 70\%$ share rows with even flex-grow space distribution.
* **Consequences**: Clean responsive layouts across mobile, tablet, and desktop without layout parameters in `.amdui` / `.mdui` files.

### ADR 005: Clamped Paragraph (720px) and Form Input (540px) Ergonomic Measures
* **Status**: Accepted
* **Context**: On wide desktop displays, unconstrained paragraphs stretch to 1200+ pixels, causing eye-tracking fatigue. Form inputs stretch excessively, separating labels from toggle switches.
* **Decision**: Clamp unconstrained paragraphs to 720px (65–75 characters per line) and vertical form inputs to 540px (modal form sheet standard). Provide explicit CSS overrides via `--mdui-max-paragraph-width` and `--mdui-max-input-width`.
* **Consequences**: Immediately beautiful, ergonomic typography and form layouts by default.

### ADR 006: Standalone Action Links as Native Action Blocks (`ActionLinkHandler`)
* **Status**: Accepted
* **Decision**: Introduce `ActionLinkHandler` as a line-level handler that intercepts standalone lines matching `[Label](action:...){attributes}`. Emits a first-class `action` event with button capsule styling.
* **Consequences**: Authors can write standalone buttons in 1 line: `[Checkout](action:checkout){primary}`.

### ADR 007: Single-Line Multi-Action Rows with Flexible Spacers (`...`) and Equal Flex-Grow (`=`)
* **Status**: Accepted
* **Decision**: Support standalone single-line multi-action rows governed strictly by **The 3 Golden Rules**:
  1. **Rule 1 (Standalone Lines Only)**: Activates strictly on lines consisting solely of action items, spacer symbols (`...`), equal-grow operators (`=`), and optional whitespace. Never intercepts inline links or ellipses within standard prose.
  2. **Rule 2 (Tiny, Intuitive Symbol Set)**: Restrict layout operators to `...` (flexible spacer) and `=` (equal 50/50 flex-grow).
  3. **Rule 3 (Simplified Style Shorthands)**: Action styles can be authored directly within `{}` without the `style:` prefix (`{primary}`, `{secondary}`, `{ghost}`, `{destructive}`, `{plain}`).
* **Consequences**: Drastically reduces authoring boilerplate for button bars and modal footers.

### ADR 008: Metric KPI Cards with Delta Indicators (`### $128k {+14.2%}`)
* **Status**: Accepted
* **Decision**: Extend ATX headings with inline attribute braces (`### <numeral> {<delta> [sentiment] [modifiers]}`) governed strictly by **The 3 Golden Rules**:
  1. **Rule 1 (Standalone Heading Lines Only)**: Activates strictly on heading lines (`#`, `##`, `###`).
  2. **Rule 2 (Tiny, Intuitive Symbols)**: Recognizes standard math and direction symbols: `{+14.2%}` (green `↑`), `{-1.4%}` (red `↓`), `{neutral}` / `{0.0%}` (gray `→`).
  3. **Rule 3 (Clean Attribute Shorthand & Inverted Metrics)**: Supports `good` and `bad` inverted sentiment qualifiers (e.g. `### 1.18% {-0.4% good}`), period subtitles (`period="..."`), and numeral sizing overrides.
* **Consequences**: Production-grade KPI metric cards authored in 3 lines inside `::: card` containers.

### ADR 009: True Two-Way Bi-Directional Binding via `values` and Unified Recursive Tree
* **Status**: Accepted
* **Decision**:
  1. **Canonical Two-Way Binding**: Expose `values: Record<string, MarkdownVariable>` and `valuesChange` event.
  2. **Single Source of Truth (`effectiveValues`)**: Seamlessly support both controlled mode (host state drives the component) and uncontrolled mode (internal state).
  3. **Document Default Merging**: Document `@key(...)` and input defaults merge into active state only for missing keys, guaranteeing host-supplied state takes precedence.
  4. **Recursive `MarkdownVariable` Tree**: Full JSON tree structure support with dot-notation flattening and multi-format ISO 8601 date parsing.
* **Consequences**: Idiomatic usage across Angular (`[(values)]="state"`), React (`values={state} onValuesChange={setState}`), and Vue (`v-model="state"`).

---

## 8. Monorepo Package & Directory Layout

```
packages/web/
├── package.json                         # Monorepo root config (workspaces: packages/*, apps/*)
├── tsconfig.json                        # Root composite solution references
├── .gitignore                           # Comprehensive web & build ignore rules
├── ARCHITECTURE.md                      # Architecture & design decisions
├── README.md                            # Getting started & public API reference
│
├── packages/
│   ├── core/                            # @a-mdui/core (Zero-dependency pure TypeScript)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts                 # Public API exports
│   │   │   ├── parser/                  # SAX streaming parser & line/inline handlers
│   │   │   │   ├── MarkdownSAXParser.ts
│   │   │   │   ├── MarkdownHandlerRegistry.ts # 20-handler priority registry
│   │   │   │   ├── MarkdownLineHandler.ts
│   │   │   │   ├── MarkdownInlineHandler.ts
│   │   │   │   ├── MarkdownRuleExprParser.ts
│   │   │   │   ├── ActionLinkHandler.ts
│   │   │   │   ├── accumulator/         # MarkdownUIAccumulator
│   │   │   │   └── handlers/            # 20 Individual line handlers
│   │   │   ├── entity/                  # AST structures & domain models
│   │   │   │   ├── MarkdownVariable.ts
│   │   │   │   ├── MarkdownRuleExpr.ts
│   │   │   │   ├── MarkdownBlockType.ts
│   │   │   │   ├── MarkdownMetricDelta.ts
│   │   │   │   ├── MarkdownAction.ts
│   │   │   │   ├── MarkdownInput.ts
│   │   │   │   ├── MarkdownGroup.ts
│   │   │   │   ├── MarkdownPanel.ts
│   │   │   │   └── MarkdownTheme.ts
│   │   │   ├── validation/              # MarkdownValidationEngine
│   │   │   └── utility/                 # DateParser, ExpressionEvaluator, TemplateInterpolator
│   │   └── test/                        # Vitest unit test suites
│   │
│   ├── web/                             # @a-mdui/web (Web Components & Layout Engine)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── index.ts                 # Custom element registration (<a-mdui>)
│   │   │   ├── MarkdownView.ts          # Core Web Component
│   │   │   ├── adaptive/                # Responsive layout engines
│   │   │   │   ├── AdaptiveVerticalLayout.ts
│   │   │   │   ├── AdaptiveFlexLayout.ts
│   │   │   │   ├── AdaptiveGridLayout.ts
│   │   │   │   └── AdaptiveFlowLayout.ts
│   │   │   ├── components/              # Block views & renderers
│   │   │   │   ├── MarkdownBlockView.ts
│   │   │   │   ├── MarkdownMetricView.ts
│   │   │   │   ├── MarkdownActionView.ts
│   │   │   │   ├── MarkdownInputView.ts
│   │   │   │   ├── MarkdownAccordionView.ts
│   │   │   │   ├── MarkdownConditionalView.ts
│   │   │   │   ├── MarkdownTableView.ts
│   │   │   │   ├── MarkdownCarouselView.ts
│   │   │   │   ├── MarkdownChartView.ts
│   │   │   │   └── MarkdownSkeletonView.ts
│   │   │   ├── custom/                  # MarkdownCustomStyleRegistry
│   │   │   └── styles/                  # CSS tokens & themes (tokens.css, adaptive.css, components.css)
│   │   └── test/                        # Web component test suites
│   │
│   └── react/                           # @a-mdui/react (Idiomatic React Wrapper)
│       ├── package.json
│       ├── tsconfig.json
│       ├── src/
│       │   ├── index.ts
│       │   ├── MarkdownView.tsx         # React wrapper for <a-mdui>
│       │   └── useMarkdownState.ts      # Two-way reactive state hook
│       └── test/                        # React binding test suites
│
└── apps/
    └── demo/                            # MarkdownUI Studio interactive workbench
        ├── index.html                   # Studio workbench UI
        ├── demo.css                     # Studio styles & glassmorphic theme
        ├── main.ts                      # Workbench controller & document switcher
        └── mdui/                        # Showcase templates (Checkout, Dashboard, Charts, etc.)
