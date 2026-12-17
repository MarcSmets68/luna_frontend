import { isBackendEnvironment, type BackendEnvironment, type BackendSession } from "../backend-environment";
import { isProductionBackendAvailable } from "@/lib/api/backend-config.server";

export function encodeBackendSession(backend: BackendEnvironment, token: string): string {
  return `v1:${backend}:${token}`;
}

export function parseBackendSession(value?: string): BackendSession | null | undefined {
  if (!value) return undefined;
  if (!value.includes(":")) return { backend: "test", token: value };

  const [, backend, token] = /^v1:([^:]+):(.+)$/.exec(value) ?? [];
  if (!token || !isBackendEnvironment(backend)) return null;
  if (backend === "production" && !isProductionBackendAvailable()) return null;
  return { backend, token };
}
