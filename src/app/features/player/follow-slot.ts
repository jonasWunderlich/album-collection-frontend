/**
 * Keeps a player's frame on top of its slot, in page coordinates, once per animation frame,
 * so it scrolls along without lag and follows layout changes around the slot. Returns the
 * function that stops it.
 *
 * `frame` and `slot` are asked for anew each frame (either may change or be gone for a
 * moment); `height: true` also takes over the slot's height. `moved` gets the slot's place
 * on screen after each frame.
 */
export function followSlot(
  frame: () => HTMLElement | null | undefined,
  slot: () => HTMLElement | null | undefined,
  options: { height?: boolean; moved?: (rect: DOMRect) => void } = {},
): () => void {
  if (typeof requestAnimationFrame === 'undefined') return () => undefined;
  let request: number | undefined;
  const step = () => {
    const target = slot();
    const element = frame();
    if (target && element) {
      const rect = target.getBoundingClientRect();
      const style = element.style;
      setIfChanged(style, 'top', `${rect.top + window.scrollY}px`);
      setIfChanged(style, 'left', `${rect.left + window.scrollX}px`);
      setIfChanged(style, 'width', `${rect.width}px`);
      if (options.height) setIfChanged(style, 'height', `${rect.height}px`);
      options.moved?.(rect);
    }
    request = requestAnimationFrame(step);
  };
  step();
  return () => {
    if (request !== undefined) cancelAnimationFrame(request);
    request = undefined;
  };
}

/** Lets the frame take its place from CSS again (e.g. floating in the corner). */
export function clearPlacement(frame: HTMLElement): void {
  for (const prop of ['top', 'left', 'width', 'height'] as const) frame.style[prop] = '';
}

function setIfChanged(
  style: CSSStyleDeclaration,
  prop: 'top' | 'left' | 'width' | 'height',
  value: string,
): void {
  // Writing the same value would still cost a style recalculation
  if (style[prop] !== value) style[prop] = value;
}
