export type BackendEnvironment = "test" | "production";
export type BackendSession = { backend: BackendEnvironment; token: string };

export const BACKEND_ENVIRONMENT_HEADER = "X-Luna-Environment";

export function isBackendEnvironment(value: unknown): value is BackendEnvironment {
  return value === "test" || value === "production";
}
