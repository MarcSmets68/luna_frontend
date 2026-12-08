export function reservatieWritesEnabled() {
  return process.env.NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED === "true";
}
