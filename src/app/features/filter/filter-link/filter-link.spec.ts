import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { FilterLink } from './filter-link';

@Component({
  imports: [FilterLink],
  template: `
    <a id="album" appFilterLink="genre" value="Jazz" context="album">Jazz</a>
    <a id="summary" appFilterLink="city" value="Berlin" context="summary">Berlin</a>
    <a
      id="override"
      appFilterLink="city"
      value="Berlin"
      context="summary"
      behavior="reset"
      >Berlin</a
    >
    <a id="empty" appFilterLink="city" [value]="undefined" context="album">-</a>
  `,
})
class Host {}

describe('FilterLink', () => {
  let fixture: ComponentFixture<Host>;
  let router: Router;
  const link = (id: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(`#${id}`)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([])],
    }).compileComponents();
    router = TestBed.inject(Router);
    await router.navigateByUrl('/?country=US&tino=true');
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('marks links with their behavior and context', () => {
    expect(link('album').classList).toContain('filter-link');
    expect(link('album').classList).toContain('filter-link--reset');
    expect(link('album').classList).toContain('filter-link--album');
    expect(link('summary').classList).toContain('filter-link--add');
    expect(link('override').classList).toContain('filter-link--reset');
  });

  it('album links reset the filters and sort by release date', async () => {
    expect(link('album').getAttribute('href')).toBe(
      '/?genre=Jazz&sortBy=releaseDate&sortDir=desc',
    );
    link('album').click();
    await fixture.whenStable();
    expect(router.url).toBe('/?genre=Jazz&sortBy=releaseDate&sortDir=desc');
  });

  it('summary links add to the filters', async () => {
    link('summary').click();
    await fixture.whenStable();
    expect(router.url).toBe('/?country=US&tino=true&city=Berlin');
    fixture.detectChanges();
    expect(link('summary').classList).toContain('filter-link--active');
  });

  it('has no href without a value', () => {
    expect(link('empty').hasAttribute('href')).toBe(false);
  });
});
