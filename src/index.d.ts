export type Delimiter = ',' | ';' | '\t';
export type Row = Record<string, string>;
export interface CompareOptions {
  key: string | readonly string[];
  ignore?: string | readonly string[];
  delimiter?: Delimiter;
}
export interface Comparison {
  different: boolean;
  key: string[];
  ignore: string[];
  counts: { added: number; removed: number; changed: number; unchanged: number };
  columns: { added: string[]; removed: string[] };
  changed: Array<{
    key: Row;
    changes: Array<{ column: string; before: string; after: string }>;
  }>;
  added: Row[];
  removed: Row[];
}
export function csvHeaders(text: string, delimiter?: Delimiter): string[];
export function compareCsv(before: string, after: string, options: CompareOptions): Comparison;
