import type { SysteemParameterChanges, SysteemParameters } from "@/features/systeem-parameters/types";
import { request } from "./http";

const path = "/systeem/parameters";

export function getSysteemParameters() {
  return request<SysteemParameters>("GET", path);
}

export function updateSysteemParameters(changes: SysteemParameterChanges) {
  return request<SysteemParameters>("PUT", path, { body: changes });
}
