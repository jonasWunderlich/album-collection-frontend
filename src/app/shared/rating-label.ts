const RATING_LABELS: Record<number, string> = {
  10: 'I fell the universe bending',
  9: 'Insanely Awesome',
  8: 'Pretty Awesome',
  7: 'Very good',
  6: "Great, but It's missing something",
  5: 'Good',
  4: 'Okay',
  3: 'I feel sleepy',
  2: 'There is more music in my farts',
};

/** Describes a rating (0–10) in words. */
export function ratingLabel(rating: number): string {
  return RATING_LABELS[rating] ?? 'It hurts';
}
