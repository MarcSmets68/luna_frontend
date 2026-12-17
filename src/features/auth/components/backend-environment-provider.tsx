"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { BackendEnvironment } from "../backend-environment";

const BackendEnvironmentContext = createContext<BackendEnvironment>("test");

export function BackendEnvironmentProvider({ backend, children }: { backend: BackendEnvironment; children: ReactNode }) {
  return <BackendEnvironmentContext.Provider value={backend}>{children}</BackendEnvironmentContext.Provider>;
}

export function useBackendEnvironment(): BackendEnvironment {
  return useContext(BackendEnvironmentContext);
}
