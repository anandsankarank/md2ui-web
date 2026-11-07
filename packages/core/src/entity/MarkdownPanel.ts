export interface MarkdownPanel {
  id: string;
  type: 'sheet' | 'page' | 'alert' | 'actionSheet' | string;
  displayMode?: 'sheet' | 'page' | 'alert' | 'actionSheet' | string;
  title?: string;
  content: string;
  attributes: Record<string, string>;
}
