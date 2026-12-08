import * as acorn from 'acorn';

export interface CodeDiagnostic {
  lineIndex: number; // 0-based
  message: string;
  severity: 'error';
}

const JS_GLOBALS = new Set([
  'console', 'Math', 'JSON', 'Array', 'Object', 'String', 'Number', 'Boolean',
  'Symbol', 'BigInt', 'Date', 'RegExp', 'Map', 'Set', 'WeakMap', 'WeakSet',
  'Promise', 'Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent',
  'decodeURIComponent', 'encodeURI', 'decodeURI', 'setTimeout', 'clearTimeout',
  'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
  'fetch', 'URL', 'URLSearchParams', 'Headers', 'Request', 'Response', 'FormData',
  'localStorage', 'sessionStorage', 'window', 'document', 'navigator', 'location',
  'history', 'alert', 'confirm', 'prompt', 'undefined', 'NaN', 'Infinity',
  'globalThis', 'Intl', 'Proxy', 'Reflect', 'eval', 'arguments', 'this', 'super',
  'Uint8Array', 'Int32Array', 'ArrayBuffer', 'DataView', 'TextEncoder', 'TextDecoder',
  'crypto', 'performance', 'queueMicrotask', 'structuredClone', 'atob', 'btoa'
]);

const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for',
  'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not',
  'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield'
]);

const PYTHON_BUILTINS = new Set([
  'abs', 'all', 'any', 'bin', 'bool', 'bytes', 'callable', 'chr', 'dict', 'dir',
  'divmod', 'enumerate', 'eval', 'filter', 'float', 'format', 'frozenset', 'getattr',
  'hasattr', 'hash', 'hex', 'id', 'input', 'int', 'isinstance', 'issubclass', 'iter',
  'len', 'list', 'map', 'max', 'min', 'next', 'object', 'oct', 'open', 'ord', 'pow',
  'print', 'range', 'repr', 'reversed', 'round', 'set', 'setattr', 'slice', 'sorted',
  'str', 'sum', 'super', 'tuple', 'type', 'vars', 'zip', 'Exception', 'ValueError',
  'TypeError', 'KeyError', 'IndexError', 'RuntimeError', '__name__'
]);

const PHP_BUILTINS = new Set([
  '$_GET', '$_POST', '$_REQUEST', '$_SESSION', '$_COOKIE', '$_SERVER',
  '$_FILES', '$_ENV', '$GLOBALS', '$this', '$argc', '$argv', '$http_response_header'
]);

const HTML_VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'param', 'source', 'track', 'wbr'
]);

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function findClosestName(target: string, candidates: Iterable<string>): string | null {
  if (target.length < 3) return null;
  let best: string | null = null;
  let bestDist = 3;
  const lower = target.toLowerCase();
  for (const cand of candidates) {
    if (cand === target) continue;
    const dist = levenshtein(lower, cand.toLowerCase());
    if (dist < bestDist) {
      bestDist = dist;
      best = cand;
    }
  }
  return best;
}

function pushUniqueDiagnostic(
  list: CodeDiagnostic[],
  seenLines: Set<number>,
  lineIndex: number,
  message: string
) {
  if (lineIndex < 0 || seenLines.has(lineIndex)) return;
  seenLines.add(lineIndex);
  list.push({ lineIndex, message, severity: 'error' });
}

interface JsScope {
  bindings: Map<string, 'var' | 'let' | 'const' | 'fn' | 'param'>;
  parent: JsScope | null;
}

function lookupBinding(scope: JsScope | null, name: string): 'var' | 'let' | 'const' | 'fn' | 'param' | null {
  let cur = scope;
  while (cur) {
    const found = cur.bindings.get(name);
    if (found) return found;
    cur = cur.parent;
  }
  return null;
}

function collectAllNames(scope: JsScope | null): string[] {
  const names: string[] = [];
  let cur = scope;
  while (cur) {
    for (const k of cur.bindings.keys()) names.push(k);
    cur = cur.parent;
  }
  return names;
}

