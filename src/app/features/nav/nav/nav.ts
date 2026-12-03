import { Component, effect, ElementRef, inject, signal, untracked } from '@angular/core';
import { CURRENT_YEAR } from '../../../shared/dates';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { AlbumFilter } from '../../filter/types';

interface MenuEntry {
  label: string;
  icon: string;
  params: Partial<AlbumFilter>;
}

/** Lists in the menu. Every menu entry resets the filters (see LINK_BEHAVIOR.menu). */
const MENU_LISTS: MenuEntry[] = [
  { label: 'Alles', icon: '🌍', params: {} },
  { label: 'Sammlung', icon: '💿', params: { owned: true } },
  { label: 'Favoriten', icon: '❤️', params: { favorite: true } },
  { label: 'Wunschliste', icon: '✨', params: { wishlist: true } },
  { label: 'Sampler', icon: '🎛️', params: { albumArtist: 'Wunderlich' } },
];

/**
 * Top bar: the title is the home link (this year, last played first), the menu holds the lists.
 * Which filters are active is shown in the controls row below; years and decades are picked
 * in the period chip there.
 */
@Component({
  selector: 'app-nav',
  imports: [FilterLink],
  templateUrl: './nav.html',
  styleUrl: './nav.scss',
  host: {
    '(document:keydown.escape)': 'menuOpen.set(false)',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class Nav {
  private readonly filters = inject(AlbumFilterService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly menuOpen = signal(false);

  readonly lists = MENU_LISTS;
  readonly homeParams: Partial<AlbumFilter> = { releaseYear: CURRENT_YEAR };

  constructor() {
    // Any navigation (a menu entry, home, a filter link) closes the menu.
    const params = this.filters.params;
    effect(() => {
      params();
      untracked(() => this.closeMenu());
    });
  }

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  /** The list shown right now: exactly its filters, nothing else (no year, no other filter). */
  isCurrent(entry: MenuEntry): boolean {
    const keys = Object.keys(entry.params);
    const segments = this.filters.segments();
    return (
      !this.filters.period() &&
      !this.filters.hasRatingFilter() &&
      segments.length === keys.length &&
      segments.every(
        s =>
          keys.includes(s.key) &&
          !s.negated &&
          (s.kind === 'flag' || s.label === entry.params[s.key as keyof AlbumFilter]),
      )
    );
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.menuOpen() && !this.host.nativeElement.contains(event.target as Node)) {
      this.closeMenu();
    }
  }
}
