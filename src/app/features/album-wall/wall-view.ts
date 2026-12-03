import { Service, signal, WritableSignal } from '@angular/core';
import { readCookie, writeCookie } from '../../shared/cookie';

/** Cookie names, one per setting, so each survives a reload. */
const LIST_COOKIE = 'wall_list';
const INFOS_COOKIE = 'wall_infos';
const BOXES_COOKIE = 'wall_boxes';

function storedFlag(name: string, fallback: boolean): boolean {
  const value = readCookie(name);
  return value === null ? fallback : value === '1';
}

/**
 * How the wall shows its albums: tiles or a list, with or without infos on the tiles,
 * and with or without the info box above. Every setting is remembered in a cookie.
 */
@Service()
export class WallView {
  readonly list = signal(storedFlag(LIST_COOKIE, false));
  readonly infos = signal(storedFlag(INFOS_COOKIE, false));
  readonly boxes = signal(storedFlag(BOXES_COOKIE, true));

  toggleList(): void {
    this.toggle(this.list, LIST_COOKIE);
  }

  toggleInfos(): void {
    this.toggle(this.infos, INFOS_COOKIE);
  }

  toggleBoxes(): void {
    this.toggle(this.boxes, BOXES_COOKIE);
  }

  private toggle(setting: WritableSignal<boolean>, cookie: string): void {
    setting.update(on => !on);
    writeCookie(cookie, setting() ? '1' : '0');
  }
}