function collectPatternNames(
  pattern: any,
  kind: 'var' | 'let' | 'const' | 'fn' | 'param',
  scope: JsScope,
  onDuplicate?: (name: string, node: any) => void
) {
  if (!pattern) return;
  switch (pattern.type) {
    case 'Identifier':
      if ((kind === 'let' || kind === 'const') && scope.bindings.has(pattern.name)) {
        onDuplicate?.(pattern.name, pattern);
      }
      scope.bindings.set(pattern.name, kind);
      break;
    case 'AssignmentPattern':
      collectPatternNames(pattern.left, kind, scope, onDuplicate);
      break;
    case 'RestElement':
      collectPatternNames(pattern.argument, kind, scope, onDuplicate);
      break;
    case 'ArrayPattern':
      for (const el of pattern.elements ?? []) {
        if (el) collectPatternNames(el, kind, scope, onDuplicate);
      }
      break;
    case 'ObjectPattern':
      for (const prop of pattern.properties ?? []) {
        if (prop.type === 'RestElement') {
          collectPatternNames(prop.argument, kind, scope, onDuplicate);
        } else if (prop.type === 'Property') {
          collectPatternNames(prop.value, kind, scope, onDuplicate);
        }
      }
      break;
  }
}

function hoistDeclarations(
  statements: any[],
  fnScope: JsScope,
  blockScope: JsScope
) {
  for (const stmt of statements) {
    if (!stmt) continue;
    if (stmt.type === 'FunctionDeclaration' && stmt.id?.name) {
      blockScope.bindings.set(stmt.id.name, 'fn');
    } else if (stmt.type === 'ClassDeclaration' && stmt.id?.name) {
      blockScope.bindings.set(stmt.id.name, 'let');
    } else if (stmt.type === 'ImportDeclaration') {
      for (const spec of stmt.specifiers ?? []) {
        if (spec.local?.name) blockScope.bindings.set(spec.local.name, 'const');
      }
    } else if (stmt.type === 'VariableDeclaration' && stmt.kind === 'var') {
      for (const decl of stmt.declarations ?? []) {
        collectPatternNames(decl.id, 'var', fnScope);
      }
    } else if (stmt.type === 'ExportNamedDeclaration' && stmt.declaration) {
      hoistDeclarations([stmt.declaration], fnScope, blockScope);
    } else if (stmt.type === 'ExportDefaultDeclaration' && stmt.declaration?.type === 'FunctionDeclaration' && stmt.declaration.id?.name) {
      blockScope.bindings.set(stmt.declaration.id.name, 'fn');
    }
  }
}

