export type CodeListField = {
  key: string;
  label: string;
  type: "string" | "boolean" | "string[]" | "integer" | "decimal";
  maxLength?: number;
  arrayLength?: number;
  min?: number;
  max?: number;
  exclusiveMin?: number;
  decimals?: number;
  multiline?: boolean;
  editable: boolean;
};

export type CodeListMetadata = {
  key: string;
  label: string;
  category: string;
  keyField?: string;
  supportsUpdate: boolean;
  supportsStandard: boolean;
  supportsPassief: boolean;
  canWrite: boolean;
  canDelete?: boolean;
  writable?: boolean;
  fields: CodeListField[];
};

export type CodeValue = string | number | boolean | (string | null)[] | null;
export type CodeItem = Record<string, CodeValue>;
export type CodeFields = Record<string, CodeValue>;
export type CodeListResponse = { lijst: string; items: CodeItem[]; total: number; canWrite: boolean; canDelete?: boolean; writable?: boolean };
