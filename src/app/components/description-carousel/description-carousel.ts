import { Component, computed, input, linkedSignal } from '@angular/core';
import { DescriptionText } from '../../shared/description-text';

/** Texts longer than this are cut and can be expanded with "Weiterlesen". */
export const DESCRIPTION_PREVIEW_LENGTH = 320;

/** Cuts a text at the last word boundary before `length`. */
function preview(text: string, length: number): string {
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  const lastSpace = cut.lastIndexOf(' ');
  return (
    (lastSpace > length * 0.6 ? cut.slice(0, lastSpace) : cut).replace(
      /[\s,.;:–-]+$/,
      '',
    ) + '…'
  );
}

/**
 * Shows one of several description texts with its source. Starts with the first (= longest)
 * text; arrows step through the others. Long texts are cut and expand on "Weiterlesen".
 */
@Component({
  selector: 'app-description-carousel',
  templateUrl: './description-carousel.html',
  styleUrl: './description-carousel.scss',
})
export class DescriptionCarousel {
  readonly texts = input.required<DescriptionText[]>();
  readonly previewLength = input(DESCRIPTION_PREVIEW_LENGTH);

  /** Index of the text shown; back to the first one when the texts change. */
  readonly index = linkedSignal({ source: this.texts, computation: () => 0 });

  /** Whether the current text is shown in full; collapses again on each new text. */
  readonly expanded = linkedSignal({ source: this.index, computation: () => false });

  readonly current = computed(() => this.texts()[this.index()]);

  readonly isLong = computed(
    () => (this.current()?.text.length ?? 0) > this.previewLength(),
  );

  readonly shownText = computed(() => {
    const text = this.current()?.text ?? '';
    return this.expanded() ? text : preview(text, this.previewLength());
  });

  step(delta: number): void {
    const count = this.texts().length;
    this.index.update(index => (index + delta + count) % count);
  }
}