function analyzeJavaScript(code: string, lineOffset: number = 0): CodeDiagnostic[] {
  const diagnostics: CodeDiagnostic[] = [];
  const seenLines = new Set<number>();

  let ast: acorn.Program | null = null;
  try {
    ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  } catch (modErr: any) {
    try {
      ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
    } catch (scriptErr: any) {
      const err = scriptErr?.loc ? scriptErr : modErr;
      const line = err?.loc?.line ? err.loc.line - 1 + lineOffset : lineOffset;
      const rawMsg = String(err?.message ?? 'Kesalahan sintaks JavaScript').replace(/\s*\(\d+:\d+\)\s*$/, '');
      pushUniqueDiagnostic(diagnostics, seenLines, line, `Sintaks salah: ${rawMsg}`);
      return diagnostics;
    }
  }

  const rootScope: JsScope = { bindings: new Map(), parent: null };
  hoistDeclarations(ast.body, rootScope, rootScope);

  function reportUnknownVar(name: string, node: any, scope: JsScope) {
    const line = (node?.loc?.start?.line ?? 1) - 1 + lineOffset;
    const suggestion = findClosestName(name, [...collectAllNames(scope), ...JS_GLOBALS]);
    const hint = suggestion ? ` (mungkin maksudnya '${suggestion}'?)` : '';
    pushUniqueDiagnostic(diagnostics, seenLines, line, `Variabel '${name}' belum dideklarasikan${hint}`);
  }

  function visit(node: any, scope: JsScope, fnScope: JsScope) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, scope, fnScope);
      return;
    }

    switch (node.type) {
      case 'Program': {
        for (const stmt of node.body) visit(stmt, scope, fnScope);
        return;
      }
      case 'BlockStatement': {
        const blockScope: JsScope = { bindings: new Map(), parent: scope };
        hoistDeclarations(node.body, fnScope, blockScope);
        for (const stmt of node.body) visit(stmt, blockScope, fnScope);
        return;
      }
      case 'VariableDeclaration': {
        const kind = node.kind as 'var' | 'let' | 'const';
        const targetScope = kind === 'var' ? fnScope : scope;
        for (const decl of node.declarations ?? []) {
          if (decl.init) visit(decl.init, scope, fnScope);
          collectPatternNames(decl.id, kind, targetScope, (dupName, dupNode) => {
            const line = (dupNode?.loc?.start?.line ?? 1) - 1 + lineOffset;
            pushUniqueDiagnostic(
              diagnostics,
              seenLines,
              line,
              `Variabel '${dupName}' sudah dideklarasikan di scope ini`
            );
          });
        }
        return;
      }
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const innerScope: JsScope = { bindings: new Map(), parent: scope };
        if (node.type === 'FunctionExpression' && node.id?.name) {
          innerScope.bindings.set(node.id.name, 'fn');
        }
        for (const param of node.params ?? []) {
          collectPatternNames(param, 'param', innerScope);
          if (param.type === 'AssignmentPattern' && param.right) {
            visit(param.right, innerScope, innerScope);
          }
        }
        if (node.body?.type === 'BlockStatement') {
          hoistDeclarations(node.body.body, innerScope, innerScope);
          for (const stmt of node.body.body) visit(stmt, innerScope, innerScope);
        } else {
          visit(node.body, innerScope, innerScope);
        }
        return;
      }
      case 'ForStatement': {
        const forScope: JsScope = { bindings: new Map(), parent: scope };
        if (node.init) visit(node.init, forScope, fnScope);
        if (node.test) visit(node.test, forScope, fnScope);
        if (node.update) visit(node.update, forScope, fnScope);
        visit(node.body, forScope, fnScope);
        return;
      }
      case 'ForInStatement':
      case 'ForOfStatement': {
        const forScope: JsScope = { bindings: new Map(), parent: scope };
        if (node.left?.type === 'VariableDeclaration') {
          const kind = node.left.kind as 'var' | 'let' | 'const';
          const target = kind === 'var' ? fnScope : forScope;
          for (const d of node.left.declarations ?? []) {
            collectPatternNames(d.id, kind, target);
          }
        } else {
          visit(node.left, forScope, fnScope);
        }
        visit(node.right, scope, fnScope);
        visit(node.body, forScope, fnScope);
        return;
      }
      case 'CatchClause': {
        const catchScope: JsScope = { bindings: new Map(), parent: scope };
        if (node.param) collectPatternNames(node.param, 'let', catchScope);
        if (node.body?.type === 'BlockStatement') {
          hoistDeclarations(node.body.body, fnScope, catchScope);
          for (const stmt of node.body.body) visit(stmt, catchScope, fnScope);
        }
        return;
      }
      case 'ClassDeclaration':
      case 'ClassExpression': {
        if (node.superClass) visit(node.superClass, scope, fnScope);
        visit(node.body, scope, fnScope);
        return;
      }
      case 'MethodDefinition':
      case 'PropertyDefinition': {
        if (node.computed) visit(node.key, scope, fnScope);
        if (node.value) visit(node.value, scope, fnScope);
        return;
      }
      case 'Property': {
        if (node.computed) visit(node.key, scope, fnScope);
        visit(node.value, scope, fnScope);
        return;
      }
      case 'MemberExpression': {
        visit(node.object, scope, fnScope);
        if (node.computed) visit(node.property, scope, fnScope);
        return;
      }
      case 'AssignmentExpression': {
        if (node.left?.type === 'Identifier') {
          const name = node.left.name;
          const binding = lookupBinding(scope, name);
          if (!binding && !JS_GLOBALS.has(name)) {
            reportUnknownVar(name, node.left, scope);
          } else if (binding === 'const') {
            const line = (node.left.loc?.start?.line ?? 1) - 1 + lineOffset;
            pushUniqueDiagnostic(
              diagnostics,
              seenLines,
              line,
              `Variabel const '${name}' tidak dapat diubah nilainya`
            );
          }
        } else {
          visit(node.left, scope, fnScope);
        }
        visit(node.right, scope, fnScope);
        return;
      }
      case 'UpdateExpression': {
        if (node.argument?.type === 'Identifier') {
          const name = node.argument.name;
          const binding = lookupBinding(scope, name);
          if (!binding && !JS_GLOBALS.has(name)) {
            reportUnknownVar(name, node.argument, scope);
          } else if (binding === 'const') {
            const line = (node.argument.loc?.start?.line ?? 1) - 1 + lineOffset;
            pushUniqueDiagnostic(
              diagnostics,
              seenLines,
              line,
              `Variabel const '${name}' tidak dapat diubah nilainya`
            );
          }
        } else {
          visit(node.argument, scope, fnScope);
        }
        return;
      }
      case 'UnaryExpression': {
        // typeof x aman di JS meskipun x belum dideklarasikan
        if (node.operator === 'typeof' && node.argument?.type === 'Identifier') {
          return;
        }
        visit(node.argument, scope, fnScope);
        return;
      }
      case 'Identifier': {
        if (!lookupBinding(scope, node.name) && !JS_GLOBALS.has(node.name)) {
          reportUnknownVar(node.name, node, scope);
        }
        return;
      }
      case 'ImportDeclaration':
      case 'ExportSpecifier':
      case 'LabeledStatement':
      case 'BreakStatement':
      case 'ContinueStatement':
        return;
      default: {
        for (const key of Object.keys(node)) {
          if (key === 'type' || key === 'start' || key === 'end' || key === 'loc' || key === 'range') continue;
          const child = node[key];
          if (child && typeof child === 'object') visit(child, scope, fnScope);
        }
      }
    }
  }

  visit(ast, rootScope, rootScope);
  return diagnostics;
}

