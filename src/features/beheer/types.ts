export type CodeListField = {
  key: string;
  label: string;
  type: "string" | "boolean" | "string[]";
  maxLength?: number;
  arrayLength?: number;
  editable: boolean;
};

export type CodeListMetadata = {
  key: string;
  label: string;
  category: string;
  supportsUpdate: boolean;
  supportsStandard: boolean;
  supportsPassief: boolean;
  canWrite: boolean;
  fields: CodeListField[];
};

export type CodeValue = string | boolean | (string | null)[] | null;
export type CodeItem = Record<string, CodeValue> & { kode: string };
export type CodeFields = Record<string, CodeValue>;
export type CodeListResponse = { lijst: string; items: CodeItem[]; total: number; canWrite: boolean };
