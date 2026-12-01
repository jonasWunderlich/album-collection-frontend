import { Component, computed, input, linkedSignal } from '@angular/core';
import { DescriptionText, plainText, textBlocks } from '../../shared/info-entry';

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

const PORTAL_NAMES: Record<string, string> = {
  wikipedia: 'Wikipedia',
  discogs: 'Discogs',
  musicbrainz: 'MusicBrainz',
  allmusic: 'AllMusic',
  lastfm: 'Last.fm',
};

/**
 * Shows one of several description texts with its source. Starts with the first (= longest)
 * text; arrows step through the others. Long texts are cut and expand on "Weiterlesen", with
 * paragraphs and Wikipedia section headings ("== … ==") kept.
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

  private readonly plain = computed(() => plainText(this.current()?.text ?? ''));

  readonly isLong = computed(() => this.plain().length > this.previewLength());

  readonly previewText = computed(() => preview(this.plain(), this.previewLength()));

  readonly blocks = computed(() => textBlocks(this.current()?.text ?? ''));

  /** e.g. "Wikipedia (de)". */
  readonly sourceLabel = computed(() => {
    const current = this.current();
    if (!current?.source) return '';
    const name = PORTAL_NAMES[current.source] ?? current.source;
    return current.lang ? `${name} (${current.lang})` : name;
  });

  step(delta: number): void {
    const count = this.texts().length;
    this.index.update(index => (index + delta + count) % count);
  }
}
