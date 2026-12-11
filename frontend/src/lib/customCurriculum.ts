import type { LanguageId } from './languages';
import type { CurriculumQuestion } from './curriculum';
import {
  deleteCloudCustomQuestion,
  listCloudCustomQuestions,
  upsertCloudCustomQuestion
} from './firebase';

export type CurriculumNodeId =
  | 'u1-l1'
  | 'u1-l2'
  | 'u1-l3'
  | 'jump-gate'
  | 'u2-l1'
  | 'u2-l2'
  | 'u3-l1';

export interface CustomCurriculumQuestion extends CurriculumQuestion {
  languageId: LanguageId;
  nodeId: CurriculumNodeId;
  createdBy?: string;
  updatedAt: number;
}

export const CURRICULUM_NODE_OPTIONS: Array<{ id: CurriculumNodeId; label: string }> = [
  { id: 'u1-l1', label: 'Level 1 (Unit 1)' },
  { id: 'u1-l2', label: 'Level 2 (Unit 1)' },
  { id: 'u1-l3', label: 'Level 3 (Unit 1)' },
  { id: 'jump-gate', label: 'Tes Lompat (Unit 2)' },
  { id: 'u2-l1', label: 'Level 4 (Unit 2)' },
  { id: 'u2-l2', label: 'Level 5 (Unit 2)' },
  { id: 'u3-l1', label: 'Level 6 (Unit 3 Proyek Nyata)' }
];

const CUSTOM_QUESTIONS_STORAGE_KEY = 'excode_custom_curriculum_v1';

export function loadCachedCustomQuestions(): CustomCurriculumQuestion[] {
  try {
    const raw = localStorage.getItem(CUSTOM_QUESTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomCurriculumQuestion[];
    return Array.isArray(parsed) ? parsed.filter((q) => q && q.id && q.prompt) : [];
  } catch {
    return [];
  }
}

export function saveCachedCustomQuestions(list: CustomCurriculumQuestion[]): void {
  try {
    localStorage.setItem(CUSTOM_QUESTIONS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function getCustomQuestionsForNode(
  langId: LanguageId,
  nodeId: CurriculumNodeId
): CurriculumQuestion[] {
  return loadCachedCustomQuestions().filter(
    (q) => q.languageId === langId && q.nodeId === nodeId
  );
}

export async function syncCustomQuestionsFromRemote(): Promise<CustomCurriculumQuestion[]> {
  const local = loadCachedCustomQuestions();
  const merged = new Map<string, CustomCurriculumQuestion>();
  for (const q of local) {
    merged.set(q.id, q);
  }

  const backendPromise = fetch('/api/curriculum/custom')
    .then(async (res) => {
      if (!res.ok) return [] as CustomCurriculumQuestion[];
      const json = await res.json().catch(() => null);
      return json?.success && Array.isArray(json.data)
        ? (json.data as CustomCurriculumQuestion[])
        : [];
    })
    .catch(() => [] as CustomCurriculumQuestion[]);

  const cloudPromise = listCloudCustomQuestions<CustomCurriculumQuestion>().catch(() => null);

  const [backendList, cloudList] = await Promise.all([backendPromise, cloudPromise]);

  for (const item of [...backendList, ...(cloudList || [])]) {
    if (!item?.id || !item?.prompt) continue;
    const prev = merged.get(item.id);
    if (!prev || (item.updatedAt || 0) >= (prev.updatedAt || 0)) {
      merged.set(item.id, item);
    }
  }

  const result = Array.from(merged.values()).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
  saveCachedCustomQuestions(result);
  return result;
}

export async function saveAdminCustomQuestion(params: {
  question: CustomCurriculumQuestion;
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
}): Promise<CustomCurriculumQuestion[]> {
  const existing = loadCachedCustomQuestions();
  const next = [
    params.question,
    ...existing.filter((q) => q.id !== params.question.id)
  ];
  saveCachedCustomQuestions(next);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.adminEmail) headers['X-Admin-Email'] = params.adminEmail;
  if (params.adminGithubLogin) headers['X-Admin-Github'] = params.adminGithubLogin;

  await Promise.allSettled([
    upsertCloudCustomQuestion(params.question),
    fetch('/api/admin/curriculum/questions', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(params.question)
    })
  ]);

  return next;
}

export async function removeAdminCustomQuestion(params: {
  questionId: string;
  adminEmail?: string | null;
  adminGithubLogin?: string | null;
}): Promise<CustomCurriculumQuestion[]> {
  const next = loadCachedCustomQuestions().filter((q) => q.id !== params.questionId);
  saveCachedCustomQuestions(next);

  const headers: Record<string, string> = {};
  if (params.adminEmail) headers['X-Admin-Email'] = params.adminEmail;
  if (params.adminGithubLogin) headers['X-Admin-Github'] = params.adminGithubLogin;

  await Promise.allSettled([
    deleteCloudCustomQuestion(params.questionId),
    fetch(`/api/admin/curriculum/questions?id=${encodeURIComponent(params.questionId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers
    })
  ]);

  return next;
}