function analyzeBracketBalance(code: string, lineOffset: number = 0): CodeDiagnostic[] {
  const diagnostics: CodeDiagnostic[] = [];
  const seenLines = new Set<number>();
  const stack: Array<{ ch: string; lineIndex: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const closingToOpen: Record<string, string> = { ')': '(', '}': '{', ']': '[' };

  let line = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1];

    if (ch === '\n') {
      if (inSingle || inDouble) {
        pushUniqueDiagnostic(diagnostics, seenLines, line + lineOffset, 'String kutip belum ditutup di baris ini');
        inSingle = false;
        inDouble = false;
      }
      inLineComment = false;
      line++;
      continue;
    }

    if (inLineComment) continue;
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }

    if (!inSingle && !inDouble) {
      if (ch === '/' && next === '/') {
        inLineComment = true;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === "'") {
        inSingle = true;
        continue;
      }
      if (ch === '"') {
        inDouble = true;
        continue;
      }
      if (pairs[ch]) {
        stack.push({ ch, lineIndex: line });
      } else if (closingToOpen[ch]) {
        const top = stack[stack.length - 1];
        if (!top || top.ch !== closingToOpen[ch]) {
          pushUniqueDiagnostic(
            diagnostics,
            seenLines,
            line + lineOffset,
            `Tanda '${ch}' tidak memiliki pasangan pembuka yang sesuai`
          );
        } else {
          stack.pop();
        }
      }
    } else {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (inSingle && ch === "'") inSingle = false;
      if (inDouble && ch === '"') inDouble = false;
    }
  }

  for (const open of stack) {
    pushUniqueDiagnostic(
      diagnostics,
      seenLines,
      open.lineIndex + lineOffset,
      `Tanda '${open.ch}' belum ditutup dengan '${pairs[open.ch]}'`
    );
  }

  return diagnostics;
}

