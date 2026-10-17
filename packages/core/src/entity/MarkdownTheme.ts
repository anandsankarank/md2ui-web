export type MarkdownElementKind =
  | 'root'
  | 'heading'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'heading5'
  | 'heading6'
  | 'paragraph'
  | 'blockquote'
  | 'codeBlock'
  | 'inlineCode'
  | 'table'
  | 'tableHeader'
  | 'tableCell'
  | 'tableRow'
  | 'list'
  | 'listItem'
  | 'divider'
  | 'dividerBleed'
  | 'image'
  | 'media'
  | 'metric'
  | 'metricNumeral'
  | 'metricPill'
  | 'action'
  | 'actionPrimary'
  | 'actionSecondary'
  | 'actionGhost'
  | 'actionDestructive'
  | 'actionCell'
  | 'actionRow'
  | 'group'
  | 'card'
  | 'positiveCard'
  | 'negativeCard'
  | 'neutralCard'
  | 'hero'
  | 'grid'
  | 'row'
  | 'column'
  | 'flow'
  | 'carousel'
  | 'skeleton'
  | 'accordion'
  | 'accordionHeader'
  | 'accordionContent'
  | 'input'
  | 'inputLabel'
  | 'inputControl'
  | 'inputError'
  | 'inputNotes'
  | 'toggle'
  | 'slider'
  | 'segmented';

export interface MarkdownThemeColors {
  primary?: string;
  primaryHover?: string;
  primaryText?: string;
  secondary?: string;
  secondaryHover?: string;
  secondaryText?: string;
  destructive?: string;
  destructiveHover?: string;
  destructiveText?: string;
  background?: string;
  surface?: string;
  surfaceSubtle?: string;
  border?: string;
  borderSubtle?: string;
  text?: string;
  textMuted?: string;
  textTertiary?: string;
  success?: string;
  successBackground?: string;
  successBorder?: string;
  warning?: string;
  warningBackground?: string;
  warningBorder?: string;
  accent?: string;
  cardBackground?: string;
  codeBackground?: string;
  codeText?: string;
}

export interface MarkdownThemeTypography {
  fontFamily?: string;
  fontFamilyMono?: string;
  fontSizeBase?: string;
  lineHeight?: string;
  h1Size?: string;
  h2Size?: string;
  h3Size?: string;
  h4Size?: string;
  h5Size?: string;
  h6Size?: string;
  fontWeightBold?: string | number;
}

export interface MarkdownThemeSpacing {
  base?: string;
  xs?: string;
  sm?: string;
  md?: string;
  lg?: string;
  xl?: string;
  maxParagraphWidth?: string;
  maxInputWidth?: string;
}

export interface MarkdownThemeRadii {
  card?: string;
  button?: string;
  input?: string;
  badge?: string;
  code?: string;
}

export interface MarkdownThemeShadows {
  sm?: string;
  md?: string;
  lg?: string;
  card?: string;
}

export interface MarkdownElementStyleOverrides {
  cssProperties?: Record<string, string>;
  className?: string;
  style?: Record<string, string | number>;
}

export interface MarkdownTheme {
  name?: string;
  colors?: MarkdownThemeColors;
  typography?: MarkdownThemeTypography;
  spacing?: MarkdownThemeSpacing;
  radii?: MarkdownThemeRadii;
  shadows?: MarkdownThemeShadows;
  elements?: Partial<Record<MarkdownElementKind, MarkdownElementStyleOverrides>>;
  classNames?: Partial<Record<MarkdownElementKind, string>>;
  customCss?: string;
}

/**
 * Converts a MarkdownTheme configuration into standard CSS custom properties (--mdui-*).
 */
