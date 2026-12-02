import { Component, effect, inject, signal, untracked } from '@angular/core';
import { CURRENT_YEAR } from '../../../shared/dates';
import { AlbumFilterService } from '../../filter/album-filter-service';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { AlbumFilter } from '../../filter/types';
import { AlbumMetaService } from '../album-meta-service';

interface MenuEntry {
  label: string;
  params: Partial<AlbumFilter>;
}

/** Lists in the menu. Every menu entry resets the filters (see LINK_BEHAVIOR.menu). */
const MENU_LISTS: MenuEntry[] = [
  { label: 'Alles', params: {} },
  { label: 'Sammlung', params: { owned: true } },
  { label: 'Favoriten', params: { favorite: true } },
  { label: 'Wunschliste', params: { wishlist: true } },
  { label: 'Sampler', params: { albumArtist: 'Wunderlich' } },
];

/**
 * Top bar: home (this year, last played first), title, and the menu with lists,
 * decades and years. Which filters are active is shown in the controls row below.
 */
@Component({
  selector: 'app-nav',
  imports: [FilterLink],
  templateUrl: './nav.html',
  styleUrl: './nav.scss',
  host: {
    '(document:keydown.escape)': 'menuOpen.set(false)',
  },
})
export class Nav {
  readonly yearsAndDecades = inject(AlbumMetaService).data;
  readonly menuOpen = signal(false);

  readonly lists = MENU_LISTS;
  readonly homeParams: Partial<AlbumFilter> = { releaseYear: CURRENT_YEAR };

  constructor() {
    // Any navigation (a menu entry, home, a filter link) closes the menu.
    const params = inject(AlbumFilterService).params;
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

  yearParams(year: string | number): Partial<AlbumFilter> {
    return { releaseYear: Number(year) };
  }

  decadeParams(decade: string | number): Partial<AlbumFilter> {
    return { decade: Number(decade) };
  }
}
