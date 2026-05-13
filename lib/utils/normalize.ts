/**
 * Normalizes item names for category mapping lookups.
 * Lowercase, collapse whitespace, trim — keeps it deterministic.
 */
export function normalize(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}