function analyzeCss(code: string, lineOffset: number = 0): CodeDiagnostic[] {
  const diagnostics = analyzeBracketBalance(code, lineOffset);
  const seenLines = new Set(diagnostics.map((d) => d.lineIndex));

  const lines = code.split('\n');
  let depth = 0;
  let inComment = false;

  for (let idx = 0; idx < lines.length; idx++) {
    let raw = lines[idx];
    if (inComment) {
      const endIdx = raw.indexOf('*/');
      if (endIdx === -1) continue;
      raw = raw.slice(endIdx + 2);
      inComment = false;
    }
    raw = raw.replace(/\/\*[\s\S]*?\*\//g, '');
    const openComment = raw.indexOf('/*');
    if (openComment !== -1) {
      raw = raw.slice(0, openComment);
      inComment = true;
    }

    const trimmed = raw.trim();
    if (depth > 0 && trimmed && !trimmed.includes('{') && !trimmed.includes('}') && !trimmed.startsWith('@')) {
      if (!trimmed.includes(':')) {
        pushUniqueDiagnostic(
          diagnostics,
          seenLines,
          idx + lineOffset,
          'Deklarasi CSS harus memakai ":" (contoh: color: red;)'
        );
      }
    }

    for (const ch of raw) {
      if (ch === '{') depth++;
      if (ch === '}') depth = Math.max(0, depth - 1);
    }
  }

  return diagnostics;
}

function analyzeHtml(code: string): CodeDiagnostic[] {
  const diagnostics: CodeDiagnostic[] = [];
  const seenLines = new Set<number>();

  // Periksa JS di dalam <script> dan CSS di dalam <style>
  const scriptRegex = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(code)) !== null) {
    const before = code.slice(0, match.index);
    const startLine = before.split('\n').length - 1;
    const openEnd = match[0].indexOf('>') + 1;
    const prefixLines = match[0].slice(0, openEnd).split('\n').length - 1;
    for (const d of analyzeJavaScript(match[1], startLine + prefixLines)) {
      pushUniqueDiagnostic(diagnostics, seenLines, d.lineIndex, d.message);
    }
  }

  const styleRegex = /<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi;
  while ((match = styleRegex.exec(code)) !== null) {
    const before = code.slice(0, match.index);
    const startLine = before.split('\n').length - 1;
    const openEnd = match[0].indexOf('>') + 1;
    const prefixLines = match[0].slice(0, openEnd).split('\n').length - 1;
    for (const d of analyzeCss(match[1], startLine + prefixLines)) {
      pushUniqueDiagnostic(diagnostics, seenLines, d.lineIndex, d.message);
    }
  }

  // Hapus isi comment/script/style dengan mempertahankan jumlah newline agar nomor baris tetap akurat
  const masked = code
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/gi, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<style(?:\s[^>]*)?>[\s\S]*?<\/style>/gi, (m) => m.replace(/[^\n]/g, ' '));

  const tagStack: Array<{ tag: string; lineIndex: number }> = [];
  const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)(?:\s[^<>]*?)?\/?>/g;
  while ((match = tagRegex.exec(masked)) !== null) {
    const full = match[0];
    const tag = match[1].toLowerCase();
    const lineIndex = masked.slice(0, match.index).split('\n').length - 1;

    if (full.startsWith('</')) {
      const top = tagStack[tagStack.length - 1];
      if (!top) {
        pushUniqueDiagnostic(
          diagnostics,
          seenLines,
          lineIndex,
          `Tag penutup </${tag}> tidak memiliki tag pembuka`
        );
      } else if (top.tag !== tag) {
        const matchIdx = tagStack.findLastIndex((t) => t.tag === tag);
        if (matchIdx === -1) {
          pushUniqueDiagnostic(
            diagnostics,
            seenLines,
            lineIndex,
            `Tag penutup </${tag}> tidak sesuai (seharusnya </${top.tag}>)`
          );
        } else {
          for (let k = tagStack.length - 1; k > matchIdx; k--) {
            const unclosed = tagStack.pop()!;
            pushUniqueDiagnostic(
              diagnostics,
              seenLines,
              unclosed.lineIndex,
              `Tag <${unclosed.tag}> belum ditutup dengan </${unclosed.tag}>`
            );
          }
          tagStack.pop();
        }
      } else {
        tagStack.pop();
      }
    } else if (!full.endsWith('/>') && !HTML_VOID_TAGS.has(tag)) {
      tagStack.push({ tag, lineIndex });
    }
  }

  for (const unclosed of tagStack) {
    pushUniqueDiagnostic(
      diagnostics,
      seenLines,
      unclosed.lineIndex,
      `Tag <${unclosed.tag}> belum ditutup`
    );
  }

  return diagnostics;
}

