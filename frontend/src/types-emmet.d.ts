declare module 'emmet' {
  export type SyntaxType = 'markup' | 'stylesheet';

  export interface ExtractOptions {
    lookAhead: boolean;
    type: SyntaxType;
    prefix: string;
  }

  export interface ExtractedAbbreviation {
    abbreviation: string;
    location: number;
    start: number;
    end: number;
  }

  export interface EmmetOptions {
    'output.indent'?: string;
    'output.baseIndent'?: string;
    'output.field'?: (index: number, placeholder: string, offset: number) => string;
  }

  export interface EmmetConfig {
    syntax?: string;
    type?: SyntaxType;
    options?: EmmetOptions;
  }

  export function extract(
    line: string,
    pos?: number,
    options?: Partial<ExtractOptions>
  ): ExtractedAbbreviation | undefined;

  export default function expand(abbr: string, config?: EmmetConfig): string;
}
