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
  createOnly?: boolean;
  requiredOnCreate?: boolean;
  editable: boolean;
};

export type CodeListMetadata = {
  key: string;
  label: string;
  category: string;
  keyField?: string;
  keyFields?: string[];
  supportsUpdate: boolean;
  supportsStandard: boolean;
  supportsPassief: boolean;
  canWrite: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
  writable?: boolean;
  fields: CodeListField[];
};

export type CodeValue = string | number | boolean | (string | null)[] | null;
export type CodeItem = Record<string, CodeValue>;
export type CodeFields = Record<string, CodeValue>;
export type CodeListResponse = { lijst: string; items: CodeItem[]; total: number; canWrite: boolean; canCreate?: boolean; canDelete?: boolean; writable?: boolean };

export function codeKeyFields(metadata: CodeListMetadata): string[] {
  return metadata.keyFields?.length ? metadata.keyFields : [metadata.keyField ?? "kode"];
}
