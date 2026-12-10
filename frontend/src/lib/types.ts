// ================= TIPE DATA EXCODE =================

export type StepType = 'condition' | 'output' | 'assign' | 'statement';

export interface ExecutionStep {
  lineIndex: number;
  endLineIndex?: number;
  blockTitle?: string;
  blockKind?: 'function' | 'section' | 'query' | 'condition' | 'output' | 'assign' | 'statement';
  type: StepType;
  conditionExpr?: string;
  conditionResult?: boolean;
  outputText?: string;
  changedVar?: string;
  newValue?: any;
  isUpdate?: boolean;
  memory: Record<string, any>;
  logs: string[];
  explanation: string;
}

export interface QuizChallenge {
  stepData: ExecutionStep;
  question: string;
  options: (number | string)[];
  correctAnswer: number | string;
}

export interface SampleCode {
  filename: string;
  lang: string;
  code: string;
}

export interface DemoRepoFile {
  path: string;
  sampleKey: string;
}

export interface DemoRepo {
  name: string;
  description: string;
  language: string;
  isDemo?: boolean;
  files?: DemoRepoFile[];
}

export interface UserStats {
  xp: number;
  hearts: number;
  streak: number;
  energy: number;
}

export interface WorkspaceNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  parentId: string | null;
  content?: string;
  isExpanded?: boolean;
}

export interface ExCodeProject {
  id: string;
  name: string;
  source: 'local' | 'github';
  repoFullName?: string;
  nodes: WorkspaceNode[];
  openTabIds: string[];
  activeFileId: string | null;
  updatedAt: number;
  trashed?: boolean;
}
