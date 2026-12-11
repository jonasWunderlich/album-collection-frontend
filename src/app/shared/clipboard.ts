/**
 * Copies text to the clipboard. Fire and forget: where the browser refuses (no secure context,
 * no permission), nothing happens and the caller carries on.
 */
export function copyToClipboard(text: string): void {
  navigator.clipboard?.writeText(text).catch(() => undefined);
}
