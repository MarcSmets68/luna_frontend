export function calculateLineAmount(aantal: number, prijs: number, korting: number): number {
  const scaled = aantal * prijs * (1 - korting / 100) * 100;
  return Math.sign(scaled) * Math.round(Math.abs(scaled) + Number.EPSILON * Math.abs(scaled)) / 100;
}
