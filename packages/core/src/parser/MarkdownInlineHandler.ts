import { InlineSpan } from '../entity/MarkdownBlockType.js';
import { MarkdownActionHelper } from '../entity/MarkdownAction.js';
import { nextDeterministicId } from '../utility/DeterministicId.js';

export class MarkdownInlineHandler {
  /**
   * Tokenizes an inline string into InlineSpan nodes.
   */
  static parse(text: string): InlineSpan[] {
    if (!text) return [];

    const spans: InlineSpan[] = [];
    let i = 0;
    const len = text.length;
    let buffer = '';

    const flushBuffer = () => {
      if (buffer.length > 0) {
        spans.push({ type: 'text', content: buffer });
        buffer = '';
      }
    };

    while (i < len) {
      // 1. Escaped characters: \* \_ \` etc.
      if (text[i] === '\\' && i + 1 < len) {
        buffer += text[i + 1];
        i += 2;
        continue;
      }

      // 2. Inline code: `code` or ``code``
      if (text[i] === '`') {
        let tickCount = 0;
        while (i + tickCount < len && text[i + tickCount] === '`') {
          tickCount++;
        }
        const delimiter = text.slice(i, i + tickCount);
        const end = text.indexOf(delimiter, i + tickCount);
        if (end !== -1) {
          flushBuffer();
          const codeContent = text.slice(i + tickCount, end);
          spans.push({ type: 'code', content: codeContent });
          i = end + tickCount;
          continue;
        }
      }

      // 3. Interpolation: {{expr}}
      if (text[i] === '{' && text[i + 1] === '{') {
        const end = text.indexOf('}}', i + 2);
        if (end !== -1) {
          flushBuffer();
          let expr = text.slice(i + 2, end).trim();
          let nextIndex = end + 2;
          let fontStyle: string | undefined;
          let colorName: string | undefined;
          let bgColor: string | undefined;

          const isSemanticToken = (val: string): boolean => /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(val);

          const parseStyleParts = (styleSpec: string) => {
            const parts = styleSpec.split(',').map(s => s.trim());
            const fontStyles: string[] = fontStyle ? [fontStyle] : [];
            for (const part of parts) {
              if (part.startsWith('.')) {
                const fontToken = part.slice(1).trim();
                if (isSemanticToken(fontToken)) {
                  fontStyles.push(fontToken);
                }
              } else if (part.toLowerCase().startsWith('bg:')) {
                const bg = part.slice(3).trim();
                // Only semantic/palette color references are allowed (no hardcoded #hex/rgb/hsl)
                if (isSemanticToken(bg)) {
                  bgColor = bg;
                }
              } else if (part.toLowerCase().startsWith('color:')) {
                const col = part.slice(6).trim();
                if (isSemanticToken(col)) {
                  colorName = col;
                }
              } else if (part.length > 0) {
                // Only semantic/palette color references are allowed (no hardcoded #hex/rgb/hsl)
                if (isSemanticToken(part)) {
                  colorName = part;
                }
              }
            }
            if (fontStyles.length > 0) {
              fontStyle = fontStyles.join(' ');
            }
          };

          // Form 1 per SYNTAX.md §890: {{expr}}{style} e.g. {{price||currency}{.headline}}
          if (text[nextIndex] === '{' && text[nextIndex + 1] !== '{') {
            const endStyle = text.indexOf('}', nextIndex + 1);
            if (endStyle !== -1) {
              const styleSpec = text.slice(nextIndex + 1, endStyle);
              parseStyleParts(styleSpec);
              nextIndex = endStyle + 1;
            }
          }

          if (!fontStyle && !colorName && !bgColor) {
            // Form 2: 4th pipe segment: {{price|0|currency|.bold,blue}} or {{status|||red}}
            const pipeSegments = expr.split('|');
            if (pipeSegments.length >= 4) {
              const styleSpec = pipeSegments[3].trim();
              parseStyleParts(styleSpec);
              expr = pipeSegments.slice(0, 3).join('|');
            } else {
              // Form 3: Legacy colon suffix: {{status:.bold,red}} or {{monthlyRate||currency:.headline,teal}} or {{userName|Guest:.title2,accent}}
              const lastSeg = pipeSegments[pipeSegments.length - 1];
              const colonMatch = lastSeg.match(/:(\.[a-zA-Z][a-zA-Z0-9_-]*|(?:bg|color):[a-zA-Z][a-zA-Z0-9_-]*|[a-zA-Z][a-zA-Z0-9_-]*)(?:,\s*(\.[a-zA-Z][a-zA-Z0-9_-]*|(?:bg|color):[a-zA-Z][a-zA-Z0-9_-]*|[a-zA-Z][a-zA-Z0-9_-]*))*$/);
              if (colonMatch) {
                const styleSpec = lastSeg.slice(colonMatch.index! + 1);
                parseStyleParts(styleSpec);
                pipeSegments[pipeSegments.length - 1] = lastSeg.slice(0, colonMatch.index!);
                expr = pipeSegments.join('|');
              }
            }
          }

          spans.push({
            type: 'interpolation',
            content: expr,
            fontStyle,
            colorName,
            ...(bgColor ? { bgColor } : {})
          });
          i = nextIndex;
          continue;
        }
      }

      // 4. Custom Style Spans: {.fontStyle,colorName}text{} or {red}text{} or {.title2}text{}
      if (text[i] === '{' && text[i + 1] !== '{' && text[i + 1] !== '}') {
        const closeBrace = text.indexOf('}', i + 1);
        if (closeBrace !== -1) {
          const spec = text.slice(i + 1, closeBrace);
          const isSemanticToken = (val: string): boolean => /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(val);
          // Only if spec looks like a style (.font, bg:color, color:name, color, or comma) - hardcoded hex/rgb/hsl disallowed
          const isStyleSpec =
            spec.startsWith('.') ||
            spec.toLowerCase().startsWith('bg:') ||
            spec.toLowerCase().startsWith('color:') ||
            spec.includes(',') ||
            isSemanticToken(spec);
          if (isStyleSpec) {
            const closingTag = text.indexOf('{}', closeBrace + 1);
            if (closingTag !== -1) {
              const parts = spec.split(',').map(s => s.trim());
              const fontStyles: string[] = [];
              let fontStyle: string | undefined;
              let colorName: string | undefined;
              let bgColor: string | undefined;

              for (const part of parts) {
                if (part.startsWith('.')) {
                  const fontToken = part.slice(1).trim();
                  if (isSemanticToken(fontToken)) {
                    fontStyles.push(fontToken);
                  }
                } else if (part.toLowerCase().startsWith('bg:')) {
                  const bg = part.slice(3).trim();
                  if (isSemanticToken(bg)) {
                    bgColor = bg;
                  }
                } else if (part.toLowerCase().startsWith('color:')) {
                  const col = part.slice(6).trim();
                  if (isSemanticToken(col)) {
                    colorName = col;
                  }
                } else if (part.length > 0) {
                  if (isSemanticToken(part)) {
                    colorName = part;
                  }
                }
              }
              if (fontStyles.length > 0) {
                fontStyle = fontStyles.join(' ');
              }

              if (fontStyle || colorName || bgColor) {
                flushBuffer();
                const innerText = text.slice(closeBrace + 1, closingTag);
                const children = this.parse(innerText);

                spans.push({
                  type: 'customStyle',
                  content: innerText,
                  fontStyle,
                  colorName,
                  ...(bgColor ? { bgColor } : {}),
                  children
                });

                i = closingTag + 2;
                continue;
              }
            }
          }
        }
      }

      // 5. Action links or normal links: [Label](url){attributes} or [Label](action:...)
      if (text[i] === '[') {
        const endBracket = text.indexOf(']', i + 1);
        if (endBracket !== -1 && text[endBracket + 1] === '(') {
          let parenDepth = 1;
          let endParen = -1;
          for (let p = endBracket + 2; p < text.length; p++) {
            if (text[p] === '(') {
              parenDepth++;
            } else if (text[p] === ')') {
              parenDepth--;
              if (parenDepth === 0) {
                endParen = p;
                break;
              }
            }
          }
          if (endParen !== -1) {
            flushBuffer();
            const label = text.slice(i + 1, endBracket);
            const url = text.slice(endBracket + 2, endParen);
            let nextIndex = endParen + 1;

            // Check for optional trailing {style}
            let attrStr = '';
            if (text[nextIndex] === '{') {
              const endAttr = text.indexOf('}', nextIndex + 1);
              if (endAttr !== -1) {
                attrStr = text.slice(nextIndex, endAttr + 1);
                nextIndex = endAttr + 1;
              }
            }

            const isActionScheme =
              /^(action:|event:|open-panel:|panel:|set:|toggle:|clear:|insert:|push:|insert-item:|remove:|delete:|remove-item:|copy:|clipboard:|open-url:|url:|submit:|submit\(|submit$|https?:|>>>)/i.test(url.trim()) ||
              attrStr.length > 0;

            if (isActionScheme) {
              const parsedTrigger = MarkdownActionHelper.parseTrigger(url);
              const parsedAttrs = MarkdownActionHelper.parseStyleAttributes(attrStr);

              spans.push({
                type: 'link',
                content: label,
                url,
                action: {
                  id: parsedAttrs.attributes.id || (label ? label.trim().toLowerCase().replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '') : '') || nextDeterministicId('action'),
                  label,
                  trigger: parsedTrigger,
                  style: parsedAttrs.style,
                  icon: parsedAttrs.icon,
                  attributes: parsedAttrs.attributes
                },
                children: this.parse(label)
              });
            } else {
              spans.push({
                type: 'link',
                content: label,
                url,
                children: this.parse(label)
              });
            }

            i = nextIndex;
            continue;
          }
        }

        // Footnote reference: [^id]
        if (text[i + 1] === '^') {
          const endBracket = text.indexOf(']', i + 2);
          if (endBracket !== -1) {
            flushBuffer();
            const id = text.slice(i + 2, endBracket);
            spans.push({ type: 'footnoteRef', content: id });
            i = endBracket + 1;
            continue;
          }
        }
      }

      // 6. Bold + Italic: ***text***
      if (text.startsWith('***', i)) {
        const end = text.indexOf('***', i + 3);
        if (end !== -1) {
          flushBuffer();
          const inner = text.slice(i + 3, end);
          spans.push({
            type: 'boldItalic',
            content: inner,
            children: this.parse(inner)
          });
          i = end + 3;
          continue;
        }
      }

      // 7. Bold: **text**
      if (text.startsWith('**', i)) {
        const end = text.indexOf('**', i + 2);
        if (end !== -1) {
          flushBuffer();
          const inner = text.slice(i + 2, end);
          spans.push({
            type: 'bold',
            content: inner,
            children: this.parse(inner)
          });
          i = end + 2;
          continue;
        }
      }

      // 8. Underline: __text__ (RFC §3.4) and ++text++
      if (text.startsWith('__', i)) {
        const end = text.indexOf('__', i + 2);
        if (end !== -1) {
          flushBuffer();
          const inner = text.slice(i + 2, end);
          spans.push({
            type: 'underline',
            content: inner,
            children: this.parse(inner)
          });
          i = end + 2;
          continue;
        }
      }

      if (text.startsWith('++', i)) {
        const end = text.indexOf('++', i + 2);
        if (end !== -1) {
          flushBuffer();
          const inner = text.slice(i + 2, end);
          spans.push({
            type: 'underline',
            content: inner,
            children: this.parse(inner)
          });
          i = end + 2;
          continue;
        }
      }

      // 9. Strikethrough: ~~text~~
      if (text.startsWith('~~', i)) {
        const end = text.indexOf('~~', i + 2);
        if (end !== -1) {
          flushBuffer();
          const inner = text.slice(i + 2, end);
          spans.push({
            type: 'strike',
            content: inner,
            children: this.parse(inner)
          });
          i = end + 2;
          continue;
        }
      }

      // 10. Subscript: ~text~
      if (text[i] === '~' && text[i + 1] !== '~') {
        const end = text.indexOf('~', i + 1);
        if (end !== -1 && end > i + 1 && text[end + 1] !== '~') {
          flushBuffer();
          const inner = text.slice(i + 1, end);
          spans.push({ type: 'sub', content: inner });
          i = end + 1;
          continue;
        }
      }

      // 11. Superscript: ^text^
      if (text[i] === '^') {
        const end = text.indexOf('^', i + 1);
        if (end !== -1 && end > i + 1) {
          flushBuffer();
          const inner = text.slice(i + 1, end);
          spans.push({ type: 'super', content: inner });
          i = end + 1;
          continue;
        }
      }

      // 12. Italic: *text* (must not be bullet at start of line, checked by line handlers)
      if (text[i] === '*' && text[i + 1] !== '*') {
        const end = text.indexOf('*', i + 1);
        if (end !== -1 && end > i + 1 && text[end - 1] !== '\\') {
          flushBuffer();
          const inner = text.slice(i + 1, end);
          spans.push({
            type: 'italic',
            content: inner,
            children: this.parse(inner)
          });
          i = end + 1;
          continue;
        }
      }

      // Default: regular character
      buffer += text[i];
      i++;
    }

    flushBuffer();
    return spans;
  }
}
