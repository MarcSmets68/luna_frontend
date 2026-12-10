export function normalizePasoeQuery(path: string): string {
  // PASOE doesn't decode form-encoded spaces. Leave literal pluses (%2B) alone.
  return path.replace(/^([^?#]*)(\?[^#]*)/, (_, pathname: string, query: string) =>
    pathname + query.replaceAll("+", "%20"),
  );
}
