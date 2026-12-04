// ================= TIPE DATA EXCODE =================

export type StepType = 'condition' | 'output' | 'assign' | 'statement';

export interface ExecutionStep {
  lineIndex: number;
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