function analyzePhp(code: string): CodeDiagnostic[] {
  const diagnostics = analyzeBracketBalance(code);
  const seenLines = new Set(diagnostics.map((d) => d.lineIndex));

  const declared = new Set<string>(PHP_BUILTINS);
  const lines = code.split('\n');

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const stripped = raw
      .replace(/\/\/.*$/, '')
      .replace(/#.*$/, '')
      .replace(/'(?:\\.|[^'\\])*'/g, "''");

    // Tangkap deklarasi parameter fungsi, foreach, catch, global
    const paramMatches = stripped.matchAll(/(?:function\s+[a-zA-Z_]\w*\s*\(([^)]*)\)|foreach\s*\([^)]*\s+as\s+([^)]*)\)|catch\s*\([^)]*(\$[a-zA-Z_]\w*)\))/g);
    for (const pm of paramMatches) {
      const seg = pm[1] ?? pm[2] ?? pm[3] ?? '';
      for (const v of seg.matchAll(/\$[a-zA-Z_]\w*/g)) {
        declared.add(v[0]);
      }
    }

    // Tangkap assignment: $var = ... (bukan == atau ===)
    const assignMatch = stripped.match(/(\$[a-zA-Z_]\w*)\s*(?:\+|-|\*|\/|\.)?=(?!=)/g);
    const assignedOnLine = new Set<string>();
    if (assignMatch) {
      for (const m of assignMatch) {
        const varMatch = m.match(/\$[a-zA-Z_]\w*/);
        if (varMatch) assignedOnLine.add(varMatch[0]);
      }
    }

    // Cek penggunaan variabel sebelum didefinisikan
    const eqPos = stripped.search(/(?<![=!<>])=(?!=)/);
    for (const vm of stripped.matchAll(/\$[a-zA-Z_]\w*/g)) {
      const varName = vm[0];
      const pos = vm.index ?? 0;
      if (assignedOnLine.has(varName) && eqPos !== -1 && pos < eqPos) {
        continue;
      }
      if (!declared.has(varName)) {
        const suggestion = findClosestName(varName, declared);
        const hint = suggestion ? ` (mungkin maksudnya '${suggestion}'?)` : '';
        pushUniqueDiagnostic(
          diagnostics,
          seenLines,
          idx,
          `Variabel '${varName}' belum didefinisikan${hint}`
        );
      }
    }

    for (const v of assignedOnLine) declared.add(v);
  }

  return diagnostics;
}