export function themeToCssVariables(theme: MarkdownTheme): Record<string, string> {
  const vars: Record<string, string> = {};

  if (theme.colors) {
    if (theme.colors.primary) vars['--mdui-color-primary'] = theme.colors.primary;
    if (theme.colors.primaryHover) vars['--mdui-color-primary-hover'] = theme.colors.primaryHover;
    if (theme.colors.primaryText) vars['--mdui-color-primary-text'] = theme.colors.primaryText;
    if (theme.colors.secondary) vars['--mdui-color-secondary'] = theme.colors.secondary;
    if (theme.colors.secondaryHover) vars['--mdui-color-secondary-hover'] = theme.colors.secondaryHover;
    if (theme.colors.secondaryText) vars['--mdui-color-secondary-text'] = theme.colors.secondaryText;
    if (theme.colors.destructive) vars['--mdui-color-destructive'] = theme.colors.destructive;
    if (theme.colors.destructiveHover) vars['--mdui-color-destructive-hover'] = theme.colors.destructiveHover;
    if (theme.colors.destructiveText) vars['--mdui-color-destructive-text'] = theme.colors.destructiveText;
    if (theme.colors.background) vars['--mdui-color-background'] = theme.colors.background;
    if (theme.colors.surface) vars['--mdui-color-surface'] = theme.colors.surface;
    if (theme.colors.surfaceSubtle) vars['--mdui-color-surface-subtle'] = theme.colors.surfaceSubtle;
    if (theme.colors.border) vars['--mdui-color-border'] = theme.colors.border;
    if (theme.colors.borderSubtle) vars['--mdui-color-border-subtle'] = theme.colors.borderSubtle;
    if (theme.colors.text) vars['--mdui-color-text'] = theme.colors.text;
    if (theme.colors.textMuted) vars['--mdui-color-text-muted'] = theme.colors.textMuted;
    if (theme.colors.textTertiary) vars['--mdui-color-text-tertiary'] = theme.colors.textTertiary;
    if (theme.colors.success) vars['--mdui-color-success'] = theme.colors.success;
    if (theme.colors.successBackground) vars['--mdui-color-success-bg'] = theme.colors.successBackground;
    if (theme.colors.successBorder) vars['--mdui-color-success-border'] = theme.colors.successBorder;
    if (theme.colors.warning) vars['--mdui-color-warning'] = theme.colors.warning;
    if (theme.colors.warningBackground) vars['--mdui-color-warning-bg'] = theme.colors.warningBackground;
    if (theme.colors.warningBorder) vars['--mdui-color-warning-border'] = theme.colors.warningBorder;
    if (theme.colors.accent) vars['--mdui-color-accent'] = theme.colors.accent;
    if (theme.colors.cardBackground) vars['--mdui-color-card-bg'] = theme.colors.cardBackground;
    if (theme.colors.codeBackground) vars['--mdui-color-code-bg'] = theme.colors.codeBackground;
    if (theme.colors.codeText) vars['--mdui-color-code-text'] = theme.colors.codeText;
  }

  if (theme.typography) {
    if (theme.typography.fontFamily) vars['--mdui-font-family'] = theme.typography.fontFamily;
    if (theme.typography.fontFamilyMono) vars['--mdui-font-mono'] = theme.typography.fontFamilyMono;
    if (theme.typography.fontSizeBase) vars['--mdui-font-size-base'] = theme.typography.fontSizeBase;
    if (theme.typography.lineHeight) vars['--mdui-line-height'] = theme.typography.lineHeight;
    if (theme.typography.h1Size) vars['--mdui-font-size-h1'] = theme.typography.h1Size;
    if (theme.typography.h2Size) vars['--mdui-font-size-h2'] = theme.typography.h2Size;
    if (theme.typography.h3Size) vars['--mdui-font-size-h3'] = theme.typography.h3Size;
    if (theme.typography.h4Size) vars['--mdui-font-size-h4'] = theme.typography.h4Size;
    if (theme.typography.h5Size) vars['--mdui-font-size-h5'] = theme.typography.h5Size;
    if (theme.typography.h6Size) vars['--mdui-font-size-h6'] = theme.typography.h6Size;
  }

  if (theme.spacing) {
    if (theme.spacing.base) vars['--mdui-spacing'] = theme.spacing.base;
    if (theme.spacing.xs) vars['--mdui-spacing-xs'] = theme.spacing.xs;
    if (theme.spacing.sm) vars['--mdui-spacing-sm'] = theme.spacing.sm;
    if (theme.spacing.md) vars['--mdui-spacing-md'] = theme.spacing.md;
    if (theme.spacing.lg) vars['--mdui-spacing-lg'] = theme.spacing.lg;
    if (theme.spacing.xl) vars['--mdui-spacing-xl'] = theme.spacing.xl;
    if (theme.spacing.maxParagraphWidth) vars['--mdui-max-paragraph-width'] = theme.spacing.maxParagraphWidth;
    if (theme.spacing.maxInputWidth) vars['--mdui-max-input-width'] = theme.spacing.maxInputWidth;
  }

  if (theme.radii) {
    if (theme.radii.card) vars['--mdui-radius-card'] = theme.radii.card;
    if (theme.radii.button) vars['--mdui-radius-button'] = theme.radii.button;
    if (theme.radii.input) vars['--mdui-radius-input'] = theme.radii.input;
    if (theme.radii.badge) vars['--mdui-radius-badge'] = theme.radii.badge;
    if (theme.radii.code) vars['--mdui-radius-code'] = theme.radii.code;
  }

  if (theme.shadows) {
    if (theme.shadows.sm) vars['--mdui-shadow-sm'] = theme.shadows.sm;
    if (theme.shadows.md) vars['--mdui-shadow-md'] = theme.shadows.md;
    if (theme.shadows.lg) vars['--mdui-shadow-lg'] = theme.shadows.lg;
    if (theme.shadows.card) vars['--mdui-shadow-card'] = theme.shadows.card;
  }

  return vars;
}
