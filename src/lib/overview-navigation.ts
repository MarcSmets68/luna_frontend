export function withOverviewContext(detailHref: string, overviewHref: string, fallback: string) {
  if (overviewHref === fallback || overviewHref === `${fallback}?page=1`) return detailHref;
  const params = new URLSearchParams({ returnTo: overviewHref });
  return `${detailHref}${detailHref.includes("?") ? "&" : "?"}${params.toString()}`;
}

export function overviewReturnHref(value: unknown, fallback: string, relatedPaths: RegExp[] = []): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, "https://luna.invalid");
    const allowed = (value.startsWith(`${fallback}?`) && url.pathname === fallback)
      || relatedPaths.some((path) => path.test(url.pathname));
    return url.origin === "https://luna.invalid" && allowed
      ? `${url.pathname}${url.search}`
      : fallback;
  } catch {
    return fallback;
  }
}
