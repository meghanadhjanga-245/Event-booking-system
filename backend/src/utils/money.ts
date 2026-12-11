/**
 * Money is stored in cents so the total price never suffers from
 * floating point rounding errors (for example 33.33 * 3).
 */
export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}
