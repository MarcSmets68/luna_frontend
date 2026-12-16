import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([
  { value: undefined, extraOrigins: [] },
  { value: " , , ", extraOrigins: [] },
  { value: " 192.0.2.1, , dev-host, ", extraOrigins: ["192.0.2.1", "dev-host"] },
])("keeps loopback and appends configured dev hosts ($value)", async ({ value, extraOrigins }) => {
  vi.resetModules();
  vi.stubEnv("NEXT_DEV_ALLOWED_ORIGINS", value);

  const { default: config } = await import("../../../next.config");

  expect(config.allowedDevOrigins).toEqual(["127.0.0.1", "localhost", ...extraOrigins]);
});

it("never logs Server Function arguments, so loginAction's password stays out of the dev log", async () => {
  vi.resetModules();

  const { default: config } = await import("../../../next.config");

  expect(config.logging).toMatchObject({ serverFunctions: false });
});
