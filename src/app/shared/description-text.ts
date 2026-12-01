/** Picks a readable text out of a description from the backend (plain text or texts per source). */
export function descriptionText(description: unknown): string | undefined {
  if (typeof description === 'string') {
    return description.trim() || undefined;
  }
  if (description && typeof description === 'object') {
    const text = Object.values(description).find(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    );
    return text?.trim();
  }
  return undefined;
}

/** Names out of a list that holds plain names or objects with a `name`. */
export function namesOf(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map(item =>
      typeof item === 'string' ? item : (item as { name?: unknown } | null)?.name,
    )
    .filter((name): name is string => typeof name === 'string' && name.trim() !== '');
}
