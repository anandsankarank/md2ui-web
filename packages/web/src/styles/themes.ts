import { MarkdownTheme, themeToCssVariables } from '@a-mdui/core';
export { themeToCssVariables } from '@a-mdui/core';

/**
 * Applies a theme to a DOM element by setting CSS custom properties
 * and appending custom CSS rules if provided.
 */
export function applyTheme(element: HTMLElement, theme: MarkdownTheme): void {
  // Clear any existing --mdui-* CSS custom properties previously applied inline (except container-padding)
  const savedContainerPadding = element.style.getPropertyValue('--mdui-container-padding');
  for (let i = element.style.length - 1; i >= 0; i--) {
    const name = element.style[i];
    if (name.startsWith('--mdui-') && name !== '--mdui-container-padding') {
      element.style.removeProperty(name);
    }
  }
  if (savedContainerPadding) {
    element.style.setProperty('--mdui-container-padding', savedContainerPadding);
  }

  // When theme is 'default' (the baseline adaptive theme), we avoid stamping hardcoded inline
  // color tokens so that CSS dark/light container rules and system preferences cascade naturally.
  if (theme.name !== 'default') {
    const vars = themeToCssVariables(theme);
    for (const [prop, val] of Object.entries(vars)) {
      element.style.setProperty(prop, val);
    }
  }

  // If theme specifies element style overrides
  if (theme.elements) {
    for (const [kind, override] of Object.entries(theme.elements)) {
      if (override?.cssProperties) {
        for (const [p, v] of Object.entries(override.cssProperties)) {
          element.style.setProperty(p, v);
        }
      }
    }
  }

  // If theme has custom CSS rules, inject a scoped style tag inside shadow root or container
  if (theme.customCss) {
    let styleTag = element.querySelector('style[data-mdui-custom-theme]') as HTMLStyleElement | null;
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.setAttribute('data-mdui-custom-theme', 'true');
      element.prepend(styleTag);
    }
    styleTag.textContent = theme.customCss;
  }
}

/**
 * Default clean aesthetic theme.
 */
export const defaultTheme: MarkdownTheme = {
  name: 'default',
  colors: {
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primaryText: '#ffffff',
    secondary: '#f1f5f9',
    secondaryHover: '#e2e8f0',
    secondaryText: '#0f172a',
    destructive: '#ef4444',
    destructiveHover: '#dc2626',
    destructiveText: '#ffffff',
    background: '#ffffff',
    surface: '#ffffff',
    surfaceSubtle: '#f8fafc',
    border: '#e2e8f0',
    borderSubtle: '#f1f5f9',
    text: '#0f172a',
    textMuted: '#64748b',
    textTertiary: '#94a3b8',
    cardBackground: '#ffffff',
    codeBackground: '#f1f5f9',
    codeText: '#0f172a'
  },
  radii: {
    card: '12px',
    button: '8px',
    input: '8px',
    badge: '9999px'
  },
  spacing: {
    base: '16px',
    maxParagraphWidth: '720px',
    maxInputWidth: '540px'
  }
};

/**
 * Modern Dark Mode theme.
 */
export const darkTheme: MarkdownTheme = {
  name: 'dark',
  colors: {
    primary: '#3b82f6',
    primaryHover: '#60a5fa',
    primaryText: '#ffffff',
    secondary: '#1e293b',
    secondaryHover: '#334155',
    secondaryText: '#f8fafc',
    destructive: '#f87171',
    destructiveHover: '#ef4444',
    destructiveText: '#ffffff',
    background: '#090d16',
    surface: '#111827',
    surfaceSubtle: '#1e293b',
    border: '#1f2937',
    borderSubtle: '#334155',
    text: '#f9fafb',
    textMuted: '#9ca3af',
    textTertiary: '#64748b',
    cardBackground: '#111827',
    codeBackground: '#030712',
    codeText: '#f3f4f6'
  },
  radii: {
    card: '12px',
    button: '8px',
    input: '8px',
    badge: '9999px'
  },
  spacing: {
    base: '16px',
    maxParagraphWidth: '720px',
    maxInputWidth: '540px'
  }
};

/**
 * Fintech / Executive KPI theme with emerald greens and slate accents.
 */
export const fintechTheme: MarkdownTheme = {
  name: 'fintech',
  colors: {
    primary: '#059669',
    primaryHover: '#047857',
    primaryText: '#ffffff',
    secondary: '#f0fdf4',
    secondaryHover: '#dcfce7',
    secondaryText: '#166534',
    background: '#ffffff',
    surface: '#ffffff',
    surfaceSubtle: '#f0fdf4',
    border: '#e2e8f0',
    borderSubtle: '#dcfce7',
    text: '#0f172a',
    textMuted: '#475569',
    textTertiary: '#64748b',
    cardBackground: '#ffffff',
    codeBackground: '#f0fdf4',
    codeText: '#166534',
    accent: '#10b981'
  },
  radii: {
    card: '16px',
    button: '10px',
    input: '10px',
    badge: '9999px'
  }
};

/**
 * Dynamic brand theme generator helper.
 * Allows consuming applications to set their brand color and automatically derive
 * matching hover states, focus rings, and accents!
 */
export function createBrandTheme(brandColor: string, isDark = false): MarkdownTheme {
  return {
    name: isDark ? 'custom-brand-dark' : 'custom-brand',
    colors: {
      primary: brandColor,
      primaryHover: brandColor,
      primaryText: '#ffffff',
      secondary: isDark ? '#1e293b' : '#f1f5f9',
      secondaryHover: isDark ? '#334155' : '#e2e8f0',
      secondaryText: isDark ? '#f8fafc' : '#0f172a',
      destructive: isDark ? '#f87171' : '#ef4444',
      destructiveHover: isDark ? '#ef4444' : '#dc2626',
      destructiveText: '#ffffff',
      background: isDark ? '#0f172a' : '#ffffff',
      surface: isDark ? '#1e293b' : '#ffffff',
      surfaceSubtle: isDark ? '#1e293b' : '#f8fafc',
      border: isDark ? '#334155' : '#e2e8f0',
      borderSubtle: isDark ? '#334155' : '#f1f5f9',
      text: isDark ? '#f8fafc' : '#0f172a',
      textMuted: isDark ? '#9ca3af' : '#64748b',
      textTertiary: isDark ? '#64748b' : '#94a3b8',
      cardBackground: isDark ? '#1e293b' : '#ffffff',
      codeBackground: isDark ? '#030712' : '#f1f5f9',
      codeText: isDark ? '#f3f4f6' : '#0f172a',
      accent: brandColor
    }
  };
}
