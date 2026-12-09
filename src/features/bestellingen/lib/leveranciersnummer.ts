const MAX_LEVNR = 2147483647;

export const leveranciersnummerFout = `Geef een geldig leveranciersnummer op (1 t/m ${MAX_LEVNR}).`;

export function parseLeveranciersnummer(value: string | undefined) {
  const input = value?.trim() ?? "";
  const number = Number(input);
  return /^\d+$/.test(input) && number > 0 && number <= MAX_LEVNR ? number : null;
}
