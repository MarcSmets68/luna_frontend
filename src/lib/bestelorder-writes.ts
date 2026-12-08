import { getBestelorderConfig } from "./api/bestellingen";

/**
 * 2A inkoopbeheer writes are OFF by default in both frontend and backend.
 * Writes are only enabled when the frontend setting
 * (`NEXT_PUBLIC_BESTELORDER_WRITES_ENABLED=true` or `BESTELORDER_WRITES_ENABLED=true`)
 * is explicitly enabled AND the backend `/web/bestelorder/config` reports
 * `writesEnabled: true`.
 */
export async function isBestelorderWritesEnabled(): Promise<boolean> {
  const envEnabled =
    process.env.NEXT_PUBLIC_BESTELORDER_WRITES_ENABLED === "true" ||
    process.env.BESTELORDER_WRITES_ENABLED === "true";

  if (!envEnabled) {
    return false;
  }

  const config = await getBestelorderConfig();
  return config.writesEnabled;
}
