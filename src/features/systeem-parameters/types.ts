export type SysteemParameterValue = string | number | boolean;

export type SysteemParameterChanges = Record<string, SysteemParameterValue>;

export type SysteemParameterField = {
  name: string;
  label: string;
  type: "string" | "integer" | "decimal" | "boolean";
  maxLength?: number;
  multiline?: boolean;
  readOnly: boolean;
};

export type SysteemParameterGroup = {
  key: string;
  label: string;
  velden: SysteemParameterField[];
};

export type SysteemParameters = {
  canWrite: boolean;
  groepen: SysteemParameterGroup[];
  waarden: Record<string, SysteemParameterValue | null>;
};
