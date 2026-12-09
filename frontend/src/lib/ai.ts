import { recordClientAiMetricEvent } from './admin';

export interface AiFlowStep {
  step: number;
  title: string;
  detail: string;
  execution: 'sequential' | 'parallel' | 'async' | 'event' | string;
  files?: string;
}

export interface AiFunctionItem {
  name: string;
  file: string;
  role: string;
  runs_with?: string;
}

export interface AiAnalysisResult {
  project_summary: string;
  entry_points: string[];
  execution_flow: AiFlowStep[];
  functions: AiFunctionItem[];
  parallel_notes: string;
  model?: string;
  analyzed_fingerprint?: string;
  usage?: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
}

export interface AiAnalyzePayload {
  mode: 'repo' | 'file';
  project_name: string;
  active_file?: string;
  code?: string;
  files?: Array<{ path: string; content: string }>;
  experience_level?: string;
  explanation_style?: string;
}

export async function analyzeCodeWithGemini(payload: AiAnalyzePayload): Promise<AiAnalysisResult> {
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    recordClientAiMetricEvent({
      timestamp: Date.now(),
      model: 'gemini-3.5-flash-lite',
      input_tokens: 0,
      output_tokens: 0,
      status: res.status,
      success: false
    });
    throw new Error(json?.message || `Gagal menganalisis kode (HTTP ${res.status})`);
  }
  const data = json.data as AiAnalysisResult;
  recordClientAiMetricEvent({
    timestamp: Date.now(),
    model: data.model || 'gemini-3.5-flash-lite',
    input_tokens: data.usage?.input_tokens ?? 0,
    output_tokens: data.usage?.output_tokens ?? 0,
    status: 200,
    success: true
  });
  return data;
}

function normalizeCodeForFingerprint(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*(\/\/|#).*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeProjectLogicFingerprint(
  nodes: Array<{ type: string; path: string; content?: string }>
): string {
  const parts = nodes
    .filter((n) => n.type === 'file')
    .map((n) => `${n.path}:${normalizeCodeForFingerprint(n.content ?? '')}`)
    .sort();

  const joined = parts.join('|');
  let hash = 2166136261;
  for (let i = 0; i < joined.length; i++) {
    hash ^= joined.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${parts.length}:${(hash >>> 0).toString(16)}`;
}

export function computeSingleFileFingerprint(path: string, content: string): string {
  const norm = `${path}:${normalizeCodeForFingerprint(content)}`;
  let hash = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    hash ^= norm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${path}:${(hash >>> 0).toString(16)}`;
}

export interface AiBlockInput {
  index: number;
  title: string;
  preview: string;
}

export async function explainBlocksWithGemini(
  fileName: string,
  blocks: AiBlockInput[],
  prefs?: { experience_level?: string; explanation_style?: string }
): Promise<Record<number, string>> {
  const res = await fetch('/api/ai/explain-blocks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      file_name: fileName,
      blocks: blocks.slice(0, 14),
      experience_level: prefs?.experience_level,
      explanation_style: prefs?.explanation_style
    })
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !Array.isArray(json.data)) {
    throw new Error(json?.message || 'Gagal mengambil penjelasan AI blok');
  }

  const mapped: Record<number, string> = {};
  for (const item of json.data as Array<{ index: number; explanation: string }>) {
    if (typeof item.index === 'number' && typeof item.explanation === 'string' && item.explanation.trim()) {
      mapped[item.index] = item.explanation.trim();
    }
  }
  return mapped;
}
