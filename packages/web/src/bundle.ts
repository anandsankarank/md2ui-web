import './styles/tokens.css';
import './styles/adaptive.css';
import './styles/components.css';

import * as Core from '@a-mdui/core';
import * as Web from './index.js';

const AMarkdownUI = {
  ...Core,
  ...Web
};

if (typeof window !== 'undefined') {
  (window as any).AMarkdownUI = AMarkdownUI;
}
if (typeof globalThis !== 'undefined') {
  (globalThis as any).AMarkdownUI = AMarkdownUI;
}

export * from '@a-mdui/core';
export * from './index.js';
export default AMarkdownUI;
