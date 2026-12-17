import type { BackendEnvironment } from "@/features/auth/backend-environment";

const LOCAL_API_BASE_URL = "http://localhost:8080/web";

export function isProductionBackendAvailable(): boolean {
  return Boolean(process.env.API_BASE_URL_PRODUCTION?.trim());
}

export function apiBaseUrl(backend: BackendEnvironment = "test"): string {
  if (backend === "production") {
    const configured = process.env.API_BASE_URL_PRODUCTION?.trim();
    if (!configured) throw new Error("De productieomgeving is niet beschikbaar.");
    return configured;
  }

  const configured = process.env.API_BASE_URL;
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "API_BASE_URL environment variable is not set. It is required in production.",
    );
  }
  return LOCAL_API_BASE_URL;
}
