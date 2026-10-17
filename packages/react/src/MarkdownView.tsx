import React, { useEffect, useRef } from 'react';
import '@a-mdui/web';
import { MarkdownView as WebMarkdownView, MarkdownPaddingValue } from '@a-mdui/web';
import { MarkdownTheme, MarkdownAction, MarkdownElementKind } from '@a-mdui/core';

export interface MarkdownViewProps {
  content?: string;
  src?: string;
  values?: Record<string, unknown>;
  onValuesChange?: (values: Record<string, unknown>, key?: string, value?: unknown) => void;
  onAction?: (action: MarkdownAction) => void;
  onSubmit?: (detail: { action: MarkdownAction; values: Record<string, unknown>; valid: boolean }) => void;
  theme?: MarkdownTheme;
  classNames?: Partial<Record<MarkdownElementKind, string>>;
  className?: string;
  style?: React.CSSProperties;
  markdownPadding?: MarkdownPaddingValue;
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({
  content,
  src,
  values,
  onValuesChange,
  onAction,
  onSubmit,
  theme,
  classNames,
  className,
  style,
  markdownPadding
}) => {
  const ref = useRef<WebMarkdownView | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (content !== undefined) el.content = content;
    if (src !== undefined) el.setAttribute('src', src);
    if (values !== undefined) el.values = values;
    if (theme !== undefined) el.theme = theme;
    if (classNames !== undefined) el.classNames = classNames;
    if (markdownPadding !== undefined) el.markdownPadding(markdownPadding);
  }, [content, src, values, theme, classNames, markdownPadding]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleValuesChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ values: Record<string, unknown>; key?: string; value?: unknown }>;
      onValuesChange?.(customEvent.detail.values, customEvent.detail.key, customEvent.detail.value);
    };

    const handleAction = (e: Event) => {
      const customEvent = e as CustomEvent<MarkdownAction>;
      onAction?.(customEvent.detail);
    };

    const handleSubmit = (e: Event) => {
      const customEvent = e as CustomEvent<{ action: MarkdownAction; values: Record<string, unknown>; valid: boolean }>;
      onSubmit?.(customEvent.detail);
    };

    el.addEventListener('valuesChange', handleValuesChange);
    el.addEventListener('action', handleAction);
    el.addEventListener('submit', handleSubmit);

    return () => {
      el.removeEventListener('valuesChange', handleValuesChange);
      el.removeEventListener('action', handleAction);
      el.removeEventListener('submit', handleSubmit);
    };
  }, [onValuesChange, onAction, onSubmit]);

  return (
    // @ts-expect-error Custom element typing
    <a-mdui
      ref={ref}
      className={className}
      style={style}
    />
  );
};
