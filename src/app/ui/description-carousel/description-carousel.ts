import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { DescriptionText, plainText, textBlocks } from '../../shared/info-entry';

/** Texts longer than this are cut and can be expanded with "Weiterlesen". */
export const DESCRIPTION_PREVIEW_LENGTH = 600;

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

function prefersReducedMotion(): boolean {
  return (
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const PORTAL_NAMES: Record<string, string> = {
  wikipedia: 'Wikipedia',
  discogs: 'Discogs',
  musicbrainz: 'MusicBrainz',
  allmusic: 'AllMusic',
  lastfm: 'Last.fm',
  bandcamp: 'Bandcamp',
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

  /**
   * Whether the texts are shown in full. Stays as it is while stepping through the texts of
   * one artist or label and only collapses again when the texts change.
   */
  readonly expanded = linkedSignal({ source: this.texts, computation: () => false });

  private readonly injector = inject(Injector);
  private readonly textBox = viewChild<ElementRef<HTMLElement>>('textBox');
  private readonly fullText = viewChild<ElementRef<HTMLElement>>('fullText');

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

  toggle(): void {
    this.animateHeight(() => this.expanded.update(expanded => !expanded));
  }

  step(delta: number): void {
    const count = this.texts().length;
    this.animateHeight(() => this.index.update(index => (index + delta + count) % count));
    // A new text starts at its beginning, not where the previous one was scrolled to.
    afterNextRender(() => this.fullText()?.nativeElement.scrollTo?.({ top: 0 }), {
      injector: this.injector,
    });
  }

  /** Applies `change` and lets the text box grow or shrink smoothly to its new height. */
  private animateHeight(change: () => void): void {
    const box = this.textBox()?.nativeElement;
    const from = box?.offsetHeight ?? 0;
    change();
    if (!box || typeof box.animate !== 'function' || prefersReducedMotion()) return;
    afterNextRender(
      () => {
        const to = box.offsetHeight;
        if (from !== to) {
          box.animate([{ height: `${from}px` }, { height: `${to}px` }], {
            duration: 350,
            easing: 'ease-in-out',
          });
        }
      },
      { injector: this.injector },
    );
  }
}
