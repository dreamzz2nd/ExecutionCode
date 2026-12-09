// ================= PARSER & GENERATOR TRACE PER BLOK / FUNGSI =================
import type { ExecutionStep } from './types';

function findBraceBlockEnd(lines: string[], startIdx: number): number {
  let depth = 0;
  let seenOpen = false;
  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    for (let c = 0; c < line.length; c++) {
      if (line[c] === '{') {
        depth++;
        seenOpen = true;
      } else if (line[c] === '}') {
        depth--;
        if (seenOpen && depth <= 0) {
          return i;
        }
      }
    }
  }
  return startIdx;
}

function findIndentedBlockEnd(lines: string[], startIdx: number): number {
  const baseIndent = lines[startIdx].search(/\S|$/);
  let end = startIdx;
  for (let i = startIdx + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    const indent = lines[i].search(/\S|$/);
    if (indent <= baseIndent) break;
    end = i;
  }
  return end;
}

function buildHtmlSectionTrace(lines: string[]): ExecutionStep[] {
  const steps: ExecutionStep[] = [];
  const sectionTags = new Set([
    'head',
    'header',
    'nav',
    'main',
    'section',
    'article',
    'aside',
    'footer',
    'form',
    'script',
    'style',
    'table',
    'div'
  ]);

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('<!--') || trimmed.startsWith('<!DOCTYPE') || /^<\/?(html|body)\b/i.test(trimmed)) {
      i++;
      continue;
    }

    const bladeMatch = trimmed.match(/^@(section|foreach|forelse|if|php)\b(?:\s*\(([^)]*)\))?/i);
    if (bladeMatch) {
      const directive = bladeMatch[1].toLowerCase();
      const endDirective = `@end${directive}`;
      let end = i;
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trim().toLowerCase().startsWith(endDirective)) {
          end = j;
          break;
        }
      }
      const label = bladeMatch[2] ? `@${directive}(${bladeMatch[2]})` : `@${directive}`;
      steps.push({
        lineIndex: i,
        endLineIndex: end,
        blockTitle: `Blok Blade ${label}`,
        blockKind: 'section',
        type: 'statement',
        memory: {},
        logs: [],
        explanation: `Bagian template Blade ${label} (baris ${i + 1}-${end + 1}).`
      });
      i = end + 1;
      continue;
    }

    const openMatch = trimmed.match(/^<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/);
    if (openMatch && !trimmed.startsWith('</')) {
      const tag = openMatch[1].toLowerCase();
      if (sectionTags.has(tag) && !trimmed.endsWith('/>') && !trimmed.includes(`</${tag}>`)) {
        let depth = 0;
        let end = i;
        const openRe = new RegExp(`<${tag}\\b[^>]*>`, 'gi');
        const closeRe = new RegExp(`</${tag}>`, 'gi');
        for (let j = i; j < lines.length; j++) {
          const line = lines[j];
          const opens = (line.match(openRe) || []).length;
          const closes = (line.match(closeRe) || []).length;
          depth += opens - closes;
          if (depth <= 0) {
            end = j;
            break;
          }
        }
        const idMatch = openMatch[2].match(/\b(?:id|class)=["']([^"']+)["']/i);
        const tagDesc = idMatch ? `<${tag} (${idMatch[1].split(/\s+/)[0]})>` : `<${tag}>`;
        steps.push({
          lineIndex: i,
          endLineIndex: end,
          blockTitle: `Bagian ${tagDesc}`,
          blockKind: 'section',
          type: 'statement',
          memory: {},
          logs: [],
          explanation:
            tag === 'script'
              ? `Blok script JavaScript di dalam halaman (baris ${i + 1}-${end + 1}).`
              : tag === 'style'
                ? `Blok styling CSS untuk tampilan halaman (baris ${i + 1}-${end + 1}).`
                : `Blok struktur HTML ${tagDesc} (baris ${i + 1}-${end + 1}).`
        });
        i = end + 1;
        continue;
      }
    }

    steps.push({
      lineIndex: i,
      endLineIndex: i,
      blockTitle: `Elemen baris ${i + 1}`,
      blockKind: 'section',
      type: 'statement',
      memory: {},
      logs: [],
      explanation: `Elemen markup: ${trimmed.slice(0, 60)}`
    });
    i++;
  }

  return steps;
}

