import type { CodeFields, CodeItem, CodeListMetadata, CodeListResponse } from "@/features/beheer/types";
import { pathSegment, request } from "./http";

const listPath = (list: string) => `/codes/${pathSegment(list)}`;

function itemPath(list: string, key: string): string {
  const base = listPath(list);
  const encoded = pathSegment(key);
  // The PASOE proxy rejects path separators, path parameters and dot segments.
  return key === "." || key === ".." || /[/\\;]/.test(key)
    ? `${base}?kode=${encoded}`
    : `${base}/${encoded}`;
}

export function getCodeLists() {
  return request<{ lijsten: CodeListMetadata[] }>("GET", "/codes");
}

export function getCodeItems(list: string) {
  return request<CodeListResponse>("GET", listPath(list));
}

export function createCodeItem(list: string, fields: CodeFields) {
  return request<CodeItem>("POST", listPath(list), { body: fields });
}

export function updateCodeItem(list: string, key: string, fields: CodeFields) {
  return request<CodeItem>("PUT", itemPath(list, key), { body: fields });
}

export function deleteCodeItem(list: string, key: string) {
  return request<{ deleted: boolean }>("DELETE", itemPath(list, key));
}
