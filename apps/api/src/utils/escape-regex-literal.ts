/** Escape user input so search terms are treated as literal text, never executable regex syntax. */
export function escapeRegexLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
