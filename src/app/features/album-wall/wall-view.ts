import { Service, signal } from '@angular/core';

/** How the wall shows its albums: tiles or a list, with or without infos on the tiles. */
@Service()
export class WallView {
  readonly list = signal(false);
  readonly infos = signal(false);

  toggleList(): void {
    this.list.update(list => !list);
  }

  toggleInfos(): void {
    this.infos.update(infos => !infos);
  }
}
