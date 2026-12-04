import expand, { extract, type SyntaxType } from 'emmet';

export interface EmmetSuggestion {
  abbreviation: string;
  startOffset: number;
  endOffset: number;
  expanded: string;
  cursorOffset: number;
  syntaxLabel: string;
}

interface SyntaxProfile {
  syntax: string;
  type: SyntaxType;
  label: string;
  strictBoilerplateOnly?: boolean;
}

const KNOWN_HTML_TAGS = new Set([
  'a', 'abbr', 'address', 'article', 'aside', 'audio', 'b', 'base', 'bdi', 'bdo',
  'blockquote', 'body', 'br', 'button', 'canvas', 'caption', 'cite', 'code', 'col',
  'colgroup', 'data', 'datalist', 'dd', 'del', 'details', 'dfn', 'dialog', 'div',
  'dl', 'dt', 'em', 'embed', 'fieldset', 'figcaption', 'figure', 'footer', 'form',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'header', 'hgroup', 'hr', 'html',
  'i', 'iframe', 'img', 'input', 'ins', 'kbd', 'label', 'legend', 'li', 'link',
  'main', 'map', 'mark', 'menu', 'meta', 'meter', 'nav', 'noscript', 'object',
  'ol', 'optgroup', 'option', 'output', 'p', 'picture', 'pre', 'progress', 'q',
  'rp', 'rt', 'ruby', 's', 'samp', 'script', 'section', 'select', 'slot', 'small',
  'source', 'span', 'strong', 'style', 'sub', 'summary', 'sup', 'svg', 'table',
  'tbody', 'td', 'template', 'textarea', 'tfoot', 'th', 'thead', 'time', 'title',
  'tr', 'track', 'u', 'ul', 'var', 'video', 'wbr', 'lorem', 'doc'
]);

const EMMET_OPERATOR_PATTERN = /[>+*.#[\]^:${}()!]/;

function getSyntaxProfile(fileName: string): SyntaxProfile | null {
  const lower = fileName.toLowerCase();
  const ext = lower.includes('.') ? lower.split('.').pop() ?? '' : '';

  switch (ext) {
    case 'html':
    case 'htm':
    case 'xhtml':
    case 'svelte':
    case 'vue':
    case 'php':
    case '':
    case 'txt':
      return { syntax: 'html', type: 'markup', label: 'HTML Emmet' };
    case 'jsx':
    case 'tsx':
      return { syntax: 'jsx', type: 'markup', label: 'JSX Emmet' };
    case 'xml':
    case 'svg':
      return { syntax: 'xml', type: 'markup', label: 'XML Emmet' };
    case 'css':
      return { syntax: 'css', type: 'stylesheet', label: 'CSS Emmet' };
    case 'scss':
      return { syntax: 'scss', type: 'stylesheet', label: 'SCSS Emmet' };
    case 'sass':
      return { syntax: 'sass', type: 'stylesheet', label: 'SASS Emmet' };
    case 'less':
      return { syntax: 'less', type: 'stylesheet', label: 'LESS Emmet' };
    case 'js':
    case 'mjs':
    case 'ts':
      // Di file JS/TS, aktifkan khusus shorthand HTML boilerplate (! / html:5) di baris kosong
      return { syntax: 'html', type: 'markup', label: 'HTML Emmet', strictBoilerplateOnly: true };
    default:
      return null;
  }
}

function isInsideOpenTag(lineBeforeCursor: string): boolean {
  const lastOpen = lineBeforeCursor.lastIndexOf('<');
  const lastClose = lineBeforeCursor.lastIndexOf('>');
  return lastOpen > lastClose;
}

function isValidMarkupAbbreviation(abbr: string): boolean {
  if (!abbr) return false;
  if (abbr === '!' || abbr === 'html:5' || abbr === 'doc') return true;
  if (EMMET_OPERATOR_PATTERN.test(abbr)) {
    // Hindari ekspansi jika diawali angka/simbol non-emmet seperti "1+2" atau ".5"
    if (/^[0-9]/.test(abbr) || /^\.[0-9]/.test(abbr)) return false;
    return true;
  }
  return KNOWN_HTML_TAGS.has(abbr.toLowerCase());
}

/**
 * Mengekstrak dan mengekspansi Emmet abbreviation tepat sebelum posisi kursor,
 * mengikuti perilaku Emmet bawaan Visual Studio Code.
 */
export function getEmmetSuggestion(
  text: string,
  cursorPos: number,
  fileName: string
): EmmetSuggestion | null {
  const profile = getSyntaxProfile(fileName);
  if (!profile) return null;

  const lineStart = text.lastIndexOf('\n', Math.max(0, cursorPos - 1)) + 1;
  const nextNewline = text.indexOf('\n', cursorPos);
  const lineEnd = nextNewline === -1 ? text.length : nextNewline;
  const line = text.slice(lineStart, lineEnd);
  const col = cursorPos - lineStart;

  if (col <= 0) return null;

  const lineBeforeCursor = line.slice(0, col);
  const trimmedBefore = lineBeforeCursor.trimStart();
  if (
    trimmedBefore.startsWith('//') ||
    trimmedBefore.startsWith('/*') ||
    trimmedBefore.startsWith('$') ||
    trimmedBefore.startsWith('# ')
  ) {
    return null;
  }

  if (profile.strictBoilerplateOnly) {
    const trimmed = lineBeforeCursor.trim();
    if (trimmed !== '!' && trimmed !== 'html:5') {
      return null;
    }
  }

  if (profile.type === 'markup' && isInsideOpenTag(lineBeforeCursor)) {
    return null;
  }

  const extracted = extract(line, col, { type: profile.type, lookAhead: false });
  if (!extracted || !extracted.abbreviation) return null;

  const { abbreviation, start, end } = extracted;
  // Pastikan kursor tepat berada di ujung abbreviation
  if (end !== col) return null;

  const charBefore = start > 0 ? line[start - 1] : '';
  if (charBefore && !/[\s>]/.test(charBefore)) {
    return null;
  }

  if (profile.type === 'markup' && !isValidMarkupAbbreviation(abbreviation)) {
    return null;
  }

  const leadingIndentMatch = line.slice(0, start).match(/^\s*/);
  const baseIndent = leadingIndentMatch ? leadingIndentMatch[0] : '';

  let firstEmptyOffset: number | null = null;
  let firstAnyOffset: number | null = null;

  try {
    const expanded = expand(abbreviation, {
      syntax: profile.syntax,
      type: profile.type,
      options: {
        'output.indent': '  ',
        'output.baseIndent': baseIndent,
        'output.field': (_idx: number, placeholder: string, offset: number) => {
          if (firstAnyOffset === null) {
            firstAnyOffset = offset;
          }
          if (placeholder === '' && firstEmptyOffset === null) {
            firstEmptyOffset = offset;
          }
          return placeholder;
        }
      }
    });

    if (!expanded || expanded === abbreviation) return null;

    if (profile.type === 'stylesheet') {
      // Hindari ekspansi kata biasa menjadi "kata: ;" jika bukan snippet CSS dikenal
      if (/^[a-zA-Z-]+:\s*;$/.test(expanded.trim()) && !abbreviation.includes(':')) {
        return null;
      }
    }

    const cursorOffset = firstEmptyOffset ?? firstAnyOffset ?? expanded.length;

    return {
      abbreviation,
      startOffset: lineStart + start,
      endOffset: lineStart + end,
      expanded,
      cursorOffset,
      syntaxLabel: profile.label
    };
  } catch {
    return null;
  }
}