function analyzePython(code: string): CodeDiagnostic[] {
  const diagnostics = analyzeBracketBalance(code);
  const seenLines = new Set(diagnostics.map((d) => d.lineIndex));

  const declared = new Set<string>([...PYTHON_BUILTINS]);
  const lines = code.split('\n');

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const withoutComment = raw.replace(/#.*$/, '');
    const trimmed = withoutComment.trim();
    if (!trimmed) continue;

    // Cek titik dua ":" pada blok if/for/while/def/class
    if (/^(?:if|elif|else|for|while|def|class|try|except|finally|with)\b/.test(trimmed) && !trimmed.endsWith(':')) {
      pushUniqueDiagnostic(
        diagnostics,
        seenLines,
        idx,
        'Baris blok Python harus diakhiri tanda ":"'
      );
    }

    // Mask string literals agar isi string tidak dianggap variabel
    const masked = withoutComment
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/'(?:\\.|[^'\\])*'/g, "''");

    const defMatch = masked.match(/^\s*def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/);
    if (defMatch) {
      declared.add(defMatch[1]);
      for (const p of defMatch[2].split(',')) {
        const name = p.trim().split('=')[0].replace(/^\*+/, '').trim();
        if (name) declared.add(name);
      }
      continue;
    }

    const classMatch = masked.match(/^\s*class\s+([a-zA-Z_]\w*)/);
    if (classMatch) {
      declared.add(classMatch[1]);
      continue;
    }

    const importMatch = masked.match(/^\s*(?:from\s+\S+\s+)?import\s+(.+)/);
    if (importMatch) {
      for (const part of importMatch[1].split(',')) {
        const alias = part.trim().split(/\s+as\s+/);
        const name = (alias[1] ?? alias[0]).trim();
        if (name && name !== '*') declared.add(name);
      }
      continue;
    }

    const forMatch = masked.match(/^\s*for\s+([a-zA-Z_]\w*(?:\s*,\s*[a-zA-Z_]\w*)*)\s+in\s+(.+):?/);
    if (forMatch) {
      for (const v of forMatch[1].split(',')) declared.add(v.trim());
    }

    const assignMatch = masked.match(/^\s*([a-zA-Z_]\w*)\s*(?:\+|-|\*|\/|%)?=(?!=)\s*(.+)$/);
    const rhs = assignMatch ? assignMatch[2] : masked;

    if (!forMatch) {
      for (const im of rhs.matchAll(/(?<![.\w])([a-zA-Z_]\w*)/g)) {
        const name = im[1];
        const pos = im.index ?? 0;
        const after = rhs.slice(pos + name.length).trimStart();
        if (after.startsWith('=') && !after.startsWith('==')) continue; // keyword arg
        if (PYTHON_KEYWORDS.has(name) || declared.has(name)) continue;

        const suggestion = findClosestName(name, declared);
        const hint = suggestion ? ` (mungkin maksudnya '${suggestion}'?)` : '';
        pushUniqueDiagnostic(
          diagnostics,
          seenLines,
          idx,
          `Variabel '${name}' belum didefinisikan${hint}`
        );
      }
    }

    if (assignMatch) {
      declared.add(assignMatch[1]);
    }
  }

  return diagnostics;
}

/**
 * Menganalisis kode secara langsung dan mengembalikan daftar baris error (0-based).
 */
export function analyzeCodeDiagnostics(code: string, fileName: string): CodeDiagnostic[] {
  if (!code.trim()) return [];
  const lowerName = fileName.trim().toLowerCase();
  if (lowerName.endsWith('.blade.php')) {
    return analyzeHtml(code);
  }
  const ext = lowerName.split('.').pop() ?? '';

  switch (ext) {
    case 'js':
    case 'mjs':
      return analyzeJavaScript(code);
    case 'html':
    case 'htm':
      return analyzeHtml(code);
    case 'css':
    case 'scss':
    case 'less':
      return analyzeCss(code);
    case 'php':
      return analyzePhp(code);
    case 'py':
      return analyzePython(code);
    case 'go':
    case 'java':
    case 'cpp':
    case 'cc':
    case 'c':
    case 'ts':
      return analyzeBracketBalance(code);
    default:
      return [];
  }
}
