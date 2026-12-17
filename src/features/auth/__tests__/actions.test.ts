// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  login: vi.fn(),
  logout: vi.fn(),
  setSessionCookies: vi.fn(),
  clearSessionCookies: vi.fn(),
  getBackendSession: vi.fn(),
}));

vi.mock("@/lib/api/auth", () => ({ login: m.login, logout: m.logout }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`NEXT_REDIRECT:${url}`); },
}));
vi.mock("../server/session-cookies", () => ({
  setSessionCookies: m.setSessionCookies,
  clearSessionCookies: m.clearSessionCookies,
  getBackendSession: m.getBackendSession,
}));

import { ApiError } from "@/lib/api/http";
import { loginAction, logoutAction } from "../actions";

const credentials = { kode: "MS", password: "pw" };

describe("loginAction", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  it.each(["test", "production"] as const)("sets %s cookies and returns only the user info", async (backend) => {
    vi.stubEnv("API_BASE_URL_PRODUCTION", "http://production-fixture/web");
    const result = { token: "unique-secret-value", kode: "MS", naam: "Marc", niveau: 9, everyoneAdminActive: false, expiresAt: "x" };
    const { token, ...user } = result;
    m.login.mockResolvedValue(result);
    m.setSessionCookies.mockResolvedValue(user);

    const out = await (backend === "test" ? loginAction(credentials) : loginAction(credentials, backend));

    expect(m.login).toHaveBeenCalledWith(credentials, backend);
    expect(m.setSessionCookies).toHaveBeenCalledWith(result, backend);
    expect(out).toEqual({ ok: true, user });
    expect(JSON.stringify(out)).not.toContain(token);
  });

  it("rejects unavailable production before sending credentials or setting cookies", async () => {
    vi.stubEnv("API_BASE_URL_PRODUCTION", "");
    await expect(loginAction(credentials, "production")).resolves.toMatchObject({ ok: false });
    expect(m.login).not.toHaveBeenCalled();
    expect(m.setSessionCookies).not.toHaveBeenCalled();
  });

  it("returns the backend message and status without setting cookies on failure", async () => {
    m.login.mockRejectedValue(new ApiError(401, "Ongeldige kode of wachtwoord", "Ongeldige kode of wachtwoord"));
    await expect(loginAction(credentials)).resolves.toEqual({
      ok: false,
      message: "Ongeldige kode of wachtwoord",
      status: 401,
    });
    expect(m.setSessionCookies).not.toHaveBeenCalled();
  });

  it("returns a generic message for non-Error failures", async () => {
    m.login.mockRejectedValue("boom");
    await expect(loginAction(credentials)).resolves.toEqual({
      ok: false,
      message: "Inloggen is mislukt. Probeer het opnieuw.",
      status: undefined,
    });
  });
});

describe("logoutAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["test", "production"] as const)("calls the %s backend with the cookie token and clears the cookies", async (backend) => {
    m.getBackendSession.mockResolvedValue({ backend, token: "tok" });
    m.logout.mockResolvedValue({ message: "ok" });
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(m.logout).toHaveBeenCalledWith("tok", backend);
    expect(m.clearSessionCookies).toHaveBeenCalledTimes(1);
  });

  it("clears the cookies even when the backend call fails", async () => {
    m.getBackendSession.mockResolvedValue({ backend: "test", token: "tok" });
    m.logout.mockRejectedValue(new Error("down"));
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(m.clearSessionCookies).toHaveBeenCalledTimes(1);
  });

  it("skips the backend call when there is no token but still clears", async () => {
    m.getBackendSession.mockResolvedValue(undefined);
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(m.logout).not.toHaveBeenCalled();
    expect(m.clearSessionCookies).toHaveBeenCalledTimes(1);
  });
});
