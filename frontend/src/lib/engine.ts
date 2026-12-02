// ================= PARSER & GENERATOR TRACE MULTI-BAHASA =================
import type { ExecutionStep } from './types';

// Mesin Pembaca Baris Kode Universal (Mendukung sintaks JS, PHP, Python dasar & File GitHub)
export function buildUniversalTrace(lines: string[]): ExecutionStep[] {
  const steps: ExecutionStep[] = [];
  let memory: Record<string, any> = {};
  let logs: string[] = [];
  let skipBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed.startsWith("//") ||
      trimmed.startsWith("#") ||
      trimmed.startsWith("/*") ||
      trimmed === "{" ||
      trimmed === "}"
    ) {
      continue;
    }

    // Jika blok dalam if bernilai FALSE, lewati baris yang menjorok ke dalam
    if (skipBlock) {
      if (raw.startsWith("  ") || raw.startsWith("\t")) {
        continue;
      } else {
        skipBlock = false;
      }
    }

    // 1. Deteksi Baris IF (Percabangan)
    const ifMatch = trimmed.match(/^if\s*\(?(.+?)\)?\s*[:{]?$/);
    if (ifMatch) {
      const condExpr = ifMatch[1].replace(/\$/g, "");
      const isTrue = evaluateExpression(condExpr, memory);
      steps.push({
        lineIndex: i,
        type: "condition",
        conditionExpr: ifMatch[1],
        conditionResult: Boolean(isTrue),
        memory: { ...memory },
        logs: [...logs],
        explanation: `Mengecek kondisi percabangan: apakah (${ifMatch[1]}) bernilai BENAR? Hasilnya: ${
          isTrue ? "TRUE (Masuk ke blok)" : "FALSE (Lewati blok)"
        }!`
      });
      if (!isTrue) skipBlock = true;
      continue;
    }

    // 2. Deteksi Console.log / Echo / Print
    const printMatch = trimmed.match(/^(?:console\.log|print|echo)\s*\(?(.+?)\)?\s*;?$/);
    if (printMatch) {
      const argRaw = printMatch[1];
      const evaluatedOut = evaluatePrintArgs(argRaw, memory);
      logs.push(evaluatedOut);
      steps.push({
        lineIndex: i,
        type: "output",
        outputText: evaluatedOut,
        memory: { ...memory },
        logs: [...logs],
        explanation: `Mencetak hasil ke layar output: "${evaluatedOut}"`
      });
      continue;
    }

    // 3. Deteksi Assignment Variabel (let/const/var/$var/python var)
    const assignMatch = trimmed.match(/^(?:let|const|var)?\s*(\$?[a-zA-Z_]\w*)\s*=\s*(.+?);?$/);
    if (assignMatch && !trimmed.includes("==") && !trimmed.includes(">=") && !trimmed.includes("<=")) {
      const varName = assignMatch[1];
      const expr = assignMatch[2];
      const cleanExpr = expr.replace(/\$/g, "");
      const newVal = evaluateExpression(cleanExpr, memory);
      const isUpdate = Object.prototype.hasOwnProperty.call(memory, varName);
      memory[varName] = newVal;

      steps.push({
        lineIndex: i,
        type: "assign",
        changedVar: varName,
        newValue: newVal,
        isUpdate: isUpdate,
        memory: { ...memory },
        logs: [...logs],
        explanation: isUpdate
          ? `Mengubah isi laci variabel "${varName}" menjadi ${JSON.stringify(newVal)}.`
          : `Membuat laci variabel baru bernama "${varName}" dan mengisinya dengan ${JSON.stringify(newVal)}.`
      });
      continue;
    }

    // 4. Baris Kode Umum Lainnya (dari file repo GitHub)
    steps.push({
      lineIndex: i,
      type: "statement",
      memory: { ...memory },
      logs: [...logs],
      explanation: `Mengeksekusi instruksi pada baris ke-${i + 1}: ${trimmed.slice(0, 50)}`
    });
  }

  return steps;
}

export function evaluateExpression(expr: string, memory: Record<string, any>): any {
  try {
    const cleanMemory: Record<string, any> = {};
    Object.keys(memory).forEach(k => {
      cleanMemory[k.replace(/^\$/, "")] = memory[k];
    });
    const keys = Object.keys(cleanMemory);
    const vals = Object.values(cleanMemory);
    const fn = new Function(...keys, `return (${expr});`);
    return fn(...vals);
  } catch {
    return expr.replace(/^["']|["']$/g, "");
  }
}

export function evaluatePrintArgs(argRaw: string, memory: Record<string, any>): string {
  const parts = argRaw.split(",").map(s => s.trim());
  return parts.map(p => evaluateExpression(p.replace(/\$/g, ""), memory)).join(" ");
}