function buildSqlTrace(lines: string[]): ExecutionStep[] {
  const steps: ExecutionStep[] = [];
  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('--') || trimmed.startsWith('/*') || trimmed.startsWith('#')) {
      i++;
      continue;
    }

    let end = i;
    while (end < lines.length && !lines[end].trim().endsWith(';')) {
      end++;
    }
    if (end >= lines.length) end = lines.length - 1;

    const firstWords = trimmed.split(/\s+/).slice(0, 4).join(' ');
    steps.push({
      lineIndex: i,
      endLineIndex: end,
      blockTitle: `Query: ${firstWords}`,
      blockKind: 'query',
      type: 'statement',
      memory: {},
      logs: [],
      explanation: `Menjalankan perintah SQL "${firstWords}..." (baris ${i + 1}-${end + 1}).`
    });
    i = end + 1;
  }
  return steps;
}

function detectFunctionHeader(trimmed: string): { name: string; kind: 'function' | 'section' } | null {
  const patterns: Array<{ re: RegExp; kind: 'function' | 'section' }> = [
    { re: /^(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z_$][\w$]*)\s*\(/, kind: 'function' },
    { re: /^(?:export\s+)?(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/, kind: 'function' },
    { re: /^(?:public|private|protected|static|\s)*function\s+([a-zA-Z_]\w*)\s*\(/, kind: 'function' },
    { re: /^func\s+(?:\([^)]+\)\s*)?([a-zA-Z_]\w*)\s*\(/, kind: 'function' },
    { re: /^(?:pub\s+)?fn\s+([a-zA-Z_]\w*)\s*\(/, kind: 'function' },
    { re: /^(?:async\s+)?def\s+([a-zA-Z_]\w*)\b/, kind: 'function' },
    { re: /^(?:export\s+)?class\s+([a-zA-Z_$][\w$]*)/, kind: 'section' },
    { re: /^type\s+([a-zA-Z_]\w*)\s+(?:struct|interface)\b/, kind: 'section' },
    { re: /^(?:public|private|protected)?\s*(?:static\s+)?(?:void|int|string|bool|boolean|auto|[A-Z]\w*)\s+([a-zA-Z_]\w*)\s*\([^;]*\)\s*\{?$/, kind: 'function' },
    { re: /^(?:app|router|mux|Route)\.(get|post|put|delete|patch|HandleFunc)\s*\(\s*["']([^"']+)["']/i, kind: 'function' }
  ];

  for (const p of patterns) {
    const m = trimmed.match(p.re);
    if (m) {
      const label = m[2] ? `${m[1].toUpperCase()} ${m[2]}` : m[1];
      return { name: label, kind: p.kind };
    }
  }
  return null;
}

// Mesin Pembaca Alur Kode Per Fungsi / Blok (Mendukung JS, PHP, Python, Go, HTML/Blade, SQL, dll.)
export function buildUniversalTrace(lines: string[], fileName = ''): ExecutionStep[] {
  const lowerName = fileName.trim().toLowerCase();
  if (
    lowerName.endsWith('.html') ||
    lowerName.endsWith('.htm') ||
    lowerName.endsWith('.blade.php') ||
    lowerName.endsWith('.xml')
  ) {
    return buildHtmlSectionTrace(lines);
  }
  if (lowerName.endsWith('.sql')) {
    return buildSqlTrace(lines);
  }

  const steps: ExecutionStep[] = [];
  let memory: Record<string, any> = {};
  let logs: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed === '{' ||
      trimmed === '}' ||
      trimmed === '<?php' ||
      trimmed === '?>'
    ) {
      i++;
      continue;
    }

    // 1. Deteksi blok Fungsi / Class / Route -> lompat per blok fungsi!
    const fnHeader = detectFunctionHeader(trimmed);
    if (fnHeader) {
      const end = trimmed.endsWith(':') && !trimmed.includes('{')
        ? findIndentedBlockEnd(lines, i)
        : findBraceBlockEnd(lines, i);
      steps.push({
        lineIndex: i,
        endLineIndex: end,
        blockTitle: fnHeader.kind === 'section' ? `Struktur ${fnHeader.name}` : `Fungsi ${fnHeader.name}()`,
        blockKind: fnHeader.kind,
        type: 'statement',
        memory: { ...memory },
        logs: [...logs],
        explanation:
          fnHeader.kind === 'section'
            ? `Mendefinisikan ${fnHeader.name} (baris ${i + 1}-${end + 1}).`
            : `Blok fungsi ${fnHeader.name} (baris ${i + 1}-${end + 1}).`
      });
      i = Math.max(i + 1, end + 1);
      continue;
    }

    // 2. Deteksi blok IF -> tangkap sebagai satu blok percabangan
    const ifMatch = trimmed.match(/^if\s*\(?(.+?)\)?\s*[:{]?$/);
    if (ifMatch) {
      const condExpr = ifMatch[1].replace(/\$/g, '');
      const isTrue = evaluateExpression(condExpr, memory);
      const end = trimmed.endsWith(':') && !trimmed.includes('{')
        ? findIndentedBlockEnd(lines, i)
        : findBraceBlockEnd(lines, i);
      steps.push({
        lineIndex: i,
        endLineIndex: end,
        blockTitle: `Cek kondisi (${ifMatch[1].slice(0, 28)})`,
        blockKind: 'condition',
        type: 'condition',
        conditionExpr: ifMatch[1],
        conditionResult: Boolean(isTrue),
        memory: { ...memory },
        logs: [...logs],
        explanation: `Mengecek kondisi (${ifMatch[1]}): hasilnya ${
          isTrue ? 'BENAR (blok dijalankan)' : 'SALAH (blok dilewati)'
        }.`
      });
      i = Math.max(i + 1, end + 1);
      continue;
    }

    // 3. Deteksi Console.log / Echo / Print / Puts / fmt.Println / System.out.println / println!
    const printMatch = trimmed.match(/^(?:console\.log|fmt\.Println|System\.out\.println|println!|puts|print|echo)\s*\(?(.+?)\)?\s*;?$/);
    if (printMatch) {
      const evaluatedOut = evaluatePrintArgs(printMatch[1], memory);
      logs.push(evaluatedOut);
      steps.push({
        lineIndex: i,
        endLineIndex: i,
        blockTitle: 'Cetak Output',
        blockKind: 'output',
        type: 'output',
        outputText: evaluatedOut,
        memory: { ...memory },
        logs: [...logs],
        explanation: `Mencetak hasil ke console: "${evaluatedOut}"`
      });
      i++;
      continue;
    }

    // 4. Deteksi Assignment Variabel (JS/TS/Python/PHP/Go/Rust/Ruby/Java/C++)
    const assignMatch = trimmed.match(/^(?:(?:let\s+mut|let|const|var|int|double|float|bool|String)\s+)?(\$?[a-zA-Z_]\w*)(?:\s*:\s*[^=]+)?\s*(?::=|=)\s*(.+?);?$/);
    if (assignMatch && !trimmed.includes('==') && !trimmed.includes('>=') && !trimmed.includes('<=')) {
      const varName = assignMatch[1];
      const expr = assignMatch[2];
      const newVal = evaluateExpression(expr.replace(/\$/g, ''), memory);
      const isUpdate = Object.prototype.hasOwnProperty.call(memory, varName);
      memory[varName] = newVal;

      steps.push({
        lineIndex: i,
        endLineIndex: i,
        blockTitle: `${isUpdate ? 'Update' : 'Set'} ${varName}`,
        blockKind: 'assign',
        type: 'assign',
        changedVar: varName,
        newValue: newVal,
        isUpdate,
        memory: { ...memory },
        logs: [...logs],
        explanation: isUpdate
          ? `Mengubah nilai "${varName}" menjadi ${JSON.stringify(newVal)}.`
          : `Menyiapkan variabel "${varName}" dengan nilai ${JSON.stringify(newVal)}.`
      });
      i++;
      continue;
    }

    // 5. Blok statement umum (kalau punya { ... }, kelompokkan satu blok)
    const end = trimmed.includes('{') && !trimmed.includes('}') ? findBraceBlockEnd(lines, i) : i;
    steps.push({
      lineIndex: i,
      endLineIndex: end,
      blockTitle: `Blok baris ${i + 1}${end > i ? `-${end + 1}` : ''}`,
      blockKind: 'statement',
      type: 'statement',
      memory: { ...memory },
      logs: [...logs],
      explanation: `Menjalankan bagian: ${trimmed.slice(0, 60)}`
    });
    i = Math.max(i + 1, end + 1);
  }

  return steps;
}

export function evaluateExpression(expr: string, memory: Record<string, any>): any {
  try {
    const cleanMemory: Record<string, any> = {};
    Object.keys(memory).forEach((k) => {
      cleanMemory[k.replace(/^\$/, '')] = memory[k];
    });
    const keys = Object.keys(cleanMemory);
    const vals = Object.values(cleanMemory);
    const fn = new Function(...keys, `return (${expr});`);
    return fn(...vals);
  } catch {
    return expr.replace(/^["']|["']$/g, '');
  }
}

export function evaluatePrintArgs(argsRaw: string, memory: Record<string, any>): string {
  const parts = argsRaw.split(',').map((p) => p.trim());
  return parts.map((p) => String(evaluateExpression(p.replace(/\$/g, ''), memory))).join(' ');
}
