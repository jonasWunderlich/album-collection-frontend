import { TestBed } from '@angular/core/testing';
import { WallView } from './wall-view';

const COOKIES = ['wall_list', 'wall_infos', 'wall_boxes'];

function clearCookies(): void {
  for (const name of COOKIES) {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }
}

describe('WallView', () => {
  beforeEach(clearCookies);
  afterEach(clearCookies);

  it('starts with tiles, no infos and info boxes on', () => {
    const view = TestBed.inject(WallView);
    expect(view.list()).toBe(false);
    expect(view.infos()).toBe(false);
    expect(view.boxes()).toBe(true);
  });

  it('stores every toggle in its own cookie', () => {
    const view = TestBed.inject(WallView);
    view.toggleList();
    view.toggleInfos();
    view.toggleBoxes();
    expect(document.cookie).toContain('wall_list=1');
    expect(document.cookie).toContain('wall_infos=1');
    expect(document.cookie).toContain('wall_boxes=0');
  });

  it('reads the settings back from the cookies', () => {
    document.cookie = 'wall_list=1; path=/';
    document.cookie = 'wall_infos=1; path=/';
    document.cookie = 'wall_boxes=0; path=/';
    const view = TestBed.inject(WallView);
    expect(view.list()).toBe(true);
    expect(view.infos()).toBe(true);
    expect(view.boxes()).toBe(false);
  });
});
