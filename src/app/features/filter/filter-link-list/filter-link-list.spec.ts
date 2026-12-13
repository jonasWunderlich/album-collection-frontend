import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FilterLinkList } from './filter-link-list';

@Component({
  imports: [FilterLinkList],
  template: `
    <div id="labels">
      <app-filter-link-list key="publisher" [values]="labels" context="album" />
    </div>
    <div id="none">
      <app-filter-link-list key="genre" [values]="undefined" context="album" />
    </div>
  `,
})
class Host {
  labels = [' Warp ', '', 'Planet Mu'];
}

describe('FilterLinkList', () => {
  it('links every value, trimmed, with separators between them', async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    const links = [...root.querySelectorAll<HTMLAnchorElement>('#labels a')];
    expect(links.map(link => link.textContent)).toEqual(['Warp', 'Planet Mu']);
    expect(links[0].getAttribute('href')).toContain('publisher=Warp');
    expect(root.querySelectorAll('#labels .separator').length).toBe(1);
    expect(root.querySelector('#none a')).toBeNull();
  });
});
